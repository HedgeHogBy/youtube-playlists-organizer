import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { LlmService } from './llm.service';
import { LlmRateLimitGuard } from './llm-rate-limit.guard';
import type { Request } from 'express';
import type {
  VideoMetadata,
  Playlist,
  TokenEstimate,
  CategorySuggestion,
} from '../types';
import type { LLMCategorizationConfig } from './types';
import {
  MAX_CATEGORIES_PER_BATCH,
  TierUnavailableError,
  LLMProviderError,
} from './types';
import {
  TIER_IDS,
  resolveTier,
  isTierId,
  getTierCatalog,
  getDefaultTier,
  type TierId,
} from './tiers';
import {
  isMockMode,
  getMaxVideosPerAnalysis,
  getCostThresholdUsd,
  getConfiguredCredentialValues,
} from './server-config';
import {
  estimateTokensForTier,
  estimateTokensWithBreakdown,
  checkCostThreshold,
  DEFAULT_COST_THRESHOLD_USD,
} from '../tokens';

export interface TierEstimateItem {
  tier: TierId;
  label: string;
  description: string;
  available: boolean;
  provider?: string;
  providerId?: string;
  model?: string;
  modelName?: string;
  estimate?: TokenEstimate;
  requiresConfirmation?: boolean;
  breakdown?: {
    inputTokens: number;
    outputTokens: number;
    inputCostUsd: number;
    outputCostUsd: number;
  };
}

export interface EstimateResponse {
  tiers: TierEstimateItem[];
  defaultTier: TierId;
  thresholdUsd: number;
}

export interface CategorizeRequest {
  videos: VideoMetadata[];
  tier: TierId;
  existingPlaylists?: Playlist[];
  config?: LLMCategorizationConfig;
  costConfirmed?: boolean;
  costThresholdUsd?: number;
}

export interface CategorizeResponse {
  categories: CategorySuggestion[];
  failedVideoIds: string[];
  failedVideos: Array<{
    videoId: string;
    title: string;
    reason: string;
    retryable: boolean;
  }>;
  totalVideos: number;
  categorizedCount: number;
  provider: string;
  tier: TierId;
  model: string;
}

/**
 * Scrubs any configured credential values from a string so credentials can never leak
 */
function scrubCredentials(text: string): string {
  let scrubbed = text;
  for (const secret of getConfiguredCredentialValues()) {
    if (secret && scrubbed.includes(secret)) {
      scrubbed = scrubbed.split(secret).join('[REDACTED]');
    }
  }
  return scrubbed;
}

@Controller(['api/analyze', 'api/llm'])
@UseGuards(AuthGuard('jwt'), LlmRateLimitGuard)
export class LlmController {
  private readonly logger = new Logger(LlmController.name);

  constructor(private readonly llmService: LlmService) {}

  @Post('estimate')
  @HttpCode(HttpStatus.OK)
  async estimateTokens(
    @Req() _req: Request,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<EstimateResponse> {
    if (!rawBody || typeof rawBody !== 'object') {
      throw new HttpException(
        {
          error: 'INVALID_REQUEST',
          message: 'Invalid request body. Expected JSON.',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    const videos = rawBody.videos as VideoMetadata[] | undefined;
    if (!videos || !Array.isArray(videos)) {
      throw new HttpException(
        {
          error: 'INVALID_REQUEST',
          message: 'Videos array is required.',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    const thresholdUsd =
      typeof rawBody.costThresholdUsd === 'number'
        ? rawBody.costThresholdUsd
        : DEFAULT_COST_THRESHOLD_USD;
    const includeBreakdown = Boolean(rawBody.includeBreakdown);
    const catalog = getTierCatalog();
    const defaultTier = getDefaultTier();

    if (isMockMode()) {
      const videosCount = videos.length;
      const tiers: TierEstimateItem[] = TIER_IDS.map((tierKey) => {
        const tierDef = catalog[tierKey];
        const isQuality = tierKey === 'quality';

        const avgTokensPerVideo = isQuality ? 250 : 150;
        const inputTokens = avgTokensPerVideo * videosCount;
        const outputTokens = (isQuality ? 120 : 80) * videosCount;
        const totalTokens = inputTokens + outputTokens;
        const estimatedCostUsd =
          Math.round(videosCount * (isQuality ? 0.001 : 0.0001) * 10000) /
          10000;

        const estimate: TokenEstimate = {
          totalTokens,
          estimatedCostUsd,
          videosCount,
          avgTokensPerVideo,
        };

        const model = isQuality ? 'claude-sonnet-5-5' : 'gemini-3.8-flash';
        const modelName = isQuality ? 'Claude Sonnet 5.5' : 'Gemini 3.8 Flash';

        const item: TierEstimateItem = {
          tier: tierKey,
          label: tierDef.label,
          description: tierDef.description,
          available: true,
          provider: 'mock',
          providerId: 'mock',
          model,
          modelName,
          estimate,
          requiresConfirmation: estimatedCostUsd > thresholdUsd,
        };

        if (includeBreakdown) {
          item.breakdown = {
            inputTokens,
            outputTokens,
            inputCostUsd: Math.round(estimatedCostUsd * 0.6 * 10000) / 10000,
            outputCostUsd: Math.round(estimatedCostUsd * 0.4 * 10000) / 10000,
          };
        }

        return item;
      });

      return {
        tiers,
        defaultTier,
        thresholdUsd,
      };
    }

    const tiers: TierEstimateItem[] = TIER_IDS.map((tierKey) => {
      const tierDef = catalog[tierKey];
      const resolved = resolveTier(tierKey);

      if (!resolved) {
        return {
          tier: tierKey,
          label: tierDef.label,
          description: tierDef.description,
          available: false,
        };
      }

      let estimate: TokenEstimate;
      let breakdown: TierEstimateItem['breakdown'] | undefined;

      if (includeBreakdown) {
        const detailed = estimateTokensWithBreakdown(
          videos,
          resolved.providerId,
          resolved.model,
        );
        estimate = {
          totalTokens: detailed.totalTokens,
          estimatedCostUsd: detailed.estimatedCostUsd,
          videosCount: detailed.videosCount,
          avgTokensPerVideo: detailed.avgTokensPerVideo,
        };
        breakdown = {
          inputTokens: detailed.inputTokens,
          outputTokens: detailed.outputTokens,
          inputCostUsd: detailed.inputCostUsd,
          outputCostUsd: detailed.outputCostUsd,
        };
      } else {
        estimate = estimateTokensForTier(videos, resolved);
      }

      const thresholdResult = checkCostThreshold(estimate, thresholdUsd);

      const item: TierEstimateItem = {
        tier: tierKey,
        label: tierDef.label,
        description: tierDef.description,
        available: true,
        provider: resolved.providerId,
        providerId: resolved.providerId,
        model: resolved.model,
        modelName: resolved.modelName,
        estimate,
        requiresConfirmation: thresholdResult.requiresConfirmation,
      };

      if (breakdown) {
        item.breakdown = breakdown;
      }

      return item;
    });

    return {
      tiers,
      defaultTier,
      thresholdUsd,
    };
  }

  @Post('categorize')
  @HttpCode(HttpStatus.OK)
  async categorize(
    @Req() req: Request,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<CategorizeResponse> {
    if (!rawBody || typeof rawBody !== 'object') {
      throw new HttpException(
        {
          error: 'INVALID_REQUEST',
          message: 'Invalid request body. Expected JSON.',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    // 1. Reject client-supplied API keys
    if ('apiKey' in rawBody && rawBody.apiKey !== undefined) {
      throw new HttpException(
        {
          error: 'INVALID_REQUEST',
          message:
            'Client-supplied API keys are no longer supported. LLM credentials are managed by the server.',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    const body = rawBody as unknown as CategorizeRequest;

    // 2. Validate videos array
    if (
      !body.videos ||
      !Array.isArray(body.videos) ||
      body.videos.length === 0
    ) {
      throw new HttpException(
        {
          error: 'INVALID_REQUEST',
          message: 'Videos array is required and must not be empty.',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    // 3. Enforce max videos cap
    const maxVideos = getMaxVideosPerAnalysis();
    if (body.videos.length > maxVideos) {
      throw new HttpException(
        {
          error: 'MAX_VIDEOS_EXCEEDED',
          message: `Videos count (${body.videos.length}) exceeds maximum allowed (${maxVideos}).`,
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    // 4. Validate tier
    if (!body.tier || !isTierId(body.tier)) {
      throw new HttpException(
        {
          error: 'INVALID_TIER',
          message: `Invalid tier '${String(body.tier)}'. Supported tiers are 'fast' and 'quality'.`,
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    // 5. Mock mode handling
    if (isMockMode()) {
      const categoriesMap = new Map<
        string,
        { id: string; name: string; videoIds: string[] }
      >();

      for (const video of body.videos) {
        let catName = 'Uncategorized';
        const titleLower = (video.title || '').toLowerCase();
        const tagsLower = (video.tags || []).map((t) => t.toLowerCase());
        const descriptionLower = (video.description || '').toLowerCase();

        if (
          titleLower.includes('terraforming mars') ||
          descriptionLower.includes('terraforming mars') ||
          tagsLower.includes('terraforming mars')
        ) {
          catName = 'Terraforming Mars Guides';
        } else if (
          titleLower.includes('strategy') ||
          descriptionLower.includes('strategy') ||
          tagsLower.includes('strategy') ||
          tagsLower.includes('tabletop')
        ) {
          catName = 'Strategy Board Games';
        } else if (video.channelCategory && video.channelCategory !== '20') {
          catName = video.channelCategory;
        } else if (video.tags && video.tags.length > 0) {
          const rawTag = video.tags[0];
          catName = rawTag.charAt(0).toUpperCase() + rawTag.slice(1);
        } else {
          catName = 'General';
        }

        const catId = `mock-cat-${catName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')}`;

        if (!categoriesMap.has(catId)) {
          categoriesMap.set(catId, {
            id: catId,
            name: catName,
            videoIds: [],
          });
        }
        categoriesMap.get(catId)!.videoIds.push(video.videoId);
      }

      const suggestedCategories: CategorySuggestion[] = Array.from(
        categoriesMap.values(),
      ).map((cat) => ({
        id: cat.id,
        name: cat.name,
        videoIds: cat.videoIds,
        confidence: 0.95,
      }));

      if (body.existingPlaylists && body.existingPlaylists.length > 0) {
        for (const cat of suggestedCategories) {
          const matchedPlaylist = body.existingPlaylists.find(
            (pl) => pl.title.toLowerCase() === cat.name.toLowerCase(),
          );
          if (matchedPlaylist) {
            cat.matchingPlaylistId = matchedPlaylist.id;
          }
        }
      }

      const categorizedVideoIds = new Set(
        suggestedCategories.flatMap((c) => c.videoIds),
      );
      const mockModel =
        body.tier === 'quality' ? 'claude-sonnet-5-5' : 'gemini-3.8-flash';

      return {
        categories: suggestedCategories,
        failedVideoIds: [],
        failedVideos: [],
        totalVideos: body.videos.length,
        categorizedCount: categorizedVideoIds.size,
        provider: 'mock',
        tier: body.tier,
        model: mockModel,
      };
    }

    // 6. Resolve requested tier
    const resolved = resolveTier(body.tier);
    if (!resolved) {
      throw new HttpException(
        {
          error: 'TIER_UNAVAILABLE',
          message: `The '${body.tier}' categorization tier is currently unavailable because no credentials are configured for its providers.`,
        },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    // 7. Recompute cost for resolved tier and check server-enforced threshold
    // Client-supplied costThresholdUsd is intentionally ignored so callers cannot bypass confirmation.
    const thresholdUsd = getCostThresholdUsd(DEFAULT_COST_THRESHOLD_USD);
    const estimate = estimateTokensForTier(body.videos, resolved);
    const thresholdResult = checkCostThreshold(estimate, thresholdUsd);

    if (thresholdResult.requiresConfirmation && !body.costConfirmed) {
      throw new HttpException(
        {
          error: 'COST_CONFIRMATION_REQUIRED',
          message: `Estimated cost ($${estimate.estimatedCostUsd.toFixed(4)}) exceeds threshold ($${thresholdUsd.toFixed(2)}). Please confirm to proceed.`,
          requiresConfirmation: true,
          estimatedCostUsd: estimate.estimatedCostUsd,
          thresholdUsd,
        },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    // 8. Execute categorization
    let result;
    try {
      result = await this.llmService.categorizeVideos(body.videos, {
        tier: body.tier,
        config: {
          ...body.config,
          maxCategories: Math.min(
            body.config?.maxCategories ?? MAX_CATEGORIES_PER_BATCH,
            MAX_CATEGORIES_PER_BATCH,
          ),
        },
        existingPlaylists: body.existingPlaylists,
      });
    } catch (error) {
      console.error(
        JSON.stringify({
          event: 'categorization_failed',
          tier: body.tier,
          provider: resolved.providerId,
          model: resolved.model,
          kind: error instanceof LLMProviderError ? error.kind : 'unknown',
          status: error instanceof LLMProviderError ? error.status : undefined,
          message: scrubCredentials(
            error instanceof Error ? error.message : String(error),
          ),
        }),
      );

      if (error instanceof TierUnavailableError) {
        throw new HttpException(
          {
            error: 'TIER_UNAVAILABLE',
            message: scrubCredentials(error.message),
          },
          HttpStatus.SERVICE_UNAVAILABLE,
        );
      }

      if (error instanceof LLMProviderError) {
        if (error.kind === 'auth' || error.kind === 'unavailable') {
          throw new HttpException(
            {
              error: 'LLM_UNAVAILABLE',
              message:
                'The AI categorization service is temporarily unavailable. Please try again later or select another tier.',
            },
            HttpStatus.SERVICE_UNAVAILABLE,
          );
        }

        if (error.kind === 'rate_limit') {
          throw new HttpException(
            {
              error: 'LLM_RATE_LIMIT',
              message: 'LLM API rate limit exceeded. Please try again later.',
            },
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
      }

      throw new HttpException(
        {
          error: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred during categorization.',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }

    // 9. Calculate categorized count & log usage
    const categorizedVideoIds = new Set(
      result.categories.flatMap((c) => c.videoIds),
    );
    const categorizedCount = categorizedVideoIds.size;
    const user = (req as Request & { user?: { id?: string; email?: string } })
      ?.user;
    const userId = user?.id || user?.email || 'anonymous';

    this.logger.log(
      JSON.stringify({
        event: 'categorization_completed',
        userId,
        tier: body.tier,
        provider: result.provider,
        model: result.model,
        videoCount: body.videos.length,
        categorizedCount,
        estimatedTokens: estimate.totalTokens,
        estimatedCostUsd: estimate.estimatedCostUsd,
      }),
    );

    return {
      categories: result.categories,
      failedVideoIds: result.failedVideoIds,
      failedVideos: result.failedVideos.map((fv) => ({
        videoId: fv.videoId,
        title: fv.title,
        reason: scrubCredentials(fv.reason),
        retryable: fv.retryable,
      })),
      totalVideos: body.videos.length,
      categorizedCount,
      provider: result.provider,
      tier: result.tier,
      model: result.model,
    };
  }
}
