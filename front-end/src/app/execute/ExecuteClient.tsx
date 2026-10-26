'use client';

// Execute Client - Handles playlist creation and video organization
// Requirements: 7.1, 7.2, 7.3, 7.5, 7.6, 8.1, 8.2, 8.3, 11.3, 11.6

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Loader2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ExternalLink,
  Play,
  RotateCcw,
  Download,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Progress } from '@/components/ui/Progress';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import type { ExecutionResult } from '@/lib/types';
import {
  completePreviewSession,
  updatePreviewSessionStatus,
} from '@/lib/preview-session';

interface PlaylistConflict {
  categoryId: string;
  categoryName: string;
  existingPlaylistId: string;
}

export function ExecuteClient() {
  const router = useRouter();

  // Store state
  const categories = useAppStore((state) => state.categories);
  const executionStatus = useAppStore((state) => state.executionStatus);
  const executionResult = useAppStore((state) => state.executionResult);
  const executionState = useAppStore((state) => state.executionState);
  const executionProgress = useAppStore((state) => state.executionProgress);
  const currentSnapshot = useAppStore((state) => state.currentSnapshot);
  const selectedPlaylistId = useAppStore((state) => state.selectedPlaylistId);
  const backupConfirmed = useAppStore((state) => state.backupConfirmed);

  // Store actions
  const setExecutionStatus = useAppStore((state) => state.setExecutionStatus);
  const setExecutionResult = useAppStore((state) => state.setExecutionResult);
  const setExecutionState = useAppStore((state) => state.setExecutionState);
  const setExecutionProgress = useAppStore(
    (state) => state.setExecutionProgress,
  );
  const confirmBackup = useAppStore((state) => state.confirmBackup);
  const clearActivePreviewSession = useAppStore(
    (state) => state.clearActivePreviewSession,
  );

  // Local state
  const [isExecuting, setIsExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<PlaylistConflict[]>([]);
  const [showConflictDialog, setShowConflictDialog] = useState(false);
  const [conflictResolutions, setConflictResolutions] = useState<
    Record<string, string>
  >({});
  const [showBackupDialog, setShowBackupDialog] = useState(false);
  const [removeFromSource, setRemoveFromSource] = useState(false);
  const [estimatedTime, setEstimatedTime] = useState<number | null>(null);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [canResume, setCanResume] = useState(false);

  // Check if execution can be resumed
  useEffect(() => {
    if (
      executionState &&
      (executionState.status === 'paused' ||
        executionState.status === 'in_progress')
    ) {
      setCanResume(true);
    }
  }, [executionState]);

  // Redirect if no categories
  useEffect(() => {
    if (categories.length === 0 && executionStatus === 'idle') {
      router.push('/review');
    }
  }, [categories, executionStatus, router]);

  // Calculate estimated time
  useEffect(() => {
    if (isExecuting && startTime) {
      const elapsed = Date.now() - startTime;
      const progress = executionProgress.current / executionProgress.total;

      if (progress > 0.1) {
        const totalEstimated = elapsed / progress;
        const remaining = totalEstimated - elapsed;
        setEstimatedTime(Math.ceil(remaining / 1000));
      }
    }
  }, [isExecuting, startTime, executionProgress]);

  // Check for playlist name conflicts
  const checkConflicts = useCallback(async () => {
    try {
      const response = await fetch('/api/playlists');
      if (!response.ok) throw new Error('Failed to fetch playlists');

      const data = await response.json();
      const existingPlaylists = data.playlists;

      const foundConflicts: PlaylistConflict[] = [];

      categories.forEach((category) => {
        const existing = existingPlaylists.find(
          (p: { title: string; id: string }) =>
            p.title.toLowerCase() === category.name.toLowerCase(),
        );

        if (existing && !category.matchingPlaylistId) {
          foundConflicts.push({
            categoryId: category.id,
            categoryName: category.name,
            existingPlaylistId: existing.id,
          });
        }
      });

      if (foundConflicts.length > 0) {
        setConflicts(foundConflicts);
        // Initialize resolutions with original names
        const resolutions: Record<string, string> = {};
        foundConflicts.forEach((conflict) => {
          resolutions[conflict.categoryId] = conflict.categoryName;
        });
        setConflictResolutions(resolutions);
        setShowConflictDialog(true);
        return false;
      }

      return true;
    } catch (err) {
      console.error('Error checking conflicts:', err);
      setError('Failed to check for playlist name conflicts');
      return false;
    }
  }, [categories]);

  // Execute categorization
  const executeCategorization = useCallback(async () => {
    setIsExecuting(true);
    setError(null);
    setStartTime(Date.now());
    setExecutionStatus('running');

    const playlistIdToTrack =
      currentSnapshot?.playlistId || selectedPlaylistId;
    if (playlistIdToTrack) {
      updatePreviewSessionStatus(playlistIdToTrack, 'in_execution').catch((e) =>
        console.error('Failed to mark preview session in_execution:', e),
      );
    }

    try {
      // Apply conflict resolutions to categories
      const resolvedCategories = categories.map((cat) => {
        if (conflictResolutions[cat.id]) {
          return { ...cat, name: conflictResolutions[cat.id] };
        }
        return cat;
      });

      // Calculate total operations
      const totalOps =
        resolvedCategories.length +
        resolvedCategories.reduce((sum, cat) => sum + cat.videoIds.length, 0);

      setExecutionProgress(0, totalOps, 'Starting execution...');

      const result: ExecutionResult = {
        createdPlaylists: [],
        failedOperations: [],
        removedFromSource: 0,
      };

      let currentOp = 0;

      // Create playlists and add videos
      for (const category of resolvedCategories) {
        try {
          // Create or use existing playlist
          let playlistId: string = category.matchingPlaylistId || '';

          if (!playlistId) {
            setExecutionProgress(
              currentOp,
              totalOps,
              `Creating playlist: ${category.name}`,
            );

            const createResponse = await fetch('/api/playlists', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                title: category.name,
                description: `Auto-organized playlist created by YouTube Playlist Organizer`,
                privacyStatus: 'private',
              }),
            });

            if (!createResponse.ok) {
              const errorData = await createResponse.json();
              throw new Error(errorData.message || 'Failed to create playlist');
            }

            const createData = await createResponse.json();
            playlistId = createData.playlist.id;
          }

          currentOp++;

          // Add videos to playlist
          if (category.videoIds.length > 0) {
            setExecutionProgress(
              currentOp,
              totalOps,
              `Adding ${category.videoIds.length} videos to ${category.name}`,
            );

            const addResponse = await fetch(
              `/api/playlists/${playlistId}/videos`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ videoIds: category.videoIds }),
              },
            );

            if (!addResponse.ok) {
              const errorData = await addResponse.json();
              throw new Error(errorData.message || 'Failed to add videos');
            }

            const addData = await addResponse.json();

            // Track failed video additions
            if (addData.failureCount > 0) {
              addData.results.forEach(
                (r: { videoId: string; error?: { message: string } }) => {
                  if (r.error) {
                    result.failedOperations.push({
                      operation: `Add video ${r.videoId} to ${category.name}`,
                      error: r.error.message,
                      retryable: true,
                    });
                  }
                },
              );
            }

            currentOp += category.videoIds.length;

            result.createdPlaylists.push({
              categoryName: category.name,
              playlistId: playlistId,
              playlistUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
              videosAdded: addData.successCount,
            });
          }
        } catch (err) {
          console.error(`Error processing category ${category.name}:`, err);
          const errorMessage =
            err instanceof Error ? err.message : 'Unknown error';
          result.failedOperations.push({
            operation: `Create/populate playlist: ${category.name}`,
            error: errorMessage,
            retryable: true,
          });
          currentOp += 1 + category.videoIds.length;
        }
      }

      // Handle source removal if requested
      if (removeFromSource && backupConfirmed && currentSnapshot) {
        setExecutionProgress(
          currentOp,
          totalOps,
          'Removing videos from source playlist...',
        );

        try {
          // Extract playlist item IDs from snapshot
          const playlistItemIds = currentSnapshot.videos.map(
            (v) => v.playlistItemId,
          );

          if (playlistItemIds.length > 0) {
            const removeResponse = await fetch('/api/playlists/batch-remove', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ playlistItemIds }),
            });

            if (!removeResponse.ok) {
              const errorData = await removeResponse.json();
              throw new Error(
                errorData.message || 'Failed to remove videos from source',
              );
            }

            const removeData = await removeResponse.json();
            result.removedFromSource = removeData.successCount || 0;

            // Track failed removals
            if (removeData.failureCount > 0) {
              removeData.results.forEach(
                (r: {
                  playlistItemId: string;
                  error?: { message: string };
                }) => {
                  if (r.error) {
                    result.failedOperations.push({
                      operation: `Remove video from source playlist`,
                      error: r.error.message,
                      retryable: true,
                    });
                  }
                },
              );
            }
          }
        } catch (err) {
          console.error('Error removing videos from source:', err);
          const errorMessage =
            err instanceof Error ? err.message : 'Unknown error';
          result.failedOperations.push({
            operation: 'Remove videos from source playlist',
            error: errorMessage,
            retryable: true,
          });
        }
      }

      // Mark completed and clean up preview session
      const playlistIdToClean =
        currentSnapshot?.playlistId || selectedPlaylistId;
      if (playlistIdToClean) {
        await completePreviewSession(playlistIdToClean).catch((e) =>
          console.error('Failed to complete preview session:', e),
        );
      }
      clearActivePreviewSession?.();

      setExecutionProgress(totalOps, totalOps, 'Execution complete');
      setExecutionResult(result);
      setExecutionStatus('completed');
      setIsExecuting(false);
    } catch (err) {
      console.error('Execution error:', err);
      const errorMessage =
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred during execution';
      setError(errorMessage);
      setExecutionStatus('error');
      setIsExecuting(false);
    }
  }, [
    categories,
    conflictResolutions,
    removeFromSource,
    backupConfirmed,
    currentSnapshot,
    selectedPlaylistId,
    setExecutionStatus,
    setExecutionResult,
    setExecutionProgress,
    clearActivePreviewSession,
  ]);

  // Resume execution
  const resumeExecution = useCallback(async () => {
    if (!executionState) return;

    setIsExecuting(true);
    setError(null);
    setStartTime(Date.now());
    setExecutionStatus('running');

    const playlistIdToTrack =
      currentSnapshot?.playlistId || selectedPlaylistId;
    if (playlistIdToTrack) {
      updatePreviewSessionStatus(playlistIdToTrack, 'in_execution').catch((e) =>
        console.error('Failed to mark preview session in_execution:', e),
      );
    }

    try {
      const response = await fetch('/api/execution/resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          executionState,
          categories,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to resume execution');
      }

      const data = await response.json();

      if (data.success) {
        const playlistIdToClean =
          currentSnapshot?.playlistId || selectedPlaylistId;
        if (playlistIdToClean) {
          await completePreviewSession(playlistIdToClean).catch((e) =>
            console.error('Failed to complete preview session:', e),
          );
        }
        clearActivePreviewSession?.();
      }

      setExecutionResult(data.result);
      setExecutionState(data.state);
      setExecutionStatus(data.success ? 'completed' : 'error');
      setIsExecuting(false);
    } catch (err) {
      console.error('Resume error:', err);
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to resume execution';
      setError(errorMessage);
      setExecutionStatus('error');
      setIsExecuting(false);
    }
  }, [
    executionState,
    categories,
    currentSnapshot,
    selectedPlaylistId,
    setExecutionStatus,
    setExecutionResult,
    setExecutionState,
    clearActivePreviewSession,
  ]);

  // Start execution flow
  const handleStartExecution = useCallback(async () => {
    // Check for conflicts first
    const noConflicts = await checkConflicts();

    if (noConflicts) {
      // Check backup confirmation if removal is requested
      if (removeFromSource && !backupConfirmed) {
        setShowBackupDialog(true);
      } else {
        await executeCategorization();
      }
    }
  }, [
    checkConflicts,
    removeFromSource,
    backupConfirmed,
    executeCategorization,
  ]);

  // Retry failed operations
  const retryFailedOperations = useCallback(async () => {
    if (!executionResult) return;

    const retryableOps = executionResult.failedOperations.filter(
      (op) => op.retryable,
    );

    if (retryableOps.length === 0) return;

    // For now, just restart execution
    // In a full implementation, we'd retry only the failed operations
    await executeCategorization();
  }, [executionResult, executeCategorization]);

  // Format time remaining
  const formatTime = (seconds: number): string => {
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}m ${secs}s`;
  };

  // Calculate progress percentage
  const progressPercentage =
    executionProgress.total > 0
      ? Math.round((executionProgress.current / executionProgress.total) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 md:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Execute Categorization
          </h1>
          <p className="mt-2 text-gray-600">
            Create playlists and organize your videos
          </p>
        </div>

        {/* Resume Option */}
        {canResume && executionStatus === 'idle' ? (
          <Card className="border-blue-200 bg-blue-50">
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <AlertCircle className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900">
                    Resume Previous Execution
                  </h3>
                  <p className="mt-1 text-sm text-gray-600">
                    A previous execution was interrupted. You can resume from
                    where it left off.
                  </p>
                  <Button
                    onClick={resumeExecution}
                    disabled={isExecuting}
                    className="mt-4"
                  >
                    <Play className="w-4 h-4 mr-2" />
                    Resume Execution
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Execution Progress */}
        {isExecuting || executionStatus === 'running' ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                Executing Categorization
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex justify-between text-sm text-gray-600 mb-2">
                  <span>{executionProgress.currentOperation}</span>
                  <span>{progressPercentage}%</span>
                </div>
                <Progress value={progressPercentage} className="h-2" />
                <div className="flex justify-between text-xs text-gray-500 mt-2">
                  <span>
                    {executionProgress.current} of {executionProgress.total}{' '}
                    operations
                  </span>
                  {estimatedTime !== null && (
                    <span>Est. {formatTime(estimatedTime)} remaining</span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Error Display */}
        {error ? (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <XCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900">
                    Execution Error
                  </h3>
                  <p className="mt-1 text-sm text-gray-700">{error}</p>
                  <Button
                    onClick={() => setError(null)}
                    variant="outline"
                    size="sm"
                    className="mt-4"
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Success Summary */}
        {executionStatus === 'completed' && executionResult ? (
          <Card className="border-green-200 bg-green-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-green-900">
                <CheckCircle2 className="w-6 h-6 text-green-600" />
                Categorization Complete
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Created Playlists */}
              <div>
                <h3 className="font-semibold text-gray-900 mb-3">
                  Created Playlists ({executionResult.createdPlaylists.length})
                </h3>
                <div className="space-y-2">
                  {executionResult.createdPlaylists.map((playlist) => (
                    <div
                      key={playlist.playlistId}
                      className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200"
                    >
                      <div>
                        <p className="font-medium text-gray-900">
                          {playlist.categoryName}
                        </p>
                        <p className="text-sm text-gray-600">
                          {playlist.videosAdded} video
                          {playlist.videosAdded !== 1 ? 's' : ''} added
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          window.open(playlist.playlistUrl, '_blank')
                        }
                      >
                        <ExternalLink className="w-4 h-4 mr-2" />
                        Open
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Source Removal Summary */}
              {removeFromSource && executionResult.removedFromSource > 0 ? (
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-gray-900">
                    <span className="font-medium">Removed from source:</span>{' '}
                    {executionResult.removedFromSource} video
                    {executionResult.removedFromSource !== 1 ? 's' : ''}
                  </p>
                </div>
              ) : null}

              {/* Failed Operations */}
              {executionResult.failedOperations.length > 0 && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">
                    Failed Operations ({executionResult.failedOperations.length}
                    )
                  </h3>
                  <div className="space-y-2">
                    {executionResult.failedOperations.map((op) => (
                      <div
                        key={`${op.operation}-${op.error}`}
                        className="p-3 bg-red-50 rounded-lg border border-red-200"
                      >
                        <p className="font-medium text-gray-900">
                          {op.operation}
                        </p>
                        <p className="text-sm text-red-700 mt-1">{op.error}</p>
                        {op.retryable ? (
                          <span className="inline-block mt-2 text-xs text-red-600">
                            Retryable
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                  <Button
                    onClick={retryFailedOperations}
                    variant="outline"
                    size="sm"
                    className="mt-4"
                  >
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Retry Failed Operations
                  </Button>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t">
                <Button onClick={() => router.push('/dashboard')}>
                  Return to Dashboard
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setExecutionStatus('idle');
                    setExecutionResult(null);
                    router.push('/review');
                  }}
                >
                  Start New Organization
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Start Execution */}
        {executionStatus === 'idle' && !canResume && (
          <Card>
            <CardHeader>
              <CardTitle>Ready to Execute</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <p className="text-gray-700">
                  {categories.length} playlist
                  {categories.length !== 1 ? 's' : ''} will be created with{' '}
                  {categories.reduce(
                    (sum, cat) => sum + cat.videoIds.length,
                    0,
                  )}{' '}
                  total videos.
                </p>
              </div>

              {/* Source Removal Option */}
              {currentSnapshot ? (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      id="removeFromSource"
                      checked={removeFromSource}
                      onChange={(e) => setRemoveFromSource(e.target.checked)}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <label
                        htmlFor="removeFromSource"
                        className="font-medium text-gray-900 cursor-pointer"
                      >
                        Remove videos from source playlist
                      </label>
                      <p className="text-sm text-gray-600 mt-1">
                        After organizing, remove videos from the original
                        playlist. A backup is required.
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="flex gap-3">
                <Button
                  onClick={handleStartExecution}
                  disabled={isExecuting}
                  size="lg"
                >
                  {isExecuting ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Executing...
                    </>
                  ) : (
                    <>
                      <Play className="w-5 h-5 mr-2" />
                      Start Execution
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push('/review')}
                  disabled={isExecuting}
                >
                  Back to Review
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Conflict Resolution Dialog */}
        <Dialog open={showConflictDialog} onOpenChange={setShowConflictDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Playlist Name Conflicts</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <p className="text-sm text-gray-600">
                The following playlist names already exist. Please rename them
                or they will be merged with existing playlists.
              </p>
              {conflicts.map((conflict) => (
                <div key={conflict.categoryId} className="space-y-2">
                  <Label htmlFor={`conflict-${conflict.categoryId}`}>
                    {conflict.categoryName}
                  </Label>
                  <Input
                    id={`conflict-${conflict.categoryId}`}
                    value={conflictResolutions[conflict.categoryId] || ''}
                    onChange={(e) =>
                      setConflictResolutions({
                        ...conflictResolutions,
                        [conflict.categoryId]: e.target.value,
                      })
                    }
                    placeholder="Enter new playlist name"
                  />
                </div>
              ))}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowConflictDialog(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  setShowConflictDialog(false);
                  if (removeFromSource && !backupConfirmed) {
                    setShowBackupDialog(true);
                  } else {
                    executeCategorization();
                  }
                }}
              >
                Continue
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Backup Confirmation Dialog */}
        <Dialog open={showBackupDialog} onOpenChange={setShowBackupDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Backup Confirmation Required</DialogTitle>
            </DialogHeader>
            <div className="py-4">
              <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-gray-900 font-medium">
                    You are about to remove videos from the source playlist
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    Please confirm that you have downloaded a backup of your
                    playlist before proceeding. This action cannot be undone.
                  </p>
                </div>
              </div>
              {currentSnapshot ? (
                <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-700">
                    <strong>Snapshot available:</strong>{' '}
                    {currentSnapshot.playlistTitle}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Created:{' '}
                    {new Date(currentSnapshot.createdAt).toLocaleString()}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={() => {
                      const blob = new Blob(
                        [JSON.stringify(currentSnapshot, null, 2)],
                        {
                          type: 'application/json',
                        },
                      );
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `playlist-backup-${Date.now()}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download Backup
                  </Button>
                </div>
              ) : null}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowBackupDialog(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  confirmBackup();
                  setShowBackupDialog(false);
                  executeCategorization();
                }}
              >
                I Have a Backup, Continue
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
