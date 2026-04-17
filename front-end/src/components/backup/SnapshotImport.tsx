'use client';

// SnapshotImport component - File upload interface for JSON snapshots
// Requirements: 11.7, 11.8 - Import backup and validate JSON structure

import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import {
  safeImportSnapshot,
  type SnapshotValidationResult,
} from '@/lib/backup';
import type { PlaylistSnapshot } from '@/lib/types';

export interface SnapshotImportProps {
  /** Callback when a valid snapshot is imported */
  onImport: (snapshot: PlaylistSnapshot) => void;
  /** Callback when validation fails */
  onValidationError?: (errors: string[]) => void;
  /** Callback when import starts (file selected) */
  onImportStart?: () => void;
  /** Whether the component is disabled */
  disabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Custom button text */
  children?: React.ReactNode;
  /** Accept attribute for file input */
  accept?: string;
}

export interface ImportState {
  status: 'idle' | 'loading' | 'success' | 'error';
  errors: string[];
  filename: string | null;
}

/**
 * SnapshotImport provides a file upload interface for importing playlist snapshots.
 *
 * Requirements:
 * - 11.7: Provide "Import Backup" option to upload a previously downloaded JSON snapshot
 * - 11.8: Validate the JSON structure and display a preview of videos to be restored
 */
export function SnapshotImport({
  onImport,
  onValidationError,
  onImportStart,
  disabled = false,
  className,
  children,
  accept = '.json,application/json',
}: SnapshotImportProps) {
  const [state, setState] = React.useState<ImportState>({
    status: 'idle',
    errors: [],
    filename: null,
  });
  const [isDragOver, setIsDragOver] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const resetState = React.useCallback(() => {
    setState({ status: 'idle', errors: [], filename: null });
  }, []);

  const processFile = React.useCallback(
    async (file: File) => {
      onImportStart?.();
      setState({ status: 'loading', errors: [], filename: file.name });

      try {
        const content = await readFileAsText(file);
        const { snapshot, validation } = safeImportSnapshot(content);

        if (validation.valid && snapshot) {
          setState({ status: 'success', errors: [], filename: file.name });
          onImport(snapshot);
        } else {
          setState({
            status: 'error',
            errors: validation.errors,
            filename: file.name,
          });
          onValidationError?.(validation.errors);
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Failed to read file';
        setState({
          status: 'error',
          errors: [errorMessage],
          filename: file.name,
        });
        onValidationError?.([errorMessage]);
      }
    },
    [onImport, onValidationError, onImportStart],
  );

  const handleFileChange = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
        processFile(file);
      }
      // Reset input value to allow re-selecting the same file
      event.target.value = '';
    },
    [processFile],
  );

  const handleDragOver = React.useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = React.useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = React.useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      event.stopPropagation();
      setIsDragOver(false);

      if (disabled) return;

      const file = event.dataTransfer.files?.[0];
      if (file) {
        // Validate file type
        if (!file.name.endsWith('.json') && file.type !== 'application/json') {
          setState({
            status: 'error',
            errors: ['Please select a JSON file'],
            filename: file.name,
          });
          onValidationError?.(['Please select a JSON file']);
          return;
        }
        processFile(file);
      }
    },
    [disabled, processFile, onValidationError],
  );

  const handleButtonClick = React.useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const isLoading = state.status === 'loading';
  const hasError = state.status === 'error';

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        disabled={disabled || isLoading}
        className="sr-only"
        aria-label="Upload snapshot file"
      />

      {/* Drop zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'relative flex flex-col items-center justify-center gap-4 rounded-lg border-2 border-dashed p-8 transition-colors',
          isDragOver && !disabled
            ? 'border-primary bg-primary/5'
            : 'border-muted-foreground/25 hover:border-muted-foreground/50',
          disabled && 'cursor-not-allowed opacity-50',
          hasError && 'border-destructive/50',
        )}
      >
        <UploadIcon className="h-10 w-10 text-muted-foreground" />

        <div className="text-center">
          <p className="text-sm text-muted-foreground">
            Drag and drop a JSON backup file here, or
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || isLoading}
          onClick={handleButtonClick}
          className="gap-2"
        >
          <FileIcon className="h-4 w-4" />
          {children ?? (isLoading ? 'Importing...' : 'Select File')}
        </Button>

        {state.filename ? (
          <p className="text-xs text-muted-foreground">
            {isLoading
              ? `Processing ${state.filename}...`
              : `Selected: ${state.filename}`}
          </p>
        ) : null}
      </div>

      {/* Error display */}
      {hasError && state.errors.length > 0 ? (
        <div className="rounded-md bg-destructive/10 p-3">
          <div className="flex items-start gap-2">
            <ErrorIcon className="mt-0.5 h-4 w-4 flex-shrink-0 text-destructive" />
            <div className="flex-1">
              <p className="text-sm font-medium text-destructive">
                Validation failed
              </p>
              <ul className="mt-1 list-inside list-disc text-xs text-destructive/80">
                {state.errors.slice(0, 5).map((error) => (
                  <li key={error}>{error}</li>
                ))}
                {state.errors.length > 5 ? (
                  <li>...and {state.errors.length - 5} more errors</li>
                ) : null}
              </ul>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetState}
              className="h-6 px-2 text-xs"
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Reads a file as text using FileReader
 */
function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file as text'));
      }
    };
    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };
    reader.readAsText(file);
  });
}

// Upload icon component
function UploadIcon({ className }: { className?: string }) {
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
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" x2="12" y1="3" y2="15" />
    </svg>
  );
}

// File icon component
function FileIcon({ className }: { className?: string }) {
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
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    </svg>
  );
}

// Error icon component
function ErrorIcon({ className }: { className?: string }) {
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
      <circle cx="12" cy="12" r="10" />
      <line x1="12" x2="12" y1="8" y2="12" />
      <line x1="12" x2="12.01" y1="16" y2="16" />
    </svg>
  );
}

/**
 * Hook to use snapshot import functionality programmatically
 */
export function useSnapshotImport() {
  const [state, setState] = React.useState<ImportState>({
    status: 'idle',
    errors: [],
    filename: null,
  });

  const importFromFile = React.useCallback(
    async (
      file: File,
    ): Promise<{
      snapshot: PlaylistSnapshot | null;
      validation: SnapshotValidationResult;
    }> => {
      setState({ status: 'loading', errors: [], filename: file.name });

      try {
        const content = await readFileAsText(file);
        const result = safeImportSnapshot(content);

        if (result.validation.valid && result.snapshot) {
          setState({ status: 'success', errors: [], filename: file.name });
        } else {
          setState({
            status: 'error',
            errors: result.validation.errors,
            filename: file.name,
          });
        }

        return result;
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Failed to read file';
        setState({
          status: 'error',
          errors: [errorMessage],
          filename: file.name,
        });
        return {
          snapshot: null,
          validation: { valid: false, errors: [errorMessage] },
        };
      }
    },
    [],
  );

  const importFromString = React.useCallback(
    (
      jsonString: string,
      filename?: string,
    ): {
      snapshot: PlaylistSnapshot | null;
      validation: SnapshotValidationResult;
    } => {
      setState({ status: 'loading', errors: [], filename: filename ?? null });

      const result = safeImportSnapshot(jsonString);

      if (result.validation.valid && result.snapshot) {
        setState({ status: 'success', errors: [], filename: filename ?? null });
      } else {
        setState({
          status: 'error',
          errors: result.validation.errors,
          filename: filename ?? null,
        });
      }

      return result;
    },
    [],
  );

  const reset = React.useCallback(() => {
    setState({ status: 'idle', errors: [], filename: null });
  }, []);

  return {
    state,
    importFromFile,
    importFromString,
    reset,
    isLoading: state.status === 'loading',
    hasError: state.status === 'error',
    isSuccess: state.status === 'success',
  };
}

// Export helper function for testing
export { readFileAsText };
