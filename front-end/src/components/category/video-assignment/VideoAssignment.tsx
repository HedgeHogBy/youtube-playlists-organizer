'use client';

// VideoAssignment component - Drag-and-drop video reassignment
// Requirements: 6.3, 6.4

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import type { Video } from '@/lib/types';
import type { CategorySuggestion } from '@/lib/types';
import type { VideoAssignmentProps, DragState } from './types';
import { DroppableCategory } from './DroppableCategory';
import { FolderIcon } from './icons';

/**
 * VideoAssignment enables drag-and-drop video reassignment between categories.
 * Users can drag videos from one category to another or remove videos from categorization.
 *
 * Requirements:
 * - 6.3: Enable drag-and-drop video reassignment between categories
 * - 6.4: Allow removing videos from categorization
 */
export function VideoAssignment({
  categories,
  videos,
  onMoveVideo,
  onRemoveVideo,
  className,
}: VideoAssignmentProps) {
  const [dragState, setDragState] = React.useState<DragState | null>(null);
  const [expandedCategories, setExpandedCategories] = React.useState<
    Set<string>
  >(() => {
    // Expand first 3 categories by default
    return new Set(categories.slice(0, 3).map((c) => c.id));
  });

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
    [videoMap],
  );

  const handleDragStart = (videoId: string, categoryId: string) => {
    setDragState({ videoId, fromCategoryId: categoryId });
  };

  const handleDragEnd = () => {
    setDragState(null);
  };

  const handleDrop = (toCategoryId: string) => {
    if (dragState && dragState.fromCategoryId !== toCategoryId) {
      onMoveVideo?.(dragState.videoId, dragState.fromCategoryId, toCategoryId);
    }
    setDragState(null);
  };

  const handleRemoveVideo = (videoId: string, categoryId: string) => {
    onRemoveVideo?.(videoId, categoryId);
  };

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  };

  const expandAll = () => {
    setExpandedCategories(new Set(categories.map((c) => c.id)));
  };

  const collapseAll = () => {
    setExpandedCategories(new Set());
  };

  // Calculate total videos
  const totalVideos = React.useMemo(() => {
    const uniqueVideoIds = new Set<string>();
    categories.forEach((cat) => {
      cat.videoIds.forEach((id) => uniqueVideoIds.add(id));
    });
    return uniqueVideoIds.size;
  }, [categories]);

  if (categories.length === 0) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center',
          className,
        )}
      >
        <FolderIcon className="h-12 w-12 text-muted-foreground" />
        <h3 className="mt-4 text-lg font-semibold">No categories yet</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Run the AI analysis to generate category suggestions for your videos.
        </p>
      </div>
    );
  }

  return (
    <div className={cn('space-y-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Video Assignment</h2>
          <p className="text-sm text-muted-foreground">
            Drag videos between categories or remove them from categorization
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={expandAll}>
            Expand All
          </Button>
          <Button variant="outline" size="sm" onClick={collapseAll}>
            Collapse All
          </Button>
        </div>
      </div>

      {/* Summary */}
      <div className="flex items-center gap-4 text-sm text-muted-foreground">
        <span>{categories.length} categories</span>
        <span>•</span>
        <span>{totalVideos} videos assigned</span>
      </div>

      {/* Category List */}
      <div className="space-y-3">
        {categories.map((category) => (
          <DroppableCategory
            key={category.id}
            category={category}
            videos={getVideosForCategory(category)}
            dragState={dragState}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDrop={handleDrop}
            onRemoveVideo={handleRemoveVideo}
            isExpanded={expandedCategories.has(category.id)}
            onToggleExpand={() => toggleCategory(category.id)}
          />
        ))}
      </div>
    </div>
  );
}

export default VideoAssignment;
