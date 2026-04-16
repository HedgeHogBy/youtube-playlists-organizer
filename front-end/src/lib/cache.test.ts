// Unit tests for analysis caching service
// Requirements: 11.4, 11.5, 11.9

import { describe, it, expect, beforeEach } from 'vitest';
import {
  getCachedAnalysis,
  setCachedAnalysis,
  isExpired,
  createAnalysisCache,
  generateCacheKey,
  clearAllCaches,
  removeCachedAnalysis,
  getCacheStatus,
  getCacheAgeInDays,
  getDaysUntilExpiration,
  CACHE_EXPIRATION_MS,
  storeCachedAnalysis,
  getCachedAnalysisByPlaylistId,
  clearExpiredCaches,
} from './cache';
import type { AnalysisCache, CategorySuggestion } from './types';

describe('Analysis Caching Service', () => {
  // Clear cache before each test
  beforeEach(() => {
    clearAllCaches();
  });

  describe('generateCacheKey', () => {
    it('should generate key from playlist ID and content hash', () => {
      const key = generateCacheKey('playlist123', 'hash456');
      expect(key).toBe('playlist123:hash456');
    });
  });

  describe('createAnalysisCache', () => {
    it('should create cache with correct structure', () => {
      const categories: CategorySuggestion[] = [
        { id: '1', name: 'Tech', videoIds: ['v1', 'v2'], confidence: 0.9 },
      ];
      
      const cache = createAnalysisCache('playlist1', 'hash1', categories);
      
      expect(cache.playlistId).toBe('playlist1');
      expect(cache.contentHash).toBe('hash1');
      expect(cache.categories).toEqual(categories);
      expect(cache.cachedAt).toBeDefined();
      expect(cache.expiresAt).toBeDefined();
    });

    it('should set expiration 30 days from creation', () => {
      const before = Date.now();
      const cache = createAnalysisCache('playlist1', 'hash1', []);
      const after = Date.now();
      
      const cachedAt = new Date(cache.cachedAt).getTime();
      const expiresAt = new Date(cache.expiresAt).getTime();
      
      // cachedAt should be within the test execution window
      expect(cachedAt).toBeGreaterThanOrEqual(before);
      expect(cachedAt).toBeLessThanOrEqual(after);
      
      // expiresAt should be 30 days after cachedAt
      expect(expiresAt - cachedAt).toBe(CACHE_EXPIRATION_MS);
    });
  });

  describe('setCachedAnalysis / getCachedAnalysis', () => {
    it('should store and retrieve cache by playlist ID and content hash', () => {
      const categories: CategorySuggestion[] = [
        { id: '1', name: 'Music', videoIds: ['v1'], confidence: 0.8 },
      ];
      
      setCachedAnalysis('playlist1', 'hash1', categories);
      
      const retrieved = getCachedAnalysis('playlist1', 'hash1');
      
      expect(retrieved).not.toBeNull();
      expect(retrieved?.playlistId).toBe('playlist1');
      expect(retrieved?.contentHash).toBe('hash1');
      expect(retrieved?.categories).toEqual(categories);
    });

    it('should return null for non-existent cache', () => {
      const result = getCachedAnalysis('nonexistent', 'hash');
      expect(result).toBeNull();
    });

    it('should return null when content hash does not match', () => {
      setCachedAnalysis('playlist1', 'hash1', []);
      
      const result = getCachedAnalysis('playlist1', 'differentHash');
      expect(result).toBeNull();
    });
  });

  describe('isExpired', () => {
    it('should return false for fresh cache', () => {
      const cache = createAnalysisCache('p1', 'h1', []);
      expect(isExpired(cache)).toBe(false);
    });

    it('should return true for expired cache', () => {
      const expiredCache: AnalysisCache = {
        playlistId: 'p1',
        contentHash: 'h1',
        categories: [],
        cachedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString(),
        expiresAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      };
      
      expect(isExpired(expiredCache)).toBe(true);
    });

    it('should return false for cache expiring in the future', () => {
      const futureCache: AnalysisCache = {
        playlistId: 'p1',
        contentHash: 'h1',
        categories: [],
        cachedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
      };
      
      expect(isExpired(futureCache)).toBe(false);
    });
  });

  describe('getCacheAgeInDays', () => {
    it('should return correct age for recent cache', () => {
      const cache = createAnalysisCache('p1', 'h1', []);
      const age = getCacheAgeInDays(cache);
      
      // Should be very close to 0 for just-created cache
      expect(age).toBeGreaterThanOrEqual(0);
      expect(age).toBeLessThan(0.01); // Less than ~15 minutes
    });

    it('should return correct age for older cache', () => {
      const daysAgo = 15;
      const oldCache: AnalysisCache = {
        playlistId: 'p1',
        contentHash: 'h1',
        categories: [],
        cachedAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString(),
        expiresAt: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
      };
      
      const age = getCacheAgeInDays(oldCache);
      expect(Math.round(age)).toBe(daysAgo);
    });
  });

  describe('getDaysUntilExpiration', () => {
    it('should return positive days for non-expired cache', () => {
      const cache = createAnalysisCache('p1', 'h1', []);
      const days = getDaysUntilExpiration(cache);
      
      // Should be close to 30 days for fresh cache
      expect(days).toBeGreaterThan(29);
      expect(days).toBeLessThanOrEqual(30);
    });

    it('should return negative days for expired cache', () => {
      const expiredCache: AnalysisCache = {
        playlistId: 'p1',
        contentHash: 'h1',
        categories: [],
        cachedAt: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString(),
        expiresAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      };
      
      const days = getDaysUntilExpiration(expiredCache);
      expect(days).toBeLessThan(0);
    });
  });

  describe('removeCachedAnalysis', () => {
    it('should remove existing cache and return true', () => {
      setCachedAnalysis('p1', 'h1', []);
      
      const removed = removeCachedAnalysis('p1', 'h1');
      
      expect(removed).toBe(true);
      expect(getCachedAnalysis('p1', 'h1')).toBeNull();
    });

    it('should return false for non-existent cache', () => {
      const removed = removeCachedAnalysis('nonexistent', 'hash');
      expect(removed).toBe(false);
    });
  });

  describe('getCachedAnalysisByPlaylistId', () => {
    it('should find cache by playlist ID regardless of content hash', () => {
      setCachedAnalysis('playlist1', 'hash1', [
        { id: '1', name: 'Test', videoIds: ['v1'], confidence: 0.9 },
      ]);
      
      const cache = getCachedAnalysisByPlaylistId('playlist1');
      
      expect(cache).not.toBeNull();
      expect(cache?.playlistId).toBe('playlist1');
    });

    it('should return null when no cache exists for playlist', () => {
      const cache = getCachedAnalysisByPlaylistId('nonexistent');
      expect(cache).toBeNull();
    });
  });

  describe('clearExpiredCaches', () => {
    it('should remove only expired caches', () => {
      // Add fresh cache
      setCachedAnalysis('fresh', 'hash1', []);
      
      // Add expired cache
      const expiredCache: AnalysisCache = {
        playlistId: 'expired',
        contentHash: 'hash2',
        categories: [],
        cachedAt: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString(),
        expiresAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      };
      storeCachedAnalysis(expiredCache);
      
      const removed = clearExpiredCaches();
      
      expect(removed).toBe(1);
      expect(getCachedAnalysis('fresh', 'hash1')).not.toBeNull();
      expect(getCachedAnalysis('expired', 'hash2')).toBeNull();
    });
  });

  describe('getCacheStatus', () => {
    it('should return exists=false when no cache exists', () => {
      const status = getCacheStatus('nonexistent', 'hash');
      
      expect(status.exists).toBe(false);
      expect(status.cache).toBeNull();
      expect(status.contentHashMatch).toBe(false);
    });

    it('should return correct status for matching cache', () => {
      setCachedAnalysis('p1', 'hash1', []);
      
      const status = getCacheStatus('p1', 'hash1');
      
      expect(status.exists).toBe(true);
      expect(status.contentHashMatch).toBe(true);
      expect(status.expired).toBe(false);
      expect(status.cache).not.toBeNull();
      expect(status.ageInDays).not.toBeNull();
      expect(status.daysUntilExpiration).not.toBeNull();
    });

    it('should detect content hash mismatch', () => {
      setCachedAnalysis('p1', 'oldHash', []);
      
      const status = getCacheStatus('p1', 'newHash');
      
      expect(status.exists).toBe(true);
      expect(status.contentHashMatch).toBe(false);
    });
  });
});
