/**
 * Unit tests for backup utilities
 * Requirements: 11.1, 11.2, 11.7, 11.8
 */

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
} from './backup.api';
import type {
  Video,
  Playlist,
  PlaylistSnapshot,
  CategorySuggestion,
} from '../types';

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
    const videos = [createTestVideo('abc123'), createTestVideo('def456')];
    const hash = generateContentHashFromVideos(videos);
    expect(hash).toHaveLength(64);
  });

  it('should match hash from video IDs directly', () => {
    const videos = [createTestVideo('abc123'), createTestVideo('def456')];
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
    const videos = [createTestVideo('vid1'), createTestVideo('vid2')];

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
    const snapshot = createPlaylistSnapshotFromData(
      'PL456',
      'My Playlist',
      videos,
    );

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
    expect(result.errors.some((e) => e.includes('playlistId'))).toBe(true);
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
    expect(result.errors.some((e) => e.includes('contentHash'))).toBe(true);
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
    expect(result.errors.some((e) => e.includes('createdAt'))).toBe(true);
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
    expect(result.errors.some((e) => e.includes('videos[0]'))).toBe(true);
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
    expect(() => importSnapshot('not valid json')).toThrow(
      'Invalid JSON format',
    );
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
    const videos = [createTestVideo('vid1'), createTestVideo('vid2')];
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
    const oldSnapshot = createPlaylistSnapshot(playlist, [
      createTestVideo('vid1'),
    ]);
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
    const newSnapshot = createPlaylistSnapshot(playlist, [
      createTestVideo('vid1'),
    ]);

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

  it('should validate every field and nested metadata constraint in validateSnapshot, importSnapshot, and safeImportSnapshot', () => {
    const playlist = createTestPlaylist('PL_DEEP');
    const video = createTestVideo('vid_deep');
    const categories: CategorySuggestion[] = [
      { id: 'c1', name: 'Cat1', videoIds: ['vid_deep'], confidence: 0.9 },
    ];
    const original = createPlaylistSnapshot(playlist, [video], categories);
    const json = exportSnapshot(original);

    const imported = importSnapshot(json);
    expect(imported).toEqual(original);
    expect(imported.createdAt).toBe(original.createdAt);
    expect(imported.videos).toHaveLength(1);
    expect(imported.videos[0].videoId).toBe('vid_deep');
    expect(imported.videos[0].playlistItemId).toBe('PLI_vid_deep');
    expect(imported.videos[0].position).toBe(0);
    expect(imported.videos[0].metadata.channelName).toBe('Test Channel');
    expect(imported.categories).toEqual(categories);

    const safeRes = safeImportSnapshot(json);
    expect(safeRes.validation.valid).toBe(true);
    expect(safeRes.validation.errors).toEqual([]);
    expect(safeRes.snapshot).toEqual(original);

    // Non-hex 64-char contentHash
    const nonHexHash = {
      ...original,
      contentHash: 'z'.repeat(64),
    };
    const resNonHex = validateSnapshot(nonHexHash);
    expect(resNonHex.valid).toBe(false);
    expect(resNonHex.errors).toContain(
      'contentHash must contain only hexadecimal characters',
    );

    // Non-string playlistTitle, non-string createdAt, non-array videos
    const badTopLevel = validateSnapshot({
      playlistId: '',
      playlistTitle: 123,
      createdAt: 456,
      contentHash: 789,
      videos: 'not-an-array',
    });
    expect(badTopLevel.valid).toBe(false);
    expect(badTopLevel.errors).toEqual([
      'playlistId must be a non-empty string',
      'playlistTitle must be a string',
      'createdAt must be a string',
      'contentHash must be a 64-character hex string',
      'videos must be an array',
    ]);

    // Video entry not an object, negative/float position, and invalid metadata fields
    const badVideoEntries = validateSnapshot({
      ...original,
      videos: [
        null,
        {
          videoId: '',
          playlistItemId: '',
          title: 123,
          position: 1.5,
          metadata: {
            videoId: 1,
            title: 2,
            description: 3,
            tags: 'not-array',
            channelName: 4,
            channelCategory: 5,
            captions: 6,
            chapterTitles: 'not-array',
          },
        },
        {
          ...original.videos[0],
          position: -1,
          metadata: null,
        },
      ],
    });

    expect(badVideoEntries.valid).toBe(false);
    expect(badVideoEntries.errors).toEqual([
      'videos[0] must be an object',
      'videos[1].videoId must be a non-empty string',
      'videos[1].playlistItemId must be a non-empty string',
      'videos[1].title must be a string',
      'videos[1].position must be a non-negative integer',
      'videos[1].metadata.videoId must be a string',
      'videos[1].metadata.title must be a string',
      'videos[1].metadata.description must be a string',
      'videos[1].metadata.tags must be an array',
      'videos[1].metadata.channelName must be a string',
      'videos[1].metadata.channelCategory must be a string',
      'videos[1].metadata.captions must be a string if present',
      'videos[1].metadata.chapterTitles must be an array if present',
      'videos[2].position must be a non-negative integer',
      'videos[2].metadata must be an object',
    ]);
  });

  it('should cover comma separator in generateContentHash, empty id filtering in generateContentHashFromVideos, logMissingFields: false in createSnapshotVideoEntry, and compareSnapshots edge cases', () => {
    // 1. Comma separator in generateContentHash: ['ab', 'c'] vs ['a', 'bc']
    expect(generateContentHash(['ab', 'c'])).not.toBe(
      generateContentHash(['a', 'bc']),
    );

    // 2. generateContentHashFromVideos filters out empty/falsy video IDs
    const videosWithEmpty = [
      createTestVideo('vid1'),
      createTestVideo(''),
      createTestVideo('vid2'),
    ];
    expect(generateContentHashFromVideos(videosWithEmpty)).toBe(
      generateContentHash(['vid1', 'vid2']),
    );

    // 3. createSnapshotVideoEntry passes { logMissingFields: false } so console.warn is not called
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const videoMissingFields: Video = {
      ...createTestVideo('v-warn'),
      description: '',
      tags: [],
      channelName: '',
      channelCategory: '',
    };
    createSnapshotVideoEntry(videoMissingFields, 0);
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();

    // 4. importSnapshot exact error message with '; ' separator and safeImportSnapshot error message
    expect(() =>
      importSnapshot(
        JSON.stringify({
          playlistId: '',
          playlistTitle: 123,
          createdAt: 'bad',
          contentHash: 'short',
          videos: [],
        }),
      ),
    ).toThrow(
      'Invalid snapshot: playlistId must be a non-empty string; playlistTitle must be a string; createdAt must be a valid ISO date string; contentHash must be a 64-character hex string',
    );

    const safeBadJson = safeImportSnapshot('{bad json');
    expect(safeBadJson.validation.errors[0]).toMatch(
      /^Invalid JSON format: .+/,
    );

    // 5. compareSnapshots when both snapshots have common videos in same order PLUS an added/removed video at index 0
    const oldSnap: PlaylistSnapshot = {
      playlistId: 'PL1',
      playlistTitle: 'T',
      createdAt: '2024-01-01T00:00:00.000Z',
      contentHash: 'a'.repeat(64),
      videos: [
        {
          ...createSnapshotVideoEntry(createTestVideo('removed-vid'), 0),
          position: 0,
        },
        {
          ...createSnapshotVideoEntry(createTestVideo('common-1'), 1),
          position: 1,
        },
      ],
    };
    const newSnap: PlaylistSnapshot = {
      playlistId: 'PL1',
      playlistTitle: 'T',
      createdAt: '2024-01-01T00:00:00.000Z',
      contentHash: 'a'.repeat(64),
      videos: [
        {
          ...createSnapshotVideoEntry(createTestVideo('common-1'), 1),
          position: 1,
        },
        {
          ...createSnapshotVideoEntry(createTestVideo('added-vid'), 2),
          position: 2,
        },
      ],
    };
    const comparison = compareSnapshots(oldSnap, newSnap);
    expect(comparison.added).toEqual(['added-vid']);
    expect(comparison.removed).toEqual(['removed-vid']);
    expect(comparison.reordered).toBe(false);
    expect(comparison.unchanged).toBe(false);
  });
});
