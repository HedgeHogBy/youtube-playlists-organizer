'use client';

// VideoPreviewItem component - Individual video in the restore preview list
// Requirements: 11.8

import Image from 'next/image';
import type { VideoPreviewItemProps } from './types';

/**
 * VideoPreviewItem - Individual video in the restore preview list
 */
export function VideoPreviewItem({
  videoId,
  title,
  position,
  metadata,
}: VideoPreviewItemProps) {
  // Generate YouTube thumbnail URL from video ID
  const thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;

  return (
    <div className="flex items-center gap-3 rounded-lg border bg-card p-3 transition-colors hover:bg-accent/50">
      {/* Position number */}
      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">
        {position + 1}
      </div>

      {/* Thumbnail */}
      <div className="relative h-12 w-20 flex-shrink-0 overflow-hidden rounded bg-muted">
        <Image
          src={thumbnailUrl}
          alt={`${title} thumbnail`}
          fill
          sizes="80px"
          className="object-cover"
          onError={(e) => {
            // Hide broken image
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
      </div>

      {/* Video info */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={title}>
          {title}
        </p>
        <p
          className="truncate text-xs text-muted-foreground"
          title={metadata.channelName}
        >
          {metadata.channelName}
        </p>
      </div>
    </div>
  );
}
