// Backup and snapshot utilities
// Requirements: 11.1, 11.2, 11.7, 11.8

import { createHash } from 'crypto';
import type {
  PlaylistSnapshot,
  Video,
  VideoMetadata,
  Playlist,
  CategorySuggestion,
} from '../types';
import { extractVideoMetadata } from '../youtube/youtube.api';

export const CACHE_EXPIRATION_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Backup service interface
 * Defines the contract for backup operations
 */
export interface BackupService {
  createSnapshot(
    accessToken: string,
    playlistId: string,
  ): Promise<PlaylistSnapshot>;
  exportSnapshot(snapshot: PlaylistSnapshot): string;
  importSnapshot(jsonData: string): PlaylistSnapshot;
  validateSnapshot(snapshot: PlaylistSnapshot): {
    valid: boolean;
    errors: string[];
  };
}

// ============================================
// Content Hash Generation
// Requirements: 11.1, 11.4
// ============================================

/**
 * Generates a SHA-256 content hash from video IDs
 * This hash is used as a cache key to detect playlist content changes
 *
 * Requirements: 11.1 - Generate content hash from video IDs for cache key
 *
 * @param videoIds - Array of video IDs in the playlist
 * @returns SHA-256 hash string (64 hex characters)
 */
export function generateContentHash(videoIds: string[]): string {
  // Sort video IDs to ensure consistent hash regardless of order
  const sortedIds = [...videoIds].sort();
  const content = sortedIds.join(',');

  return createHash('sha256').update(content).digest('hex');
}

/**
 * Generates content hash from an array of videos
 * Convenience function that extracts video IDs first
 *
 * @param videos - Array of Video objects
 * @returns SHA-256 hash string (64 hex characters)
 */
export function generateContentHashFromVideos(videos: Video[]): string {
  const videoIds = videos.map((v) => v.id).filter((id) => id && id.length > 0);
  return generateContentHash(videoIds);
}

// ============================================
// Snapshot Creation
// Requirements: 11.1
// ============================================

/**
 * Snapshot video entry with position and metadata
 */
export interface SnapshotVideoEntry {
  videoId: string;
  playlistItemId: string;
  title: string;
  position: number;
  metadata: VideoMetadata;
}

/**
 * Creates a snapshot video entry from a Video object
 *
 * @param video - Video object to convert
 * @param position - Position in the playlist (0-indexed)
 * @returns SnapshotVideoEntry with all required fields
 */
export function createSnapshotVideoEntry(
  video: Video,
  position: number,
): SnapshotVideoEntry {
  // Extract metadata using the existing extraction function
  const { metadata } = extractVideoMetadata(video, { logMissingFields: false });

  return {
    videoId: video.id,
    playlistItemId: video.playlistItemId,
    title: video.title,
    position,
    metadata,
  };
}

/**
 * Creates a playlist snapshot from videos
 * Requirements: 11.1 - Create playlist snapshot containing video IDs, titles, positions, and metadata
 *
 * This function captures the complete state of a playlist at a point in time,
 * including all video metadata needed for restoration.
 *
 * @param playlist - The playlist being snapshotted
 * @param videos - Array of videos in the playlist
 * @returns PlaylistSnapshot with all video data and content hash
 */
export function createPlaylistSnapshot(
  playlist: Playlist,
  videos: Video[],
  categories?: CategorySuggestion[],
): PlaylistSnapshot {
  // Create snapshot entries for each video with position
  const snapshotVideos: SnapshotVideoEntry[] = videos.map((video, index) =>
    createSnapshotVideoEntry(video, index),
  );

  // Generate content hash from video IDs
  const contentHash = generateContentHashFromVideos(videos);

  return {
    playlistId: playlist.id,
    playlistTitle: playlist.title,
    createdAt: new Date().toISOString(),
    videos: snapshotVideos,
    contentHash,
    categories,
  };
}

/**
 * Creates a playlist snapshot from raw data (without Playlist object)
 * Useful when you only have the playlist ID and title
 *
 * @param playlistId - The playlist ID
 * @param playlistTitle - The playlist title
 * @param videos - Array of videos in the playlist
 * @param categories - Optional array of current categories suggestions/assignments
 * @returns PlaylistSnapshot with all video data and content hash
 */
export function createPlaylistSnapshotFromData(
  playlistId: string,
  playlistTitle: string,
  videos: Video[],
  categories?: CategorySuggestion[],
): PlaylistSnapshot {
  const snapshotVideos: SnapshotVideoEntry[] = videos.map((video, index) =>
    createSnapshotVideoEntry(video, index),
  );

  const contentHash = generateContentHashFromVideos(videos);

  return {
    playlistId,
    playlistTitle,
    createdAt: new Date().toISOString(),
    videos: snapshotVideos,
    contentHash,
    categories,
  };
}

// ============================================
// Snapshot Validation
// Requirements: 11.8
// ============================================

/**
 * Validation result for snapshot validation
 */
export interface SnapshotValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validates a PlaylistSnapshot object structure
 * Requirements: 11.8 - Validate JSON structure and display preview
 *
 * Checks that all required fields are present and have correct types.
 *
 * @param snapshot - The snapshot to validate
 * @returns Validation result with any errors found
 */
export function validateSnapshot(snapshot: unknown): SnapshotValidationResult {
  const errors: string[] = [];

  // Check if snapshot is an object
  if (!snapshot || typeof snapshot !== 'object') {
    return { valid: false, errors: ['Snapshot must be an object'] };
  }

  const s = snapshot as Record<string, unknown>;

  // Validate required string fields
  if (typeof s.playlistId !== 'string' || s.playlistId.length === 0) {
    errors.push('playlistId must be a non-empty string');
  }

  if (typeof s.playlistTitle !== 'string') {
    errors.push('playlistTitle must be a string');
  }

  if (typeof s.createdAt !== 'string') {
    errors.push('createdAt must be a string');
  } else {
    // Validate ISO date format
    const date = new Date(s.createdAt);
    if (isNaN(date.getTime())) {
      errors.push('createdAt must be a valid ISO date string');
    }
  }

  if (typeof s.contentHash !== 'string' || s.contentHash.length !== 64) {
    errors.push('contentHash must be a 64-character hex string');
  } else if (!/^[0-9a-f]{64}$/i.test(s.contentHash)) {
    errors.push('contentHash must contain only hexadecimal characters');
  }

  // Validate videos array
  if (!Array.isArray(s.videos)) {
    errors.push('videos must be an array');
  } else {
    // Validate each video entry
    s.videos.forEach((video, index) => {
      const videoErrors = validateSnapshotVideoEntry(video, index);
      errors.push(...videoErrors);
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validates a single video entry in a snapshot
 *
 * @param video - The video entry to validate
 * @param index - The index in the videos array (for error messages)
 * @returns Array of error messages (empty if valid)
 */
function validateSnapshotVideoEntry(video: unknown, index: number): string[] {
  const errors: string[] = [];
  const prefix = `videos[${index}]`;

  if (!video || typeof video !== 'object') {
    return [`${prefix} must be an object`];
  }

  const v = video as Record<string, unknown>;

  if (typeof v.videoId !== 'string' || v.videoId.length === 0) {
    errors.push(`${prefix}.videoId must be a non-empty string`);
  }

  if (typeof v.playlistItemId !== 'string' || v.playlistItemId.length === 0) {
    errors.push(`${prefix}.playlistItemId must be a non-empty string`);
  }

  if (typeof v.title !== 'string') {
    errors.push(`${prefix}.title must be a string`);
  }

  if (
    typeof v.position !== 'number' ||
    v.position < 0 ||
    !Number.isInteger(v.position)
  ) {
    errors.push(`${prefix}.position must be a non-negative integer`);
  }

  // Validate metadata
  if (!v.metadata || typeof v.metadata !== 'object') {
    errors.push(`${prefix}.metadata must be an object`);
  } else {
    const metadataErrors = validateVideoMetadata(
      v.metadata,
      `${prefix}.metadata`,
    );
    errors.push(...metadataErrors);
  }

  return errors;
}

/**
 * Validates VideoMetadata structure
 *
 * @param metadata - The metadata to validate
 * @param prefix - Prefix for error messages
 * @returns Array of error messages (empty if valid)
 */
function validateVideoMetadata(metadata: unknown, prefix: string): string[] {
  const errors: string[] = [];

  if (!metadata || typeof metadata !== 'object') {
    return [`${prefix} must be an object`];
  }

  const m = metadata as Record<string, unknown>;

  if (typeof m.videoId !== 'string') {
    errors.push(`${prefix}.videoId must be a string`);
  }

  if (typeof m.title !== 'string') {
    errors.push(`${prefix}.title must be a string`);
  }

  if (typeof m.description !== 'string') {
    errors.push(`${prefix}.description must be a string`);
  }

  if (!Array.isArray(m.tags)) {
    errors.push(`${prefix}.tags must be an array`);
  }

  if (typeof m.channelName !== 'string') {
    errors.push(`${prefix}.channelName must be a string`);
  }

  if (typeof m.channelCategory !== 'string') {
    errors.push(`${prefix}.channelCategory must be a string`);
  }

  // Optional fields - validate type if present
  if (m.captions !== undefined && typeof m.captions !== 'string') {
    errors.push(`${prefix}.captions must be a string if present`);
  }

  if (m.chapterTitles !== undefined && !Array.isArray(m.chapterTitles)) {
    errors.push(`${prefix}.chapterTitles must be an array if present`);
  }

  return errors;
}

// ============================================
// Snapshot Export/Import
// Requirements: 11.2, 11.7
// ============================================

/**
 * Exports a playlist snapshot to JSON string
 * Requirements: 11.2 - Offer "Download Backup" option providing JSON file
 *
 * @param snapshot - The snapshot to export
 * @returns JSON string representation of the snapshot
 */
export function exportSnapshot(snapshot: PlaylistSnapshot): string {
  return JSON.stringify(snapshot, null, 2);
}

/**
 * Imports a playlist snapshot from JSON string
 * Requirements: 11.7 - Provide "Import Backup" option to upload JSON snapshot
 *
 * @param jsonData - JSON string to parse
 * @returns Parsed PlaylistSnapshot
 * @throws Error if JSON is invalid or doesn't match expected structure
 */
export function importSnapshot(jsonData: string): PlaylistSnapshot {
  let parsed: unknown;

  try {
    parsed = JSON.parse(jsonData);
  } catch {
    throw new Error('Invalid JSON format');
  }

  // Validate the parsed data
  const validation = validateSnapshot(parsed);

  if (!validation.valid) {
    throw new Error(`Invalid snapshot: ${validation.errors.join('; ')}`);
  }

  return parsed as PlaylistSnapshot;
}

/**
 * Safely imports a snapshot with validation result
 * Returns validation errors instead of throwing
 *
 * @param jsonData - JSON string to parse
 * @returns Object with snapshot (if valid) and validation result
 */
export function safeImportSnapshot(jsonData: string): {
  snapshot: PlaylistSnapshot | null;
  validation: SnapshotValidationResult;
} {
  let parsed: unknown;

  try {
    parsed = JSON.parse(jsonData);
  } catch (e) {
    return {
      snapshot: null,
      validation: {
        valid: false,
        errors: [
          `Invalid JSON format: ${e instanceof Error ? e.message : 'Unknown error'}`,
        ],
      },
    };
  }

  const validation = validateSnapshot(parsed);

  return {
    snapshot: validation.valid ? (parsed as PlaylistSnapshot) : null,
    validation,
  };
}

// ============================================
// Snapshot Utilities
// ============================================

/**
 * Gets the video count from a snapshot
 *
 * @param snapshot - The snapshot to count videos from
 * @returns Number of videos in the snapshot
 */
export function getSnapshotVideoCount(snapshot: PlaylistSnapshot): number {
  return snapshot.videos.length;
}

/**
 * Gets video IDs from a snapshot
 *
 * @param snapshot - The snapshot to extract video IDs from
 * @returns Array of video IDs
 */
export function getSnapshotVideoIds(snapshot: PlaylistSnapshot): string[] {
  return snapshot.videos.map((v) => v.videoId);
}

/**
 * Verifies that a snapshot's content hash matches its videos
 * Useful for detecting tampering or corruption
 *
 * @param snapshot - The snapshot to verify
 * @returns true if the content hash is valid
 */
export function verifySnapshotContentHash(snapshot: PlaylistSnapshot): boolean {
  const videoIds = getSnapshotVideoIds(snapshot);
  const expectedHash = generateContentHash(videoIds);
  return snapshot.contentHash === expectedHash;
}

/**
 * Compares two snapshots to detect changes
 *
 * @param oldSnapshot - The older snapshot
 * @param newSnapshot - The newer snapshot
 * @returns Object describing the differences
 */
export function compareSnapshots(
  oldSnapshot: PlaylistSnapshot,
  newSnapshot: PlaylistSnapshot,
): {
  added: string[];
  removed: string[];
  reordered: boolean;
  unchanged: boolean;
} {
  const oldIds = new Set(getSnapshotVideoIds(oldSnapshot));
  const newIds = new Set(getSnapshotVideoIds(newSnapshot));

  const added = Array.from(newIds).filter((id) => !oldIds.has(id));
  const removed = Array.from(oldIds).filter((id) => !newIds.has(id));

  // Check if order changed (for videos that exist in both)
  const commonIds = Array.from(oldIds).filter((id) => newIds.has(id));
  const oldPositions = new Map(
    oldSnapshot.videos
      .filter((v) => commonIds.includes(v.videoId))
      .map((v) => [v.videoId, v.position]),
  );
  const newPositions = new Map(
    newSnapshot.videos
      .filter((v) => commonIds.includes(v.videoId))
      .map((v) => [v.videoId, v.position]),
  );

  let reordered = false;
  for (const id of commonIds) {
    if (oldPositions.get(id) !== newPositions.get(id)) {
      reordered = true;
      break;
    }
  }

  const unchanged = added.length === 0 && removed.length === 0 && !reordered;

  return { added, removed, reordered, unchanged };
}
