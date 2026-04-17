'use client';

// MergeDialog component - Dialog for merging categories
// Requirements: 6.2

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Label } from '@/components/ui/Label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import type { MergeDialogProps } from './types';

/**
 * MergeDialog provides a modal for merging two categories.
 *
 * Requirements:
 * - 6.2: Allow merging categories
 */
export function MergeDialog({
  open,
  sourceCategoryName,
  targetCategories,
  selectedTargetId,
  onSelectTarget,
  onConfirm,
  onCancel,
}: MergeDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Merge Categories</DialogTitle>
          <DialogDescription>
            Select a category to merge &quot;{sourceCategoryName}&quot; into.
            All videos will be moved to the target category.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Merge into:</Label>
            <div className="max-h-60 space-y-2 overflow-y-auto rounded-md border p-2">
              {targetCategories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => onSelectTarget(category.id)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-md p-2 text-left transition-colors',
                    selectedTargetId === category.id
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted',
                  )}
                >
                  <span className="font-medium">{category.name}</span>
                  <span className="text-sm opacity-70">
                    {category.videoIds.length} videos
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={!selectedTargetId}>
            Merge
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default MergeDialog;
