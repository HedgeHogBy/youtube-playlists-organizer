import * as llmService from './service';
import type { VideoMetadata } from '../types';
import type { CategorizationResult } from './types';
export declare class LlmService {
    categorizeVideos(videos: VideoMetadata[], options: llmService.CategorizeVideosOptions): Promise<CategorizationResult>;
    getProviderById(providerId: string): llmService.LLMProvider | null;
    detectProviderForApiKey(apiKey: string): llmService.LLMProvider | null;
}
