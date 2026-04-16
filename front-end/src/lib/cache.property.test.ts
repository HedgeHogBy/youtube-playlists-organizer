// Property-based tests for analysis caching service
// Requirements: 11.4, 11.5, 11.9

import { describe, it, beforeEach } from 'vitest';
import * as fc from 'fast-check';
import {
  getCachedAnalysis,
  setCachedAnalysis,
  clearAllCaches,
  isExpired,
} from './cache';
import {
  playlistIdArbitrary,
  contentHashArbitrary,
  categorySuggestionArbitrary,
  expiredAnalysisCacheArbitrary,
  freshAnalysisCacheArbitrary,
} from '@/test/arbitraries';
import type { AnalysisCache } from './types';

describe('Analysis Caching Service - Property Tests', () => {
  // Clear cache before each test
  beforeEach(() => {
    clearAllCaches();
  });

  // **Feature: youtube-playlist-organizer, Property 25: Analysis Cache Round-Trip**
  // **Validates: Requirements 11.4**
  it('Property 25: Analysis Cache Round-Trip - storing and retrieving cache returns equivalent categories', () => {
    fc.assert(
      fc.property(
        playlistIdArbitrary,
        contentHashArbitrary,
        fc.array(categorySuggestionArbitrary, { minLength: 1, maxLength: 10 }),
        (playlistId, contentHash, categories) => {
          // Store the categorization results in cache
          setCachedAnalysis(playlistId, contentHash, categories);
          
          // Retrieve the cache using the same playlist ID and content hash
          const retrieved = getCachedAnalysis(playlistId, contentHash);
          
          // The retrieved cache should not be null
          if (retrieved === null) {
            return false;
          }
          
          // The retrieved cache should have the same playlist ID and content hash
          if (retrieved.playlistId !== playlistId || retrieved.contentHash !== contentHash) {
            return false;
          }
          
          // The retrieved categories should be equivalent to the stored categories
          if (retrieved.categories.length !== categories.length) {
            return false;
          }
          
          // Check each category for equivalence
          for (let i = 0; i < categories.length; i++) {
            const original = categories[i];
            const retrievedCat = retrieved.categories[i];
            
            // Check all fields match
            if (
              retrievedCat.id !== original.id ||
              retrievedCat.name !== original.name ||
              retrievedCat.confidence !== original.confidence ||
              retrievedCat.matchingPlaylistId !== original.matchingPlaylistId
            ) {
              return false;
            }
            
            // Check videoIds array equivalence
            if (retrievedCat.videoIds.length !== original.videoIds.length) {
              return false;
            }
            
            for (let j = 0; j < original.videoIds.length; j++) {
              if (retrievedCat.videoIds[j] !== original.videoIds[j]) {
                return false;
              }
            }
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  // **Feature: youtube-playlist-organizer, Property 28: Cache Expiration Detection**
  // **Validates: Requirements 11.9**
  it('Property 28: Cache Expiration Detection - correctly identifies expired caches based on cachedAt timestamp', () => {
    fc.assert(
      fc.property(
        expiredAnalysisCacheArbitrary,
        (cache) => {
          // For any cache where cachedAt + 30 days < now, isExpired should return true
          const result = isExpired(cache);
          
          // Verify the cache is actually expired by checking expiresAt
          const expiresAt = new Date(cache.expiresAt).getTime();
          const now = Date.now();
          const shouldBeExpired = now > expiresAt;
          
          // The isExpired function should correctly identify this as expired
          return result === shouldBeExpired;
        }
      ),
      { numRuns: 100 }
    );
  });

  // **Feature: youtube-playlist-organizer, Property 28: Cache Expiration Detection**
  // **Validates: Requirements 11.9**
  it('Property 28: Cache Expiration Detection - correctly identifies fresh caches as not expired', () => {
    fc.assert(
      fc.property(
        freshAnalysisCacheArbitrary,
        (cache) => {
          // For any cache where expiresAt is in the future, isExpired should return false
          const result = isExpired(cache);
          
          // Verify the cache is actually fresh by checking expiresAt
          const expiresAt = new Date(cache.expiresAt).getTime();
          const now = Date.now();
          const shouldBeExpired = now > expiresAt;
          
          // The isExpired function should correctly identify this as not expired
          return result === shouldBeExpired;
        }
      ),
      { numRuns: 100 }
    );
  });

  // **Feature: youtube-playlist-organizer, Property 28: Cache Expiration Detection**
  // **Validates: Requirements 11.9**
  it('Property 28: Cache Expiration Detection - expiration is deterministic for any cache', () => {
    fc.assert(
      fc.property(
        playlistIdArbitrary,
        contentHashArbitrary,
        fc.array(categorySuggestionArbitrary, { maxLength: 10 }),
        fc.date({
          min: new Date('2020-01-01'),
          max: new Date('2030-12-31'),
        }).filter(d => !isNaN(d.getTime())),
        fc.date({
          min: new Date('2020-01-01'),
          max: new Date('2030-12-31'),
        }).filter(d => !isNaN(d.getTime())),
        (playlistId, contentHash, categories, cachedAt, expiresAt) => {
          // Create a cache with arbitrary timestamps
          const cache: AnalysisCache = {
            playlistId,
            contentHash,
            categories,
            cachedAt: cachedAt.toISOString(),
            expiresAt: expiresAt.toISOString(),
          };
          
          // Check expiration multiple times - should always return the same result
          const result1 = isExpired(cache);
          const result2 = isExpired(cache);
          const result3 = isExpired(cache);
          
          // All calls should return the same result (deterministic)
          if (result1 !== result2 || result2 !== result3) {
            return false;
          }
          
          // The result should match the actual expiration state
          const expiresAtTime = new Date(cache.expiresAt).getTime();
          const now = Date.now();
          const expectedExpired = now > expiresAtTime;
          
          return result1 === expectedExpired;
        }
      ),
      { numRuns: 100 }
    );
  });
});
