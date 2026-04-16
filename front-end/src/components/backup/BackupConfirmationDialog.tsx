'use client';

// BackupConfirmationDialog component - Confirm backup exists before source removal
// Requirements: 11.3 - Require confirmation that backup exists before source removal

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export interface BackupConfirmationDialogProps {
  /** Whether the dialog is open */
  open: boolean;
  /** Callback when the dialog open state changes */
  onOpenChange: (open: boolean) => void;
  /** Callback when user confirms they have a backup */
  onConfirm: () => void;
  /** Optional callback when user cancels */
  onCancel?: () => void;
  /** The name of the playlist being removed from */
  playlistName?: string;
  /** Number of videos to be removed */
  videoCount?: number;
  /** Whether the confirmation action is loading */
  loading?: boolean;
}

/**
 * BackupConfirmationDialog requires user confirmation that a backup exists
 * before proceeding with removal of videos from the source playlist.
 *
 * Requirements:
 * - 11.3: Require confirmation that backup exists before source removal
 */
export function BackupConfirmationDialog({
  open,
  onOpenChange,
  onConfirm,
  onCancel,
  playlistName = 'source playlist',
  videoCount,
  loading = false,
}: BackupConfirmationDialogProps) {
  const handleCancel = () => {
    onCancel?.();
    onOpenChange(false);
  };

  const handleConfirm = () => {
    onConfirm();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertIcon className="h-5 w-5 text-amber-500" />
            Confirm Backup Exists
          </DialogTitle>
          <DialogDescription asChild>
            <div className="text-left space-y-3 pt-2">
              <p>
                You are about to remove{' '}
                {videoCount !== undefined ? (
                  <strong>{videoCount} video{videoCount !== 1 ? 's' : ''}</strong>
                ) : (
                  'videos'
                )}{' '}
                from <strong>{playlistName}</strong>.
              </p>
              <p className="text-amber-600 dark:text-amber-400 font-medium">
                This action cannot be undone without a backup.
              </p>
              <p>
                Please confirm that you have downloaded a backup of this playlist
                before proceeding.
              </p>
            </div>
          </DialogDescription>
        </DialogHeader>

        <div className="bg-muted/50 rounded-lg p-4 space-y-2">
          <div className="flex items-start gap-2">
            <CheckIcon className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <p className="text-sm text-muted-foreground">
              I have downloaded a backup of this playlist
            </p>
          </div>
          <div className="flex items-start gap-2">
            <CheckIcon className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <p className="text-sm text-muted-foreground">
              I understand this removal is permanent
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? 'Processing...' : 'Confirm & Remove Videos'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Alert icon component
function AlertIcon({ className }: { className?: string }) {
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
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <line x1="12" x2="12" y1="9" y2="13" />
      <line x1="12" x2="12.01" y1="17" y2="17" />
    </svg>
  );
}

// Check icon component
function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('h-4 w-4', className)}
    >
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}
