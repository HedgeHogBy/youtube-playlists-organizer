// LLM Service Property Tests
// **Feature: youtube-playlist-organizer, Property 10: Category Playlist Mapping**
// **Validates: Requirements 5.4**
// **Feature: youtube-playlist-organizer, Property 12: Category Count Limit**
// **Validates: Requirements 5.7**

import * as fc from 'fast-check';
import {
  validateAndTransformCategories,
  parseLLMResponse,
} from './response-parser';
import {
  validateCategorizationResult,
  matchCategoriesToPlaylists,
  findMatchingPlaylist,
  MAX_CATEGORIES_PER_BATCH,
} from './service';
import type { CategorySuggestion } from '../types';
import type { RawCategory, CategorizationResult } from '../types';
import {
  videoMetadataArbitrary,
  titleArbitrary,
  categorySuggestionArbitrary,
  playlistArbitrary,
} from '../test/arbitraries';

/**
 * Arbitrary for video metadata array with unique video IDs
 */
const uniqueVideosArbitrary = fc
  .array(videoMetadataArbitrary, {
    minLength: 1,
    maxLength: 50,
  })
  .map((videos) => {
    // Ensure unique video IDs
    const seen = new Set<string>();
    return videos.filter((v) => {
      if (seen.has(v.videoId)) return false;
      seen.add(v.videoId);
      return true;
    });
  })
  .filter((videos) => videos.length > 0);

describe('LLM Service Property Tests', () => {
  describe('Property 10: Category Playlist Mapping', () => {
    /**
     * Property 10: Category Playlist Mapping
     * *For any* suggested category name that matches an existing user playlist name
     * (case-insensitive), the CategorySuggestion SHALL include the matchingPlaylistId reference.
     * **Validates: Requirements 5.4**
     */
    it('matchCategoriesToPlaylists should map matching category names to playlist IDs (case-insensitive)', () => {
      fc.assert(
        fc.property(
          fc.array(categorySuggestionArbitrary, {
            minLength: 1,
            maxLength: 10,
          }),
          fc.array(playlistArbitrary, { minLength: 1, maxLength: 20 }),
          (categories, playlists) => {
            // Create a category that matches a playlist (case-insensitive)
            const targetPlaylist = playlists[0];
            const matchingCategory: CategorySuggestion = {
              ...categories[0],
              name: targetPlaylist.title.toUpperCase(), // Different case
              matchingPlaylistId: undefined, // Should be populated by function
            };

            const categoriesToTest = [matchingCategory, ...categories.slice(1)];
            const result = matchCategoriesToPlaylists(
              categoriesToTest,
              playlists,
            );

            // Property: The matching category should have matchingPlaylistId set
            const resultCategory = result.find(
              (c) => c.id === matchingCategory.id,
            );
            return resultCategory?.matchingPlaylistId === targetPlaylist.id;
          },
        ),
        { numRuns: 100 },
      );
    });

    it('matchCategoriesToPlaylists should handle exact case matches', () => {
      fc.assert(
        fc.property(
          fc.array(categorySuggestionArbitrary, {
            minLength: 1,
            maxLength: 10,
          }),
          fc.array(playlistArbitrary, { minLength: 1, maxLength: 20 }),
          (categories, playlists) => {
            // Create a category with exact same name as playlist
            const targetPlaylist = playlists[0];
            const matchingCategory: CategorySuggestion = {
              ...categories[0],
              name: targetPlaylist.title, // Exact match
              matchingPlaylistId: undefined,
            };

            const categoriesToTest = [matchingCategory, ...categories.slice(1)];
            const result = matchCategoriesToPlaylists(
              categoriesToTest,
              playlists,
            );

            // Property: The matching category should have matchingPlaylistId set
            const resultCategory = result.find(
              (c) => c.id === matchingCategory.id,
            );
            return resultCategory?.matchingPlaylistId === targetPlaylist.id;
          },
        ),
        { numRuns: 100 },
      );
    });

    it('matchCategoriesToPlaylists should handle mixed case variations', () => {
      fc.assert(
        fc.property(
          fc.array(categorySuggestionArbitrary, {
            minLength: 1,
            maxLength: 10,
          }),
          fc.array(playlistArbitrary, { minLength: 1, maxLength: 20 }),
          (categories, playlists) => {
            // Create a category with mixed case version of playlist name
            const targetPlaylist = playlists[0];
            const mixedCaseName = targetPlaylist.title
              .split('')
              .map((char, i) =>
                i % 2 === 0 ? char.toLowerCase() : char.toUpperCase(),
              )
              .join('');

            const matchingCategory: CategorySuggestion = {
              ...categories[0],
              name: mixedCaseName,
              matchingPlaylistId: undefined,
            };

            const categoriesToTest = [matchingCategory, ...categories.slice(1)];
            const result = matchCategoriesToPlaylists(
              categoriesToTest,
              playlists,
            );

            // Property: The matching category should have matchingPlaylistId set
            const resultCategory = result.find(
              (c) => c.id === matchingCategory.id,
            );
            return resultCategory?.matchingPlaylistId === targetPlaylist.id;
          },
        ),
        { numRuns: 100 },
      );
    });

    it('matchCategoriesToPlaylists should not modify categories without matches', () => {
      fc.assert(
        fc.property(
          fc.array(categorySuggestionArbitrary, {
            minLength: 1,
            maxLength: 10,
          }),
          fc.array(playlistArbitrary, { minLength: 1, maxLength: 20 }),
          (categories, playlists) => {
            // Ensure no categories match any playlists by adding unique prefix
            const uniqueCategories = categories.map((c) => ({
              ...c,
              name: `UNIQUE_PREFIX_${c.name}`,
              matchingPlaylistId: undefined,
            }));

            const result = matchCategoriesToPlaylists(
              uniqueCategories,
              playlists,
            );

            // Property: No categories should have matchingPlaylistId set
            return result.every((c) => c.matchingPlaylistId === undefined);
          },
        ),
        { numRuns: 100 },
      );
    });

    it('matchCategoriesToPlaylists should preserve existing matchingPlaylistId', () => {
      fc.assert(
        fc.property(
          fc.array(categorySuggestionArbitrary, {
            minLength: 1,
            maxLength: 10,
          }),
          fc.array(playlistArbitrary, { minLength: 2, maxLength: 20 }),
          (categories, playlists) => {
            // Create a category with pre-existing matchingPlaylistId
            const existingPlaylistId = playlists[0].id;
            const categoryWithExisting: CategorySuggestion = {
              ...categories[0],
              name: playlists[1].title, // Matches a different playlist
              matchingPlaylistId: existingPlaylistId, // Already set
            };

            const categoriesToTest = [
              categoryWithExisting,
              ...categories.slice(1),
            ];
            const result = matchCategoriesToPlaylists(
              categoriesToTest,
              playlists,
            );

            // Property: Should preserve the existing matchingPlaylistId
            const resultCategory = result.find(
              (c) => c.id === categoryWithExisting.id,
            );
            return resultCategory?.matchingPlaylistId === existingPlaylistId;
          },
        ),
        { numRuns: 100 },
      );
    });

    it('matchCategoriesToPlaylists should handle whitespace in names', () => {
      fc.assert(
        fc.property(
          fc.array(categorySuggestionArbitrary, {
            minLength: 1,
            maxLength: 10,
          }),
          fc.array(playlistArbitrary, { minLength: 1, maxLength: 20 }),
          (categories, playlists) => {
            // Create a category with extra whitespace
            const targetPlaylist = playlists[0];
            const categoryWithWhitespace: CategorySuggestion = {
              ...categories[0],
              name: `  ${targetPlaylist.title}  `, // Extra whitespace
              matchingPlaylistId: undefined,
            };

            const categoriesToTest = [
              categoryWithWhitespace,
              ...categories.slice(1),
            ];
            const result = matchCategoriesToPlaylists(
              categoriesToTest,
              playlists,
            );

            // Property: Should match despite whitespace differences
            const resultCategory = result.find(
              (c) => c.id === categoryWithWhitespace.id,
            );
            return resultCategory?.matchingPlaylistId === targetPlaylist.id;
          },
        ),
        { numRuns: 100 },
      );
    });

    it('findMatchingPlaylist should return null when no match exists', () => {
      fc.assert(
        fc.property(
          titleArbitrary,
          fc.array(playlistArbitrary, { minLength: 1, maxLength: 20 }),
          (categoryName, playlists) => {
            // Ensure the category name doesn't match any playlist
            const uniqueName = `UNIQUE_${categoryName}_NOMATCH`;
            const result = findMatchingPlaylist(uniqueName, playlists);

            // Property: Should return null when no match
            return result === null;
          },
        ),
        { numRuns: 100 },
      );
    });

    it('findMatchingPlaylist should find exact matches', () => {
      fc.assert(
        fc.property(
          fc.array(playlistArbitrary, { minLength: 1, maxLength: 20 }),
          (playlists) => {
            const targetPlaylist = playlists[0];
            const result = findMatchingPlaylist(
              targetPlaylist.title,
              playlists,
            );

            // Property: Should find the exact match
            return result?.id === targetPlaylist.id;
          },
        ),
        { numRuns: 100 },
      );
    });

    it('findMatchingPlaylist should be case-insensitive', () => {
      fc.assert(
        fc.property(
          fc.array(playlistArbitrary, { minLength: 1, maxLength: 20 }),
          (playlists) => {
            const targetPlaylist = playlists[0];
            const upperCaseName = targetPlaylist.title.toUpperCase();
            const result = findMatchingPlaylist(upperCaseName, playlists);

            // Property: Should find match regardless of case
            return result?.id === targetPlaylist.id;
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  describe('Property 12: Category Count Limit', () => {
    /**
     * Property 12: Category Count Limit
     * *For any* LLM categorization result, the number of suggested categories
     * SHALL be less than or equal to 10.
     * **Validates: Requirements 5.7**
     */
    it('validateAndTransformCategories should limit categories to MAX_CATEGORIES_PER_BATCH', () => {
      fc.assert(
        fc.property(
          uniqueVideosArbitrary,
          fc.integer({ min: 0, max: 30 }), // Number of categories to generate
          (videos, numCategories) => {
            // Generate raw categories using video IDs from input
            const videoIds = videos.map((v) => v.videoId);
            const rawCategories: RawCategory[] = [];

            for (let i = 0; i < numCategories; i++) {
              // Each category gets at least one video
              const startIdx = i % videoIds.length;
              rawCategories.push({
                name: `Category ${i}`,
                videoIds: [videoIds[startIdx]],
                confidence: 0.8,
              });
            }

            const { categories } = validateAndTransformCategories(
              rawCategories,
              videos,
            );

            // Property: categories count must be <= MAX_CATEGORIES_PER_BATCH
            return categories.length <= MAX_CATEGORIES_PER_BATCH;
          },
        ),
        { numRuns: 100 },
      );
    });

    it('parseLLMResponse should limit categories to MAX_CATEGORIES_PER_BATCH', () => {
      fc.assert(
        fc.property(uniqueVideosArbitrary, (videos) => {
          const videoIds = videos.map((v) => v.videoId);

          // Generate a response with more than MAX_CATEGORIES_PER_BATCH categories
          const excessiveCategories = videoIds.slice(0, 15).map((id, i) => ({
            name: `Category ${i}`,
            videoIds: [id],
            confidence: 0.9,
          }));

          const response = JSON.stringify({ categories: excessiveCategories });
          const result = parseLLMResponse(response, videos);

          // Property: categories count must be <= MAX_CATEGORIES_PER_BATCH
          return result.categories.length <= MAX_CATEGORIES_PER_BATCH;
        }),
        { numRuns: 100 },
      );
    });

    it('validateCategorizationResult should detect when category limit is exceeded', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 11, max: 30 }), // Generate more than limit
          (numCategories) => {
            // Create a result with too many categories
            const categories: CategorySuggestion[] = Array.from(
              { length: numCategories },
              (_, i) => ({
                id: `cat-${i}`,
                name: `Category ${i}`,
                videoIds: [`video${i}12345`],
                confidence: 0.9,
              }),
            );

            const result: CategorizationResult = {
              categories,
              failedVideoIds: [],
              failedVideos: [],
            };

            const validation = validateCategorizationResult(result);

            // Property: validation should fail when categories exceed limit
            return (
              !validation.valid &&
              validation.errors.some((e) => e.includes('Too many categories'))
            );
          },
        ),
        { numRuns: 100 },
      );
    });

    it('validateCategorizationResult should pass when category count is within limit', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: MAX_CATEGORIES_PER_BATCH }),
          (numCategories) => {
            // Create a result with categories within limit
            const categories: CategorySuggestion[] = Array.from(
              { length: numCategories },
              (_, i) => ({
                id: `cat-${i}`,
                name: `Category ${i}`,
                videoIds: [`video${i}12345`], // Non-empty to avoid empty category error
                confidence: 0.9,
              }),
            );

            const result: CategorizationResult = {
              categories,
              failedVideoIds: [],
              failedVideos: [],
            };

            const validation = validateCategorizationResult(result);

            // Property: validation should not fail due to category count
            // (may fail for other reasons like empty categories if numCategories is 0)
            if (numCategories === 0) {
              return true; // Empty categories array is valid for count check
            }
            return !validation.errors.some((e) =>
              e.includes('Too many categories'),
            );
          },
        ),
        { numRuns: 100 },
      );
    });

    it('category limit should be exactly 10', () => {
      // This is a simple assertion but important for the property
      expect(MAX_CATEGORIES_PER_BATCH).toBe(10);
    });
  });
});
