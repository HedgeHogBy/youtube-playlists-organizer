import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { LlmService } from './llm.service';
import type { Request } from 'express';
import type { VideoMetadata, Playlist } from '../types';
import type { LLMCategorizationConfig } from './types';

@Controller('api/llm')
@UseGuards(AuthGuard('jwt'))
export class LlmController {
  constructor(private readonly llmService: LlmService) {}

  @Post('categorize')
  async categorize(
    @Req() req: Request,
    @Body('videos') videos: VideoMetadata[],
    @Body('apiKey') apiKey: string,
    @Body('providerId') providerId?: string,
    @Body('config') config?: LLMCategorizationConfig,
    @Body('existingPlaylists') existingPlaylists?: Playlist[],
  ) {
    return this.llmService.categorizeVideos(videos, {
      apiKey,
      providerId,
      config,
      existingPlaylists,
    });
  }

  @Post('estimate')
  async estimateTokens(
    @Req() req: Request,
    @Body('videos') videos: VideoMetadata[],
  ) {
    // We would implement token estimation logic here, possibly importing from tokens.ts
    // For now we return a stub, but you can hook up estimateTokenCount later
    return { estimatedTokens: 0, cost: 0 };
  }
}
