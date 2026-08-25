import type { VideoMetadata } from '../../types';
import type { LLMProvider, LLMCategorizationConfig, CategorizationResult } from '../types';
export declare class AnthropicProvider implements LLMProvider {
    readonly providerId = "anthropic";
    readonly providerName = "Anthropic";
    private readonly baseUrl;
    private readonly defaultModel;
    private readonly apiVersion;
    supportsApiKey(apiKey: string): boolean;
    categorizeVideos(videos: VideoMetadata[], apiKey: string, config?: LLMCategorizationConfig): Promise<CategorizationResult>;
}
export declare const anthropicProvider: AnthropicProvider;
