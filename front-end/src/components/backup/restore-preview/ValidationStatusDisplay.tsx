'use client';

// ValidationStatusDisplay component - Shows validation status with errors and warnings
// Requirements: 11.8

import type { ValidationStatusDisplayProps } from './types';
import { CheckIcon, ErrorIcon, WarningIcon } from './icons';

/**
 * ValidationStatusDisplay - Shows validation status with errors and warnings
 */
export function ValidationStatusDisplay({
  status,
}: ValidationStatusDisplayProps) {
  if (status.isValid && status.warnings.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-md bg-green-500/10 p-3 text-green-700 dark:text-green-400">
        <CheckIcon className="h-5 w-5 flex-shrink-0" />
        <span className="text-sm font-medium">
          Snapshot is valid and ready to restore
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Errors */}
      {status.errors.length > 0 && (
        <div className="rounded-md bg-destructive/10 p-3">
          <div className="flex items-start gap-2">
            <ErrorIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-destructive" />
            <div className="flex-1">
              <p className="text-sm font-medium text-destructive">
                Validation errors
              </p>
              <ul className="mt-1 list-inside list-disc text-xs text-destructive/80">
                {status.errors.slice(0, 5).map((error) => (
                  <li key={error}>{error}</li>
                ))}
                {status.errors.length > 5 && (
                  <li>...and {status.errors.length - 5} more errors</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Warnings */}
      {status.warnings.length > 0 && (
        <div className="rounded-md bg-yellow-500/10 p-3">
          <div className="flex items-start gap-2">
            <WarningIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-yellow-600 dark:text-yellow-500" />
            <div className="flex-1">
              <p className="text-sm font-medium text-yellow-700 dark:text-yellow-500">
                Warnings
              </p>
              <ul className="mt-1 list-inside list-disc text-xs text-yellow-600/80 dark:text-yellow-500/80">
                {status.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
