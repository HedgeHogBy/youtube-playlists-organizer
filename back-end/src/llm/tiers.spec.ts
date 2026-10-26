import {
  isTierId,
  getTierCatalog,
  getDefaultTier,
  validateTierCatalog,
  resolveTier,
  getTierAvailability,
} from './tiers';
import { getModelConfig } from '../tokens';
import { categorizeVideos, TierUnavailableError } from './service';
import type { VideoMetadata } from '../types';

describe('tiers & tier-based categorizeVideos', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;
    delete process.env.USE_MOCK_DATA;
    delete process.env.NEXT_PUBLIC_USE_MOCK_DATA;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('isTierId & getDefaultTier', () => {
    it('validates tier identifiers and default tier', () => {
      expect(isTierId('fast')).toBe(true);
      expect(isTierId('quality')).toBe(true);
      expect(isTierId('pro')).toBe(false);
      expect(isTierId('ultra')).toBe(false);
      expect(isTierId('')).toBe(false);
      expect(isTierId(null)).toBe(false);
      expect(isTierId(undefined)).toBe(false);
      expect(getDefaultTier()).toBe('fast');
    });
  });

  describe('catalog validation', () => {
    it('passes for the production llm-config.json', () => {
      const validation = validateTierCatalog();
      expect(validation.valid).toBe(true);
      expect(validation.errors).toEqual([]);

      const catalog = getTierCatalog();
      for (const tierKey of ['fast', 'quality'] as const) {
        for (const candidate of catalog[tierKey].candidates) {
          const model = getModelConfig(candidate.provider, candidate.model);
          expect(model).toBeDefined();
          expect(typeof model!.inputCostPer1M).toBe('number');
          expect(typeof model!.outputCostPer1M).toBe('number');
          expect(model!.apiModelId).toBeTruthy();
        }
      }
    });

    it('contains fast and quality tiers with labels and candidates', () => {
      const catalog = getTierCatalog();
      expect(catalog.fast.label).toBe('Fast');
      expect(catalog.fast.candidates.length).toBeGreaterThan(0);
      expect(catalog.quality.label).toBe('High Quality');
      expect(catalog.quality.candidates.length).toBeGreaterThan(0);
    });
  });

  describe('resolveTier', () => {
    it('returns null when no providers are configured', () => {
      expect(resolveTier('fast')).toBeNull();
      expect(resolveTier('quality')).toBeNull();
    });

    it('resolves primary candidate when its credential is configured', () => {
      process.env.GEMINI_API_KEY = 'AIza-test-google';
      const resolved = resolveTier('fast');
      expect(resolved).not.toBeNull();
      expect(resolved?.tier).toBe('fast');
      expect(resolved?.providerId).toBe('google');
      expect(resolved?.model).toBe('gemini-3.8-flash');
      expect(resolved?.apiModelId).toBe('gemini-3.8-flash');
      expect(resolved?.credential).toBe('AIza-test-google');
    });

    it('falls back to second and third candidates when earlier keys are missing', () => {
      process.env.OPENAI_API_KEY = 'sk-openai-server-key';
      const fastFallback = resolveTier('fast');
      expect(fastFallback?.providerId).toBe('openai');
      expect(fastFallback?.model).toBe('gpt-6-luna');
      expect(fastFallback?.apiModelId).toBe('gpt-6-luna');
      expect(fastFallback?.credential).toBe('sk-openai-server-key');

      const qualityFallback = resolveTier('quality');
      expect(qualityFallback?.providerId).toBe('openai');
      expect(qualityFallback?.model).toBe('gpt-6.1-sol');

      delete process.env.OPENAI_API_KEY;
      process.env.ANTHROPIC_API_KEY = 'sk-ant-test-anthropic';
      const fastAnthropic = resolveTier('fast');
      expect(fastAnthropic?.providerId).toBe('anthropic');
      expect(fastAnthropic?.model).toBe('claude-haiku-5-5');
    });

    it('resolves quality tier primary candidate (claude-sonnet-5-5)', () => {
      process.env.ANTHROPIC_API_KEY = 'sk-ant-test';
      const resolved = resolveTier('quality');
      expect(resolved).not.toBeNull();
      expect(resolved?.tier).toBe('quality');
      expect(resolved?.providerId).toBe('anthropic');
      expect(resolved?.model).toBe('claude-sonnet-5-5');
    });

    it('works in a Google-only deployment for all tiers having a Google candidate', () => {
      process.env.GEMINI_API_KEY = 'AIza-gemini-only';

      const fast = resolveTier('fast');
      expect(fast).not.toBeNull();
      expect(fast?.providerId).toBe('google');
      expect(fast?.model).toBe('gemini-3.8-flash');

      const quality = resolveTier('quality');
      expect(quality).not.toBeNull();
      expect(quality?.providerId).toBe('google');
      expect(quality?.model).toBe('gemini-4-argon');
    });
  });

  describe('getTierAvailability', () => {
    it('reports all unavailable when no keys are configured', () => {
      const availability = getTierAvailability();
      expect(availability).toHaveLength(2);
      expect(availability[0].available).toBe(false);
      expect(availability[1].available).toBe(false);
      expect(
        (availability[0] as unknown as { credential?: string }).credential,
      ).toBeUndefined();
    });

    it('reports tier availability without exposing credentials', () => {
      process.env.GEMINI_API_KEY = 'secret-gemini-key-xyz';
      const availability = getTierAvailability();
      const serialized = JSON.stringify(availability);

      expect(serialized).not.toContain('secret-gemini-key-xyz');
      const fast = availability.find((t) => t.tier === 'fast');
      expect(fast?.available).toBe(true);
      expect(fast?.model).toBe('gemini-3.8-flash');
    });

    it('reports available tiers in mock mode without credentials', () => {
      process.env.NEXT_PUBLIC_USE_MOCK_DATA = 'true';
      const availabilityOpt = getTierAvailability();
      expect(availabilityOpt.every((a) => a.available)).toBe(true);
      expect(availabilityOpt.every((a) => a.provider === 'mock')).toBe(true);
      expect(availabilityOpt.find((a) => a.tier === 'fast')?.model).toBe(
        'mock-fast',
      );
      expect(availabilityOpt.find((a) => a.tier === 'quality')?.model).toBe(
        'mock-quality',
      );
    });
  });

  it('throws TierUnavailableError in categorizeVideos when tier is unconfigured', async () => {
    const sampleVideos: VideoMetadata[] = [
      {
        videoId: 'v1',
        title: 'Test',
        description: '',
        tags: [],
        channelName: 'Ch',
        channelCategory: '',
      },
    ];

    await expect(
      categorizeVideos(sampleVideos, { tier: 'fast' }),
    ).rejects.toThrow(TierUnavailableError);
  });
});
