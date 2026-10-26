'use client';

// PlaylistCard component - Individual playlist display
// Requirements: 2.2, 2.3, 2.4

import * as React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import type { Playlist } from '@/lib/types';

export interface PlaylistCardProps {
  /** The playlist data to display */
  playlist: Playlist;
  /** Whether this playlist is currently selected */
  isSelected?: boolean;
  /** Whether an unexecuted preview session exists for this playlist */
  isReviewReady?: boolean;
  /** Callback when the playlist is clicked */
  onSelect?: (playlist: Playlist) => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Formats a date string to a human-readable relative time or date
 */
function formatLastUpdated(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return 'Today';
  } else if (diffDays === 1) {
    return 'Yesterday';
  } else if (diffDays < 7) {
    return `${diffDays} days ago`;
  } else if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
  } else if (diffDays < 365) {
    const months = Math.floor(diffDays / 30);
    return `${months} ${months === 1 ? 'month' : 'months'} ago`;
  } else {
    return date.toLocaleDateString();
  }
}

/**
 * PlaylistCard displays a single playlist with thumbnail, title, video count,
 * and last updated timestamp. Supports selection state and Watch Later highlighting.
 *
 * Requirements:
 * - 2.2: Display thumbnail, title, video count, last updated timestamp
 * - 2.3: Highlight "Watch Later" playlist with distinctive visual treatment
 * - 2.4: Visual confirmation when selected
 */
export function PlaylistCard({
  playlist,
  isSelected = false,
  isReviewReady = false,
  onSelect,
  className,
}: PlaylistCardProps) {
  const handleClick = () => {
    onSelect?.(playlist);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect?.(playlist);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      aria-pressed={isSelected}
      aria-label={`${playlist.title}${playlist.isWatchLater ? ' (Watch Later)' : ''}, ${playlist.videoCount} videos`}
      className={cn(
        // Base styles
        'group relative flex flex-col overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm transition-all duration-200',
        // Hover styles
        'hover:shadow-md hover:border-primary/50 cursor-pointer',
        // Focus styles
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        // Selected state (Requirement 2.4)
        isSelected && 'ring-2 ring-primary border-primary shadow-md',
        // Watch Later distinctive treatment (Requirement 2.3)
        playlist.isWatchLater &&
          !isSelected &&
          'border-amber-500/50 bg-amber-50/30 dark:bg-amber-950/20',
        playlist.isWatchLater &&
          isSelected &&
          'ring-amber-500 border-amber-500',
        className,
      )}
    >
      {/* Thumbnail Container */}
      <div className="relative aspect-video w-full overflow-hidden bg-muted">
        {playlist.thumbnailUrl ? (
          <Image
            src={playlist.thumbnailUrl}
            alt={`${playlist.title} thumbnail`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-muted">
            <PlaylistIcon className="h-12 w-12 text-muted-foreground" />
          </div>
        )}

        {/* Video count overlay */}
        <div className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-0.5 text-xs font-medium text-white">
          {playlist.videoCount} {playlist.videoCount === 1 ? 'video' : 'videos'}
        </div>

        {/* Watch Later badge (Requirement 2.3) */}
        {playlist.isWatchLater ? (
          <Badge
            variant="default"
            className="absolute left-2 top-2 bg-amber-500 text-white hover:bg-amber-500"
          >
            <ClockIcon className="mr-1 h-3 w-3" />
            Watch Later
          </Badge>
        ) : null}

        {/* Review Ready badge (Requirement 4.3) */}
        {isReviewReady ? (
          <Badge
            variant="default"
            data-testid="review-ready-badge"
            className={`absolute left-2 ${playlist.isWatchLater ? 'top-9' : 'top-2'} bg-blue-600 text-white hover:bg-blue-600 shadow-sm`}
          >
            <SparklesIcon className="mr-1 h-3 w-3" />
            Review Ready
          </Badge>
        ) : null}

        {/* Selection indicator (Requirement 2.4) */}
        {isSelected ? (
          <div className="absolute right-2 top-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <CheckIcon className="h-4 w-4" />
            </div>
          </div>
        ) : null}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-sm font-semibold leading-tight">
          {playlist.title}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Updated {formatLastUpdated(playlist.updatedAt)}
        </p>
      </div>
    </div>
  );
}

// Icon components
function PlaylistIcon({ className }: { className?: string }) {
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
      <line x1="8" x2="21" y1="6" y2="6" />
      <line x1="8" x2="21" y1="12" y2="12" />
      <line x1="8" x2="21" y1="18" y2="18" />
      <line x1="3" x2="3.01" y1="6" y2="6" />
      <line x1="3" x2="3.01" y1="12" y2="12" />
      <line x1="3" x2="3.01" y1="18" y2="18" />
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

function CheckIcon({ className }: { className?: string }) {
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
      <polyline points="20 6 9 17 4 12" />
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
    </svg>
  );
}
