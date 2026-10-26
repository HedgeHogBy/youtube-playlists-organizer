'use client';

// PlaylistGrid component - Grid layout for playlists
// Requirements: 2.2, 2.3, 2.4

import * as React from 'react';
import { cn } from '@/lib/utils';
import { PlaylistCard } from './PlaylistCard';
import { Skeleton } from '@/components/ui/Skeleton';
import type { Playlist } from '@/lib/types';

export interface PlaylistGridProps {
  /** Array of playlists to display */
  playlists: Playlist[];
  /** ID of the currently selected playlist */
  selectedPlaylistId?: string | null;
  /** IDs of playlists that have unexecuted preview sessions */
  reviewReadyPlaylistIds?: string[] | Set<string>;
  /** Callback when a playlist is selected */
  onSelectPlaylist?: (playlist: Playlist) => void;
  /** Whether the playlists are loading */
  isLoading?: boolean;
  /** Number of skeleton items to show when loading */
  skeletonCount?: number;
  /** Additional CSS classes */
  className?: string;
}

/**
 * PlaylistGrid displays playlists in a responsive grid layout.
 * Supports loading states, selection, and Watch Later highlighting.
 *
 * Requirements:
 * - 2.2: Display playlists in responsive grid with thumbnail, title, video count, last updated
 * - 2.3: Highlight "Watch Later" playlist with distinctive visual treatment
 * - 2.4: Visual confirmation when playlist is selected
 */
export function PlaylistGrid({
  playlists,
  selectedPlaylistId,
  reviewReadyPlaylistIds,
  onSelectPlaylist,
  isLoading = false,
  skeletonCount = 6,
  className,
}: PlaylistGridProps) {
  // Sort playlists to show Watch Later first (Requirement 2.3)
  const sortedPlaylists = React.useMemo(() => {
    return [...playlists].sort((a, b) => {
      // Watch Later always comes first
      if (a.isWatchLater && !b.isWatchLater) return -1;
      if (!a.isWatchLater && b.isWatchLater) return 1;
      // Then sort by last updated (most recent first)
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [playlists]);

  const isPlaylistReviewReady = React.useCallback(
    (id: string) => {
      if (!reviewReadyPlaylistIds) return false;
      if (reviewReadyPlaylistIds instanceof Set) {
        return reviewReadyPlaylistIds.has(id);
      }
      return reviewReadyPlaylistIds.includes(id);
    },
    [reviewReadyPlaylistIds],
  );

  if (isLoading) {
    return (
      <div
        className={cn(
          'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
          className,
        )}
        role="status"
        aria-label="Loading playlists"
      >
        {Array.from(
          { length: skeletonCount },
          (_, i) => `skeleton-item-${i}`,
        ).map((id) => (
          <PlaylistCardSkeleton key={id} />
        ))}
      </div>
    );
  }

  if (playlists.length === 0) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center',
          className,
        )}
      >
        <EmptyPlaylistIcon className="h-12 w-12 text-muted-foreground" />
        <h3 className="mt-4 text-lg font-semibold">No playlists found</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          You don&apos;t have any playlists yet. Create one on YouTube to get
          started.
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
        className,
      )}
      role="listbox"
      aria-label="Your playlists"
    >
      {sortedPlaylists.map((playlist) => (
        <PlaylistCard
          key={playlist.id}
          playlist={playlist}
          isSelected={selectedPlaylistId === playlist.id}
          isReviewReady={isPlaylistReviewReady(playlist.id)}
          onSelect={onSelectPlaylist}
        />
      ))}
    </div>
  );
}

/**
 * Skeleton component for loading state
 */
function PlaylistCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-lg border bg-card shadow-sm">
      {/* Thumbnail skeleton */}
      <Skeleton className="aspect-video w-full" />
      {/* Content skeleton */}
      <div className="p-4">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="mt-2 h-3 w-1/2" />
      </div>
    </div>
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
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M7 7h.01" />
      <path d="M7 12h.01" />
      <path d="M7 17h.01" />
      <path d="M12 7h5" />
      <path d="M12 12h5" />
      <path d="M12 17h5" />
    </svg>
  );
}
