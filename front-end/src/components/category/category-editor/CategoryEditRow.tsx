'use client';

// CategoryEditRow component - Row displaying a category with edit actions
// Requirements: 6.2

import { Button } from '@/components/ui/Button';
import type { CategoryEditRowProps } from './types';
import { FolderIcon, EditIcon, MergeIcon, SplitIcon } from './icons';

/**
 * CategoryEditRow displays a single category with edit action buttons.
 *
 * Requirements:
 * - 6.2: Allow renaming, merging, or splitting categories
 */
export function CategoryEditRow({
  category,
  videoCount,
  onRename,
  onMerge,
  onSplit,
  canMerge,
  canSplit,
}: CategoryEditRowProps) {
  return (
    <div className="flex items-center justify-between rounded-lg border bg-card p-3">
      <div className="flex items-center gap-3">
        <FolderIcon className="h-5 w-5 text-muted-foreground" />
        <div>
          <p className="font-medium">{category.name}</p>
          <p className="text-sm text-muted-foreground">
            {videoCount} {videoCount === 1 ? 'video' : 'videos'}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={onRename}
          title="Rename category"
        >
          <EditIcon className="h-4 w-4" />
          <span className="sr-only">Rename</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onMerge}
          disabled={!canMerge}
          title={
            canMerge
              ? 'Merge with another category'
              : 'Need at least 2 categories to merge'
          }
        >
          <MergeIcon className="h-4 w-4" />
          <span className="sr-only">Merge</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onSplit}
          disabled={!canSplit}
          title={
            canSplit
              ? 'Split into two categories'
              : 'Need at least 2 videos to split'
          }
        >
          <SplitIcon className="h-4 w-4" />
          <span className="sr-only">Split</span>
        </Button>
      </div>
    </div>
  );
}

export default CategoryEditRow;
