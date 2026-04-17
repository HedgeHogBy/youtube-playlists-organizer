'use client';

// SnapshotDownload component - Download backup button
// Requirements: 11.2 - Offer "Download Backup" option providing JSON file

import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { exportSnapshot } from '@/lib/backup';
import type { PlaylistSnapshot } from '@/lib/types';

export interface SnapshotDownloadProps {
  /** The snapshot to download */
  snapshot: PlaylistSnapshot | null;
  /** Optional custom filename (without extension) */
  filename?: string;
  /** Callback when download starts */
  onDownloadStart?: () => void;
  /** Callback when download completes */
  onDownloadComplete?: () => void;
  /** Callback when download fails */
  onDownloadError?: (error: Error) => void;
  /** Button variant */
  variant?: 'default' | 'outline' | 'secondary' | 'ghost';
  /** Button size */
  size?: 'default' | 'sm' | 'lg';
  /** Whether the button is disabled */
  disabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Custom button text */
  children?: React.ReactNode;
}

/**
 * Generates a filename for the snapshot download
 * Format: playlist-title_YYYY-MM-DD.json
 */
function generateFilename(
  snapshot: PlaylistSnapshot,
  customFilename?: string,
): string {
  if (customFilename) {
    return `${customFilename}.json`;
  }

  // Sanitize playlist title for filename
  const sanitizedTitle = snapshot.playlistTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);

  // Format date as YYYY-MM-DD
  const date = new Date(snapshot.createdAt);
  const dateStr = date.toISOString().split('T')[0];

  return `${sanitizedTitle}_backup_${dateStr}.json`;
}

/**
 * Triggers a file download in the browser
 */
function downloadFile(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();

  // Cleanup
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * SnapshotDownload provides a button to download a playlist snapshot as a JSON file.
 *
 * Requirements:
 * - 11.2: Offer "Download Backup" option providing JSON file the user can save locally
 */
export function SnapshotDownload({
  snapshot,
  filename,
  onDownloadStart,
  onDownloadComplete,
  onDownloadError,
  variant = 'outline',
  size = 'default',
  disabled = false,
  className,
  children,
}: SnapshotDownloadProps) {
  const [isDownloading, setIsDownloading] = React.useState(false);

  const handleDownload = React.useCallback(() => {
    if (!snapshot) {
      onDownloadError?.(new Error('No snapshot available to download'));
      return;
    }

    setIsDownloading(true);
    onDownloadStart?.();

    try {
      // Export snapshot to JSON string
      const jsonContent = exportSnapshot(snapshot);

      // Generate filename
      const downloadFilename = generateFilename(snapshot, filename);

      // Trigger download
      downloadFile(jsonContent, downloadFilename);

      onDownloadComplete?.();
    } catch (error) {
      const err =
        error instanceof Error
          ? error
          : new Error('Failed to download snapshot');
      onDownloadError?.(err);
    } finally {
      setIsDownloading(false);
    }
  }, [
    snapshot,
    filename,
    onDownloadStart,
    onDownloadComplete,
    onDownloadError,
  ]);

  const isDisabled = disabled || !snapshot || isDownloading;

  return (
    <Button
      variant={variant}
      size={size}
      disabled={isDisabled}
      onClick={handleDownload}
      className={cn('gap-2', className)}
      aria-label={
        snapshot
          ? `Download backup for ${snapshot.playlistTitle}`
          : 'Download backup'
      }
    >
      <DownloadIcon className="h-4 w-4" />
      {children ?? (isDownloading ? 'Downloading...' : 'Download Backup')}
    </Button>
  );
}

// Download icon component
function DownloadIcon({ className }: { className?: string }) {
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
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="15" y2="3" />
    </svg>
  );
}

/**
 * Hook to use snapshot download functionality programmatically
 */
export function useSnapshotDownload() {
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [error, setError] = React.useState<Error | null>(null);

  const download = React.useCallback(
    (snapshot: PlaylistSnapshot, customFilename?: string): boolean => {
      setError(null);
      setIsDownloading(true);

      try {
        const jsonContent = exportSnapshot(snapshot);
        const downloadFilename = generateFilename(snapshot, customFilename);
        downloadFile(jsonContent, downloadFilename);
        setIsDownloading(false);
        return true;
      } catch (err) {
        const error =
          err instanceof Error ? err : new Error('Failed to download snapshot');
        setError(error);
        setIsDownloading(false);
        return false;
      }
    },
    [],
  );

  return {
    download,
    isDownloading,
    error,
    clearError: () => setError(null),
  };
}

// Export helper functions for testing
export { generateFilename, downloadFile };
