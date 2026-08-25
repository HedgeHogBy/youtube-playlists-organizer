import type { VideoMetadata } from '../../types';
import type { LLMProvider, LLMCategorizationConfig, CategorizationResult } from '../types';
export declare class OpenAIProvider implements LLMProvider {
    readonly providerId = "openai";
    readonly providerName = "OpenAI";
    private readonly baseUrl;
    private readonly defaultModel;
    supportsApiKey(apiKey: string): boolean;
    categorizeVideos(videos: VideoMetadata[], apiKey: string, config?: LLMCategorizationConfig): Promise<CategorizationResult>;
}
export declare const openaiProvider: OpenAIProvider;
