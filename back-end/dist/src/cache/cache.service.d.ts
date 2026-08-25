import { PrismaService } from '../prisma.service';
import type { CategorySuggestion, Video } from '../types';
export declare class CacheService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    generateContentHash(videos: Video[]): string;
    getCachedAnalysis(userId: string, playlistId: string, contentHash: string): Promise<{
        id: string;
        playlistId: string;
        categories: import("@prisma/client/runtime/client").JsonValue;
        userId: string;
        contentHash: string;
        cachedAt: Date;
        expiresAt: Date;
    } | null>;
    setCachedAnalysis(userId: string, playlistId: string, contentHash: string, categories: CategorySuggestion[]): Promise<void>;
    removeCachedAnalysis(userId: string, playlistId: string): Promise<void>;
}
