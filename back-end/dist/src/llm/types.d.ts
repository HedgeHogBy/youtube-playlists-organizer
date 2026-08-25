import type { VideoMetadata, CategorySuggestion, FailedVideo } from '../types';
export interface LLMCategorizationConfig {
    maxCategories?: number;
    temperature?: number;
    maxTokens?: number;
}
export interface RawCategory {
    name: string;
    videoIds: string[];
    confidence?: number;
}
export interface CategorizationResult {
    categories: CategorySuggestion[];
    failedVideoIds: string[];
    failedVideos: FailedVideo[];
    rawResponse?: string;
}
export interface LLMProvider {
    readonly providerId: string;
    readonly providerName: string;
    categorizeVideos(videos: VideoMetadata[], apiKey: string, config?: LLMCategorizationConfig): Promise<CategorizationResult>;
    supportsApiKey(apiKey: string): boolean;
}
export declare const DEFAULT_LLM_CONFIG: Required<LLMCategorizationConfig>;
export declare const MAX_CATEGORIES_PER_BATCH = 10;
