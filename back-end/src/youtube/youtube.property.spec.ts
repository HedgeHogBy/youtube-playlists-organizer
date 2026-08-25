/**
 * Property-based tests for YouTube API client
 *
 * These tests verify universal properties that should hold across all inputs
 * using fast-check for property-based testing.
 */

import * as fc from 'fast-check';
import {
  serializeVideoMetadata,
  deserializeVideoMetadata,
  extractVideoMetadata,
  normalizePlaylist,
} from './youtube.api';
import {
  videoMetadataArbitrary,
  videoArbitrary,
  youtubePlaylistItemArbitrary,
  defaultPropertyConfig,
} from '../test';

describe('YouTube Metadata Normalization Properties', () => {
  /**
   * **Feature: youtube-playlist-organizer, Property 6: Metadata Normalization Consistency**
   * **Validates: Requirements 3.6**
   *
   * Property: For any VideoMetadata object, serializing then deserializing
   * SHALL produce an equivalent object (round-trip consistency).
   *
   * This ensures that normalized metadata can be safely serialized to JSON
   * and deserialized back without data loss or corruption.
   */
  it('Property 6: Metadata Normalization Consistency - round-trip preserves data', () => {
    fc.assert(
      fc.property(videoMetadataArbitrary, (metadata) => {
        // Serialize the metadata to JSON
        const serialized = serializeVideoMetadata(metadata);

        // Deserialize back to VideoMetadata
        const deserialized = deserializeVideoMetadata(serialized);

        // Check that all required fields are preserved
        const requiredFieldsMatch =
          deserialized.videoId === metadata.videoId &&
          deserialized.title === metadata.title &&
          deserialized.description === metadata.description &&
          deserialized.channelName === metadata.channelName &&
          deserialized.channelCategory === metadata.channelCategory;

        if (!requiredFieldsMatch) {
          return false;
        }

        // Check that tags array is preserved
        if (deserialized.tags.length !== metadata.tags.length) {
          return false;
        }
        for (let i = 0; i < metadata.tags.length; i++) {
          if (deserialized.tags[i] !== metadata.tags[i]) {
            return false;
          }
        }

        // Check optional captions field
        if (metadata.captions !== undefined) {
          if (deserialized.captions !== metadata.captions) {
            return false;
          }
        } else {
          if (deserialized.captions !== undefined) {
            return false;
          }
        }

        // Check optional chapterTitles field
        if (metadata.chapterTitles !== undefined) {
          if (deserialized.chapterTitles === undefined) {
            return false;
          }
          if (
            deserialized.chapterTitles.length !== metadata.chapterTitles.length
          ) {
            return false;
          }
          for (let i = 0; i < metadata.chapterTitles.length; i++) {
            if (deserialized.chapterTitles[i] !== metadata.chapterTitles[i]) {
              return false;
            }
          }
        } else {
          if (deserialized.chapterTitles !== undefined) {
            return false;
          }
        }

        return true;
      }),
      defaultPropertyConfig,
    );
  });
});

describe('YouTube Metadata Extraction Properties', () => {
  /**
   * **Feature: youtube-playlist-organizer, Property 4: Metadata Extraction Completeness**
   * **Validates: Requirements 2.6, 3.1, 3.4**
   *
   * Property: For any Video object, the extraction function SHALL produce a VideoMetadata
   * object containing all required fields: videoId, title, description, tags, channelName,
   * and channelCategory.
   *
   * This ensures that metadata extraction always produces complete VideoMetadata objects
   * with all required fields present, even if some fields are empty strings or empty arrays.
   */
  it('Property 4: Metadata Extraction Completeness - all required fields present', () => {
    fc.assert(
      fc.property(videoArbitrary, (video) => {
        // Extract metadata from the video
        const result = extractVideoMetadata(video);
        const metadata = result.metadata;

        // Verify all required fields are present and have correct types
        const hasVideoId = typeof metadata.videoId === 'string';
        const hasTitle = typeof metadata.title === 'string';
        const hasDescription = typeof metadata.description === 'string';
        const hasTags = Array.isArray(metadata.tags);
        const hasChannelName = typeof metadata.channelName === 'string';
        const hasChannelCategory = typeof metadata.channelCategory === 'string';

        // All required fields must be present
        if (
          !hasVideoId ||
          !hasTitle ||
          !hasDescription ||
          !hasTags ||
          !hasChannelName ||
          !hasChannelCategory
        ) {
          return false;
        }

        // Verify tags array contains only strings
        const allTagsAreStrings = metadata.tags.every(
          (tag) => typeof tag === 'string',
        );
        if (!allTagsAreStrings) {
          return false;
        }

        // Verify optional fields have correct types if present
        if (
          metadata.captions !== undefined &&
          typeof metadata.captions !== 'string'
        ) {
          return false;
        }

        if (metadata.chapterTitles !== undefined) {
          if (!Array.isArray(metadata.chapterTitles)) {
            return false;
          }
          const allChaptersAreStrings = metadata.chapterTitles.every(
            (title) => typeof title === 'string',
          );
          if (!allChaptersAreStrings) {
            return false;
          }
        }

        return true;
      }),
      defaultPropertyConfig,
    );
  });

  /**
   * **Feature: youtube-playlist-organizer, Property 5: Metadata Extraction Resilience**
   * **Validates: Requirements 3.5**
   *
   * Property: For any YouTube API video response with missing or restricted fields,
   * the extraction function SHALL log missing fields and return a valid VideoMetadata
   * object with available data (no exceptions thrown).
   *
   * This ensures that the system handles incomplete or restricted video data gracefully,
   * continuing to process videos even when some metadata is unavailable.
   */
  it('Property 5: Metadata Extraction Resilience - handles missing fields gracefully', () => {
    fc.assert(
      fc.property(
        // Generate videos with potentially empty/missing field values
        videoArbitrary.map((video) => ({
          ...video,
          // Randomly make some fields empty strings to simulate missing data
          id: fc.sample(fc.oneof(fc.constant(video.id), fc.constant('')), 1)[0],
          title: fc.sample(
            fc.oneof(fc.constant(video.title), fc.constant('')),
            1,
          )[0],
          channelName: fc.sample(
            fc.oneof(fc.constant(video.channelName), fc.constant('')),
            1,
          )[0],
          channelCategory: fc.sample(
            fc.oneof(fc.constant(video.channelCategory), fc.constant('')),
            1,
          )[0],
        })),
        (video) => {
          // Mock logger to capture warnings
          const warnings: string[] = [];
          const mockLogger = {
            warn: (message: string) => {
              warnings.push(message);
            },
            info: (message: string) => {
              // Capture info messages too
              warnings.push(message);
            },
          };

          // Extract metadata with custom logger
          let result;
          let threwException = false;

          try {
            result = extractVideoMetadata(video, { logger: mockLogger });
          } catch {
            threwException = true;
          }

          // Property 1: Should never throw an exception
          if (threwException) {
            return false;
          }

          // Property 2: Should always return a valid result object
          if (!result || !result.metadata) {
            return false;
          }

          const { metadata, missingFields } = result;

          // Property 3: All required fields must be present (even if empty)
          if (typeof metadata.videoId !== 'string') return false;
          if (typeof metadata.title !== 'string') return false;
          if (typeof metadata.description !== 'string') return false;
          if (!Array.isArray(metadata.tags)) return false;
          if (typeof metadata.channelName !== 'string') return false;
          if (typeof metadata.channelCategory !== 'string') return false;

          // Property 4: Optional fields must have correct types if present
          if (
            metadata.captions !== undefined &&
            typeof metadata.captions !== 'string'
          ) {
            return false;
          }
          if (
            metadata.chapterTitles !== undefined &&
            !Array.isArray(metadata.chapterTitles)
          ) {
            return false;
          }

          // Property 5: Missing fields should be tracked
          if (!video.id && !missingFields.includes('videoId')) {
            return false;
          }
          if (!video.title && !missingFields.includes('title')) {
            return false;
          }
          if (!video.channelName && !missingFields.includes('channelName')) {
            return false;
          }

          // Property 6: When fields are missing, warnings should be logged
          if (missingFields.length > 0 && warnings.length === 0) {
            return false;
          }

          return true;
        },
      ),
      defaultPropertyConfig,
    );
  });
});

describe('YouTube Playlist Normalization Properties', () => {
  /**
   * Property: normalizePlaylist produces complete Playlist objects
   *
   * This ensures that playlist normalization always produces complete Playlist objects
   * with all required fields present, correctly typed, and handles edge cases such as
   * missing fields, watch later playlists, etc.
   */
  it('Property: normalizePlaylist completeness - all required fields present and valid', () => {
    fc.assert(
      fc.property(youtubePlaylistItemArbitrary, (playlistItem) => {
        // Normalize the playlist item
        let result;
        try {
          result = normalizePlaylist(playlistItem);
        } catch {
          // Should never throw
          return false;
        }

        // Verify all required fields are present and have correct types
        if (typeof result.id !== 'string') return false;
        if (typeof result.title !== 'string') return false;
        if (typeof result.description !== 'string') return false;
        if (typeof result.thumbnailUrl !== 'string') return false;
        if (typeof result.videoCount !== 'number') return false;
        if (typeof result.updatedAt !== 'string') return false;
        if (typeof result.isWatchLater !== 'boolean') return false;

        // Specific invariants
        if (playlistItem.id) {
          if (result.id !== playlistItem.id) return false;
        } else {
          if (result.id !== '') return false;
        }

        // The title should be trimmed
        if (playlistItem.snippet?.title) {
          if (result.title !== playlistItem.snippet.title.trim()) return false;
        }

        // Watch Later logic
        if (playlistItem.id === 'WL') {
          if (result.isWatchLater !== true) return false;
        } else {
          if (result.isWatchLater !== false) return false;
        }

        // Video count
        if (playlistItem.contentDetails?.itemCount !== undefined) {
          if (result.videoCount !== playlistItem.contentDetails.itemCount)
            return false;
        } else {
          if (result.videoCount !== 0) return false;
        }

        return true;
      }),
      defaultPropertyConfig,
    );
  });
});
