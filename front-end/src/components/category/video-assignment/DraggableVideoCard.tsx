'use client';

// DraggableVideoCard - Individual draggable video item
// Requirements: 6.3, 6.4

import * as React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import type { DraggableVideoCardProps } from './types';
import { formatDuration } from './utils';
import { GripIcon, VideoIcon, XIcon } from './icons';

export function DraggableVideoCard({
  video,
  categoryId,
  onDragStart,
  onDragEnd,
  onRemove,
  isDragging,
}: DraggableVideoCardProps) {
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(
      'text/plain',
      JSON.stringify({ videoId: video.id, categoryId }),
    );
    onDragStart(video.id, categoryId);
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    onRemove?.(video.id, categoryId);
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        'group relative flex items-center gap-3 rounded-lg border bg-card p-2 transition-all duration-200',
        'cursor-grab active:cursor-grabbing',
        'hover:shadow-md hover:border-primary/50',
        isDragging && 'opacity-50 scale-95',
      )}
      role="listitem"
      aria-label={`${video.title}, drag to reassign`}
    >
      {/* Drag Handle */}
      <div className="flex-shrink-0 text-muted-foreground">
        <GripIcon className="h-4 w-4" />
      </div>

      {/* Thumbnail */}
      <div className="relative h-12 w-20 flex-shrink-0 overflow-hidden rounded bg-muted">
        {video.thumbnailUrl ? (
          <Image
            src={video.thumbnailUrl}
            alt={`${video.title} thumbnail`}
            fill
            sizes="80px"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <VideoIcon className="h-4 w-4 text-muted-foreground" />
          </div>
        )}
        {/* Duration overlay */}
        <div className="absolute bottom-0.5 right-0.5 rounded bg-black/80 px-1 py-0.5 text-[10px] font-medium text-white">
          {formatDuration(video.duration)}
        </div>
      </div>

      {/* Video Info */}
      <div className="min-w-0 flex-1">
        <h4 className="truncate text-sm font-medium">{video.title}</h4>
        <p className="truncate text-xs text-muted-foreground">
          {video.channelName}
        </p>
      </div>

      {/* Remove Button */}
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={handleRemove}
        aria-label={`Remove ${video.title} from category`}
      >
        <XIcon className="h-4 w-4" />
      </Button>
    </div>
  );
}
