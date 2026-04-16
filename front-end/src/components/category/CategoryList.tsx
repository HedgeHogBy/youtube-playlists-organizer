'use client';

// CategoryList component - List of suggested categories
// Requirements: 6.1

import * as React from 'react';
import { cn } from '@/lib/utils';
import { CategoryCard } from './CategoryCard';
import { Skeleton } from '@/components/ui/Skeleton';
import type { CategorySuggestion, Video } from '@/lib/types';

export interface CategoryListProps {
  /** Array of categories to display */
  categories: CategorySuggestion[];
  /** All videos (used to resolve video IDs to Video objects) */
  videos: Video[];
  /** ID of the currently selected category */
  selectedCategoryId?: string | null;
  /** Callback when a category is selected */
  onSelectCategory?: (category: CategorySuggestion) => void;
  /** Whether categories are loading */
  isLoading?: boolean;
  /** Number of skeleton items to show when loading */
  skeletonCount?: number;
  /** Additional CSS classes */
  className?: string;
}

/**
 * CategoryList displays categories in a responsive grid layout.
 * Shows loading states and empty states appropriately.
 *
 * Requirements:
 * - 6.1: Display categories with assigned videos and video count per category
 */
export function CategoryList({
  categories,
  videos,
  selectedCategoryId,
  onSelectCategory,
  isLoading = false,
  skeletonCount = 6,
  className,
}: CategoryListProps) {
  // Create a map for quick video lookup by ID
  const videoMap = React.useMemo(() => {
    const map = new Map<string, Video>();
    videos.forEach((video) => map.set(video.id, video));
    return map;
  }, [videos]);

  // Get videos for a category
  const getVideosForCategory = React.useCallback(
    (category: CategorySuggestion): Video[] => {
      return category.videoIds
        .map((id) => videoMap.get(id))
        .filter((video): video is Video => video !== undefined);
    },
    [videoMap]
  );

  // Sort categories: matching playlists first, then by video count (descending)
  const sortedCategories = React.useMemo(() => {
    return [...categories].sort((a, b) => {
      // Matching playlists first
      if (a.matchingPlaylistId && !b.matchingPlaylistId) return -1;
      if (!a.matchingPlaylistId && b.matchingPlaylistId) return 1;
      // Then by video count (descending)
      return b.videoIds.length - a.videoIds.length;
    });
  }, [categories]);

  // Calculate total videos across all categories
  const totalVideos = React.useMemo(() => {
    const uniqueVideoIds = new Set<string>();
    categories.forEach((cat) => {
      cat.videoIds.forEach((id) => uniqueVideoIds.add(id));
    });
    return uniqueVideoIds.size;
  }, [categories]);

  if (isLoading) {
    return (
      <div className={cn('space-y-4', className)}>
        <CategoryListHeader
          categoryCount={0}
          totalVideos={0}
          isLoading
        />
        <div
          className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
          role="status"
          aria-label="Loading categories"
        >
          {Array.from({ length: skeletonCount }, (_, i) => `skeleton-${i}`).map(
            (id) => (
              <CategoryCardSkeleton key={id} />
            )
          )}
        </div>
      </div>
    );
  }

  if (categories.length === 0) {
    return (
      <div className={cn('space-y-4', className)}>
        <CategoryListHeader
          categoryCount={0}
          totalVideos={0}
          isLoading={false}
        />
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
          <EmptyCategoryIcon className="h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-semibold">No categories yet</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Run the AI analysis to generate category suggestions for your videos.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('space-y-4', className)}>
      <CategoryListHeader
        categoryCount={categories.length}
        totalVideos={totalVideos}
        isLoading={false}
      />
      <div
        className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        role="list"
        aria-label="Category list"
      >
        {sortedCategories.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
            videos={getVideosForCategory(category)}
            isSelected={selectedCategoryId === category.id}
            onSelect={onSelectCategory}
          />
        ))}
      </div>
    </div>
  );
}

// Header component showing summary
interface CategoryListHeaderProps {
  categoryCount: number;
  totalVideos: number;
  isLoading: boolean;
}

function CategoryListHeader({
  categoryCount,
  totalVideos,
  isLoading,
}: CategoryListHeaderProps) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-5 w-32" />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between">
      <h2 className="text-lg font-semibold">
        Suggested Categories ({categoryCount})
      </h2>
      <p className="text-sm text-muted-foreground">
        {totalVideos} {totalVideos === 1 ? 'video' : 'videos'} categorized
      </p>
    </div>
  );
}

// Skeleton component for loading state
function CategoryCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-lg border bg-card shadow-sm">
      <Skeleton className="aspect-video w-full" />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-5 w-12 rounded-full" />
        </div>
        <Skeleton className="mt-2 h-4 w-1/2" />
      </div>
    </div>
  );
}

// Icon for empty state
function EmptyCategoryIcon({ className }: { className?: string }) {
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
      <path d="M12 10v6" />
      <path d="M9 13h6" />
    </svg>
  );
}

export default CategoryList;
