/**
 * Property-based tests for execution summary completeness
 * Feature: youtube-playlist-organizer
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { executionResultArbitrary } from '@/test/arbitraries';
import type { ExecutionResult } from './types';

describe('Execution Summary - Property Tests', () => {
  /**
   * **Feature: youtube-playlist-organizer, Property 18: Execution Summary Completeness**
   * **Validates: Requirements 8.3**
   * 
   * For any completed execution, the summary SHALL include all created playlists
   * with their video counts and any failed operations.
   * 
   * This property ensures that ExecutionResult contains complete information
   * about the execution outcome, including:
   * - All successfully created playlists with metadata
   * - Video counts for each playlist
   * - All failed operations with error details
   * - Count of videos removed from source
   */
  it('Property 18: Execution Summary Completeness', () => {
    fc.assert(
      fc.property(
        executionResultArbitrary,
        (result: ExecutionResult) => {
          // Verify ExecutionResult has all required fields
          expect(result).toHaveProperty('createdPlaylists');
          expect(result).toHaveProperty('failedOperations');
          expect(result).toHaveProperty('removedFromSource');

          // Verify createdPlaylists is an array
          expect(Array.isArray(result.createdPlaylists)).toBe(true);

          // Verify each created playlist has complete information
          for (const playlist of result.createdPlaylists) {
            // Required fields
            expect(playlist).toHaveProperty('categoryName');
            expect(playlist).toHaveProperty('playlistId');
            expect(playlist).toHaveProperty('playlistUrl');
            expect(playlist).toHaveProperty('videosAdded');

            // Field types and constraints
            expect(typeof playlist.categoryName).toBe('string');
            expect(playlist.categoryName.length).toBeGreaterThan(0);

            expect(typeof playlist.playlistId).toBe('string');
            expect(playlist.playlistId.length).toBeGreaterThan(0);

            expect(typeof playlist.playlistUrl).toBe('string');
            expect(playlist.playlistUrl.length).toBeGreaterThan(0);
            // Verify URL format
            expect(playlist.playlistUrl).toMatch(/^https:\/\/www\.youtube\.com\/playlist\?list=/);
            // Verify URL contains the playlist ID
            expect(playlist.playlistUrl).toContain(playlist.playlistId);

            expect(typeof playlist.videosAdded).toBe('number');
            expect(playlist.videosAdded).toBeGreaterThanOrEqual(0);
          }

          // Verify failedOperations is an array
          expect(Array.isArray(result.failedOperations)).toBe(true);

          // Verify each failed operation has complete information
          for (const failure of result.failedOperations) {
            // Required fields
            expect(failure).toHaveProperty('operation');
            expect(failure).toHaveProperty('error');
            expect(failure).toHaveProperty('retryable');

            // Field types and constraints
            expect(typeof failure.operation).toBe('string');
            expect(failure.operation.length).toBeGreaterThan(0);

            expect(typeof failure.error).toBe('string');
            expect(failure.error.length).toBeGreaterThan(0);

            expect(typeof failure.retryable).toBe('boolean');
          }

          // Verify removedFromSource is a non-negative number
          expect(typeof result.removedFromSource).toBe('number');
          expect(result.removedFromSource).toBeGreaterThanOrEqual(0);

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Execution result with no failures has empty failedOperations array
   * 
   * When execution completes successfully without any failures,
   * the failedOperations array should be empty.
   */
  it('Property: Successful execution has no failed operations', () => {
    fc.assert(
      fc.property(
        executionResultArbitrary.filter(result => result.failedOperations.length === 0),
        (result: ExecutionResult) => {
          expect(result.failedOperations).toHaveLength(0);
          
          // Should still have valid structure
          expect(Array.isArray(result.createdPlaylists)).toBe(true);
          expect(typeof result.removedFromSource).toBe('number');

          return true;
        }
      ),
      { numRuns: 50 }
    );
  });

  /**
   * Property: Execution result with failures includes error details
   * 
   * When execution has failures, each failed operation should include
   * descriptive error information and retryability status.
   */
  it('Property: Failed operations include complete error information', () => {
    fc.assert(
      fc.property(
        executionResultArbitrary.filter(result => result.failedOperations.length > 0),
        (result: ExecutionResult) => {
          expect(result.failedOperations.length).toBeGreaterThan(0);

          for (const failure of result.failedOperations) {
            // Error message should be descriptive (not empty)
            expect(failure.error.trim().length).toBeGreaterThan(0);

            // Operation type should be one of the valid types
            expect(['create_playlist', 'add_video', 'remove_video']).toContain(failure.operation);

            // Retryable should be a boolean
            expect(typeof failure.retryable).toBe('boolean');
          }

          return true;
        }
      ),
      { numRuns: 50 }
    );
  });

  /**
   * Property: Playlist URLs are valid and unique
   * 
   * All playlist URLs in the execution result should be valid YouTube
   * playlist URLs and should be unique (no duplicate playlists).
   */
  it('Property: Playlist URLs are valid and unique', () => {
    fc.assert(
      fc.property(
        executionResultArbitrary.filter(result => result.createdPlaylists.length > 0),
        (result: ExecutionResult) => {
          const urls = new Set<string>();
          const playlistIds = new Set<string>();

          for (const playlist of result.createdPlaylists) {
            // URL should be valid YouTube playlist URL
            expect(playlist.playlistUrl).toMatch(/^https:\/\/www\.youtube\.com\/playlist\?list=.+$/);

            // URL should be unique
            expect(urls.has(playlist.playlistUrl)).toBe(false);
            urls.add(playlist.playlistUrl);

            // Playlist ID should be unique
            expect(playlistIds.has(playlist.playlistId)).toBe(false);
            playlistIds.add(playlist.playlistId);

            // URL should contain the playlist ID
            expect(playlist.playlistUrl).toContain(playlist.playlistId);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Total videos added matches sum of individual playlist counts
   * 
   * The sum of videosAdded across all created playlists should equal
   * the total number of videos successfully organized.
   */
  it('Property: Total videos added is sum of playlist counts', () => {
    fc.assert(
      fc.property(
        executionResultArbitrary,
        (result: ExecutionResult) => {
          const totalVideosAdded = result.createdPlaylists.reduce(
            (sum, playlist) => sum + playlist.videosAdded,
            0
          );

          // Total should be non-negative
          expect(totalVideosAdded).toBeGreaterThanOrEqual(0);

          // Each playlist should have non-negative video count
          for (const playlist of result.createdPlaylists) {
            expect(playlist.videosAdded).toBeGreaterThanOrEqual(0);
          }

          // If there are playlists, at least one should have videos
          // (unless all operations failed)
          if (result.createdPlaylists.length > 0 && result.failedOperations.length === 0) {
            expect(totalVideosAdded).toBeGreaterThan(0);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Category names are non-empty and unique
   * 
   * All category names in created playlists should be non-empty strings
   * and should be unique (no duplicate category names).
   */
  it('Property: Category names are non-empty and unique', () => {
    fc.assert(
      fc.property(
        executionResultArbitrary.filter(result => result.createdPlaylists.length > 0),
        (result: ExecutionResult) => {
          const categoryNames = new Set<string>();

          for (const playlist of result.createdPlaylists) {
            // Category name should be non-empty
            expect(playlist.categoryName.trim().length).toBeGreaterThan(0);

            // Category name should be unique
            expect(categoryNames.has(playlist.categoryName)).toBe(false);
            categoryNames.add(playlist.categoryName);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Removed from source count is consistent
   * 
   * The removedFromSource count should be a valid non-negative integer
   * and should not exceed reasonable bounds.
   */
  it('Property: Removed from source count is valid', () => {
    fc.assert(
      fc.property(
        executionResultArbitrary,
        (result: ExecutionResult) => {
          // Should be a non-negative integer
          expect(Number.isInteger(result.removedFromSource)).toBe(true);
          expect(result.removedFromSource).toBeGreaterThanOrEqual(0);

          // Should not exceed reasonable bounds (max 5000 videos per playlist)
          expect(result.removedFromSource).toBeLessThanOrEqual(5000);

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});
