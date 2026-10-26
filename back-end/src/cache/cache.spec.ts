// Unit tests for analysis caching service
// Requirements: 11.4, 11.5, 11.9

import {
  getCachedAnalysis,
  setCachedAnalysis,
  isExpired,
  isExpiredByCachedAt,
  createAnalysisCache,
  generateCacheKey,
  clearAllCaches,
  removeCachedAnalysis,
  removeAllCachedAnalysisForPlaylist,
  getCacheStatus,
  getCacheAgeInDays,
  getDaysUntilExpiration,
  CACHE_EXPIRATION_MS,
  storeCachedAnalysis,
  getCachedAnalysisByPlaylistId,
  clearExpiredCaches,
  getCacheCount,
  generateContentHash,
  validateCacheContentHash,
  exportAllCaches,
  importCaches,
  cacheService,
} from './cache.api';
import type { AnalysisCache, CategorySuggestion, Video } from '../types';

describe('Analysis Caching Service', () => {
  beforeEach(() => {
    clearAllCaches();
  });

  afterEach(() => {
    jest.restoreAllMocks();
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

      expect(cachedAt).toBeGreaterThanOrEqual(before);
      expect(cachedAt).toBeLessThanOrEqual(after);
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

    it('should return false when Date.now() equals expiresAt exactly', () => {
      const nowMs = 1700000000000;
      jest.spyOn(Date, 'now').mockReturnValue(nowMs);

      const boundaryCache: AnalysisCache = {
        playlistId: 'p1',
        contentHash: 'h1',
        categories: [],
        cachedAt: new Date(nowMs - CACHE_EXPIRATION_MS).toISOString(),
        expiresAt: new Date(nowMs).toISOString(),
      };

      expect(isExpired(boundaryCache)).toBe(false);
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
        expiresAt: new Date(
          Date.now() + 10 * 24 * 60 * 60 * 1000,
        ).toISOString(),
      };

      expect(isExpired(futureCache)).toBe(false);
    });
  });

  describe('isExpiredByCachedAt', () => {
    it('should return false when Date.now() is before or exactly at cachedAt + CACHE_EXPIRATION_MS', () => {
      const cachedAtMs = 1700000000000;
      const cache: AnalysisCache = {
        playlistId: 'p1',
        contentHash: 'h1',
        categories: [],
        cachedAt: new Date(cachedAtMs).toISOString(),
        expiresAt: new Date(cachedAtMs + CACHE_EXPIRATION_MS).toISOString(),
      };

      jest
        .spyOn(Date, 'now')
        .mockReturnValue(cachedAtMs + CACHE_EXPIRATION_MS - 1);
      expect(isExpiredByCachedAt(cache)).toBe(false);

      jest.spyOn(Date, 'now').mockReturnValue(cachedAtMs + CACHE_EXPIRATION_MS);
      expect(isExpiredByCachedAt(cache)).toBe(false);
    });

    it('should return true when Date.now() is greater than cachedAt + CACHE_EXPIRATION_MS', () => {
      const cachedAtMs = 1700000000000;
      const cache: AnalysisCache = {
        playlistId: 'p1',
        contentHash: 'h1',
        categories: [],
        cachedAt: new Date(cachedAtMs).toISOString(),
        expiresAt: new Date(cachedAtMs + CACHE_EXPIRATION_MS).toISOString(),
      };

      jest
        .spyOn(Date, 'now')
        .mockReturnValue(cachedAtMs + CACHE_EXPIRATION_MS + 1);
      expect(isExpiredByCachedAt(cache)).toBe(true);
    });
  });

  describe('getCacheAgeInDays', () => {
    it('should return correct age for recent cache', () => {
      const cache = createAnalysisCache('p1', 'h1', []);
      const age = getCacheAgeInDays(cache);

      expect(age).toBeGreaterThanOrEqual(0);
      expect(age).toBeLessThan(0.01);
    });

    it('should return correct age for older cache', () => {
      const daysAgo = 15;
      const oldCache: AnalysisCache = {
        playlistId: 'p1',
        contentHash: 'h1',
        categories: [],
        cachedAt: new Date(
          Date.now() - daysAgo * 24 * 60 * 60 * 1000,
        ).toISOString(),
        expiresAt: new Date(
          Date.now() + 15 * 24 * 60 * 60 * 1000,
        ).toISOString(),
      };

      const age = getCacheAgeInDays(oldCache);
      expect(Math.round(age)).toBe(daysAgo);
    });
  });

  describe('getDaysUntilExpiration', () => {
    it('should return positive days for non-expired cache', () => {
      const cache = createAnalysisCache('p1', 'h1', []);
      const days = getDaysUntilExpiration(cache);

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

  describe('removeCachedAnalysis & removeAllCachedAnalysisForPlaylist', () => {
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

    it('should remove all caches matching playlistId prefix with colon and leave other playlists intact', () => {
      setCachedAnalysis('p1', 'h1', []);
      setCachedAnalysis('p1', 'h2', []);
      setCachedAnalysis('p10', 'h1', []);
      setCachedAnalysis('other:p1', 'h1', []);

      const removedCount = removeAllCachedAnalysisForPlaylist('p1');

      expect(removedCount).toBe(2);
      expect(getCachedAnalysis('p1', 'h1')).toBeNull();
      expect(getCachedAnalysis('p1', 'h2')).toBeNull();
      expect(getCachedAnalysis('p10', 'h1')).not.toBeNull();
      expect(getCachedAnalysis('other:p1', 'h1')).not.toBeNull();
    });
  });

  describe('getCachedAnalysisByPlaylistId', () => {
    it('should find cache by exact playlist ID prefix with colon across multiple playlists', () => {
      setCachedAnalysis('playlist10', 'hash10', [
        { id: '10', name: 'Other', videoIds: ['v10'], confidence: 0.5 },
      ]);
      setCachedAnalysis('playlist1', 'hash1', [
        { id: '1', name: 'Test', videoIds: ['v1'], confidence: 0.9 },
      ]);

      const cache = getCachedAnalysisByPlaylistId('playlist1');

      expect(cache).not.toBeNull();
      expect(cache?.playlistId).toBe('playlist1');
      expect(cache?.contentHash).toBe('hash1');

      expect(getCachedAnalysisByPlaylistId('nonexistent')).toBeNull();
    });

    it('should return null when no cache exists for playlist', () => {
      const cache = getCachedAnalysisByPlaylistId('nonexistent');
      expect(cache).toBeNull();
    });
  });

  describe('clearExpiredCaches, clearAllCaches, and getCacheCount', () => {
    it('should remove only expired caches', () => {
      setCachedAnalysis('fresh', 'hash1', []);

      const expiredCache: AnalysisCache = {
        playlistId: 'expired',
        contentHash: 'hash2',
        categories: [],
        cachedAt: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString(),
        expiresAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      };
      storeCachedAnalysis(expiredCache);

      expect(getCacheCount()).toBe(2);

      const removed = clearExpiredCaches();

      expect(removed).toBe(1);
      expect(getCacheCount()).toBe(1);
      expect(getCachedAnalysis('fresh', 'hash1')).not.toBeNull();
      expect(getCachedAnalysis('expired', 'hash2')).toBeNull();
    });

    it('should clear all caches and reset count to 0', () => {
      setCachedAnalysis('p1', 'h1', []);
      setCachedAnalysis('p2', 'h2', []);
      expect(getCacheCount()).toBe(2);

      clearAllCaches();

      expect(getCacheCount()).toBe(0);
      expect(getCachedAnalysis('p1', 'h1')).toBeNull();
      expect(getCachedAnalysis('p2', 'h2')).toBeNull();
    });
  });

  describe('validateCacheContentHash and generateContentHash', () => {
    it('should validate matching and non-matching content hashes', () => {
      const cache = createAnalysisCache('p1', 'expected-hash', []);
      expect(validateCacheContentHash(cache, 'expected-hash')).toBe(true);
      expect(validateCacheContentHash(cache, 'other-hash')).toBe(false);
    });

    it('should generate a 64-character SHA-256 hex hash from videos via generateContentHash and cacheService', () => {
      const videos: Video[] = [
        {
          id: 'vid-1',
          playlistItemId: 'item-1',
          title: 'Video 1',
          description: '',
          tags: [],
          categoryId: '1',
          thumbnailUrl: '',
          duration: 'PT1M',
          channelName: 'Ch',
          channelCategory: 'Entertainment',
          publishedAt: '2026-01-01T00:00:00Z',
        },
      ];
      const hash = generateContentHash(videos);
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
      expect(cacheService.generateContentHash(videos)).toBe(hash);
    });
  });

  describe('exportAllCaches and importCaches', () => {
    it('should export caches to JSON and import them after clearing existing caches', () => {
      setCachedAnalysis('p1', 'h1', [
        { id: 'c1', name: 'Cat 1', videoIds: ['v1'], confidence: 0.9 },
      ]);
      const exportedJson = exportAllCaches();

      setCachedAnalysis('stale-playlist', 'stale-hash', []);
      expect(getCacheCount()).toBe(2);

      const importedCount = importCaches(exportedJson);
      expect(importedCount).toBe(1);
      expect(getCacheCount()).toBe(1);
      expect(getCachedAnalysis('stale-playlist', 'stale-hash')).toBeNull();
      expect(getCachedAnalysis('p1', 'h1')?.categories).toEqual([
        { id: 'c1', name: 'Cat 1', videoIds: ['v1'], confidence: 0.9 },
      ]);
    });
  });

  describe('getCacheStatus', () => {
    it('should return exists=false and expired=false when no cache exists', () => {
      const status = getCacheStatus('nonexistent', 'hash');

      expect(status).toEqual({
        exists: false,
        expired: false,
        contentHashMatch: false,
        cache: null,
        ageInDays: null,
        daysUntilExpiration: null,
      });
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
      expect(status.expired).toBe(false);
      expect(status.cache?.contentHash).toBe('oldHash');
      expect(status.ageInDays).not.toBeNull();
      expect(status.daysUntilExpiration).not.toBeNull();
    });
  });
});
