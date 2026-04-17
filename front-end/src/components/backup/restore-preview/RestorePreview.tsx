'use client';

// RestorePreview component - Preview videos to restore
// Requirements: 11.8 - Validate JSON structure and display preview of videos to be restored

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ScrollArea } from '@/components/ui/ScrollArea';
import type { PlaylistSnapshot } from '@/lib/types';
import type { RestorePreviewProps } from './types';
import { getValidationStatus, formatDate } from './utils';
import { VideoPreviewItem } from './VideoPreviewItem';
import { ValidationStatusDisplay } from './ValidationStatusDisplay';
import { EmptyIcon, RestoreIcon, LoadingSpinner } from './icons';

/**
 * RestorePreview displays a preview of videos to be restored from a snapshot.
 * Shows validation status, warnings, and allows the user to confirm or cancel.
 *
 * Requirements:
 * - 11.8: Validate JSON structure and display preview of videos to be restored before execution
 */
export function RestorePreview({
  snapshot,
  onConfirm,
  onCancel,
  isRestoring = false,
  maxHeight = 400,
  className,
}: RestorePreviewProps) {
  const validationStatus = React.useMemo(
    () => getValidationStatus(snapshot),
    [snapshot],
  );

  const handleConfirm = React.useCallback(() => {
    if (snapshot && validationStatus.isValid) {
      onConfirm?.(snapshot);
    }
  }, [snapshot, validationStatus.isValid, onConfirm]);

  // Empty state
  if (!snapshot) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center rounded-lg border border-dashed p-8 text-center',
          className,
        )}
      >
        <EmptyIcon className="h-12 w-12 text-muted-foreground" />
        <h3 className="mt-4 text-lg font-semibold">No snapshot loaded</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Import a backup file to preview videos for restoration.
        </p>
      </div>
    );
  }

  const videoCount = snapshot.videos.length;

  return (
    <div
      className={cn(
        'flex flex-col gap-4 rounded-lg border bg-card p-4',
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h3
            className="truncate text-lg font-semibold"
            title={snapshot.playlistTitle}
          >
            {snapshot.playlistTitle}
          </h3>
          <p className="text-sm text-muted-foreground">
            Created {formatDate(snapshot.createdAt)}
          </p>
        </div>
        <Badge variant={validationStatus.isValid ? 'default' : 'destructive'}>
          {videoCount} {videoCount === 1 ? 'video' : 'videos'}
        </Badge>
      </div>

      {/* Validation Status */}
      <ValidationStatusDisplay status={validationStatus} />

      {/* Video List */}
      {videoCount > 0 && (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-medium text-muted-foreground">
            Videos to restore
          </h4>
          <ScrollArea
            className="rounded-md border"
            style={{ height: Math.min(maxHeight, videoCount * 76 + 16) }}
          >
            <div className="flex flex-col gap-2 p-2">
              {snapshot.videos.map((video) => (
                <VideoPreviewItem
                  key={video.videoId}
                  videoId={video.videoId}
                  title={video.title}
                  position={video.position}
                  metadata={video.metadata}
                />
              ))}
            </div>
          </ScrollArea>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 border-t pt-4">
        <Button variant="outline" onClick={onCancel} disabled={isRestoring}>
          Cancel
        </Button>
        <Button
          onClick={handleConfirm}
          disabled={!validationStatus.isValid || isRestoring}
          className="gap-2"
        >
          {isRestoring ? (
            <>
              <LoadingSpinner className="h-4 w-4" />
              Restoring...
            </>
          ) : (
            <>
              <RestoreIcon className="h-4 w-4" />
              Restore {videoCount} {videoCount === 1 ? 'video' : 'videos'}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

/**
 * Hook to use restore preview functionality programmatically
 */
export function useRestorePreview() {
  const [snapshot, setSnapshot] = React.useState<PlaylistSnapshot | null>(null);
  const [isRestoring, setIsRestoring] = React.useState(false);

  const validationStatus = React.useMemo(
    () => getValidationStatus(snapshot),
    [snapshot],
  );

  const loadSnapshot = React.useCallback((newSnapshot: PlaylistSnapshot) => {
    setSnapshot(newSnapshot);
  }, []);

  const clearSnapshot = React.useCallback(() => {
    setSnapshot(null);
  }, []);

  const startRestore = React.useCallback(() => {
    setIsRestoring(true);
  }, []);

  const finishRestore = React.useCallback(() => {
    setIsRestoring(false);
  }, []);

  return {
    snapshot,
    validationStatus,
    isRestoring,
    loadSnapshot,
    clearSnapshot,
    startRestore,
    finishRestore,
    canRestore: validationStatus.isValid && !isRestoring,
  };
}
