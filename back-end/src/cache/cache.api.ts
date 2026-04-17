// Analysis caching utilities
// Requirements: 11.4, 11.5, 11.9

import type { AnalysisCache, CategorySuggestion, Video } from '../types';
import { generateContentHashFromVideos } from '../backup/backup.api';

/**
 * Cache expiration duration in milliseconds (30 days)
 * Requirements: 11.9 - Cache expires after 30 days
 */
export const CACHE_EXPIRATION_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Cache service interface
 * Defines the contract for analysis caching operations
 * Requirements: 11.4, 11.5, 11.9
 */
export interface CacheService {
  getCachedAnalysis(playlistId: string, contentHash: string): AnalysisCache | null;
  setCachedAnalysis(playlistId: string, contentHash: string, categories: CategorySuggestion[]): void;
  isExpired(cache: AnalysisCache): boolean;
  generateContentHash(videos: Video[]): string;
}

// ============================================
// In-Memory Cache Storage
// ============================================

/**
 * In-memory cache storage
 * Key format: `${playlistId}:${contentHash}`
 * 
 * Note: In a production environment, this would be replaced with
 * persistent storage (localStorage, IndexedDB, or server-side storage)
 */
const cacheStorage = new Map<string, AnalysisCache>();

/**
 * Generates a cache key from playlist ID and content hash
 * 
 * @param playlistId - The playlist ID
 * @param contentHash - The content hash of the playlist videos
 * @returns Cache key string
 */
export function generateCacheKey(playlistId: string, contentHash: string): string {
  return `${playlistId}:${contentHash}`;
}

// ============================================
// Cache Expiration
// Requirements: 11.9
// ============================================

/**
 * Checks if an analysis cache has expired
 * Requirements: 11.9 - Prompt user to refresh if cache is older than 30 days
 * 
 * @param cache - The analysis cache to check
 * @returns true if the cache has expired (older than 30 days)
 */
export function isExpired(cache: AnalysisCache): boolean {
  const expiresAt = new Date(cache.expiresAt).getTime();
  return Date.now() > expiresAt;
}

/**
 * Checks if an analysis cache is expired based on cachedAt timestamp
 * Alternative method that calculates expiration from cachedAt
 * 
 * @param cache - The analysis cache to check
 * @returns true if the cache has expired (cachedAt + 30 days < now)
 */
export function isExpiredByCachedAt(cache: AnalysisCache): boolean {
  const cachedAt = new Date(cache.cachedAt).getTime();
  const expirationTime = cachedAt + CACHE_EXPIRATION_MS;
  return Date.now() > expirationTime;
}

/**
 * Gets the age of a cache in days
 * 
 * @param cache - The analysis cache
 * @returns Age in days (floating point)
 */
export function getCacheAgeInDays(cache: AnalysisCache): number {
  const cachedAt = new Date(cache.cachedAt).getTime();
  const ageMs = Date.now() - cachedAt;
  return ageMs / (24 * 60 * 60 * 1000);
}

/**
 * Gets the remaining time until cache expires in days
 * 
 * @param cache - The analysis cache
 * @returns Days until expiration (negative if already expired)
 */
export function getDaysUntilExpiration(cache: AnalysisCache): number {
  const expiresAt = new Date(cache.expiresAt).getTime();
  const remainingMs = expiresAt - Date.now();
  return remainingMs / (24 * 60 * 60 * 1000);
}

// ============================================
// Cache Creation
// Requirements: 11.4
// ============================================

/**
 * Creates a new analysis cache entry
 * Requirements: 11.4 - Cache categorization results keyed by playlist ID and content hash
 * 
 * @param playlistId - The playlist ID
 * @param contentHash - The content hash of the playlist videos
 * @param categories - The categorization results to cache
 * @returns New AnalysisCache object
 */
export function createAnalysisCache(
  playlistId: string,
  contentHash: string,
  categories: CategorySuggestion[]
): AnalysisCache {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CACHE_EXPIRATION_MS);
  
  return {
    playlistId,
    contentHash,
    categories,
    cachedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}

// ============================================
// Cache Storage Operations
// Requirements: 11.4, 11.5
// ============================================

/**
 * Retrieves cached analysis for a playlist
 * Requirements: 11.5 - Offer to restore cached analysis results
 * 
 * Returns null if:
 * - No cache exists for the given playlist ID and content hash
 * - The cache has expired (but does NOT auto-delete - caller decides)
 * 
 * @param playlistId - The playlist ID
 * @param contentHash - The content hash to match
 * @returns The cached analysis or null if not found
 */
export function getCachedAnalysis(
  playlistId: string,
  contentHash: string
): AnalysisCache | null {
  const key = generateCacheKey(playlistId, contentHash);
  const cache = cacheStorage.get(key);
  
  if (!cache) {
    return null;
  }
  
  return cache;
}

/**
 * Retrieves cached analysis by playlist ID only (ignoring content hash)
 * Useful for checking if any cache exists for a playlist
 * 
 * @param playlistId - The playlist ID
 * @returns The cached analysis or null if not found
 */
export function getCachedAnalysisByPlaylistId(
  playlistId: string
): AnalysisCache | null {
  for (const [key, cache] of cacheStorage.entries()) {
    if (key.startsWith(`${playlistId}:`)) {
      return cache;
    }
  }
  return null;
}

/**
 * Stores analysis results in cache
 * Requirements: 11.4 - Cache categorization results
 * 
 * @param playlistId - The playlist ID
 * @param contentHash - The content hash of the playlist videos
 * @param categories - The categorization results to cache
 */
export function setCachedAnalysis(
  playlistId: string,
  contentHash: string,
  categories: CategorySuggestion[]
): void {
  const cache = createAnalysisCache(playlistId, contentHash, categories);
  const key = generateCacheKey(playlistId, contentHash);
  cacheStorage.set(key, cache);
}

/**
 * Stores a pre-built AnalysisCache object
 * Useful for restoring from serialized data
 * 
 * @param cache - The analysis cache to store
 */
export function storeCachedAnalysis(cache: AnalysisCache): void {
  const key = generateCacheKey(cache.playlistId, cache.contentHash);
  cacheStorage.set(key, cache);
}

/**
 * Removes cached analysis for a playlist
 * 
 * @param playlistId - The playlist ID
 * @param contentHash - The content hash
 * @returns true if cache was removed, false if not found
 */
export function removeCachedAnalysis(
  playlistId: string,
  contentHash: string
): boolean {
  const key = generateCacheKey(playlistId, contentHash);
  return cacheStorage.delete(key);
}

/**
 * Removes all cached analysis for a playlist (all content hashes)
 * 
 * @param playlistId - The playlist ID
 * @returns Number of cache entries removed
 */
export function removeAllCachedAnalysisForPlaylist(playlistId: string): number {
  let removed = 0;
  for (const key of cacheStorage.keys()) {
    if (key.startsWith(`${playlistId}:`)) {
      cacheStorage.delete(key);
      removed++;
    }
  }
  return removed;
}

/**
 * Clears all expired caches from storage
 * 
 * @returns Number of expired caches removed
 */
export function clearExpiredCaches(): number {
  let removed = 0;
  for (const [key, cache] of cacheStorage.entries()) {
    if (isExpired(cache)) {
      cacheStorage.delete(key);
      removed++;
    }
  }
  return removed;
}

/**
 * Clears all caches from storage
 */
export function clearAllCaches(): void {
  cacheStorage.clear();
}

/**
 * Gets the total number of cached entries
 * 
 * @returns Number of cache entries
 */
export function getCacheCount(): number {
  return cacheStorage.size;
}

// ============================================
// Content Hash Generation
// ============================================

/**
 * Generates content hash from videos
 * Wrapper around backup.ts function for CacheService interface
 * 
 * @param videos - Array of Video objects
 * @returns SHA-256 hash string (64 hex characters)
 */
export function generateContentHash(videos: Video[]): string {
  return generateContentHashFromVideos(videos);
}

// ============================================
// Cache Validation
// ============================================

/**
 * Validates that a cache matches the expected content hash
 * Used to detect if playlist content has changed since caching
 * 
 * @param cache - The cached analysis
 * @param currentContentHash - The current content hash of the playlist
 * @returns true if the cache matches the current content
 */
export function validateCacheContentHash(
  cache: AnalysisCache,
  currentContentHash: string
): boolean {
  return cache.contentHash === currentContentHash;
}

/**
 * Gets cache status for a playlist
 * Provides comprehensive information about cache state
 * 
 * @param playlistId - The playlist ID
 * @param currentContentHash - The current content hash of the playlist
 * @returns Cache status object
 */
export function getCacheStatus(
  playlistId: string,
  currentContentHash: string
): {
  exists: boolean;
  expired: boolean;
  contentHashMatch: boolean;
  cache: AnalysisCache | null;
  ageInDays: number | null;
  daysUntilExpiration: number | null;
} {
  const cache = getCachedAnalysis(playlistId, currentContentHash);
  
  if (!cache) {
    // Check if there's a cache with different content hash
    const anyCache = getCachedAnalysisByPlaylistId(playlistId);
    
    if (anyCache) {
      return {
        exists: true,
        expired: isExpired(anyCache),
        contentHashMatch: false,
        cache: anyCache,
        ageInDays: getCacheAgeInDays(anyCache),
        daysUntilExpiration: getDaysUntilExpiration(anyCache),
      };
    }
    
    return {
      exists: false,
      expired: false,
      contentHashMatch: false,
      cache: null,
      ageInDays: null,
      daysUntilExpiration: null,
    };
  }
  
  return {
    exists: true,
    expired: isExpired(cache),
    contentHashMatch: true,
    cache,
    ageInDays: getCacheAgeInDays(cache),
    daysUntilExpiration: getDaysUntilExpiration(cache),
  };
}

// ============================================
// Serialization for Persistence
// ============================================

/**
 * Exports all caches to JSON string
 * Useful for persisting to localStorage or file
 * 
 * @returns JSON string of all caches
 */
export function exportAllCaches(): string {
  const caches: AnalysisCache[] = Array.from(cacheStorage.values());
  return JSON.stringify(caches, null, 2);
}

/**
 * Imports caches from JSON string
 * Replaces all existing caches
 * 
 * @param jsonData - JSON string of caches array
 * @returns Number of caches imported
 */
export function importCaches(jsonData: string): number {
  const caches: AnalysisCache[] = JSON.parse(jsonData);
  
  clearAllCaches();
  
  for (const cache of caches) {
    storeCachedAnalysis(cache);
  }
  
  return caches.length;
}

// ============================================
// CacheService Implementation
// ============================================

/**
 * Default CacheService implementation
 * Provides the interface defined in the design document
 */
export const cacheService: CacheService = {
  getCachedAnalysis,
  setCachedAnalysis,
  isExpired,
  generateContentHash,
};
