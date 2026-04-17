/**
 * Property-based tests for backup utilities
 * Requirements: 11.1, 11.2, 11.4, 11.6, 11.7, 11.8, 11.9
 */

import * as fc from 'fast-check';
import {
  createPlaylistSnapshot,
  createPlaylistSnapshotFromData,
  getSnapshotVideoIds,
  getSnapshotVideoCount,
  validateSnapshot,
} from './backup.api';
import {
  playlistArbitrary,
  videoArbitrary,
  playlistSnapshotArbitrary,
} from '../test/arbitraries';
import type { Video } from '../types';

// ============================================
// Property 24: Snapshot Completeness
// **Feature: youtube-playlist-organizer, Property 24: Snapshot Completeness**
// **Validates: Requirements 11.1**
// ============================================

describe('Property 24: Snapshot Completeness', () => {
  it('should capture all video IDs from the original playlist', () => {
    fc.assert(
      fc.property(
        playlistArbitrary,
        fc.array(videoArbitrary, { minLength: 1, maxLength: 100 }),
        (playlist, videos) => {
          const snapshot = createPlaylistSnapshot(playlist, videos);
          const snapshotVideoIds = getSnapshotVideoIds(snapshot);
          const originalVideoIds = videos.map((v) => v.id);

          // All original video IDs should be in the snapshot
          return (
            originalVideoIds.every((id) => snapshotVideoIds.includes(id)) &&
            snapshotVideoIds.length === originalVideoIds.length
          );
        },
      ),
      { numRuns: 100 },
    );
  });

  it('should capture all video titles from the original playlist', () => {
    fc.assert(
      fc.property(
        playlistArbitrary,
        fc.array(videoArbitrary, { minLength: 1, maxLength: 100 }),
        (playlist, videos) => {
          const snapshot = createPlaylistSnapshot(playlist, videos);
          const snapshotTitles = snapshot.videos.map((v) => v.title);
          const originalTitles = videos.map((v) => v.title);

          // All original titles should be in the snapshot
          return (
            originalTitles.every((title) => snapshotTitles.includes(title)) &&
            snapshotTitles.length === originalTitles.length
          );
        },
      ),
      { numRuns: 100 },
    );
  });

  it('should preserve video positions correctly', () => {
    fc.assert(
      fc.property(
        playlistArbitrary,
        fc.array(videoArbitrary, { minLength: 1, maxLength: 100 }),
        (playlist, videos) => {
          const snapshot = createPlaylistSnapshot(playlist, videos);

          // Check that positions are sequential from 0 to n-1
          const positions = snapshot.videos
            .map((v) => v.position)
            .sort((a, b) => a - b);
          const expectedPositions = Array.from(
            { length: videos.length },
            (_, i) => i,
          );

          return (
            JSON.stringify(positions) === JSON.stringify(expectedPositions)
          );
        },
      ),
      { numRuns: 100 },
    );
  });

  it('should preserve video order by position', () => {
    fc.assert(
      fc.property(
        playlistArbitrary,
        fc.array(videoArbitrary, { minLength: 1, maxLength: 100 }),
        (playlist, videos) => {
          const snapshot = createPlaylistSnapshot(playlist, videos);

          // Videos should be in the same order as the original array
          return videos.every((video, index) => {
            const snapshotVideo = snapshot.videos[index];
            return (
              snapshotVideo.videoId === video.id &&
              snapshotVideo.position === index
            );
          });
        },
      ),
      { numRuns: 100 },
    );
  });

  it('should capture all metadata fields for each video', () => {
    fc.assert(
      fc.property(
        playlistArbitrary,
        fc.array(videoArbitrary, { minLength: 1, maxLength: 100 }),
        (playlist, videos) => {
          const snapshot = createPlaylistSnapshot(playlist, videos);

          // Check that all videos have complete metadata
          return snapshot.videos.every((snapshotVideo) => {
            const metadata = snapshotVideo.metadata;

            // Required fields must be present
            return (
              typeof metadata.videoId === 'string' &&
              typeof metadata.title === 'string' &&
              typeof metadata.description === 'string' &&
              Array.isArray(metadata.tags) &&
              typeof metadata.channelName === 'string' &&
              typeof metadata.channelCategory === 'string'
            );
          });
        },
      ),
      { numRuns: 100 },
    );
  });

  it('should preserve playlistItemId for each video', () => {
    fc.assert(
      fc.property(
        playlistArbitrary,
        fc.array(videoArbitrary, { minLength: 1, maxLength: 100 }),
        (playlist, videos) => {
          const snapshot = createPlaylistSnapshot(playlist, videos);

          // All playlistItemIds should be preserved
          return videos.every((video, index) => {
            return (
              snapshot.videos[index].playlistItemId === video.playlistItemId
            );
          });
        },
      ),
      { numRuns: 100 },
    );
  });

  it('should have correct video count', () => {
    fc.assert(
      fc.property(
        playlistArbitrary,
        fc.array(videoArbitrary, { minLength: 0, maxLength: 100 }),
        (playlist, videos) => {
          const snapshot = createPlaylistSnapshot(playlist, videos);
          const count = getSnapshotVideoCount(snapshot);

          return count === videos.length;
        },
      ),
      { numRuns: 100 },
    );
  });

  it('should preserve playlist metadata', () => {
    fc.assert(
      fc.property(
        playlistArbitrary,
        fc.array(videoArbitrary, { minLength: 0, maxLength: 100 }),
        (playlist, videos) => {
          const snapshot = createPlaylistSnapshot(playlist, videos);

          return (
            snapshot.playlistId === playlist.id &&
            snapshot.playlistTitle === playlist.title
          );
        },
      ),
      { numRuns: 100 },
    );
  });

  it('should work with createPlaylistSnapshotFromData and preserve all data', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 150 }),
        fc.array(videoArbitrary, { minLength: 1, maxLength: 100 }),
        (playlistId, playlistTitle, videos) => {
          const snapshot = createPlaylistSnapshotFromData(
            playlistId,
            playlistTitle,
            videos,
          );

          // Check all data is preserved
          const allVideoIdsPreserved = videos.every(
            (video, index) => snapshot.videos[index].videoId === video.id,
          );

          const allPositionsCorrect = snapshot.videos.every(
            (v, i) => v.position === i,
          );

          return (
            snapshot.playlistId === playlistId &&
            snapshot.playlistTitle === playlistTitle &&
            snapshot.videos.length === videos.length &&
            allVideoIdsPreserved &&
            allPositionsCorrect
          );
        },
      ),
      { numRuns: 100 },
    );
  });

  it('should handle empty video lists without data loss', () => {
    fc.assert(
      fc.property(playlistArbitrary, (playlist) => {
        const snapshot = createPlaylistSnapshot(playlist, []);

        return (
          snapshot.playlistId === playlist.id &&
          snapshot.playlistTitle === playlist.title &&
          snapshot.videos.length === 0 &&
          typeof snapshot.contentHash === 'string' &&
          snapshot.contentHash.length === 64
        );
      }),
      { numRuns: 100 },
    );
  });

  it('should preserve optional metadata fields when present', () => {
    fc.assert(
      fc.property(
        playlistArbitrary,
        fc.array(videoArbitrary, { minLength: 1, maxLength: 50 }),
        (playlist, videos) => {
          // Add optional fields to some videos
          const videosWithOptionals: Video[] = videos.map((v) => ({
            ...v,
            captions: Math.random() > 0.5 ? 'Sample caption text' : undefined,
            chapters:
              Math.random() > 0.5
                ? [
                    { title: 'Chapter 1', startTime: 0 },
                    { title: 'Chapter 2', startTime: 100 },
                  ]
                : undefined,
          }));

          const snapshot = createPlaylistSnapshot(
            playlist,
            videosWithOptionals,
          );

          // Check that optional fields are preserved in metadata
          return videosWithOptionals.every((video, index) => {
            const metadata = snapshot.videos[index].metadata;

            // If original had captions, metadata should have captions
            if (video.captions) {
              if (!metadata.captions) return false;
            }

            // If original had chapters, metadata should have chapterTitles
            if (video.chapters && video.chapters.length > 0) {
              if (
                !metadata.chapterTitles ||
                metadata.chapterTitles.length === 0
              )
                return false;
            }

            return true;
          });
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ============================================
// Property 27: Snapshot JSON Validation
// **Feature: youtube-playlist-organizer, Property 27: Snapshot JSON Validation**
// **Validates: Requirements 11.8**
// ============================================

describe('Property 27: Snapshot JSON Validation', () => {
  it('should validate valid PlaylistSnapshot objects after serialization', () => {
    fc.assert(
      fc.property(playlistSnapshotArbitrary, (snapshot) => {
        // Serialize to JSON and parse back
        const json = JSON.stringify(snapshot);
        const parsed = JSON.parse(json);

        // Validate the parsed snapshot
        const result = validateSnapshot(parsed);

        // Valid snapshots should pass validation
        return result.valid && result.errors.length === 0;
      }),
      { numRuns: 20 },
    );
  });

  it('should reject malformed JSON with missing required fields', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(
          'playlistId',
          'playlistTitle',
          'createdAt',
          'videos',
          'contentHash',
        ),
        (fieldToRemove) => {
          const playlist = {
            id: 'PL123',
            title: 'Test Playlist',
            description: 'Test',
            thumbnailUrl: 'https://example.com/thumb.jpg',
            videoCount: 1,
            updatedAt: new Date().toISOString(),
            isWatchLater: false,
          };
          const videos = [
            {
              id: 'abc12345678',
              playlistItemId: 'PLI123',
              title: 'Test Video',
              description: 'Test description',
              tags: ['test'],
              categoryId: '22',
              thumbnailUrl: 'https://example.com/thumb.jpg',
              duration: 'PT5M30S',
              channelName: 'Test Channel',
              channelCategory: 'Entertainment',
              publishedAt: new Date().toISOString(),
            },
          ];

          const snapshot = createPlaylistSnapshot(playlist, videos);

          // Remove a required field
          const malformed = { ...snapshot };
          delete (malformed as Record<string, unknown>)[fieldToRemove];

          // Validation should fail
          const result = validateSnapshot(malformed);

          return !result.valid && result.errors.length > 0;
        },
      ),
      { numRuns: 10 },
    );
  });

  it('should reject snapshots with invalid contentHash format', () => {
    fc.assert(
      fc.property(
        playlistSnapshotArbitrary,
        fc.oneof(
          fc.constant(''),
          fc.string({ minLength: 1, maxLength: 63 }),
          fc.string({ minLength: 65, maxLength: 100 }),
        ),
        (snapshot, invalidHash) => {
          const malformed = { ...snapshot, contentHash: invalidHash };

          const result = validateSnapshot(malformed);

          return (
            !result.valid &&
            result.errors.some((e) => e.includes('contentHash'))
          );
        },
      ),
      { numRuns: 15 },
    );
  });

  it('should reject snapshots with invalid createdAt date format', () => {
    fc.assert(
      fc.property(
        playlistSnapshotArbitrary,
        fc.constantFrom('not-a-date', '2024-13-45', 'invalid'),
        (snapshot, invalidDate) => {
          const malformed = { ...snapshot, createdAt: invalidDate };

          const result = validateSnapshot(malformed);

          return (
            !result.valid && result.errors.some((e) => e.includes('createdAt'))
          );
        },
      ),
      { numRuns: 10 },
    );
  });

  it('should reject snapshots with non-array videos field', () => {
    fc.assert(
      fc.property(
        playlistSnapshotArbitrary,
        fc.constantFrom(null, {}, 'string', 123),
        (snapshot, invalidVideos) => {
          const malformed = { ...snapshot, videos: invalidVideos };

          const result = validateSnapshot(malformed);

          return (
            !result.valid &&
            result.errors.some((e) => e.includes('videos must be an array'))
          );
        },
      ),
      { numRuns: 10 },
    );
  });

  it('should reject video entries with missing required fields', () => {
    fc.assert(
      fc.property(
        playlistSnapshotArbitrary.filter((s) => s.videos.length > 0),
        fc.constantFrom(
          'videoId',
          'playlistItemId',
          'title',
          'position',
          'metadata',
        ),
        (snapshot, fieldToRemove) => {
          // Create malformed snapshot with first video missing a field
          const malformedVideo = { ...snapshot.videos[0] };
          delete (malformedVideo as Record<string, unknown>)[fieldToRemove];

          const malformed = {
            ...snapshot,
            videos: [malformedVideo, ...snapshot.videos.slice(1)],
          };

          const result = validateSnapshot(malformed);

          return (
            !result.valid && result.errors.some((e) => e.includes('videos[0]'))
          );
        },
      ),
      { numRuns: 10 },
    );
  });

  it('should reject video entries with invalid position values', () => {
    fc.assert(
      fc.property(
        playlistSnapshotArbitrary.filter((s) => s.videos.length > 0),
        fc.constantFrom(-1, 1.5, NaN),
        (snapshot, invalidPosition) => {
          const malformed = {
            ...snapshot,
            videos: [
              { ...snapshot.videos[0], position: invalidPosition },
              ...snapshot.videos.slice(1),
            ],
          };

          const result = validateSnapshot(malformed);

          return (
            !result.valid && result.errors.some((e) => e.includes('position'))
          );
        },
      ),
      { numRuns: 10 },
    );
  });

  it('should reject video metadata with missing required fields', () => {
    fc.assert(
      fc.property(
        playlistSnapshotArbitrary.filter((s) => s.videos.length > 0),
        fc.constantFrom(
          'videoId',
          'title',
          'description',
          'tags',
          'channelName',
          'channelCategory',
        ),
        (snapshot, fieldToRemove) => {
          // Create malformed metadata
          const malformedMetadata = { ...snapshot.videos[0].metadata };
          delete (malformedMetadata as Record<string, unknown>)[fieldToRemove];

          const malformed = {
            ...snapshot,
            videos: [
              { ...snapshot.videos[0], metadata: malformedMetadata },
              ...snapshot.videos.slice(1),
            ],
          };

          const result = validateSnapshot(malformed);

          return (
            !result.valid && result.errors.some((e) => e.includes('metadata'))
          );
        },
      ),
      { numRuns: 12 },
    );
  });

  it('should reject metadata with non-array tags field', () => {
    fc.assert(
      fc.property(
        playlistSnapshotArbitrary.filter((s) => s.videos.length > 0),
        fc.constantFrom(null, 'not-an-array', 123),
        (snapshot, invalidTags) => {
          const malformed = {
            ...snapshot,
            videos: [
              {
                ...snapshot.videos[0],
                metadata: { ...snapshot.videos[0].metadata, tags: invalidTags },
              },
              ...snapshot.videos.slice(1),
            ],
          };

          const result = validateSnapshot(malformed);

          return (
            !result.valid &&
            result.errors.some((e) => e.includes('tags must be an array'))
          );
        },
      ),
      { numRuns: 10 },
    );
  });

  it('should accept metadata with valid optional fields', () => {
    fc.assert(
      fc.property(
        playlistSnapshotArbitrary.filter((s) => s.videos.length > 0),
        fc.option(fc.string({ maxLength: 100 }), { nil: undefined }),
        fc.option(
          fc.array(fc.string({ minLength: 1, maxLength: 50 }), {
            maxLength: 5,
          }),
          { nil: undefined },
        ),
        (snapshot, captions, chapterTitles) => {
          const modified = {
            ...snapshot,
            videos: [
              {
                ...snapshot.videos[0],
                metadata: {
                  ...snapshot.videos[0].metadata,
                  captions,
                  chapterTitles,
                },
              },
              ...snapshot.videos.slice(1),
            ],
          };

          const result = validateSnapshot(modified);

          return result.valid;
        },
      ),
      { numRuns: 15 },
    );
  });

  it('should reject metadata with invalid optional field types', () => {
    fc.assert(
      fc.property(
        playlistSnapshotArbitrary.filter((s) => s.videos.length > 0),
        fc.constantFrom('captions', 'chapterTitles'),
        (snapshot, fieldToCorrupt) => {
          // Set optional field to wrong type
          const invalidValue =
            fieldToCorrupt === 'captions'
              ? ['not', 'a', 'string']
              : 'not-an-array';

          const malformed = {
            ...snapshot,
            videos: [
              {
                ...snapshot.videos[0],
                metadata: {
                  ...snapshot.videos[0].metadata,
                  [fieldToCorrupt]: invalidValue,
                },
              },
              ...snapshot.videos.slice(1),
            ],
          };

          const result = validateSnapshot(malformed);

          return (
            !result.valid &&
            result.errors.some((e) => e.includes(fieldToCorrupt))
          );
        },
      ),
      { numRuns: 10 },
    );
  });

  it('should provide specific error messages for validation failures', () => {
    fc.assert(
      fc.property(fc.constant(null), () => {
        // Create a completely invalid snapshot
        const invalid = {
          playlistId: '',
          playlistTitle: 123,
          createdAt: 'invalid-date',
          videos: 'not-an-array',
          contentHash: 'too-short',
        };

        const result = validateSnapshot(invalid);

        // Should have multiple specific errors
        return (
          !result.valid &&
          result.errors.length >= 4 &&
          result.errors.some((e) => e.includes('playlistId')) &&
          result.errors.some((e) => e.includes('createdAt')) &&
          result.errors.some((e) => e.includes('videos')) &&
          result.errors.some((e) => e.includes('contentHash'))
        );
      }),
      { numRuns: 5 },
    );
  });

  it('should validate empty video arrays as valid', () => {
    fc.assert(
      fc.property(playlistSnapshotArbitrary, (snapshot) => {
        const emptySnapshot = {
          ...snapshot,
          videos: [],
        };

        const result = validateSnapshot(emptySnapshot);

        return result.valid && result.errors.length === 0;
      }),
      { numRuns: 10 },
    );
  });
});
