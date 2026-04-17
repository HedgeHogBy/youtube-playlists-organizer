// Utility functions for RestorePreview component
// Requirements: 11.8

import { validateSnapshot, verifySnapshotContentHash } from '@/lib/backup';
import type { PlaylistSnapshot } from '@/lib/types';
import type { ValidationStatus } from './types';

/**
 * Validates a snapshot and returns detailed status
 */
export function getValidationStatus(
  snapshot: PlaylistSnapshot | null,
): ValidationStatus {
  if (!snapshot) {
    return {
      isValid: false,
      errors: ['No snapshot provided'],
      warnings: [],
      hashValid: false,
    };
  }

  const validation = validateSnapshot(snapshot);
  const hashValid = verifySnapshotContentHash(snapshot);
  const warnings: string[] = [];

  // Add warning if hash doesn't match (possible tampering or corruption)
  if (!hashValid) {
    warnings.push('Content hash mismatch - snapshot may have been modified');
  }

  // Add warning if snapshot is old (> 30 days)
  const snapshotDate = new Date(snapshot.createdAt);
  const daysSinceCreation = Math.floor(
    (Date.now() - snapshotDate.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (daysSinceCreation > 30) {
    warnings.push(
      `Snapshot is ${daysSinceCreation} days old - videos may have changed`,
    );
  }

  return {
    isValid: validation.valid,
    errors: validation.errors,
    warnings,
    hashValid,
  };
}

/**
 * Formats a date string for display
 */
export function formatDate(isoDate: string): string {
  const date = new Date(isoDate);
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
