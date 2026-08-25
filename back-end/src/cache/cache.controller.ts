import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CacheService } from './cache.service';
import type { Request } from 'express';
import type { CategorySuggestion } from '../types';

@Controller('api/cache')
@UseGuards(AuthGuard('jwt'))
export class CacheController {
  constructor(private readonly cacheService: CacheService) {}

  @Get(':playlistId/:contentHash')
  async getCachedAnalysis(
    @Req() req: Request,
    @Param('playlistId') playlistId: string,
    @Param('contentHash') contentHash: string,
  ) {
    const userId = (req.user as any).id;
    return this.cacheService.getCachedAnalysis(userId, playlistId, contentHash);
  }

  @Post(':playlistId/:contentHash')
  async setCachedAnalysis(
    @Req() req: Request,
    @Param('playlistId') playlistId: string,
    @Param('contentHash') contentHash: string,
    @Body('categories') categories: CategorySuggestion[],
  ) {
    const userId = (req.user as any).id;
    await this.cacheService.setCachedAnalysis(
      userId,
      playlistId,
      contentHash,
      categories,
    );
    return { success: true };
  }

  @Delete(':playlistId')
  async removeCachedAnalysis(
    @Req() req: Request,
    @Param('playlistId') playlistId: string,
  ) {
    const userId = (req.user as any).id;
    await this.cacheService.removeCachedAnalysis(userId, playlistId);
    return { success: true };
  }
}
