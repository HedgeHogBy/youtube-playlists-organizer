'use client';

// AnalyzeClient component - Client-side logic for analyze page
// Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4, 4.5, 5.6, 11.5, 11.9

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { ProgressBar } from '@/components/progress/ProgressBar';
import { CachedAnalysisPrompt } from '@/components/backup/CachedAnalysisPrompt';
import { TierSelector } from '@/components/analyze/TierSelector';
import { extractVideoMetadataSimple } from '@/lib/youtube';
import type {
  VideoMetadata,
  CategorySuggestion,
  PreviewSession,
  TierEstimate,
  TierEstimatesResponse,
} from '@/lib/types';
import { savePreviewSession, getPreviewSession } from '@/lib/preview-session';

/**
 * AnalyzeClient component
 *
 * Handles:
 * - Managed tier selection (Fast vs High Quality)
 * - Explicit cost authorization before analysis
 * - Double-charge prevention with existing preview session detection
 * - Re-analyzing with confirmation or resuming free of charge
 * - Analysis progress tracking
 * - Error handling with tier-switch / retry guidance
 * - Cached analysis restoration
 * - Preview session persistence with tier and model metadata
 */
export function AnalyzeClient() {
  const router = useRouter();

  // State from store
  const selectedPlaylistId = useAppStore((state) => state.selectedPlaylistId);
  const playlists = useAppStore((state) => state.playlists);
  const videos = useAppStore((state) => state.videos);
  const selectedTier = useAppStore((state) => state.selectedTier);
  const tierEstimates = useAppStore((state) => state.tierEstimates);
  const tokenEstimate = useAppStore((state) => state.tokenEstimate);
  const currentSnapshot = useAppStore((state) => state.currentSnapshot);
  const analysisProgress = useAppStore((state) => state.analysisProgress);
  const analysisLoading = useAppStore((state) => state.analysisLoading);

  // Actions from store
  const setSelectedTier = useAppStore((state) => state.setSelectedTier);
  const setTierEstimates = useAppStore((state) => state.setTierEstimates);
  const setCategories = useAppStore((state) => state.setCategories);
  const setAnalysisProgress = useAppStore((state) => state.setAnalysisProgress);
  const setAnalysisLoading = useAppStore((state) => state.setAnalysisLoading);
  const storeCachedAnalysis = useAppStore((state) => state.setCachedAnalysis);
  const getCachedAnalysis = useAppStore((state) => state.getCachedAnalysis);
  const setActivePreviewSession = useAppStore(
    (state) => state.setActivePreviewSession,
  );
  const loadPreviewSession = useAppStore((state) => state.loadPreviewSession);

  // Normalize tierEstimates whether stored as TierEstimatesResponse or TierEstimate[]
  const tierItems: TierEstimate[] = React.useMemo(() => {
    if (!tierEstimates) return [];
    if (Array.isArray(tierEstimates)) {
      return tierEstimates as unknown as TierEstimate[];
    }
    return tierEstimates.tiers ?? [];
  }, [tierEstimates]);

  // Local state
  const [costAuthorized, setCostAuthorized] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [costConfirmationRequired, setCostConfirmationRequired] =
    React.useState(false);
  const [costConfirmed, setCostConfirmed] = React.useState(false);
  const [existingPreviewSession, setExistingPreviewSession] =
    React.useState<PreviewSession | null>(null);
  const [showDoubleChargeDialog, setShowDoubleChargeDialog] =
    React.useState(false);
  const [reanalyzeConfirmed, setReanalyzeConfirmed] = React.useState(false);
  const [cachedAnalysis, setCachedAnalysis] = React.useState<{
    playlistId: string;
    contentHash: string;
    categories: CategorySuggestion[];
    cachedAt: string;
    expiresAt: string;
  } | null>(null);

  // Get selected playlist
  const selectedPlaylist = React.useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) ?? null,
    [playlists, selectedPlaylistId],
  );

  // Redirect if no playlist selected or no videos
  React.useEffect(() => {
    if (!selectedPlaylistId || videos.length === 0) {
      router.push('/dashboard');
    }
  }, [selectedPlaylistId, videos, router]);

  // Ensure tier estimates are fetched if missing
  React.useEffect(() => {
    if (videos.length > 0 && tierItems.length === 0) {
      fetchEstimates();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videos]);

  const fetchEstimates = async () => {
    try {
      const videoMetadata = extractVideoMetadataSimple(videos, {
        logMissingFields: false,
      });

      const res = await fetch('/api/analyze/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videos: videoMetadata }),
      });

      if (res.ok) {
        const data = (await res.json()) as TierEstimatesResponse;
        if (data && Array.isArray(data.tiers)) {
          setTierEstimates(data);
        }
      }
    } catch (err) {
      console.error('Failed to fetch tier estimates in AnalyzeClient:', err);
    }
  };

  // Check for cached analysis and persisted preview session on mount
  React.useEffect(() => {
    if (selectedPlaylistId && currentSnapshot) {
      checkCachedAnalysis();
      checkPreviewSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPlaylistId, currentSnapshot]);

  const checkCachedAnalysis = () => {
    if (!selectedPlaylistId || !currentSnapshot) return;

    const contentHash = currentSnapshot.contentHash;
    const cache = getCachedAnalysis(selectedPlaylistId, contentHash);

    if (cache) {
      setCachedAnalysis(cache);
    }
  };

  const checkPreviewSession = async () => {
    if (!selectedPlaylistId || !currentSnapshot) return;

    try {
      const session = await getPreviewSession(selectedPlaylistId);
      if (
        session &&
        session.status === 'pending_review' &&
        session.contentHash === currentSnapshot.contentHash
      ) {
        setExistingPreviewSession(session);
      } else {
        setExistingPreviewSession(null);
      }
    } catch (err) {
      console.error('Failed to check existing preview session:', err);
    }
  };

  const handleResumePreviewSession = () => {
    if (existingPreviewSession) {
      loadPreviewSession({
        ...existingPreviewSession,
        videos:
          existingPreviewSession.videos &&
          existingPreviewSession.videos.length > 0
            ? existingPreviewSession.videos
            : videos,
      });
      router.push('/review');
    }
  };

  // Current tier estimate & availability calculation
  const currentTierEstimate = React.useMemo(() => {
    return tierItems.find((t) => t.tier === selectedTier) ?? null;
  }, [tierItems, selectedTier]);

  const currentEstimatedCostUsd =
    currentTierEstimate?.estimate?.estimatedCostUsd ?? 0;
  const isSelectedTierAvailable = currentTierEstimate?.available ?? false;

  /**
   * Starts the analysis process
   */
  const handleStartAnalysis = async (
    options:
      | boolean
      | {
          bypassDoubleChargeCheck?: boolean;
          costConfirmedOverride?: boolean;
        } = false,
  ) => {
    const bypassDoubleChargeCheck =
      typeof options === 'boolean'
        ? options
        : Boolean(options.bypassDoubleChargeCheck);
    const effectiveCostConfirmed =
      typeof options === 'object' && options.costConfirmedOverride !== undefined
        ? options.costConfirmedOverride
        : costConfirmed;

    if (!selectedTier) {
      setError('Please select a categorization tier');
      return;
    }

    if (tierItems.length > 0 && !isSelectedTierAvailable) {
      setError(
        `The '${selectedTier}' tier is currently unavailable in this deployment. Please select another tier.`,
      );
      return;
    }

    if (!costAuthorized) {
      setError('Please authorize the estimated cost before starting analysis.');
      return;
    }

    // Double-charge prevention: Prompt user if valid unexecuted preview session exists
    if (
      !bypassDoubleChargeCheck &&
      !reanalyzeConfirmed &&
      existingPreviewSession
    ) {
      setShowDoubleChargeDialog(true);
      return;
    }

    setAnalysisLoading(true);
    setError(null);
    setAnalysisProgress(0, videos.length);

    try {
      const videoMetadata: VideoMetadata[] = extractVideoMetadataSimple(
        videos,
        {
          logMissingFields: false,
        },
      );

      const response = await fetch('/api/analyze/categorize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          videos: videoMetadata,
          tier: selectedTier,
          existingPlaylists: playlists,
          costConfirmed: effectiveCostConfirmed,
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
        if (data.error === 'TIER_UNAVAILABLE') {
          setError(
            'The selected categorization tier is currently unavailable. Please select another tier.',
          );
        } else if (data.error === 'LLM_UNAVAILABLE') {
          setError(
            'The AI categorization service is temporarily unavailable. Please try again or switch to another tier.',
          );
        } else {
          setError(data.message || 'Analysis failed');
        }
        setAnalysisLoading(false);
        return;
      }

      // Success - store categories
      setCategories(data.categories);
      setAnalysisProgress(videos.length, videos.length);

      // Cache the analysis with tier & model
      if (selectedPlaylistId && currentSnapshot) {
        const cache = {
          playlistId: selectedPlaylistId,
          contentHash: currentSnapshot.contentHash,
          categories: data.categories,
          cachedAt: new Date().toISOString(),
          expiresAt: new Date(
            Date.now() + 30 * 24 * 60 * 60 * 1000,
          ).toISOString(),
          tier: data.tier,
          model: data.model,
        };
        storeCachedAnalysis(selectedPlaylistId, cache);

        // Persist preview session immediately upon successful categorization
        try {
          const session = await savePreviewSession({
            playlistId: selectedPlaylistId,
            playlistTitle: selectedPlaylist?.title || 'Playlist',
            videos,
            contentHash: currentSnapshot.contentHash,
            categories: data.categories,
            tokenEstimate:
              currentTierEstimate?.estimate || tokenEstimate || null,
            tier: data.tier,
            model: data.model,
          });
          setActivePreviewSession(session);
        } catch (storageErr) {
          console.error('Failed to persist preview session:', storageErr);
        }
      }

      router.push('/review');
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Analysis failed';
      setError(errorMessage);
    } finally {
      setAnalysisLoading(false);
    }
  };

  const handleConfirmCost = () => {
    setCostConfirmed(true);
    setCostConfirmationRequired(false);
    setError(null);
    handleStartAnalysis({ costConfirmedOverride: true });
  };

  const handleRestoreCachedAnalysis = () => {
    if (cachedAnalysis) {
      setCategories(cachedAnalysis.categories);
      router.push('/review');
    }
  };

  const handleRefreshAnalysis = () => {
    setCachedAnalysis(null);
  };

  if (analysisLoading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Analyzing Playlist
          </h1>
          <p className="text-gray-600">
            Categorizing videos using the{' '}
            {selectedTier === 'quality' ? 'High Quality' : 'Fast'} tier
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
              total={analysisProgress.total || 1}
              label="Analyzing videos..."
            />
            <p className="text-sm text-gray-500 text-center mt-4">
              This may take a moment. Please do not close this window.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          AI Video Categorization
        </h1>
        <p className="text-gray-600">
          Select a categorization tier to organize {videos.length} videos from
          your playlist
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

      {/* Existing Preview Session Available Banner */}
      {existingPreviewSession ? (
        <Card className="mb-6 border-blue-200 bg-blue-50">
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ClockIcon className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
                <div>
                  <h4 className="text-sm font-semibold text-blue-900">
                    Saved Sorting Preview Found
                  </h4>
                  <p className="text-sm text-blue-800 mt-0.5">
                    An unexecuted preview for this playlist (
                    {existingPreviewSession.videosCount} videos) was previously
                    created using the{' '}
                    {existingPreviewSession.tier === 'quality'
                      ? 'High Quality'
                      : existingPreviewSession.tier === 'fast'
                        ? 'Fast'
                        : 'unknown'}{' '}
                    tier. You can resume reviewing and organizing without
                    re-analyzing.
                  </p>
                </div>
              </div>
              <Button
                onClick={handleResumePreviewSession}
                className="bg-blue-600 hover:bg-blue-700 text-white shrink-0 w-full sm:w-auto"
              >
                Resume Preview
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Double Charge Prevention Confirmation */}
      {showDoubleChargeDialog ? (
        <Card className="mb-6 border-amber-300 bg-amber-50">
          <CardHeader>
            <CardTitle className="text-amber-900 flex items-center gap-2">
              <AlertCircleIcon className="h-5 w-5 text-amber-600" />
              Prevent Duplicate LLM Charges
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-amber-800 mb-4">
              A valid sorting preview for these exact videos is already saved in
              your browser (analyzed using the{' '}
              {existingPreviewSession?.tier === 'quality'
                ? 'High Quality'
                : existingPreviewSession?.tier === 'fast'
                  ? 'Fast'
                  : 'unknown'}{' '}
              tier). Re-running AI analysis will consume AI tokens and incur
              estimated charges of ${currentEstimatedCostUsd.toFixed(4)} for the{' '}
              {selectedTier === 'quality' ? 'High Quality' : 'Fast'} tier.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                onClick={handleResumePreviewSession}
                className="bg-blue-600 hover:bg-blue-700 text-white w-full sm:w-auto"
              >
                Resume Existing Preview (Free)
              </Button>
              <Button
                onClick={() => {
                  setReanalyzeConfirmed(true);
                  setShowDoubleChargeDialog(false);
                  handleStartAnalysis(true);
                }}
                variant="outline"
                className="border-amber-400 text-amber-900 hover:bg-amber-100 w-full sm:w-auto"
              >
                Re-Analyze Anyway
              </Button>
              <Button
                onClick={() => setShowDoubleChargeDialog(false)}
                variant="ghost"
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Tier Selection */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Categorization Tier</CardTitle>
        </CardHeader>
        <CardContent>
          {tierItems.length > 0 ? (
            <TierSelector
              tiers={tierItems}
              selectedTier={selectedTier}
              onSelectTier={(tier) => {
                setSelectedTier(tier);
                setError(null);
              }}
              disabled={analysisLoading}
            />
          ) : (
            <div className="py-4 text-center text-sm text-gray-500">
              Loading available categorization tiers...
            </div>
          )}
        </CardContent>
      </Card>

      {/* Cost Authorization */}
      <Card className="mb-6 border-gray-200">
        <CardContent className="p-4 sm:p-5">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              id="authorize-cost"
              checked={costAuthorized}
              onChange={(e) => {
                setCostAuthorized(e.target.checked);
                if (e.target.checked) setError(null);
              }}
              disabled={
                tierItems.length > 0
                  ? !isSelectedTierAvailable || analysisLoading
                  : analysisLoading
              }
              className="mt-1 h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 cursor-pointer disabled:cursor-not-allowed"
            />
            <div className="text-sm text-gray-800">
              <span className="font-medium text-gray-900">
                I authorize an estimated ${currentEstimatedCostUsd.toFixed(4)}{' '}
                for the {selectedTier === 'quality' ? 'High Quality' : 'Fast'}{' '}
                tier
              </span>
              <p className="text-xs text-gray-500 mt-0.5">
                Charges are incurred when AI preview generation starts.
                Subsequent execution on YouTube incurs{' '}
                <strong>zero LLM fees</strong>.
              </p>
            </div>
          </label>
        </CardContent>
      </Card>

      {/* Error Display */}
      {!!error && !costConfirmationRequired && (
        <Card className="mb-6 border-red-200 bg-red-50">
          <CardContent className="p-4">
            <div className="flex items-start gap-2">
              <AlertCircleIcon className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-red-900">
                  Analysis Error
                </p>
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
          onClick={() => handleStartAnalysis()}
          disabled={
            !selectedTier ||
            (tierItems.length > 0 && !isSelectedTierAvailable) ||
            !costAuthorized ||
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
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function ClockIcon({ className }: { className?: string }) {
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
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
