'use client';

// VideoPreview component - Video preview grid with virtual scrolling
// Requirements: 2.7, 2.10

import * as React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { VirtualGrid } from '@/components/ui/VirtualList';
import { Skeleton } from '@/components/ui/Skeleton';
import type { Video } from '@/lib/types';
import { useResizeObserver } from '@/lib/hooks/useResizeObserver';

export interface VideoPreviewProps {
  /** Array of videos to display */
  videos: Video[];
  /** Height of the container in pixels */
  containerHeight?: number;
  /** Number of columns in the grid (responsive by default) */
  columns?: number;
  /** Whether the videos are loading */
  isLoading?: boolean;
  /** Number of skeleton items to show when loading */
  skeletonCount?: number;
  /** Callback when a video is clicked */
  onVideoClick?: (video: Video) => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Formats ISO 8601 duration to human-readable format (e.g., "1:23:45" or "12:34")
 */
function formatDuration(isoDuration: string): string {
  // Parse ISO 8601 duration format (PT1H23M45S)
  const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return '0:00';

  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  const seconds = parseInt(match[3] || '0', 10);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * VideoCard - Individual video display with thumbnail, title, and duration overlay
 */
interface VideoCardProps {
  video: Video;
  onClick?: (video: Video) => void;
}

function VideoCard({ video, onClick }: VideoCardProps) {
  const handleClick = () => {
    onClick?.(video);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick?.(video);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      aria-label={`${video.title}, ${formatDuration(video.duration)}`}
      className={cn(
        'group flex flex-col overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm transition-all duration-200',
        'hover:shadow-md hover:border-primary/50 cursor-pointer',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        'h-full',
      )}
    >
      {/* Thumbnail Container */}
      <div className="relative aspect-video w-full overflow-hidden bg-muted">
        {video.thumbnailUrl ? (
          <Image
            src={video.thumbnailUrl}
            alt={`${video.title} thumbnail`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-muted">
            <VideoIcon className="h-12 w-12 text-muted-foreground" />
          </div>
        )}

        {/* Duration overlay (Requirement 2.7) */}
        <div className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-xs font-medium text-white">
          {formatDuration(video.duration)}
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-3">
        <h3 className="line-clamp-2 text-sm font-medium leading-tight">
          {video.title}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground line-clamp-1">
          {video.channelName}
        </p>
      </div>
    </div>
  );
}

/**
 * VideoCardSkeleton - Loading placeholder for video cards
 */
function VideoCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-lg border bg-card shadow-sm h-full">
      <Skeleton className="aspect-video w-full" />
      <div className="p-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="mt-1 h-4 w-3/4" />
        <Skeleton className="mt-2 h-3 w-1/2" />
      </div>
    </div>
  );
}

/**
 * VideoPreview displays videos in a responsive grid layout with virtual scrolling.
 * Supports loading states and click handling.
 *
 * Requirements:
 * - 2.7: Display video preview grid with thumbnails, titles, and duration overlays
 * - 2.10: Implement virtual scrolling for playlists with more than 100 videos
 */
export function VideoPreview({
  videos,
  containerHeight = 600,
  columns = 4,
  isLoading = false,
  skeletonCount = 12,
  onVideoClick,
  className,
}: VideoPreviewProps) {
  const [containerRef, width] = useResizeObserver<HTMLDivElement>();

  // Row height: aspect-video (56.25% of width) + padding + text
  // Approximate: 180px for thumbnail + 80px for content = 260px per row
  const rowHeight = 260;
  const gap = 16;

  if (isLoading) {
    return (
      <div
        className={cn(
          'grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
          className,
        )}
        role="status"
        aria-label="Loading videos"
      >
        {Array.from({ length: skeletonCount }, (_, i) => `skeleton-${i}`).map(
          (id) => (
            <VideoCardSkeleton key={id} />
          ),
        )}
      </div>
    );
  }

  if (videos.length === 0) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center',
          className,
        )}
      >
        <EmptyVideoIcon className="h-12 w-12 text-muted-foreground" />
        <h3 className="mt-4 text-lg font-semibold">No videos found</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          This playlist doesn&apos;t have any videos yet.
        </p>
      </div>
    );
  }

  // Use virtual scrolling for large lists (Requirement 2.10)
  // Threshold is 100 videos as per requirements
  if (videos.length > 100) {
    const minCardWidth = 240;
    const computedColumns = width
      ? Math.max(1, Math.floor((width + gap) / (minCardWidth + gap)))
      : columns;

    return (
      <div ref={containerRef} className={className}>
        <VirtualGrid
          items={videos}
          rowHeight={rowHeight}
          containerHeight={containerHeight}
          columns={computedColumns}
          gap={gap}
          overscan={2}
          virtualizationThreshold={100}
          renderItem={(video) => (
            <VideoCard video={video} onClick={onVideoClick} />
          )}
          getItemKey={(video) => video.id}
        />
      </div>
    );
  }

  // Regular grid for smaller lists
  return (
    <div
      className={cn(
        'grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
        className,
      )}
      role="list"
      aria-label="Video preview"
    >
      {videos.map((video) => (
        <VideoCard key={video.id} video={video} onClick={onVideoClick} />
      ))}
    </div>
  );
}

// Icon components
function VideoIcon({ className }: { className?: string }) {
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
      <polygon points="23 7 16 12 23 17 23 7" />
      <rect width="15" height="14" x="1" y="5" rx="2" ry="2" />
    </svg>
  );
}

function EmptyVideoIcon({ className }: { className?: string }) {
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
      <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
      <rect x="2" y="6" width="14" height="12" rx="2" />
      <line x1="2" x2="22" y1="2" y2="22" />
    </svg>
  );
}

export default VideoPreview;
