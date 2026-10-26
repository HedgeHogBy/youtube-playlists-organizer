import { HttpException, HttpStatus } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { AuthGuard } from '@nestjs/passport';
import { LlmController } from './llm.controller';
import { LlmService } from './llm.service';
import { LLMProviderError, TierUnavailableError } from './types';
import type { VideoMetadata } from '../types';
import type { Request } from 'express';

describe('LlmController', () => {
  const originalEnv = process.env;
  let controller: LlmController;
  let llmService: LlmService;

  const sampleVideos: VideoMetadata[] = [
    {
      videoId: 'vid-1',
      title: 'Terraforming Mars Strategy Guide',
      description: 'Board game tutorial and tips',
      tags: ['terraforming mars', 'strategy'],
      channelName: 'BoardGameGeek',
      channelCategory: 'Gaming',
    },
    {
      videoId: 'vid-2',
      title: 'TypeScript Generics Deep Dive',
      description: 'Learn advanced TypeScript',
      tags: ['typescript', 'programming'],
      channelName: 'TS Mastery',
      channelCategory: 'Education',
    },
  ];

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;
    delete process.env.USE_MOCK_DATA;
    delete process.env.NEXT_PUBLIC_USE_MOCK_DATA;
    delete process.env.MAX_VIDEOS_PER_ANALYSIS;
    delete process.env.COST_THRESHOLD_USD;

    llmService = new LlmService();
    controller = new LlmController(llmService);
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('Security & Authentication Guard (C1)', () => {
    it('enforces AuthGuard("jwt") at the controller level', () => {
      const guards = Reflect.getMetadata(GUARDS_METADATA, LlmController);
      expect(guards).toBeDefined();
      expect(guards).toHaveLength(1);
      expect(guards[0]).toBe(AuthGuard('jwt'));
    });
  });

  describe('POST estimate', () => {
    it('returns 400 INVALID_REQUEST when body is not an object or videos array is missing', async () => {
      await expect(
        controller.estimateTokens(
          {} as Request,
          null as unknown as Record<string, unknown>,
        ),
      ).rejects.toMatchObject({
        status: HttpStatus.BAD_REQUEST,
        response: {
          error: 'INVALID_REQUEST',
          message: 'Invalid request body. Expected JSON.',
        },
      });

      await expect(
        controller.estimateTokens({} as Request, {}),
      ).rejects.toMatchObject({
        status: HttpStatus.BAD_REQUEST,
        response: {
          error: 'INVALID_REQUEST',
          message: 'Videos array is required.',
        },
      });
    });

    it('returns per-tier estimates with available=false when no server credentials are set', async () => {
      const res = await controller.estimateTokens({} as Request, {
        videos: sampleVideos,
      });

      expect(res.defaultTier).toBe('fast');
      expect(res.tiers).toHaveLength(2);
      expect(res.tiers[0].tier).toBe('fast');
      expect(res.tiers[0].available).toBe(false);
      expect(res.tiers[1].tier).toBe('quality');
      expect(res.tiers[1].available).toBe(false);
    });

    it('returns deterministic per-tier estimates in mock mode with quality > fast', async () => {
      process.env.NEXT_PUBLIC_USE_MOCK_DATA = 'true';
      const res = await controller.estimateTokens({} as Request, {
        videos: sampleVideos,
        includeBreakdown: true,
      });

      const fast = res.tiers.find((t) => t.tier === 'fast')!;
      const quality = res.tiers.find((t) => t.tier === 'quality')!;

      expect(fast.available).toBe(true);
      expect(quality.available).toBe(true);
      expect(quality.estimate!.estimatedCostUsd).toBeGreaterThan(
        fast.estimate!.estimatedCostUsd,
      );
      expect(fast.breakdown).toBeDefined();
    });

    it('computes real per-tier estimates without leaking server credentials', async () => {
      const secretGemini = 'AIzaSySecretServerCredentialValue12345';
      const secretAnthropic = 'sk-ant-SecretServerCredentialValue67890';
      process.env.GEMINI_API_KEY = secretGemini;
      process.env.ANTHROPIC_API_KEY = secretAnthropic;

      const res = await controller.estimateTokens({} as Request, {
        videos: sampleVideos,
        includeBreakdown: true,
      });

      const serialized = JSON.stringify(res);
      expect(serialized).not.toContain(secretGemini);
      expect(serialized).not.toContain(secretAnthropic);

      const fast = res.tiers.find((t) => t.tier === 'fast')!;
      const quality = res.tiers.find((t) => t.tier === 'quality')!;
      expect(fast.available).toBe(true);
      expect(fast.model).toBe('gemini-3.8-flash');
      expect(quality.available).toBe(true);
      expect(quality.model).toBe('claude-sonnet-5-5');
      expect(quality.estimate!.estimatedCostUsd).toBeGreaterThan(
        fast.estimate!.estimatedCostUsd,
      );
    });
  });

  describe('POST categorize', () => {
    it('rejects non-object body with 400 INVALID_REQUEST', async () => {
      await expect(
        controller.categorize(
          {} as Request,
          null as unknown as Record<string, unknown>,
        ),
      ).rejects.toMatchObject({
        status: HttpStatus.BAD_REQUEST,
        response: {
          error: 'INVALID_REQUEST',
          message: 'Invalid request body. Expected JSON.',
        },
      });
    });

    it('rejects client-supplied apiKey with 400 INVALID_REQUEST', async () => {
      await expect(
        controller.categorize({} as Request, {
          videos: sampleVideos,
          tier: 'fast',
          apiKey: 'sk-client-supplied-key',
        }),
      ).rejects.toMatchObject({
        status: HttpStatus.BAD_REQUEST,
        response: { error: 'INVALID_REQUEST' },
      });
    });

    it('rejects missing or empty videos array with 400 INVALID_REQUEST', async () => {
      for (const invalidVideos of [undefined, 'not-an-array', []]) {
        await expect(
          controller.categorize({} as Request, {
            videos: invalidVideos,
            tier: 'fast',
          }),
        ).rejects.toMatchObject({
          status: HttpStatus.BAD_REQUEST,
          response: {
            error: 'INVALID_REQUEST',
            message: 'Videos array is required and must not be empty.',
          },
        });
      }
    });

    it('rejects requests exceeding MAX_VIDEOS_PER_ANALYSIS (501 fails, 500 succeeds)', async () => {
      const tooManyVideos = Array.from({ length: 501 }, (_, i) => ({
        videoId: `v${i}`,
        title: `Video ${i}`,
        description: '',
        tags: [],
        channelName: '',
        channelCategory: '',
      }));

      await expect(
        controller.categorize({} as Request, {
          videos: tooManyVideos,
          tier: 'fast',
        }),
      ).rejects.toMatchObject({
        status: HttpStatus.BAD_REQUEST,
        response: {
          error: 'MAX_VIDEOS_EXCEEDED',
          message: 'Videos count (501) exceeds maximum allowed (500).',
        },
      });

      process.env.NEXT_PUBLIC_USE_MOCK_DATA = 'true';
      const okRes = await controller.categorize({} as Request, {
        videos: tooManyVideos.slice(0, 500),
        tier: 'fast',
      });
      expect(okRes.totalVideos).toBe(500);
    });

    it('rejects unknown tier with 400 INVALID_TIER', async () => {
      await expect(
        controller.categorize({} as Request, {
          videos: sampleVideos,
          tier: 'gpt-4o',
        }),
      ).rejects.toMatchObject({
        status: HttpStatus.BAD_REQUEST,
        response: { error: 'INVALID_TIER' },
      });
    });

    it('returns 503 TIER_UNAVAILABLE when requested tier has no configured credentials', async () => {
      await expect(
        controller.categorize({} as Request, {
          videos: sampleVideos,
          tier: 'fast',
        }),
      ).rejects.toMatchObject({
        status: HttpStatus.SERVICE_UNAVAILABLE,
        response: { error: 'TIER_UNAVAILABLE' },
      });
    });

    it('returns 402 COST_CONFIRMATION_REQUIRED when cost exceeds server threshold and ignores client costThresholdUsd bypass (C2)', async () => {
      process.env.GEMINI_API_KEY = 'AIzaSySecretKey';
      process.env.COST_THRESHOLD_USD = '0.00001';

      await expect(
        controller.categorize({} as Request, {
          videos: sampleVideos,
          tier: 'fast',
          // Client attempts to bypass threshold with a huge number:
          costThresholdUsd: 999999,
          costConfirmed: false,
        }),
      ).rejects.toMatchObject({
        status: HttpStatus.PAYMENT_REQUIRED,
        response: {
          error: 'COST_CONFIRMATION_REQUIRED',
          requiresConfirmation: true,
        },
      });
    });

    it('maps provider auth failure to 503 LLM_UNAVAILABLE, logs scrubbed error server-side, and never leaks credentials', async () => {
      const secretKey = 'AIzaSyTopSecretServerKey99999';
      process.env.GEMINI_API_KEY = secretKey;
      const consoleErrorSpy = jest
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      jest
        .spyOn(llmService, 'categorizeVideos')
        .mockRejectedValueOnce(
          new LLMProviderError(
            `Invalid key ${secretKey} rejected by vendor`,
            'auth',
            401,
          ),
        );

      try {
        await controller.categorize({} as Request, {
          videos: sampleVideos,
          tier: 'fast',
          costConfirmed: true,
        });
        fail('Expected HttpException');
      } catch (err) {
        expect(err).toBeInstanceOf(HttpException);
        const httpErr = err as HttpException;
        expect(httpErr.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
        const bodyStr = JSON.stringify(httpErr.getResponse());
        expect(bodyStr).toContain('LLM_UNAVAILABLE');
        expect(bodyStr).not.toContain(secretKey);

        expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
        const loggedArg = consoleErrorSpy.mock.calls[0][0] as string;
        expect(loggedArg).toContain('categorization_failed');
        expect(loggedArg).toContain('[REDACTED]');
        expect(loggedArg).not.toContain(secretKey);
      } finally {
        consoleErrorSpy.mockRestore();
      }
    });

    it('maps provider rate_limit error to 429 LLM_RATE_LIMIT, TierUnavailableError to 503, and generic error to 500 INTERNAL_ERROR', async () => {
      process.env.GEMINI_API_KEY = 'AIzaSySecretKey';
      const consoleErrorSpy = jest
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      try {
        jest
          .spyOn(llmService, 'categorizeVideos')
          .mockRejectedValueOnce(
            new LLMProviderError('Rate limited', 'rate_limit', 429),
          );

        await expect(
          controller.categorize({} as Request, {
            videos: sampleVideos,
            tier: 'fast',
            costConfirmed: true,
          }),
        ).rejects.toMatchObject({
          status: HttpStatus.TOO_MANY_REQUESTS,
          response: { error: 'LLM_RATE_LIMIT' },
        });

        jest
          .spyOn(llmService, 'categorizeVideos')
          .mockRejectedValueOnce(
            new TierUnavailableError('Tier fast unavailable'),
          );

        await expect(
          controller.categorize({} as Request, {
            videos: sampleVideos,
            tier: 'fast',
            costConfirmed: true,
          }),
        ).rejects.toMatchObject({
          status: HttpStatus.SERVICE_UNAVAILABLE,
          response: { error: 'TIER_UNAVAILABLE' },
        });

        jest
          .spyOn(llmService, 'categorizeVideos')
          .mockRejectedValueOnce(new Error('Unexpected crash'));

        await expect(
          controller.categorize({} as Request, {
            videos: sampleVideos,
            tier: 'fast',
            costConfirmed: true,
          }),
        ).rejects.toMatchObject({
          status: HttpStatus.INTERNAL_SERVER_ERROR,
          response: { error: 'INTERNAL_ERROR' },
        });
      } finally {
        consoleErrorSpy.mockRestore();
      }
    });

    it('categorizes videos in mock mode and returns tier, model metadata, and matched playlists', async () => {
      process.env.NEXT_PUBLIC_USE_MOCK_DATA = 'true';

      const res = await controller.categorize({} as Request, {
        videos: [
          ...sampleVideos,
          {
            videoId: 'vid-3',
            title: 'Cooking Pasta',
            description: '',
            tags: ['cooking'],
            channelName: 'Chef',
            channelCategory: '20',
          },
          {
            videoId: 'vid-4',
            title: 'Random clip',
            description: '',
            tags: [],
            channelName: 'Ch',
            channelCategory: '20',
          },
        ],
        tier: 'quality',
        existingPlaylists: [
          {
            id: 'PL-tm',
            title: 'terraforming mars guides',
            description: '',
            thumbnailUrl: '',
            videoCount: 5,
            updatedAt: '',
            isWatchLater: false,
          },
        ],
      });

      expect(res.provider).toBe('mock');
      expect(res.tier).toBe('quality');
      expect(res.model).toBe('claude-sonnet-5-5');
      expect(res.totalVideos).toBe(4);
      expect(res.categories.length).toBeGreaterThan(0);
      expect(res.categories[0].matchingPlaylistId).toBe('PL-tm');
    });
  });

  describe('LlmService wrapper methods', () => {
    it('exposes getProviderById and categorizeVideos helper methods', () => {
      expect(llmService.getProviderById('google')?.providerId).toBe('google');
      expect(llmService.getProviderById('unknown')).toBeNull();
    });
  });
});
