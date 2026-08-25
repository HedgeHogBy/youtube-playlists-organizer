import { Injectable } from '@nestjs/common';
import * as llmService from './service';
import type { VideoMetadata, Playlist } from '../types';
import type { CategorizationResult } from './types';
import type { CategorizeVideosOptions } from './service';

@Injectable()
export class LlmService {
  async categorizeVideos(
    videos: VideoMetadata[],
    options: llmService.CategorizeVideosOptions,
  ): Promise<CategorizationResult> {
    return llmService.categorizeVideos(videos, options);
  }

  getProviderById(providerId: string) {
    return llmService.getProviderById(providerId);
  }

  detectProviderForApiKey(apiKey: string) {
    return llmService.detectProviderForApiKey(apiKey);
  }
}
