import {
  isTierId,
  getTierCatalog,
  getDefaultTier,
  validateTierCatalog,
  resolveTier,
  getTierAvailability,
} from './tiers';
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

  it('validates the tier catalog in llm-config.json', () => {
    const validation = validateTierCatalog();
    expect(validation.valid).toBe(true);
    expect(validation.errors).toEqual([]);
  });

  it('recognizes valid tier IDs and default tier', () => {
    expect(isTierId('fast')).toBe(true);
    expect(isTierId('quality')).toBe(true);
    expect(isTierId('ultra')).toBe(false);
    expect(getDefaultTier()).toBe('fast');
    const catalog = getTierCatalog();
    expect(catalog.fast.label).toBe('Fast');
    expect(catalog.quality.label).toBe('High Quality');
  });

  it('resolves first candidate with configured credential in priority order', () => {
    // No keys configured -> null
    expect(resolveTier('fast')).toBeNull();
    expect(resolveTier('quality')).toBeNull();

    // Configure only OpenAI (2nd candidate for both fast & quality)
    process.env.OPENAI_API_KEY = 'sk-openai-server-key';
    const fastFallback = resolveTier('fast');
    expect(fastFallback?.providerId).toBe('openai');
    expect(fastFallback?.model).toBe('gpt-6-luna');

    const qualityFallback = resolveTier('quality');
    expect(qualityFallback?.providerId).toBe('openai');
    expect(qualityFallback?.model).toBe('gpt-6.1-sol');

    // Configure primary providers (Google for fast, Anthropic for quality)
    process.env.GEMINI_API_KEY = 'AIza-google-server-key';
    process.env.ANTHROPIC_API_KEY = 'sk-ant-server-key';

    const fastPrimary = resolveTier('fast');
    expect(fastPrimary?.providerId).toBe('google');
    expect(fastPrimary?.model).toBe('gemini-3.8-flash');

    const qualityPrimary = resolveTier('quality');
    expect(qualityPrimary?.providerId).toBe('anthropic');
    expect(qualityPrimary?.model).toBe('claude-sonnet-5-5');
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
