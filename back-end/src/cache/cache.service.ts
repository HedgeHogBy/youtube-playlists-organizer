import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { CategorySuggestion, Video } from '../types';
import {
  CACHE_EXPIRATION_MS,
  generateContentHashFromVideos,
} from '../backup/backup.api';

@Injectable()
export class CacheService {
  constructor(private readonly prisma: PrismaService) {}

  generateContentHash(videos: Video[]): string {
    return generateContentHashFromVideos(videos);
  }

  async getCachedAnalysis(
    userId: string,
    playlistId: string,
    contentHash: string,
  ) {
    const cache = await this.prisma.analysisCache.findUnique({
      where: { playlistId },
    });

    if (!cache || cache.userId !== userId) {
      return null;
    }

    // Is it expired? or different content hash?
    if (
      Date.now() > cache.expiresAt.getTime() ||
      cache.contentHash !== contentHash
    ) {
      return null;
    }

    return cache;
  }

  async setCachedAnalysis(
    userId: string,
    playlistId: string,
    contentHash: string,
    categories: CategorySuggestion[],
  ) {
    const expiresAt = new Date(Date.now() + CACHE_EXPIRATION_MS);

    await this.prisma.analysisCache.upsert({
      where: { playlistId },
      update: {
        userId,
        contentHash,
        categories: categories as any,
        expiresAt,
        cachedAt: new Date(),
      },
      create: {
        playlistId,
        userId,
        contentHash,
        categories: categories as any,
        expiresAt,
      },
    });
  }

  async removeCachedAnalysis(userId: string, playlistId: string) {
    await this.prisma.analysisCache.deleteMany({
      where: { playlistId, userId },
    });
  }
}
