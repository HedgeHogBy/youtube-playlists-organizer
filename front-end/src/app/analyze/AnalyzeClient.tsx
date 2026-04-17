'use client';

// AnalyzeClient component - Client-side logic for analyze page
// Requirements: 4.2, 4.3, 4.4, 4.5, 5.6, 11.5, 11.9

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { ProgressBar } from '@/components/progress/ProgressBar';
import { CachedAnalysisPrompt } from '@/components/backup/CachedAnalysisPrompt';
import {
  validateApiKeyFormatAutoDetect,
  testApiKeyConnectivityAutoDetect,
  type LLMProvider,
} from '@/lib/api-key-validation';
import { extractVideoMetadataSimple } from '@/lib/youtube';
import type { VideoMetadata, CategorySuggestion } from '@/lib/types';

/**
 * AnalyzeClient component
 *
 * Handles:
 * - API key input with validation (Requirements 4.2, 4.3)
 * - Connectivity testing (Requirement 4.4)
 * - Cost confirmation when threshold exceeded (Requirement 4.5)
 * - Analysis progress tracking
 * - Error handling (Requirement 5.6)
 * - Cached analysis restoration (Requirements 11.5, 11.9)
 */
export function AnalyzeClient() {
  const router = useRouter();

  // State from store
  const selectedPlaylistId = useAppStore((state) => state.selectedPlaylistId);
  const playlists = useAppStore((state) => state.playlists);
  const videos = useAppStore((state) => state.videos);
  const tokenEstimate = useAppStore((state) => state.tokenEstimate);
  const currentSnapshot = useAppStore((state) => state.currentSnapshot);
  const apiKey = useAppStore((state) => state.apiKey);
  const analysisProgress = useAppStore((state) => state.analysisProgress);
  const analysisLoading = useAppStore((state) => state.analysisLoading);

  // Actions from store
  const setApiKey = useAppStore((state) => state.setApiKey);
  const setCategories = useAppStore((state) => state.setCategories);
  const setAnalysisProgress = useAppStore((state) => state.setAnalysisProgress);
  const setAnalysisLoading = useAppStore((state) => state.setAnalysisLoading);
  const storeCachedAnalysis = useAppStore((state) => state.setCachedAnalysis);

  // Local state
  const [localApiKey, setLocalApiKey] = React.useState(apiKey);
  const [keyValidation, setKeyValidation] = React.useState<{
    valid: boolean;
    provider: LLMProvider | null;
    error?: string;
  } | null>(null);
  const [isValidating, setIsValidating] = React.useState(false);
  const [isTestingConnectivity, setIsTestingConnectivity] =
    React.useState(false);
  const [connectivityResult, setConnectivityResult] = React.useState<{
    valid: boolean;
    error?: string;
  } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [costConfirmationRequired, setCostConfirmationRequired] =
    React.useState(false);
  const [costConfirmed, setCostConfirmed] = React.useState(false);
  const [cachedAnalysis, setCachedAnalysis] = React.useState<{
    playlistId: string;
    contentHash: string;
    categories: CategorySuggestion[];
    cachedAt: string;
    expiresAt: string;
  } | null>(null);

  // Get selected playlist
  const _selectedPlaylist = React.useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) ?? null,
    [playlists, selectedPlaylistId],
  );

  // Redirect if no playlist selected or no videos
  React.useEffect(() => {
    if (!selectedPlaylistId || videos.length === 0) {
      router.push('/dashboard');
    }
  }, [selectedPlaylistId, videos, router]);

  // Check for cached analysis on mount
  React.useEffect(() => {
    if (selectedPlaylistId && currentSnapshot) {
      checkCachedAnalysis();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPlaylistId, currentSnapshot]);

  /**
   * Checks if cached analysis is available for the current playlist
   * Requirements: 11.5, 11.9
   */
  const checkCachedAnalysis = async () => {
    if (!selectedPlaylistId || !currentSnapshot) return;

    try {
      const contentHash = currentSnapshot.contentHash;
      const response = await fetch(
        `/api/cache/analysis/${selectedPlaylistId}?contentHash=${contentHash}`,
      );

      if (response.ok) {
        const data = await response.json();

        if (data.exists && data.cache) {
          setCachedAnalysis(data.cache);
        }
      }
    } catch (err) {
      console.error('Failed to check cached analysis:', err);
    }
  };

  /**
   * Handles API key input change
   */
  const handleApiKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setLocalApiKey(value);
    setKeyValidation(null);
    setConnectivityResult(null);
    setError(null);
  };

  /**
   * Validates API key format
   * Requirements: 4.3
   */
  const handleValidateKey = () => {
    if (!localApiKey || localApiKey.trim().length === 0) {
      setKeyValidation({
        valid: false,
        provider: null,
        error: 'API key cannot be empty',
      });
      return;
    }

    setIsValidating(true);
    setError(null);

    try {
      const validation = validateApiKeyFormatAutoDetect(localApiKey.trim());
      setKeyValidation(validation);

      if (validation.valid) {
        setApiKey(localApiKey.trim());
      }
    } catch (err) {
      setKeyValidation({
        valid: false,
        provider: null,
        error: err instanceof Error ? err.message : 'Validation failed',
      });
    } finally {
      setIsValidating(false);
    }
  };

  /**
   * Tests API key connectivity
   * Requirements: 4.4
   */
  const handleTestConnectivity = async () => {
    if (!localApiKey || !keyValidation?.valid) {
      return;
    }

    setIsTestingConnectivity(true);
    setError(null);

    try {
      const result = await testApiKeyConnectivityAutoDetect(localApiKey.trim());
      setConnectivityResult(result);

      if (!result.valid) {
        setError(result.error || 'Connectivity test failed');
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Connectivity test failed';
      setConnectivityResult({
        valid: false,
        error: errorMessage,
      });
      setError(errorMessage);
    } finally {
      setIsTestingConnectivity(false);
    }
  };

  /**
   * Starts the analysis process
   */
  const handleStartAnalysis = async () => {
    if (!keyValidation?.valid || !connectivityResult?.valid) {
      setError('Please validate your API key and test connectivity first');
      return;
    }

    setAnalysisLoading(true);
    setError(null);
    setAnalysisProgress(0, videos.length);

    try {
      // Extract metadata
      const videoMetadata: VideoMetadata[] = extractVideoMetadataSimple(videos);

      // Call categorize API
      const response = await fetch('/api/analyze/categorize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          videos: videoMetadata,
          apiKey: localApiKey.trim(),
          existingPlaylists: playlists,
          costConfirmed: costConfirmed,
        }),
      });

      const data = await response.json();

      // Handle cost confirmation requirement (Requirement 4.5)
      if (response.status === 402 && data.requiresConfirmation) {
        setCostConfirmationRequired(true);
        setError(data.message);
        setAnalysisLoading(false);
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || 'Analysis failed');
      }

      // Success - store categories
      setCategories(data.categories);
      setAnalysisProgress(videos.length, videos.length);

      // Cache the analysis (Requirements: 11.4)
      if (selectedPlaylistId && currentSnapshot) {
        const cache = {
          playlistId: selectedPlaylistId,
          contentHash: currentSnapshot.contentHash,
          categories: data.categories,
          cachedAt: new Date().toISOString(),
          expiresAt: new Date(
            Date.now() + 30 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        };
        storeCachedAnalysis(selectedPlaylistId, cache);
      }

      // Navigate to review page
      router.push('/review');
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Analysis failed';
      setError(errorMessage);
    } finally {
      setAnalysisLoading(false);
    }
  };

  /**
   * Handles cost confirmation
   * Requirements: 4.5
   */
  const handleConfirmCost = () => {
    setCostConfirmed(true);
    setCostConfirmationRequired(false);
    setError(null);
    // Retry analysis with confirmation
    handleStartAnalysis();
  };

  /**
   * Handles restoring cached analysis
   * Requirements: 11.5
   */
  const handleRestoreCachedAnalysis = () => {
    if (cachedAnalysis) {
      setCategories(cachedAnalysis.categories);
      router.push('/review');
    }
  };

  /**
   * Handles refreshing analysis (ignoring cache)
   * Requirements: 11.9
   */
  const handleRefreshAnalysis = () => {
    setCachedAnalysis(null);
  };

  // Show loading state during analysis
  if (analysisLoading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Analyzing Videos
          </h1>
          <p className="text-gray-600">
            AI is categorizing your videos based on their content
          </p>
        </div>

        <Card>
          <CardContent className="p-6">
            <ProgressBar
              value={
                analysisProgress.total > 0
                  ? (analysisProgress.current / analysisProgress.total) * 100
                  : 0
              }
              current={analysisProgress.current}
              total={analysisProgress.total}
              label="Analyzing videos..."
            />
            <p className="text-sm text-gray-600 mt-4 text-center">
              This may take a few moments. Please don&apos;t close this page.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          AI Analysis Setup
        </h1>
        <p className="text-gray-600">
          Provide your LLM API key to analyze and categorize your videos
        </p>
      </div>

      {/* Cached Analysis Prompt */}
      {!!cachedAnalysis && (
        <CachedAnalysisPrompt
          cache={cachedAnalysis}
          onRestore={handleRestoreCachedAnalysis}
          onRefresh={handleRefreshAnalysis}
        />
      )}

      {/* Cost Estimate */}
      {!!tokenEstimate && (
        <Card className="mb-6 border-amber-200 bg-amber-50">
          <CardHeader>
            <CardTitle className="text-amber-900 flex items-center gap-2">
              <SparklesIcon className="h-5 w-5" />
              Estimated Cost
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-amber-900">
                  ${tokenEstimate.estimatedCostUsd.toFixed(4)}
                </span>
                <span className="text-sm text-amber-700">estimated cost</span>
              </div>
              <div className="text-sm text-amber-800">
                <p>
                  {tokenEstimate.totalTokens.toLocaleString()} tokens (~
                  {tokenEstimate.avgTokensPerVideo} per video)
                </p>
                <p className="mt-1 text-amber-700">
                  Based on {tokenEstimate.videosCount} videos
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* API Key Input */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>API Key Configuration</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label
              htmlFor="apiKey"
              className="text-sm font-medium text-gray-700"
            >
              LLM API Key
            </Label>
            <p className="text-sm text-gray-500 mb-2">
              Supported providers: OpenAI (sk-...), Google (AIza...), Anthropic
              (sk-ant-...), Groq (gsk_...)
            </p>
            <div className="flex gap-3">
              <Input
                id="apiKey"
                type="password"
                value={localApiKey}
                onChange={handleApiKeyChange}
                placeholder="Enter your API key"
                className="flex-1 font-mono text-sm"
                disabled={
                  isValidating || isTestingConnectivity || analysisLoading
                }
              />
              <Button
                onClick={handleValidateKey}
                disabled={
                  !localApiKey ||
                  isValidating ||
                  isTestingConnectivity ||
                  analysisLoading
                }
                variant="outline"
              >
                {isValidating ? 'Validating...' : 'Validate'}
              </Button>
            </div>
          </div>

          {/* Validation Result */}
          {!!keyValidation && (
            <div
              className={`p-3 rounded-md ${
                keyValidation.valid
                  ? 'bg-green-50 border border-green-200'
                  : 'bg-red-50 border border-red-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {keyValidation.valid ? (
                  <CheckCircleIcon className="h-5 w-5 text-green-600" />
                ) : (
                  <XCircleIcon className="h-5 w-5 text-red-600" />
                )}
                <span
                  className={`text-sm font-medium ${
                    keyValidation.valid ? 'text-green-900' : 'text-red-900'
                  }`}
                >
                  {keyValidation.valid
                    ? `Valid ${keyValidation.provider} API key format`
                    : 'Invalid API key format'}
                </span>
              </div>
              {!!keyValidation.error && (
                <p className="text-sm text-red-800 mt-1 ml-7">
                  {keyValidation.error}
                </p>
              )}
            </div>
          )}

          {/* Connectivity Test */}
          {!!keyValidation?.valid && (
            <div>
              <Button
                onClick={handleTestConnectivity}
                disabled={isTestingConnectivity || analysisLoading}
                variant="outline"
                className="w-full"
              >
                {isTestingConnectivity ? (
                  <>
                    <LoaderIcon className="h-4 w-4 mr-2 animate-spin" />
                    Testing Connectivity...
                  </>
                ) : (
                  'Test Connectivity'
                )}
              </Button>
            </div>
          )}

          {/* Connectivity Result */}
          {!!connectivityResult && (
            <div
              className={`p-3 rounded-md ${
                connectivityResult.valid
                  ? 'bg-green-50 border border-green-200'
                  : 'bg-red-50 border border-red-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {connectivityResult.valid ? (
                  <CheckCircleIcon className="h-5 w-5 text-green-600" />
                ) : (
                  <XCircleIcon className="h-5 w-5 text-red-600" />
                )}
                <span
                  className={`text-sm font-medium ${
                    connectivityResult.valid ? 'text-green-900' : 'text-red-900'
                  }`}
                >
                  {connectivityResult.valid
                    ? 'API key is valid and working'
                    : 'Connectivity test failed'}
                </span>
              </div>
              {!!connectivityResult.error && (
                <p className="text-sm text-red-800 mt-1 ml-7">
                  {connectivityResult.error}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Error Display */}
      {!!error && !costConfirmationRequired && (
        <Card className="mb-6 border-red-200 bg-red-50">
          <CardContent className="p-4">
            <div className="flex items-start gap-2">
              <AlertCircleIcon className="h-5 w-5 text-red-600 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-900">Error</p>
                <p className="text-sm text-red-800 mt-1">{error}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Cost Confirmation */}
      {costConfirmationRequired === true && (
        <Card className="mb-6 border-amber-200 bg-amber-50">
          <CardHeader>
            <CardTitle className="text-amber-900 flex items-center gap-2">
              <AlertCircleIcon className="h-5 w-5" />
              Cost Confirmation Required
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-amber-800 mb-4">
              {error || 'Cost confirmation required'}
            </p>
            <div className="flex gap-3">
              <Button onClick={handleConfirmCost} variant="default">
                Confirm and Proceed
              </Button>
              <Button
                onClick={() => {
                  setCostConfirmationRequired(false);
                  setError(null);
                }}
                variant="outline"
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      <div className="flex justify-between items-center">
        <Button onClick={() => router.push('/videos')} variant="outline">
          Back
        </Button>
        <Button
          onClick={handleStartAnalysis}
          disabled={
            !keyValidation?.valid ||
            !connectivityResult?.valid ||
            analysisLoading
          }
          variant="default"
          size="lg"
        >
          Start Analysis
        </Button>
      </div>
    </div>
  );
}

// Icon components
function SparklesIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      <path d="M5 3v4" />
      <path d="M19 17v4" />
      <path d="M3 5h4" />
      <path d="M17 19h4" />
    </svg>
  );
}

function CheckCircleIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

function XCircleIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="10" />
      <path d="m15 9-6 6" />
      <path d="m9 9 6 6" />
    </svg>
  );
}

function AlertCircleIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" x2="12" y1="8" y2="12" />
      <line x1="12" x2="12.01" y1="16" y2="16" />
    </svg>
  );
}

function LoaderIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <line x1="12" x2="12" y1="2" y2="6" />
      <line x1="12" x2="12" y1="18" y2="22" />
      <line x1="4.93" x2="7.76" y1="4.93" y2="7.76" />
      <line x1="16.24" x2="19.07" y1="16.24" y2="19.07" />
      <line x1="2" x2="6" y1="12" y2="12" />
      <line x1="18" x2="22" y1="12" y2="12" />
      <line x1="4.93" x2="7.76" y1="19.07" y2="16.24" />
      <line x1="16.24" x2="19.07" y1="7.76" y2="4.93" />
    </svg>
  );
}
