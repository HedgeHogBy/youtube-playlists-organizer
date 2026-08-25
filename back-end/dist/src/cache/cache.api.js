"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cacheService = exports.CACHE_EXPIRATION_MS = void 0;
exports.generateCacheKey = generateCacheKey;
exports.isExpired = isExpired;
exports.isExpiredByCachedAt = isExpiredByCachedAt;
exports.getCacheAgeInDays = getCacheAgeInDays;
exports.getDaysUntilExpiration = getDaysUntilExpiration;
exports.createAnalysisCache = createAnalysisCache;
exports.getCachedAnalysis = getCachedAnalysis;
exports.getCachedAnalysisByPlaylistId = getCachedAnalysisByPlaylistId;
exports.setCachedAnalysis = setCachedAnalysis;
exports.storeCachedAnalysis = storeCachedAnalysis;
exports.removeCachedAnalysis = removeCachedAnalysis;
exports.removeAllCachedAnalysisForPlaylist = removeAllCachedAnalysisForPlaylist;
exports.clearExpiredCaches = clearExpiredCaches;
exports.clearAllCaches = clearAllCaches;
exports.getCacheCount = getCacheCount;
exports.generateContentHash = generateContentHash;
exports.validateCacheContentHash = validateCacheContentHash;
exports.getCacheStatus = getCacheStatus;
exports.exportAllCaches = exportAllCaches;
exports.importCaches = importCaches;
const backup_api_1 = require("../backup/backup.api");
exports.CACHE_EXPIRATION_MS = 30 * 24 * 60 * 60 * 1000;
const cacheStorage = new Map();
function generateCacheKey(playlistId, contentHash) {
    return `${playlistId}:${contentHash}`;
}
function isExpired(cache) {
    const expiresAt = new Date(cache.expiresAt).getTime();
    return Date.now() > expiresAt;
}
function isExpiredByCachedAt(cache) {
    const cachedAt = new Date(cache.cachedAt).getTime();
    const expirationTime = cachedAt + exports.CACHE_EXPIRATION_MS;
    return Date.now() > expirationTime;
}
function getCacheAgeInDays(cache) {
    const cachedAt = new Date(cache.cachedAt).getTime();
    const ageMs = Date.now() - cachedAt;
    return ageMs / (24 * 60 * 60 * 1000);
}
function getDaysUntilExpiration(cache) {
    const expiresAt = new Date(cache.expiresAt).getTime();
    const remainingMs = expiresAt - Date.now();
    return remainingMs / (24 * 60 * 60 * 1000);
}
function createAnalysisCache(playlistId, contentHash, categories) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + exports.CACHE_EXPIRATION_MS);
    return {
        playlistId,
        contentHash,
        categories,
        cachedAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
    };
}
function getCachedAnalysis(playlistId, contentHash) {
    const key = generateCacheKey(playlistId, contentHash);
    const cache = cacheStorage.get(key);
    if (!cache) {
        return null;
    }
    return cache;
}
function getCachedAnalysisByPlaylistId(playlistId) {
    for (const [key, cache] of cacheStorage.entries()) {
        if (key.startsWith(`${playlistId}:`)) {
            return cache;
        }
    }
    return null;
}
function setCachedAnalysis(playlistId, contentHash, categories) {
    const cache = createAnalysisCache(playlistId, contentHash, categories);
    const key = generateCacheKey(playlistId, contentHash);
    cacheStorage.set(key, cache);
}
function storeCachedAnalysis(cache) {
    const key = generateCacheKey(cache.playlistId, cache.contentHash);
    cacheStorage.set(key, cache);
}
function removeCachedAnalysis(playlistId, contentHash) {
    const key = generateCacheKey(playlistId, contentHash);
    return cacheStorage.delete(key);
}
function removeAllCachedAnalysisForPlaylist(playlistId) {
    let removed = 0;
    for (const key of cacheStorage.keys()) {
        if (key.startsWith(`${playlistId}:`)) {
            cacheStorage.delete(key);
            removed++;
        }
    }
    return removed;
}
function clearExpiredCaches() {
    let removed = 0;
    for (const [key, cache] of cacheStorage.entries()) {
        if (isExpired(cache)) {
            cacheStorage.delete(key);
            removed++;
        }
    }
    return removed;
}
function clearAllCaches() {
    cacheStorage.clear();
}
function getCacheCount() {
    return cacheStorage.size;
}
function generateContentHash(videos) {
    return (0, backup_api_1.generateContentHashFromVideos)(videos);
}
function validateCacheContentHash(cache, currentContentHash) {
    return cache.contentHash === currentContentHash;
}
function getCacheStatus(playlistId, currentContentHash) {
    const cache = getCachedAnalysis(playlistId, currentContentHash);
    if (!cache) {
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
function exportAllCaches() {
    const caches = Array.from(cacheStorage.values());
    return JSON.stringify(caches, null, 2);
}
function importCaches(jsonData) {
    const caches = JSON.parse(jsonData);
    clearAllCaches();
    for (const cache of caches) {
        storeCachedAnalysis(cache);
    }
    return caches.length;
}
exports.cacheService = {
    getCachedAnalysis,
    setCachedAnalysis,
    isExpired,
    generateContentHash,
};
//# sourceMappingURL=cache.api.js.map