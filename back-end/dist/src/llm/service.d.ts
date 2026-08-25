import type { VideoMetadata, CategorySuggestion, Playlist } from '../types';
import type { LLMProvider, LLMCategorizationConfig, CategorizationResult } from './types';
export declare function getProviderById(providerId: string): LLMProvider | null;
export declare function getAllProviders(): LLMProvider[];
export declare function detectProviderForApiKey(apiKey: string): LLMProvider | null;
export interface CategorizeVideosOptions {
    apiKey: string;
    providerId?: string;
    config?: LLMCategorizationConfig;
    existingPlaylists?: Playlist[];
}
export declare function categorizeVideos(videos: VideoMetadata[], options: CategorizeVideosOptions): Promise<CategorizationResult>;
export declare function matchCategoriesToPlaylists(categories: CategorySuggestion[], existingPlaylists: Playlist[]): CategorySuggestion[];
export declare function findMatchingPlaylist(categoryName: string, playlists: Playlist[]): Playlist | null;
export declare function validateCategorizationResult(result: CategorizationResult): {
    valid: boolean;
    errors: string[];
};
export { MAX_CATEGORIES_PER_BATCH } from './types';
export type { LLMProvider, LLMCategorizationConfig, CategorizationResult, RawCategory, } from './types';
