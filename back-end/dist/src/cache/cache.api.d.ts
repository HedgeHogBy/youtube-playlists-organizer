import type { AnalysisCache, CategorySuggestion, Video } from '../types';
export declare const CACHE_EXPIRATION_MS: number;
export interface CacheService {
    getCachedAnalysis(playlistId: string, contentHash: string): AnalysisCache | null;
    setCachedAnalysis(playlistId: string, contentHash: string, categories: CategorySuggestion[]): void;
    isExpired(cache: AnalysisCache): boolean;
    generateContentHash(videos: Video[]): string;
}
export declare function generateCacheKey(playlistId: string, contentHash: string): string;
export declare function isExpired(cache: AnalysisCache): boolean;
export declare function isExpiredByCachedAt(cache: AnalysisCache): boolean;
export declare function getCacheAgeInDays(cache: AnalysisCache): number;
export declare function getDaysUntilExpiration(cache: AnalysisCache): number;
export declare function createAnalysisCache(playlistId: string, contentHash: string, categories: CategorySuggestion[]): AnalysisCache;
export declare function getCachedAnalysis(playlistId: string, contentHash: string): AnalysisCache | null;
export declare function getCachedAnalysisByPlaylistId(playlistId: string): AnalysisCache | null;
export declare function setCachedAnalysis(playlistId: string, contentHash: string, categories: CategorySuggestion[]): void;
export declare function storeCachedAnalysis(cache: AnalysisCache): void;
export declare function removeCachedAnalysis(playlistId: string, contentHash: string): boolean;
export declare function removeAllCachedAnalysisForPlaylist(playlistId: string): number;
export declare function clearExpiredCaches(): number;
export declare function clearAllCaches(): void;
export declare function getCacheCount(): number;
export declare function generateContentHash(videos: Video[]): string;
export declare function validateCacheContentHash(cache: AnalysisCache, currentContentHash: string): boolean;
export declare function getCacheStatus(playlistId: string, currentContentHash: string): {
    exists: boolean;
    expired: boolean;
    contentHashMatch: boolean;
    cache: AnalysisCache | null;
    ageInDays: number | null;
    daysUntilExpiration: number | null;
};
export declare function exportAllCaches(): string;
export declare function importCaches(jsonData: string): number;
export declare const cacheService: CacheService;
