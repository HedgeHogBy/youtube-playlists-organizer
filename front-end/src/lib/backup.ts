// Backup and snapshot utilities
// Requirements: 11.1, 11.2, 11.7, 11.8

import { createHash } from 'crypto';
import type {
  PlaylistSnapshot,
  Video,
  VideoMetadata,
  Playlist,
  CategorySuggestion,
} from './types';
import { extractVideoMetadata } from './youtube';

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

// ============================================
// Precision Difference Engine
// ============================================

export interface DiffEntry {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  duration: string;
  channelName: string;
  type: 'added' | 'removed' | 'reordered' | 'recategorized';
  oldPosition?: number;
  newPosition?: number;
  oldCategory?: string;
  newCategory?: string;
}

export interface WorkspaceDiff {
  added: DiffEntry[];
  removed: DiffEntry[];
  reordered: DiffEntry[];
  recategorized: DiffEntry[];
  all: DiffEntry[];
  unchanged: boolean;
}

/**
 * Calculates precision differences between the current active workspace state
 * and a selected historical snapshot (Option B category diffing included).
 *
 * @param activeVideos - Current flat list of Video objects
 * @param activeCategories - Current active categories suggestions in workspace
 * @param snapshot - Historical snapshot to compare against
 * @returns WorkspaceDiff containing sorted comparative lists of deltas
 */
export function calculateWorkspaceDiff(
  activeVideos: Video[],
  activeCategories: CategorySuggestion[],
  snapshot: PlaylistSnapshot,
): WorkspaceDiff {
  const activeIds = new Set(activeVideos.map((v) => v.id));
  const snapshotIds = new Set(snapshot.videos.map((v) => v.videoId));

  const added: DiffEntry[] = [];
  const removed: DiffEntry[] = [];
  const reordered: DiffEntry[] = [];
  const recategorized: DiffEntry[] = [];

  const activeMap = new Map(
    activeVideos.map((v, index) => [v.id, { video: v, index }]),
  );
  const snapshotMap = new Map(snapshot.videos.map((v) => [v.videoId, v]));

  const getActiveCategory = (videoId: string): string => {
    const cat = activeCategories.find((c) => c.videoIds.includes(videoId));
    return cat ? cat.name : 'Unassigned';
  };

  const getSnapshotCategory = (videoId: string): string => {
    if (!snapshot.categories) return 'Unassigned';
    const cat = snapshot.categories.find((c) => c.videoIds.includes(videoId));
    return cat ? cat.name : 'Unassigned';
  };

  // 1. Added
  activeVideos.forEach((video, index) => {
    if (!snapshotIds.has(video.id)) {
      added.push({
        videoId: video.id,
        title: video.title,
        thumbnailUrl: video.thumbnailUrl,
        duration: video.duration,
        channelName: video.channelName,
        type: 'added',
        newPosition: index,
      });
    }
  });

  // 2. Removed
  snapshot.videos.forEach((entry) => {
    if (!activeIds.has(entry.videoId)) {
      removed.push({
        videoId: entry.videoId,
        title: entry.title,
        thumbnailUrl: `https://i.ytimg.com/vi/${entry.videoId}/mqdefault.jpg`,
        duration: '',
        channelName: entry.metadata.channelName,
        type: 'removed',
        oldPosition: entry.position,
      });
    }
  });

  // 3. Reordered & Recategorized
  const commonIds = Array.from(snapshotIds).filter((id) => activeIds.has(id));

  commonIds.forEach((id) => {
    const activeInfo = activeMap.get(id)!;
    const snapInfo = snapshotMap.get(id)!;

    // Position checks
    if (activeInfo.index !== snapInfo.position) {
      reordered.push({
        videoId: id,
        title: activeInfo.video.title,
        thumbnailUrl: activeInfo.video.thumbnailUrl,
        duration: activeInfo.video.duration,
        channelName: activeInfo.video.channelName,
        type: 'reordered',
        oldPosition: snapInfo.position,
        newPosition: activeInfo.index,
      });
    }

    // Category checks
    const oldCat = getSnapshotCategory(id);
    const newCat = getActiveCategory(id);
    if (oldCat !== newCat) {
      recategorized.push({
        videoId: id,
        title: activeInfo.video.title,
        thumbnailUrl: activeInfo.video.thumbnailUrl,
        duration: activeInfo.video.duration,
        channelName: activeInfo.video.channelName,
        type: 'recategorized',
        oldCategory: oldCat,
        newCategory: newCat,
      });
    }
  });

  const all = [...added, ...removed, ...reordered, ...recategorized];
  const unchanged = all.length === 0;

  return { added, removed, reordered, recategorized, all, unchanged };
}
