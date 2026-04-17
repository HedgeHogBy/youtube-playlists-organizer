'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

// VirtualList component - Virtualized scrolling for large lists
// Requirements: 2.10

export interface VirtualListProps<T> {
  /** Array of items to render */
  items: T[];
  /** Height of each item in pixels */
  itemHeight: number;
  /** Height of the container in pixels */
  containerHeight: number;
  /** Number of items to render above/below the visible area (buffer) */
  overscan?: number;
  /** Render function for each item */
  renderItem: (item: T, index: number) => React.ReactNode;
  /** Optional key extractor function */
  getItemKey?: (item: T, index: number) => string | number;
  /** Optional className for the container */
  className?: string;
  /** Optional className for the inner content wrapper */
  contentClassName?: string;
  /** Threshold for enabling virtualization (default: 100) */
  virtualizationThreshold?: number;
}

/**
 * VirtualList - A virtualized list component for efficiently rendering large lists.
 * Only renders items that are visible in the viewport plus a configurable overscan buffer.
 * Automatically falls back to regular rendering for lists smaller than the threshold.
 *
 * @example
 * ```tsx
 * <VirtualList
 *   items={videos}
 *   itemHeight={80}
 *   containerHeight={600}
 *   renderItem={(video, index) => <VideoCard video={video} />}
 *   getItemKey={(video) => video.id}
 * />
 * ```
 */
export function VirtualList<T>({
  items,
  itemHeight,
  containerHeight,
  overscan = 3,
  renderItem,
  getItemKey,
  className,
  contentClassName,
  virtualizationThreshold = 100,
}: VirtualListProps<T>) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = React.useState(0);

  // Handle scroll events
  const handleScroll = React.useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  // Calculate total height of all items
  const totalHeight = items.length * itemHeight;

  // Determine if virtualization should be enabled
  const shouldVirtualize = items.length > virtualizationThreshold;

  // Calculate visible range with overscan
  const startIndex = shouldVirtualize
    ? Math.max(0, Math.floor(scrollTop / itemHeight) - overscan)
    : 0;
  const endIndex = shouldVirtualize
    ? Math.min(
        items.length - 1,
        Math.floor((scrollTop + containerHeight) / itemHeight) + overscan,
      )
    : items.length - 1;

  // Get visible items
  const visibleItems = items.slice(startIndex, endIndex + 1);

  // Calculate offset for positioning
  const offsetY = startIndex * itemHeight;

  // Generate key for item
  const getKey = (item: T, index: number): string | number => {
    if (getItemKey) {
      return getItemKey(item, index);
    }
    return startIndex + index;
  };

  return (
    <div
      ref={containerRef}
      className={cn('overflow-auto relative', className)}
      style={{ height: containerHeight }}
      onScroll={handleScroll}
    >
      {/* Spacer to maintain scroll height */}
      <div
        style={{ height: totalHeight, position: 'relative' }}
        className={contentClassName}
      >
        {/* Positioned content */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            transform: `translateY(${offsetY}px)`,
          }}
        >
          {visibleItems.map((item, index) => (
            <div
              key={getKey(item, index)}
              style={{ height: itemHeight }}
              className="w-full"
            >
              {renderItem(item, startIndex + index)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export interface VirtualGridProps<T> {
  /** Array of items to render */
  items: T[];
  /** Height of each row in pixels */
  rowHeight: number;
  /** Height of the container in pixels */
  containerHeight: number;
  /** Number of columns in the grid */
  columns: number;
  /** Gap between items in pixels */
  gap?: number;
  /** Number of rows to render above/below the visible area (buffer) */
  overscan?: number;
  /** Render function for each item */
  renderItem: (item: T, index: number) => React.ReactNode;
  /** Optional key extractor function */
  getItemKey?: (item: T, index: number) => string | number;
  /** Optional className for the container */
  className?: string;
  /** Threshold for enabling virtualization (default: 100) */
  virtualizationThreshold?: number;
}

/**
 * VirtualGrid - A virtualized grid component for efficiently rendering large grids.
 * Only renders rows that are visible in the viewport plus a configurable overscan buffer.
 *
 * @example
 * ```tsx
 * <VirtualGrid
 *   items={videos}
 *   rowHeight={200}
 *   containerHeight={600}
 *   columns={4}
 *   gap={16}
 *   renderItem={(video, index) => <VideoCard video={video} />}
 *   getItemKey={(video) => video.id}
 * />
 * ```
 */
export function VirtualGrid<T>({
  items,
  rowHeight,
  containerHeight,
  columns,
  gap = 0,
  overscan = 2,
  renderItem,
  getItemKey,
  className,
  virtualizationThreshold = 100,
}: VirtualGridProps<T>) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = React.useState(0);

  // Handle scroll events
  const handleScroll = React.useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  // Calculate number of rows
  const rowCount = Math.ceil(items.length / columns);

  // Calculate total height including gaps
  const effectiveRowHeight = rowHeight + gap;
  const totalHeight = rowCount * effectiveRowHeight - gap; // Subtract last gap

  // Determine if virtualization should be enabled
  const shouldVirtualize = items.length > virtualizationThreshold;

  // Calculate visible row range with overscan
  const startRowIndex = shouldVirtualize
    ? Math.max(0, Math.floor(scrollTop / effectiveRowHeight) - overscan)
    : 0;
  const endRowIndex = shouldVirtualize
    ? Math.min(
        rowCount - 1,
        Math.floor((scrollTop + containerHeight) / effectiveRowHeight) +
          overscan,
      )
    : rowCount - 1;

  // Get visible items based on row range
  const startItemIndex = startRowIndex * columns;
  const endItemIndex = Math.min(
    items.length - 1,
    (endRowIndex + 1) * columns - 1,
  );
  const visibleItems = items.slice(startItemIndex, endItemIndex + 1);

  // Calculate offset for positioning
  const offsetY = startRowIndex * effectiveRowHeight;

  // Generate key for item
  const getKey = (item: T, index: number): string | number => {
    if (getItemKey) {
      return getItemKey(item, index);
    }
    return startItemIndex + index;
  };

  // Group items into rows
  const rows: T[][] = [];
  for (let i = 0; i < visibleItems.length; i += columns) {
    rows.push(visibleItems.slice(i, i + columns));
  }

  return (
    <div
      ref={containerRef}
      className={cn('overflow-auto relative', className)}
      style={{ height: containerHeight }}
      onScroll={handleScroll}
    >
      {/* Spacer to maintain scroll height */}
      <div style={{ height: Math.max(0, totalHeight), position: 'relative' }}>
        {/* Positioned content */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            transform: `translateY(${offsetY}px)`,
          }}
        >
          {rows.map((row, rowIndex) => (
            <div
              key={`row-${startRowIndex + rowIndex}`}
              className="flex"
              style={{
                height: rowHeight,
                gap: gap,
                marginBottom: rowIndex < rows.length - 1 ? gap : 0,
              }}
            >
              {row.map((item, colIndex) => {
                const itemIndex = rowIndex * columns + colIndex;
                return (
                  <div
                    key={getKey(item, itemIndex)}
                    className="flex-1"
                    style={{ minWidth: 0 }}
                  >
                    {renderItem(item, startItemIndex + itemIndex)}
                  </div>
                );
              })}
              {/* Fill empty cells in last row - index keys are safe here as these are static placeholders */}
              {row.length < columns &&
                Array.from({ length: columns - row.length }).map((_, i) => (
                  <div
                    // eslint-disable-next-line react/no-array-index-key
                    key={`empty-${i}`}
                    className="flex-1"
                    style={{ minWidth: 0 }}
                  />
                ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default VirtualList;
