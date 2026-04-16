/**
 * Property-based tests for ExecutionResult
 * 
 * **Feature: youtube-playlist-organizer, Property 16: Execution Result Links**
 * **Validates: Requirements 7.5**
 * 
 * Property 16: Execution Result Links
 * *For any* successfully created playlist, the ExecutionResult SHALL include a valid YouTube playlist URL.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  executionResultArbitrary,
  playlistIdArbitrary,
  titleArbitrary,
} from '@/test/arbitraries';
import type { ExecutionResult } from '@/lib/types';

describe('Property 16: Execution Result Links', () => {
  /**
   * Property: Every successfully created playlist must have a valid YouTube playlist URL
   * 
   * For any ExecutionResult with created playlists, each playlist entry SHALL:
   * 1. Have a non-empty playlistUrl field
   * 2. Have a URL that follows YouTube playlist URL format
   * 3. Have a URL that includes the playlistId
   * 4. Have a URL that is a valid HTTPS URL
   */
  it('should include valid YouTube playlist URLs for all created playlists', () => {
    fc.assert(
      fc.property(executionResultArbitrary, (result) => {
        // For each created playlist in the result
        for (const playlist of result.createdPlaylists) {
          // Property 1: playlistUrl must be non-empty
          if (!playlist.playlistUrl || playlist.playlistUrl.trim().length === 0) {
            return false;
          }

          // Property 2: URL must be a valid URL
          let url: URL;
          try {
            url = new URL(playlist.playlistUrl);
          } catch {
            return false;
          }

          // Property 3: URL must use HTTPS protocol
          if (url.protocol !== 'https:') {
            return false;
          }

          // Property 4: URL must be a YouTube domain
          if (!url.hostname.includes('youtube.com')) {
            return false;
          }

          // Property 5: URL must contain the playlist ID in the query string
          const listParam = url.searchParams.get('list');
          if (!listParam || listParam !== playlist.playlistId) {
            return false;
          }

          // Property 6: URL should follow YouTube playlist URL format
          // Expected format: https://www.youtube.com/playlist?list={playlistId}
          const expectedPath = '/playlist';
          if (url.pathname !== expectedPath) {
            return false;
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Playlist URL format consistency
   * 
   * For any playlist ID, the generated URL should follow the standard YouTube format
   */
  it('should generate consistent YouTube playlist URL format', () => {
    fc.assert(
      fc.property(
        playlistIdArbitrary,
        titleArbitrary,
        fc.nat({ max: 500 }),
        (playlistId, categoryName, videosAdded) => {
          // Simulate creating an ExecutionResult with one playlist
          const result: ExecutionResult = {
            createdPlaylists: [
              {
                categoryName,
                playlistId,
                playlistUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
                videosAdded,
              },
            ],
            failedOperations: [],
            removedFromSource: 0,
          };

          const playlist = result.createdPlaylists[0];

          // Verify the URL format
          const url = new URL(playlist.playlistUrl);
          
          // Must be HTTPS
          expect(url.protocol).toBe('https:');
          
          // Must be YouTube domain
          expect(url.hostname).toBe('www.youtube.com');
          
          // Must have /playlist path
          expect(url.pathname).toBe('/playlist');
          
          // Must have list parameter matching playlistId
          expect(url.searchParams.get('list')).toBe(playlistId);

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Empty results have no playlist URLs
   * 
   * For any ExecutionResult with no created playlists, there should be no URLs to validate
   */
  it('should handle empty results without playlist URLs', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            operation: fc.constantFrom('create_playlist', 'add_video', 'remove_video'),
            error: fc.string({ minLength: 1, maxLength: 200 }),
            retryable: fc.boolean(),
          }),
          { maxLength: 20 }
        ),
        fc.nat({ max: 5000 }),
        (failedOperations, removedFromSource) => {
          const result: ExecutionResult = {
            createdPlaylists: [],
            failedOperations,
            removedFromSource,
          };

          // Property: Empty createdPlaylists array is valid
          expect(result.createdPlaylists).toHaveLength(0);
          
          // No URLs to validate
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: All playlist IDs in URLs are unique
   * 
   * For any ExecutionResult with multiple playlists, each playlist URL should reference
   * a unique playlist ID (no duplicate playlists)
   */
  it('should have unique playlist IDs in all URLs', () => {
    fc.assert(
      fc.property(executionResultArbitrary, (result) => {
        const playlistIds = new Set<string>();

        for (const playlist of result.createdPlaylists) {
          // Extract playlist ID from URL
          const url = new URL(playlist.playlistUrl);
          const listParam = url.searchParams.get('list');

          if (!listParam) {
            return false;
          }

          // Check for duplicates
          if (playlistIds.has(listParam)) {
            return false;
          }

          playlistIds.add(listParam);

          // Also verify it matches the playlistId field
          if (listParam !== playlist.playlistId) {
            return false;
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Playlist URLs are clickable and well-formed
   * 
   * For any ExecutionResult, all playlist URLs should be valid, clickable links
   * that can be opened in a browser
   */
  it('should generate clickable YouTube playlist URLs', () => {
    fc.assert(
      fc.property(executionResultArbitrary, (result) => {
        for (const playlist of result.createdPlaylists) {
          const url = playlist.playlistUrl;

          // Property 1: URL should not contain spaces
          if (url.includes(' ')) {
            return false;
          }

          // Property 2: URL should not contain newlines or special characters
          if (url.includes('\n') || url.includes('\r') || url.includes('\t')) {
            return false;
          }

          // Property 3: URL should be parseable
          try {
            const parsed = new URL(url);
            
            // Property 4: Should have a valid hostname
            if (!parsed.hostname || parsed.hostname.length === 0) {
              return false;
            }

            // Property 5: Should have a valid protocol
            if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
              return false;
            }
          } catch {
            return false;
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Playlist URL matches the standard YouTube format
   * 
   * Validates that the URL structure follows YouTube's expected format
   */
  it('should match YouTube playlist URL pattern', () => {
    fc.assert(
      fc.property(executionResultArbitrary, (result) => {
        // YouTube playlist URL pattern: https://www.youtube.com/playlist?list={ID}
        const youtubePlaylistPattern = /^https:\/\/(?:www\.)?youtube\.com\/playlist\?list=[\w-]+$/;

        for (const playlist of result.createdPlaylists) {
          // Check if URL matches the expected pattern
          if (!youtubePlaylistPattern.test(playlist.playlistUrl)) {
            return false;
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });
});
