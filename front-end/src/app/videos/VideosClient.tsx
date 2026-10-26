'use client';

// VideosClient component - Client-side logic for videos page
// Requirements: 2.5, 2.7, 2.8, 4.1, 11.1, 11.2

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/useAppStore';
import { VideoPreview } from '@/components/playlist/VideoPreview';
import { ProgressBar } from '@/components/progress/ProgressBar';
import { SnapshotDownload } from '@/components/backup/SnapshotDownload';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { extractVideoMetadataSimple } from '@/lib/youtube';
import { estimateTokens } from '@/lib/tokens';
import { createPlaylistSnapshot } from '@/lib/backup';
import type { TierEstimate, TierEstimatesResponse, Video } from '@/lib/types';

/**
 * VideosClient component
 *
 * Handles:
 * - Fetching videos from selected playlist
 * - Displaying progress during video retrieval
 * - Showing per-tier cost estimates after metadata extraction
 * - Creating and offering snapshot download
 * - Handling empty playlist state
 */
export function VideosClient() {
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Get state from store
  const selectedPlaylistId = useAppStore((state) => state.selectedPlaylistId);
  const playlists = useAppStore((state) => state.playlists);
  const videos = useAppStore((state) => state.videos);
  const videosProgress = useAppStore((state) => state.videosProgress);
  const tierEstimates = useAppStore((state) => state.tierEstimates);
  const selectedTier = useAppStore((state) => state.selectedTier);
  const tokenEstimate = useAppStore((state) => state.tokenEstimate);
  const currentSnapshot = useAppStore((state) => state.currentSnapshot);

  // Get actions from store
  const setVideos = useAppStore((state) => state.setVideos);
  const setVideosProgress = useAppStore((state) => state.setVideosProgress);
  const setTierEstimates = useAppStore((state) => state.setTierEstimates);
  const setTokenEstimate = useAppStore((state) => state.setTokenEstimate);
  const setSnapshot = useAppStore((state) => state.setSnapshot);

  const tierItems: TierEstimate[] = React.useMemo(() => {
    if (!tierEstimates) return [];
    if (Array.isArray(tierEstimates)) {
      return tierEstimates as unknown as TierEstimate[];
    }
    return tierEstimates.tiers ?? [];
  }, [tierEstimates]);

  // Get selected playlist
  const selectedPlaylist = React.useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) ?? null,
    [playlists, selectedPlaylistId],
  );

  // Redirect if no playlist selected
  React.useEffect(() => {
    if (!selectedPlaylistId) {
      router.push('/dashboard');
    }
  }, [selectedPlaylistId, router]);

  // Fetch videos when component mounts
  React.useEffect(() => {
    if (selectedPlaylistId && videos.length === 0 && !isLoading) {
      fetchVideos();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPlaylistId]);

  // Calculate cost estimate when videos are loaded
  React.useEffect(() => {
    if (videos.length > 0 && tierItems.length === 0 && !tokenEstimate) {
      calculateCostEstimate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videos]);

  // Create snapshot when videos are loaded
  React.useEffect(() => {
    if (videos.length > 0 && selectedPlaylist && !currentSnapshot) {
      createSnapshot();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videos, selectedPlaylist]);

  /**
   * Fetches videos from the selected playlist
   * Requirements: 2.5 - Fetch videos from selected playlist with progress tracking
   */
  const fetchVideos = async () => {
    if (!selectedPlaylistId) return;

    setIsLoading(true);
    setError(null);
    setVideosProgress(0, 0);

    try {
      const response = await fetch(
        `/api/playlists/${selectedPlaylistId}/videos`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || `Failed to fetch videos: ${response.statusText}`,
        );
      }

      const data = await response.json();
      const fetchedVideos: Video[] = data.videos || [];

      setVideos(fetchedVideos);
      setVideosProgress(fetchedVideos.length, fetchedVideos.length);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to fetch videos';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Calculates cost estimate across tiers by calling /api/analyze/estimate
   * Requirements: 4.1 - Display cost estimate after metadata extraction
   */
  const calculateCostEstimate = async () => {
    try {
      const videoMetadata = extractVideoMetadataSimple(videos);

      // Set client fallback immediately so tokenEstimate is always populated
      const fallbackEstimate = estimateTokens(videoMetadata);
      setTokenEstimate(fallbackEstimate);

      const response = await fetch('/api/analyze/estimate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ videos: videoMetadata }),
      });

      if (!response.ok) {
        return;
      }

      const data = (await response.json()) as TierEstimatesResponse;
      if (data && Array.isArray(data.tiers)) {
        setTierEstimates(data);
        const resolvedEstimate =
          data.tiers.find((t) => t.tier === selectedTier)?.estimate ||
          data.tiers.find((t) => t.tier === data.defaultTier)?.estimate;
        if (resolvedEstimate) {
          setTokenEstimate(resolvedEstimate);
        }
      }
    } catch (err) {
      console.error('Failed to calculate cost estimate:', err);
    }
  };

  /**
   * Creates a playlist snapshot for backup
   * Requirements: 11.1 - Create playlist snapshot
   */
  const createSnapshot = () => {
    if (!selectedPlaylist || videos.length === 0) return;

    try {
      const snapshot = createPlaylistSnapshot(selectedPlaylist, videos);
      setSnapshot(snapshot);
    } catch (err) {
      console.error('Failed to create snapshot:', err);
    }
  };

  /**
   * Handles continuing to the next step (analysis)
   */
  const handleContinue = () => {
    router.push('/analyze');
  };

  /**
   * Handles retry after error
   */
  const handleRetry = () => {
    setError(null);
    fetchVideos();
  };

  // Show loading state
  if (isLoading && videos.length === 0) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {selectedPlaylist?.title || 'Loading Playlist...'}
          </h1>
          <p className="text-gray-600">Fetching videos from your playlist</p>
        </div>

        <Card>
          <CardContent className="p-6">
            <ProgressBar
              value={
                videosProgress.total > 0
                  ? (videosProgress.current / videosProgress.total) * 100
                  : 0
              }
              current={videosProgress.current}
              total={videosProgress.total || 1}
              label="Fetching videos..."
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {selectedPlaylist?.title || 'Playlist'}
          </h1>
        </div>

        <Card className="border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="text-red-900 flex items-center gap-2">
              <AlertCircleIcon className="h-5 w-5" />
              Error Loading Videos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-red-800 mb-4">{error}</p>
            <div className="flex gap-3">
              <Button onClick={handleRetry} variant="default">
                Retry
              </Button>
              <Button
                onClick={() => router.push('/dashboard')}
                variant="outline"
              >
                Back to Dashboard
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show empty state
  if (videos.length === 0 && !isLoading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {selectedPlaylist?.title || 'Playlist'}
          </h1>
        </div>

        <Card>
          <CardContent className="p-12 text-center">
            <div className="flex flex-col items-center gap-4">
              <EmptyPlaylistIcon className="h-16 w-16 text-gray-400" />
              <div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  This playlist is empty
                </h3>
                <p className="text-gray-600 mb-6">
                  There are no videos in this playlist to organize.
                </p>
              </div>
              <Button
                onClick={() => router.push('/dashboard')}
                variant="default"
              >
                Select Different Playlist
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show videos with cost estimate
  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          {selectedPlaylist?.title || 'Playlist Videos'}
        </h1>
        <p className="text-gray-600">
          {videos.length} {videos.length === 1 ? 'video' : 'videos'} ready for
          analysis
        </p>
      </div>

      {/* Cost Estimate Card */}
      {tierItems.length > 0 ? (
        <Card className="mb-6 border-amber-200 bg-amber-50">
          <CardHeader>
            <CardTitle className="text-amber-900 flex items-center gap-2">
              <SparklesIcon className="h-5 w-5" />
              Categorization Cost Estimate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {tierItems.map((item) => (
                  <div
                    key={item.tier}
                    className="p-3.5 rounded-lg bg-white/90 border border-amber-200/80 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold text-amber-950 text-sm">
                        {item.label} Tier
                      </span>
                      {!item.available && (
                        <span className="text-xs bg-gray-200 text-gray-700 px-1.5 py-0.5 rounded font-medium">
                          Unavailable
                        </span>
                      )}
                    </div>
                    {item.estimate ? (
                      <div className="mt-1">
                        <span className="text-xl font-bold text-amber-900">
                          ${item.estimate.estimatedCostUsd.toFixed(4)}
                        </span>
                        <span className="text-xs text-amber-700 ml-1.5">
                          (~{item.estimate.totalTokens.toLocaleString()} tokens)
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-amber-600 mt-1">
                        No credentials configured
                      </span>
                    )}
                  </div>
                ))}
              </div>
              <div className="text-sm text-amber-800">
                <p className="text-xs text-amber-800 bg-amber-100/70 p-2.5 rounded border border-amber-200">
                  <strong>Billing note:</strong> LLM charges are incurred
                  exclusively during preview generation (the analysis phase).
                  Subsequent execution on YouTube consumes your YouTube API
                  quota and incurs <strong>zero LLM fees</strong>.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : !!tokenEstimate ? (
        <Card className="mb-6 border-amber-200 bg-amber-50">
          <CardHeader>
            <CardTitle className="text-amber-900 flex items-center gap-2">
              <SparklesIcon className="h-5 w-5" />
              Cost Estimate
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
                <p className="mt-2 text-xs text-amber-800 bg-amber-100/70 p-2 rounded border border-amber-200">
                  <strong>Billing note:</strong> LLM charges are incurred
                  exclusively during preview generation (the analysis phase).
                  Subsequent execution on YouTube consumes your YouTube API
                  quota and incurs <strong>zero LLM fees</strong>.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Backup Section */}
      {!!currentSnapshot && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DownloadIcon className="h-5 w-5" />
              Backup Your Playlist
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-600 mb-4">
              Download a backup of your playlist before making changes. This
              allows you to restore your playlist if needed.
            </p>
            <SnapshotDownload
              snapshot={currentSnapshot}
              variant="default"
              onDownloadComplete={() => {}}
              onDownloadError={(err) => {
                console.error('Download error:', err);
              }}
            />
          </CardContent>
        </Card>
      )}

      {/* Video Preview Grid */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Videos</CardTitle>
        </CardHeader>
        <CardContent>
          <VideoPreview videos={videos} />
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex justify-between items-center">
        <Button onClick={() => router.push('/dashboard')} variant="outline">
          Back
        </Button>
        <Button onClick={handleContinue} variant="default" size="lg">
          Continue to Analysis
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
      <line x1="12" x2="12" y1="8" y2="12" />
      <line x1="12" x2="12.01" y1="16" y2="16" />
    </svg>
  );
}

function EmptyPlaylistIcon({ className }: { className?: string }) {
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
      <path d="M21 15V6" />
      <path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
      <path d="M12 12H3" />
      <path d="M16 6H3" />
      <path d="M12 18H3" />
    </svg>
  );
}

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

function DownloadIcon({ className }: { className?: string }) {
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
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="15" y2="3" />
    </svg>
  );
}
