'use client';

// DroppableCategory - Category container that accepts dropped videos
// Requirements: 6.3

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import type { DroppableCategoryProps } from './types';
import { DraggableVideoCard } from './DraggableVideoCard';
import { ChevronIcon, DropIcon } from './icons';

export function DroppableCategory({
  category,
  videos,
  dragState,
  onDragStart,
  onDragEnd,
  onDrop,
  onRemoveVideo,
  isExpanded,
  onToggleExpand,
}: DroppableCategoryProps) {
  const [isDragOver, setIsDragOver] = React.useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    // Only show drop indicator if dragging from a different category
    if (dragState && dragState.fromCategoryId !== category.id) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    // Only reset if leaving the container (not entering a child)
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    if (dragState && dragState.fromCategoryId !== category.id) {
      onDrop(category.id);
    }
  };

  const isValidDropTarget =
    dragState !== null && dragState.fromCategoryId !== category.id;

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        'rounded-lg border bg-card transition-all duration-200',
        isDragOver &&
          isValidDropTarget &&
          'border-primary border-2 bg-primary/5',
        isValidDropTarget && !isDragOver && 'border-dashed',
      )}
    >
      {/* Category Header */}
      <button
        onClick={onToggleExpand}
        className="flex w-full items-center justify-between p-4 text-left hover:bg-muted/50 transition-colors rounded-t-lg"
        aria-expanded={isExpanded}
      >
        <div className="flex items-center gap-3">
          <ChevronIcon
            className={cn(
              'h-4 w-4 transition-transform',
              isExpanded && 'rotate-90',
            )}
          />
          <div>
            <h3 className="font-semibold">{category.name}</h3>
            <p className="text-sm text-muted-foreground">
              {videos.length} {videos.length === 1 ? 'video' : 'videos'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {category.matchingPlaylistId ? (
            <Badge variant="secondary" className="text-xs">
              Existing Playlist
            </Badge>
          ) : null}
          <Badge variant="outline" className="text-xs">
            {Math.round(category.confidence * 100)}%
          </Badge>
        </div>
      </button>

      {isExpanded ? (
        <div className="border-t p-4">
          {videos.length === 0 ? (
            <div
              className={cn(
                'flex flex-col items-center justify-center rounded-lg border border-dashed p-8 text-center',
                isDragOver &&
                  isValidDropTarget &&
                  'border-primary bg-primary/10',
              )}
            >
              <DropIcon className="h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">
                {isDragOver ? 'Drop video here' : 'Drag videos here to assign'}
              </p>
            </div>
          ) : (
            <div className="space-y-2" role="list">
              {videos.map((video) => (
                <DraggableVideoCard
                  key={video.id}
                  video={video}
                  categoryId={category.id}
                  onDragStart={onDragStart}
                  onDragEnd={onDragEnd}
                  onRemove={onRemoveVideo}
                  isDragging={dragState?.videoId === video.id}
                />
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
