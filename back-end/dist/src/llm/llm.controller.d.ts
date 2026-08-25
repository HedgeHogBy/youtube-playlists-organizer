import { LlmService } from './llm.service';
import type { Request } from 'express';
import type { VideoMetadata, Playlist } from '../types';
import type { LLMCategorizationConfig } from './types';
export declare class LlmController {
    private readonly llmService;
    constructor(llmService: LlmService);
    categorize(req: Request, videos: VideoMetadata[], apiKey: string, providerId?: string, config?: LLMCategorizationConfig, existingPlaylists?: Playlist[]): Promise<import("./types").CategorizationResult>;
    estimateTokens(req: Request, videos: VideoMetadata[]): Promise<{
        estimatedTokens: number;
        cost: number;
    }>;
}
