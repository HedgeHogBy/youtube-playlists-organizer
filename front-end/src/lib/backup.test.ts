/**
 * Unit tests for backup utilities
 * Requirements: 11.1, 11.2, 11.7, 11.8
 */

import { describe, it, expect } from 'vitest';
import {
  generateContentHash,
  generateContentHashFromVideos,
  createPlaylistSnapshot,
  createPlaylistSnapshotFromData,
  createSnapshotVideoEntry,
  validateSnapshot,
  exportSnapshot,
  importSnapshot,
  safeImportSnapshot,
  getSnapshotVideoCount,
  getSnapshotVideoIds,
  verifySnapshotContentHash,
  compareSnapshots,
} from './backup';
import type { Video, Playlist, PlaylistSnapshot } from './types';

// ============================================
// Test Fixtures
// ============================================

const createTestVideo = (id: string): Video => ({
  id,
  playlistItemId: `PLI_${id}`,
  title: `Test Video ${id}`,
  description: `Description for video ${id}`,
  tags: ['tag1', 'tag2'],
  categoryId: '22',
  thumbnailUrl: `https://example.com/thumb/${id}.jpg`,
  duration: '10:30',
  channelName: 'Test Channel',
  channelCategory: 'Entertainment',
  publishedAt: '2024-01-01T00:00:00.000Z',
});

const createTestPlaylist = (id: string): Playlist => ({
  id,
  title: `Test Playlist ${id}`,
  description: 'Test playlist description',
  thumbnailUrl: 'https://example.com/playlist.jpg',
  videoCount: 5,
  updatedAt: '2024-01-01T00:00:00.000Z',
  isWatchLater: false,
});

// ============================================
// Content Hash Tests
// ============================================

describe('generateContentHash', () => {
  it('should generate a 64-character hex hash', () => {
    const hash = generateContentHash(['video1', 'video2', 'video3']);
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('should generate consistent hash for same video IDs', () => {
    const ids = ['abc123', 'def456', 'ghi789'];
    const hash1 = generateContentHash(ids);
    const hash2 = generateContentHash(ids);
    expect(hash1).toBe(hash2);
  });

  it('should generate same hash regardless of input order', () => {
    const hash1 = generateContentHash(['video1', 'video2', 'video3']);
    const hash2 = generateContentHash(['video3', 'video1', 'video2']);
    expect(hash1).toBe(hash2);
  });

  it('should generate different hash for different video IDs', () => {
    const hash1 = generateContentHash(['video1', 'video2']);
    const hash2 = generateContentHash(['video1', 'video3']);
    expect(hash1).not.toBe(hash2);
  });

  it('should handle empty array', () => {
    const hash = generateContentHash([]);
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('generateContentHashFromVideos', () => {
  it('should generate hash from video objects', () => {
    const videos = [
      createTestVideo('abc123'),
      createTestVideo('def456'),
    ];
    const hash = generateContentHashFromVideos(videos);
    expect(hash).toHaveLength(64);
  });

  it('should match hash from video IDs directly', () => {
    const videos = [
      createTestVideo('abc123'),
      createTestVideo('def456'),
    ];
    const hashFromVideos = generateContentHashFromVideos(videos);
    const hashFromIds = generateContentHash(['abc123', 'def456']);
    expect(hashFromVideos).toBe(hashFromIds);
  });
});


// ============================================
// Snapshot Creation Tests
// ============================================

describe('createSnapshotVideoEntry', () => {
  it('should create entry with correct fields', () => {
    const video = createTestVideo('test123');
    const entry = createSnapshotVideoEntry(video, 5);

    expect(entry.videoId).toBe('test123');
    expect(entry.playlistItemId).toBe('PLI_test123');
    expect(entry.title).toBe('Test Video test123');
    expect(entry.position).toBe(5);
    expect(entry.metadata).toBeDefined();
    expect(entry.metadata.videoId).toBe('test123');
  });

  it('should extract metadata correctly', () => {
    const video = createTestVideo('vid1');
    video.tags = ['music', 'rock'];
    video.channelName = 'Music Channel';
    
    const entry = createSnapshotVideoEntry(video, 0);
    
    expect(entry.metadata.tags).toEqual(['music', 'rock']);
    expect(entry.metadata.channelName).toBe('Music Channel');
  });
});

describe('createPlaylistSnapshot', () => {
  it('should create snapshot with all required fields', () => {
    const playlist = createTestPlaylist('PL123');
    const videos = [
      createTestVideo('vid1'),
      createTestVideo('vid2'),
      createTestVideo('vid3'),
    ];

    const snapshot = createPlaylistSnapshot(playlist, videos);

    expect(snapshot.playlistId).toBe('PL123');
    expect(snapshot.playlistTitle).toBe('Test Playlist PL123');
    expect(snapshot.createdAt).toBeDefined();
    expect(new Date(snapshot.createdAt).getTime()).not.toBeNaN();
    expect(snapshot.videos).toHaveLength(3);
    expect(snapshot.contentHash).toHaveLength(64);
  });

  it('should preserve video positions', () => {
    const playlist = createTestPlaylist('PL123');
    const videos = [
      createTestVideo('vid1'),
      createTestVideo('vid2'),
    ];

    const snapshot = createPlaylistSnapshot(playlist, videos);

    expect(snapshot.videos[0].position).toBe(0);
    expect(snapshot.videos[1].position).toBe(1);
  });

  it('should handle empty video list', () => {
    const playlist = createTestPlaylist('PL123');
    const snapshot = createPlaylistSnapshot(playlist, []);

    expect(snapshot.videos).toHaveLength(0);
    expect(snapshot.contentHash).toHaveLength(64);
  });
});

describe('createPlaylistSnapshotFromData', () => {
  it('should create snapshot from raw data', () => {
    const videos = [createTestVideo('vid1')];
    const snapshot = createPlaylistSnapshotFromData('PL456', 'My Playlist', videos);

    expect(snapshot.playlistId).toBe('PL456');
    expect(snapshot.playlistTitle).toBe('My Playlist');
    expect(snapshot.videos).toHaveLength(1);
  });
});

// ============================================
// Snapshot Validation Tests
// ============================================

describe('validateSnapshot', () => {
  it('should validate a correct snapshot', () => {
    const playlist = createTestPlaylist('PL123');
    const videos = [createTestVideo('vid1')];
    const snapshot = createPlaylistSnapshot(playlist, videos);

    const result = validateSnapshot(snapshot);

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('should reject non-object input', () => {
    const result = validateSnapshot(null);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Snapshot must be an object');
  });

  it('should reject missing playlistId', () => {
    const snapshot = {
      playlistTitle: 'Test',
      createdAt: new Date().toISOString(),
      videos: [],
      contentHash: 'a'.repeat(64),
    };

    const result = validateSnapshot(snapshot);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('playlistId'))).toBe(true);
  });

  it('should reject invalid contentHash length', () => {
    const snapshot = {
      playlistId: 'PL123',
      playlistTitle: 'Test',
      createdAt: new Date().toISOString(),
      videos: [],
      contentHash: 'tooshort',
    };

    const result = validateSnapshot(snapshot);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('contentHash'))).toBe(true);
  });

  it('should reject invalid date format', () => {
    const snapshot = {
      playlistId: 'PL123',
      playlistTitle: 'Test',
      createdAt: 'not-a-date',
      videos: [],
      contentHash: 'a'.repeat(64),
    };

    const result = validateSnapshot(snapshot);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('createdAt'))).toBe(true);
  });

  it('should validate video entries', () => {
    const snapshot = {
      playlistId: 'PL123',
      playlistTitle: 'Test',
      createdAt: new Date().toISOString(),
      videos: [{ invalid: 'entry' }],
      contentHash: 'a'.repeat(64),
    };

    const result = validateSnapshot(snapshot);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('videos[0]'))).toBe(true);
  });
});


// ============================================
// Export/Import Tests
// ============================================

describe('exportSnapshot', () => {
  it('should export snapshot as JSON string', () => {
    const playlist = createTestPlaylist('PL123');
    const videos = [createTestVideo('vid1')];
    const snapshot = createPlaylistSnapshot(playlist, videos);

    const json = exportSnapshot(snapshot);

    expect(typeof json).toBe('string');
    expect(() => JSON.parse(json)).not.toThrow();
  });

  it('should produce valid JSON that can be re-imported', () => {
    const playlist = createTestPlaylist('PL123');
    const videos = [createTestVideo('vid1')];
    const snapshot = createPlaylistSnapshot(playlist, videos);

    const json = exportSnapshot(snapshot);
    const imported = importSnapshot(json);

    expect(imported.playlistId).toBe(snapshot.playlistId);
    expect(imported.videos).toHaveLength(snapshot.videos.length);
  });
});

describe('importSnapshot', () => {
  it('should import valid JSON snapshot', () => {
    const playlist = createTestPlaylist('PL123');
    const videos = [createTestVideo('vid1')];
    const original = createPlaylistSnapshot(playlist, videos);
    const json = exportSnapshot(original);

    const imported = importSnapshot(json);

    expect(imported.playlistId).toBe(original.playlistId);
    expect(imported.playlistTitle).toBe(original.playlistTitle);
    expect(imported.contentHash).toBe(original.contentHash);
  });

  it('should throw on invalid JSON', () => {
    expect(() => importSnapshot('not valid json')).toThrow('Invalid JSON format');
  });

  it('should throw on invalid snapshot structure', () => {
    const invalidJson = JSON.stringify({ foo: 'bar' });
    expect(() => importSnapshot(invalidJson)).toThrow('Invalid snapshot');
  });
});

describe('safeImportSnapshot', () => {
  it('should return snapshot and valid result for valid JSON', () => {
    const playlist = createTestPlaylist('PL123');
    const videos = [createTestVideo('vid1')];
    const original = createPlaylistSnapshot(playlist, videos);
    const json = exportSnapshot(original);

    const result = safeImportSnapshot(json);

    expect(result.snapshot).not.toBeNull();
    expect(result.validation.valid).toBe(true);
  });

  it('should return null snapshot and errors for invalid JSON', () => {
    const result = safeImportSnapshot('not json');

    expect(result.snapshot).toBeNull();
    expect(result.validation.valid).toBe(false);
    expect(result.validation.errors.length).toBeGreaterThan(0);
  });

  it('should return null snapshot and errors for invalid structure', () => {
    const result = safeImportSnapshot('{"foo": "bar"}');

    expect(result.snapshot).toBeNull();
    expect(result.validation.valid).toBe(false);
  });
});

// ============================================
// Utility Function Tests
// ============================================

describe('getSnapshotVideoCount', () => {
  it('should return correct video count', () => {
    const playlist = createTestPlaylist('PL123');
    const videos = [
      createTestVideo('vid1'),
      createTestVideo('vid2'),
      createTestVideo('vid3'),
    ];
    const snapshot = createPlaylistSnapshot(playlist, videos);

    expect(getSnapshotVideoCount(snapshot)).toBe(3);
  });

  it('should return 0 for empty snapshot', () => {
    const playlist = createTestPlaylist('PL123');
    const snapshot = createPlaylistSnapshot(playlist, []);

    expect(getSnapshotVideoCount(snapshot)).toBe(0);
  });
});

describe('getSnapshotVideoIds', () => {
  it('should return all video IDs', () => {
    const playlist = createTestPlaylist('PL123');
    const videos = [
      createTestVideo('vid1'),
      createTestVideo('vid2'),
    ];
    const snapshot = createPlaylistSnapshot(playlist, videos);

    const ids = getSnapshotVideoIds(snapshot);

    expect(ids).toEqual(['vid1', 'vid2']);
  });
});

describe('verifySnapshotContentHash', () => {
  it('should return true for valid hash', () => {
    const playlist = createTestPlaylist('PL123');
    const videos = [createTestVideo('vid1')];
    const snapshot = createPlaylistSnapshot(playlist, videos);

    expect(verifySnapshotContentHash(snapshot)).toBe(true);
  });

  it('should return false for tampered hash', () => {
    const playlist = createTestPlaylist('PL123');
    const videos = [createTestVideo('vid1')];
    const snapshot = createPlaylistSnapshot(playlist, videos);
    
    // Tamper with the hash
    const tampered: PlaylistSnapshot = {
      ...snapshot,
      contentHash: 'b'.repeat(64),
    };

    expect(verifySnapshotContentHash(tampered)).toBe(false);
  });
});

describe('compareSnapshots', () => {
  it('should detect added videos', () => {
    const playlist = createTestPlaylist('PL123');
    const oldSnapshot = createPlaylistSnapshot(playlist, [createTestVideo('vid1')]);
    const newSnapshot = createPlaylistSnapshot(playlist, [
      createTestVideo('vid1'),
      createTestVideo('vid2'),
    ]);

    const diff = compareSnapshots(oldSnapshot, newSnapshot);

    expect(diff.added).toEqual(['vid2']);
    expect(diff.removed).toEqual([]);
    expect(diff.unchanged).toBe(false);
  });

  it('should detect removed videos', () => {
    const playlist = createTestPlaylist('PL123');
    const oldSnapshot = createPlaylistSnapshot(playlist, [
      createTestVideo('vid1'),
      createTestVideo('vid2'),
    ]);
    const newSnapshot = createPlaylistSnapshot(playlist, [createTestVideo('vid1')]);

    const diff = compareSnapshots(oldSnapshot, newSnapshot);

    expect(diff.added).toEqual([]);
    expect(diff.removed).toEqual(['vid2']);
    expect(diff.unchanged).toBe(false);
  });

  it('should detect reordered videos', () => {
    const playlist = createTestPlaylist('PL123');
    const oldSnapshot = createPlaylistSnapshot(playlist, [
      createTestVideo('vid1'),
      createTestVideo('vid2'),
    ]);
    const newSnapshot = createPlaylistSnapshot(playlist, [
      createTestVideo('vid2'),
      createTestVideo('vid1'),
    ]);

    const diff = compareSnapshots(oldSnapshot, newSnapshot);

    expect(diff.reordered).toBe(true);
    expect(diff.unchanged).toBe(false);
  });

  it('should detect unchanged snapshots', () => {
    const playlist = createTestPlaylist('PL123');
    const videos = [createTestVideo('vid1'), createTestVideo('vid2')];
    const oldSnapshot = createPlaylistSnapshot(playlist, videos);
    const newSnapshot = createPlaylistSnapshot(playlist, videos);

    const diff = compareSnapshots(oldSnapshot, newSnapshot);

    expect(diff.unchanged).toBe(true);
    expect(diff.added).toEqual([]);
    expect(diff.removed).toEqual([]);
    expect(diff.reordered).toBe(false);
  });
});
