import { describe, it, expect } from 'vitest';
import { estimateTokens } from './tokens';
import type { VideoMetadata } from './types';

describe('tokens utility functions', () => {
  const createMockVideo = (
    overrides: Partial<VideoMetadata> = {},
  ): VideoMetadata => ({
    videoId: 'vid-123',
    title: 'Short Title',
    description: 'A brief description',
    tags: [],
    channelName: 'Channel One',
    channelCategory: 'Tech',
    ...overrides,
  });

  describe('estimateTokens', () => {
    it('returns 0 totalTokens and 0 cost for an empty videos array while keeping avgTokensPerVideo at 150', () => {
      const estimate = estimateTokens([]);

      expect(estimate).toEqual({
        totalTokens: 0,
        estimatedCostUsd: 0,
        videosCount: 0,
        avgTokensPerVideo: 150,
      });
    });

    it('calculates baseline token estimate and cost for a single video', () => {
      const estimate = estimateTokens([createMockVideo()]);

      expect(estimate).toEqual({
        totalTokens: 150,
        estimatedCostUsd: 0.00015,
        videosCount: 1,
        avgTokensPerVideo: 150,
      });
    });

    it('scales totalTokens, estimatedCostUsd, and videosCount linearly with video count', () => {
      const videos = [
        createMockVideo({ videoId: 'v1' }),
        createMockVideo({ videoId: 'v2' }),
        createMockVideo({ videoId: 'v3' }),
        createMockVideo({ videoId: 'v4' }),
      ];

      const estimate = estimateTokens(videos);

      expect(estimate).toEqual({
        totalTokens: 600,
        estimatedCostUsd: 600 * 0.000001,
        videosCount: 4,
        avgTokensPerVideo: 150,
      });
    });
  });
});
