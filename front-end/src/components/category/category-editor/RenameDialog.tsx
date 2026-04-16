'use client';

// RenameDialog component - Dialog for renaming a category
// Requirements: 6.2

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
import type { RenameDialogProps } from './types';

/**
 * RenameDialog provides a modal for renaming a category.
 *
 * Requirements:
 * - 6.2: Allow renaming categories
 */
export function RenameDialog({
  open,
  categoryName,
  newName,
  onNewNameChange,
  onConfirm,
  onCancel,
}: RenameDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename Category</DialogTitle>
          <DialogDescription>
            Enter a new name for the category &quot;{categoryName}&quot;
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="category-name">Category Name</Label>
            <Input
              id="category-name"
              value={newName}
              onChange={(e) => onNewNameChange(e.target.value)}
              placeholder="Enter category name"
              autoFocus
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={!newName.trim()}>
            Rename
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default RenameDialog;
