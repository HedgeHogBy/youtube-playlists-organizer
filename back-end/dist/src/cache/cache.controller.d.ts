import { CacheService } from './cache.service';
import type { Request } from 'express';
import type { CategorySuggestion } from '../types';
export declare class CacheController {
    private readonly cacheService;
    constructor(cacheService: CacheService);
    getCachedAnalysis(req: Request, playlistId: string, contentHash: string): Promise<{
        id: string;
        playlistId: string;
        categories: import("@prisma/client/runtime/client").JsonValue;
        userId: string;
        contentHash: string;
        cachedAt: Date;
        expiresAt: Date;
    } | null>;
    setCachedAnalysis(req: Request, playlistId: string, contentHash: string, categories: CategorySuggestion[]): Promise<{
        success: boolean;
    }>;
    removeCachedAnalysis(req: Request, playlistId: string): Promise<{
        success: boolean;
    }>;
}
