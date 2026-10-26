import {
  getLLMConfig,
  getAvailableProviders,
  getAvailableModels,
  getModelConfig,
  getDefaultModel,
  getAllModels,
  estimateTextTokens,
  calculateVideoTokens,
  estimateTokensForModel,
  estimateTokensForTier,
  estimateTokens,
  estimateTokensWithBreakdown,
  compareModelCosts,
  formatCostEstimate,
  formatCostEstimateWithModel,
  DEFAULT_COST_THRESHOLD_USD,
  checkCostThreshold,
  checkVideosCostThreshold,
  canProceedWithCost,
  formatCostThresholdMessage,
} from './tokens';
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

  describe('catalog inspection', () => {
    it('returns full LLM config object', () => {
      const cfg = getLLMConfig();
      expect(cfg.providers).toBeDefined();
      expect(cfg.defaults).toBeDefined();
      expect(cfg.tiers).toBeDefined();
    });

    it('returns available providers list including google, openai, anthropic', () => {
      const providers = getAvailableProviders();
      expect(providers).toContain('google');
      expect(providers).toContain('openai');
      expect(providers).toContain('anthropic');
    });

    it('returns available models for a valid provider', () => {
      const googleModels = getAvailableModels('google');
      expect(googleModels).toContain('gemini-3.8-flash');
    });

    it('returns empty array for an invalid provider', () => {
      expect(getAvailableModels('nonexistent_provider')).toEqual([]);
    });

    it('returns model config for a valid provider and model', () => {
      const config = getModelConfig('google', 'gemini-3.8-flash');
      expect(config).not.toBeNull();
      expect(config?.name).toBe('Gemini 3.8 Flash');
      expect(config?.inputCostPer1M).toBeGreaterThan(0);
      expect(config?.outputCostPer1M).toBeGreaterThan(0);
      expect(config?.maxContextTokens).toBeGreaterThan(0);
    });

    it('returns null for nonexistent provider or model', () => {
      expect(getModelConfig('nonexistent', 'gemini-3.8-flash')).toBeNull();
      expect(getModelConfig('google', 'nonexistent_model')).toBeNull();
    });

    it('returns default provider and model', () => {
      const defaults = getDefaultModel();
      expect(defaults).toEqual({
        provider: 'google',
        model: 'gemini-3.8-flash',
      });
    });

    it('returns all models in catalog with configuration', () => {
      const all = getAllModels();
      expect(all.length).toBeGreaterThan(0);
      const flash = all.find(
        (m) => m.provider === 'google' && m.model === 'gemini-3.8-flash',
      );
      expect(flash).toBeDefined();
      expect(flash?.providerName).toBe('Google');
      expect(flash?.config.name).toBe('Gemini 3.8 Flash');
    });
  });

  describe('estimateTextTokens', () => {
    it('returns 0 for empty or null text', () => {
      expect(estimateTextTokens('')).toBe(0);
      expect(estimateTextTokens(null as unknown as string)).toBe(0);
      expect(estimateTextTokens(undefined as unknown as string)).toBe(0);
    });

    it('calculates tokens using charsPerToken = 4', () => {
      expect(estimateTextTokens('1234')).toBe(1);
      expect(estimateTextTokens('12345')).toBe(2);
      expect(estimateTextTokens('12345678')).toBe(2);
      expect(estimateTextTokens('123456789')).toBe(3);
    });
  });

  describe('calculateVideoTokens', () => {
    it('calculates baseline token overhead when core fields are empty', () => {
      const emptyVideo: VideoMetadata = {
        videoId: 'v1',
        title: '',
        description: '',
        channelName: '',
        channelCategory: '',
        tags: [],
      };

      expect(calculateVideoTokens(emptyVideo)).toBe(200);
    });

    it('accumulates character counts from all core string fields', () => {
      const video: VideoMetadata = {
        videoId: 'v1',
        title: '1234',
        description: '1234',
        channelName: '1234',
        channelCategory: '1234',
        tags: [],
      };
      expect(calculateVideoTokens(video)).toBe(204);
    });

    it('includes tags joined with comma and space', () => {
      const videoWithoutTags: VideoMetadata = {
        videoId: 'v1',
        title: '',
        description: '',
        channelName: '',
        channelCategory: '',
        tags: [],
      };
      expect(calculateVideoTokens(videoWithoutTags)).toBe(200);

      const videoWithTags: VideoMetadata = {
        ...videoWithoutTags,
        tags: ['ab', 'cd'],
      };
      expect(calculateVideoTokens(videoWithTags)).toBe(202);
    });

    it('includes captions length when present', () => {
      const videoWithCaptions: VideoMetadata = {
        videoId: 'v1',
        title: '',
        description: '',
        channelName: '',
        channelCategory: '',
        tags: [],
        captions: '12345678',
      };
      expect(calculateVideoTokens(videoWithCaptions)).toBe(202);
    });

    it('includes chapter titles joined with comma and space', () => {
      const videoWithoutChapters: VideoMetadata = {
        videoId: 'v1',
        title: '',
        description: '',
        channelName: '',
        channelCategory: '',
        tags: [],
        chapterTitles: [],
      };
      expect(calculateVideoTokens(videoWithoutChapters)).toBe(200);

      const videoWithChapters: VideoMetadata = {
        ...videoWithoutChapters,
        chapterTitles: ['One', 'Two'],
      };
      expect(calculateVideoTokens(videoWithChapters)).toBe(202);
    });

    it('safely handles undefined optional fields', () => {
      const minimalVideo: VideoMetadata = {
        videoId: 'v1',
        title: undefined as unknown as string,
        description: undefined as unknown as string,
        channelName: undefined as unknown as string,
        channelCategory: undefined as unknown as string,
        tags: undefined as unknown as string[],
      };
      expect(calculateVideoTokens(minimalVideo)).toBe(200);
    });
  });

  describe('estimateTokensForModel and estimateTokensForTier', () => {
    it('returns zero estimate for empty videos list', () => {
      const estimate = estimateTokensForModel([], 'google', 'gemini-3.8-flash');
      expect(estimate).toEqual({
        totalTokens: 0,
        estimatedCostUsd: 0,
        videosCount: 0,
        avgTokensPerVideo: 0,
      });
    });

    it('falls back to default pricing rates when provider or model is unknown', () => {
      const estimate = estimateTokensForModel(
        [createMockVideo()],
        'unknown_provider',
        'unknown_model',
      );
      expect(estimate.totalTokens).toBeGreaterThan(0);
      expect(estimate.videosCount).toBe(1);
    });

    it('calculates input, output, total tokens and estimated cost accurately', () => {
      const video = createMockVideo({
        title: 'Title',
        description: 'Desc',
        channelName: 'Channel',
        channelCategory: 'Category',
      });
      const videos = [video, video];

      const estimate = estimateTokensForModel(
        videos,
        'google',
        'gemini-3.8-flash',
      );
      expect(estimate.totalTokens).toBe(612);
      expect(estimate.videosCount).toBe(2);
      expect(estimate.avgTokensPerVideo).toBe(306);
      expect(estimate.estimatedCostUsd).toBe(0.0011);
    });

    it('estimates tokens for resolved tier tuple', () => {
      const videos = [createMockVideo()];
      const tierEstimate = estimateTokensForTier(videos, {
        providerId: 'google',
        model: 'gemini-3.8-flash',
      });
      const modelEstimate = estimateTokensForModel(
        videos,
        'google',
        'gemini-3.8-flash',
      );
      expect(tierEstimate).toEqual(modelEstimate);
    });

    it('estimateTokens falls back to default provider and model when omitted', () => {
      const videos = [createMockVideo()];
      const explicit = estimateTokensForModel(
        videos,
        'google',
        'gemini-3.8-flash',
      );
      const fallback = estimateTokens(videos);
      expect(fallback).toEqual(explicit);
    });
  });

  describe('estimateTokensWithBreakdown', () => {
    it('returns detailed breakdown with input/output costs and counts', () => {
      const video = createMockVideo({
        title: 'Title',
        description: 'Desc',
        channelName: 'Channel',
        channelCategory: 'Category',
      });
      const breakdown = estimateTokensWithBreakdown(
        [video, video],
        'google',
        'gemini-3.8-flash',
      );

      expect(breakdown.inputTokens).toBe(412);
      expect(breakdown.outputTokens).toBe(200);
      expect(breakdown.totalTokens).toBe(612);
      expect(breakdown.inputCostUsd).toBe(0.0003);
      expect(breakdown.outputCostUsd).toBe(0.0008);
      expect(breakdown.estimatedCostUsd).toBe(0.0011);
      expect(breakdown.provider).toBe('google');
      expect(breakdown.model).toBe('gemini-3.8-flash');
    });

    it('handles empty videos array in breakdown', () => {
      const breakdown = estimateTokensWithBreakdown(
        [],
        'google',
        'gemini-3.8-flash',
      );
      expect(breakdown.totalTokens).toBe(0);
      expect(breakdown.videosCount).toBe(0);
      expect(breakdown.avgTokensPerVideo).toBe(0);
      expect(breakdown.estimatedCostUsd).toBe(0);
    });

    it('uses fallback rates when model config is not found in catalog', () => {
      const video = createMockVideo();
      const breakdown = estimateTokensWithBreakdown(
        [video],
        'custom_provider',
        'unlisted_model',
      );
      expect(breakdown.provider).toBe('custom_provider');
      expect(breakdown.model).toBe('unlisted_model');
      expect(breakdown.estimatedCostUsd).toBeGreaterThan(0);
    });
  });

  describe('compareModelCosts', () => {
    it('returns an estimate for every model in the catalog', () => {
      const videos = [createMockVideo()];
      const comparisons = compareModelCosts(videos);
      const allModels = getAllModels();

      expect(comparisons.length).toBe(allModels.length);
      comparisons.forEach((item) => {
        expect(item.provider).toBeDefined();
        expect(item.model).toBeDefined();
        expect(item.modelName).toBeDefined();
        expect(item.estimate.totalTokens).toBeGreaterThan(0);
      });
    });
  });

  describe('formatCostEstimate and formatCostEstimateWithModel', () => {
    it('formats 0 cost as Free', () => {
      const estimate = {
        totalTokens: 500,
        estimatedCostUsd: 0,
        videosCount: 1,
        avgTokensPerVideo: 500,
      };
      expect(formatCostEstimate(estimate)).toBe('~500 tokens (Free)');
    });

    it('formats small cost (< $0.01) with < $0.01 notation', () => {
      const estimate = {
        totalTokens: 1250,
        estimatedCostUsd: 0.0025,
        videosCount: 2,
        avgTokensPerVideo: 625,
      };
      expect(formatCostEstimate(estimate)).toBe('~1,250 tokens (< $0.01)');
    });

    it('formats costs >= $0.01 with approximate dollar value', () => {
      const estimate = {
        totalTokens: 25000,
        estimatedCostUsd: 0.128,
        videosCount: 10,
        avgTokensPerVideo: 2500,
      };
      expect(formatCostEstimate(estimate)).toBe('~25,000 tokens (~$0.13)');
    });

    it('formats cost estimate with model name prefix', () => {
      const estimate = {
        totalTokens: 1000,
        estimatedCostUsd: 0.002,
        videosCount: 1,
        avgTokensPerVideo: 1000,
      };
      const formatted = formatCostEstimateWithModel(
        estimate,
        'google',
        'gemini-3.8-flash',
      );
      expect(formatted).toBe('Gemini 3.8 Flash: ~1,000 tokens (< $0.01)');
    });

    it('uses fallback model id when modelConfig is null in formatCostEstimateWithModel', () => {
      const estimate = {
        totalTokens: 1000,
        estimatedCostUsd: 0.05,
        videosCount: 1,
        avgTokensPerVideo: 1000,
      };
      const formatted = formatCostEstimateWithModel(
        estimate,
        'unknown_provider',
        'raw-model-id',
      );
      expect(formatted).toBe('raw-model-id: ~1,000 tokens (~$0.05)');
    });
  });

  describe('cost threshold helpers', () => {
    it('checks cost threshold and formats threshold messages', () => {
      expect(DEFAULT_COST_THRESHOLD_USD).toBe(1.0);
      const lowEstimate = {
        totalTokens: 500,
        estimatedCostUsd: 0.05,
        videosCount: 1,
        avgTokensPerVideo: 500,
      };
      const lowResult = checkCostThreshold(lowEstimate, 0.1);
      expect(lowResult.exceedsThreshold).toBe(false);
      expect(lowResult.requiresConfirmation).toBe(false);
      expect(formatCostThresholdMessage(lowResult)).toContain(
        'Estimated cost:',
      );

      const highEstimate = {
        totalTokens: 500000,
        estimatedCostUsd: 2.5,
        videosCount: 100,
        avgTokensPerVideo: 5000,
      };
      const highResult = checkCostThreshold(highEstimate, 1.0);
      expect(highResult.exceedsThreshold).toBe(true);
      expect(highResult.requiresConfirmation).toBe(true);
      expect(formatCostThresholdMessage(highResult)).toContain(
        'exceeds $1.00 threshold',
      );

      expect(canProceedWithCost(lowEstimate, false, 1.0)).toBe(true);
      expect(canProceedWithCost(highEstimate, false, 1.0)).toBe(false);
      expect(canProceedWithCost(highEstimate, true, 1.0)).toBe(true);

      const videosResult = checkVideosCostThreshold(
        [createMockVideo()],
        0.00001,
        'google',
        'gemini-3.8-flash',
      );
      expect(videosResult.exceedsThreshold).toBe(true);
    });
  });
});
