import { Injectable } from '@nestjs/common';
import * as llmService from './service';
import type { VideoMetadata } from '../types';
import type { CategorizeVideosWithTierResult } from './service';

@Injectable()
export class LlmService {
  async categorizeVideos(
    videos: VideoMetadata[],
    options: llmService.CategorizeVideosOptions,
  ): Promise<CategorizeVideosWithTierResult> {
    return llmService.categorizeVideos(videos, options);
  }

  getProviderById(providerId: string) {
    return llmService.getProviderById(providerId);
  }
}
