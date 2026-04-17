'use client';

// SplitDialog component - Dialog for splitting a category
// Requirements: 6.2

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import type { SplitDialogProps } from './types';
import { CheckIcon } from './icons';

/**
 * SplitDialog provides a modal for splitting a category into two.
 *
 * Requirements:
 * - 6.2: Allow splitting categories
 */
export function SplitDialog({
  open,
  categoryName,
  videos,
  newCategoryName,
  selectedVideoIds,
  onNewNameChange,
  onToggleVideo,
  onConfirm,
  onCancel,
}: SplitDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onCancel()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Split Category</DialogTitle>
          <DialogDescription>
            Select videos to move to a new category from &quot;{categoryName}
            &quot;
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="new-category-name">New Category Name</Label>
            <Input
              id="new-category-name"
              value={newCategoryName}
              onChange={(e) => onNewNameChange(e.target.value)}
              placeholder="Enter new category name"
            />
          </div>
          <div className="space-y-2">
            <Label>
              Select videos to move ({selectedVideoIds.length} selected)
            </Label>
            <div className="max-h-60 space-y-1 overflow-y-auto rounded-md border p-2">
              {videos.map((video) => {
                const isSelected = selectedVideoIds.includes(video.id);
                return (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => onToggleVideo(video.id)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-md p-2 text-left transition-colors',
                      isSelected
                        ? 'bg-primary text-primary-foreground'
                        : 'hover:bg-muted',
                    )}
                  >
                    <div
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded border',
                        isSelected
                          ? 'border-primary-foreground bg-primary-foreground text-primary'
                          : 'border-input',
                      )}
                    >
                      {isSelected ? <CheckIcon className="h-3 w-3" /> : null}
                    </div>
                    <span className="truncate">{video.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            disabled={!newCategoryName.trim() || selectedVideoIds.length === 0}
          >
            Split Category
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default SplitDialog;
