'use client';

// CategoryCard component - Individual category display
// Requirements: 6.1, 6.2

import * as React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import type { CategorySuggestion, Video } from '@/lib/types';

export interface CategoryCardProps {
  /** The category data to display */
  category: CategorySuggestion;
  /** Videos assigned to this category */
  videos: Video[];
  /** Whether this category is currently selected/expanded */
  isSelected?: boolean;
  /** Callback when the category is clicked */
  onSelect?: (category: CategorySuggestion) => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * CategoryCard displays a single category with its assigned videos.
 * Shows category name, video count, confidence indicator, and video thumbnails.
 *
 * Requirements:
 * - 6.1: Display categories with assigned videos and video count per category
 */
export function CategoryCard({
  category,
  videos,
  isSelected = false,
  onSelect,
  className,
}: CategoryCardProps) {
  const handleClick = () => {
    onSelect?.(category);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect?.(category);
    }
  };

  // Get up to 4 video thumbnails for preview
  const previewVideos = videos.slice(0, 4);
  const remainingCount = videos.length - previewVideos.length;

  // Determine confidence level for visual indicator
  const confidenceLevel = getConfidenceLevel(category.confidence);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      aria-pressed={isSelected}
      aria-label={`${category.name}, ${videos.length} videos`}
      className={cn(
        // Base styles
        'group relative flex flex-col overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm transition-all duration-200',
        // Hover styles
        'hover:shadow-md hover:border-primary/50 cursor-pointer',
        // Focus styles
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        // Selected state
        isSelected && 'ring-2 ring-primary border-primary shadow-md',
        // Matching playlist indicator
        category.matchingPlaylistId &&
          !isSelected &&
          'border-green-500/50 bg-green-50/30 dark:bg-green-950/20',
        className,
      )}
    >
      {/* Thumbnail Grid Preview */}
      <div className="relative aspect-video w-full overflow-hidden bg-muted">
        {previewVideos.length > 0 ? (
          <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-0.5">
            {previewVideos.map((video, index) => (
              <div key={video.id} className="relative overflow-hidden bg-muted">
                {video.thumbnailUrl ? (
                  <Image
                    src={video.thumbnailUrl}
                    alt={`${video.title} thumbnail`}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 16vw"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-muted">
                    <VideoIcon className="h-6 w-6 text-muted-foreground" />
                  </div>
                )}
                {/* Show remaining count on last thumbnail */}
                {index === 3 && remainingCount > 0 && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                    <span className="text-lg font-semibold text-white">
                      +{remainingCount}
                    </span>
                  </div>
                )}
              </div>
            ))}
            {/* Fill empty slots if less than 4 videos */}
            {Array.from(
              { length: Math.max(0, 4 - previewVideos.length) },
              (_, i) => `empty-slot-${i}`,
            ).map((key) => (
              <div
                key={key}
                className="flex items-center justify-center bg-muted"
              >
                <VideoIcon className="h-6 w-6 text-muted-foreground/50" />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-muted">
            <FolderIcon className="h-12 w-12 text-muted-foreground" />
          </div>
        )}

        {/* Video count overlay */}
        <div className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-0.5 text-xs font-medium text-white">
          {videos.length} {videos.length === 1 ? 'video' : 'videos'}
        </div>

        {/* Matching playlist badge */}
        {category.matchingPlaylistId ? (
          <Badge
            variant="default"
            className="absolute left-2 top-2 bg-green-500 text-white hover:bg-green-500"
          >
            <LinkIcon className="mr-1 h-3 w-3" />
            Existing Playlist
          </Badge>
        ) : null}

        {/* Selection indicator */}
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
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-sm font-semibold leading-tight">
            {category.name}
          </h3>
          <ConfidenceBadge
            level={confidenceLevel}
            confidence={category.confidence}
          />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {videos.length} {videos.length === 1 ? 'video' : 'videos'} assigned
        </p>
      </div>
    </div>
  );
}

// Helper types and functions
type ConfidenceLevel = 'high' | 'medium' | 'low';

function getConfidenceLevel(confidence: number): ConfidenceLevel {
  if (confidence >= 0.8) return 'high';
  if (confidence >= 0.5) return 'medium';
  return 'low';
}

interface ConfidenceBadgeProps {
  level: ConfidenceLevel;
  confidence: number;
}

function ConfidenceBadge({ level, confidence }: ConfidenceBadgeProps) {
  const percentage = Math.round(confidence * 100);

  const colorClasses = {
    high: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
    medium:
      'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
    low: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        colorClasses[level],
      )}
      title={`Confidence: ${percentage}%`}
    >
      {percentage}%
    </span>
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

function FolderIcon({ className }: { className?: string }) {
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
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  );
}

function LinkIcon({ className }: { className?: string }) {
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
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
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

export default CategoryCard;
