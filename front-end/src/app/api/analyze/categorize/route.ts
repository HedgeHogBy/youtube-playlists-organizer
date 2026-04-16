/**
 * Analysis Categorize API route
 * Requirements: 5.1
 * 
 * POST /api/analyze/categorize - Run LLM categorization on videos
 */

import { type NextRequest, NextResponse } from 'next/server';

import { auth, type YouTubeSession } from '@/lib/next-auth';
import { 
  categorizeVideos, 
  MAX_CATEGORIES_PER_BATCH,
  type CategorizationResult,
  type LLMCategorizationConfig,
} from '@/lib/llm';
import { 
  validateApiKeyFormatAutoDetect,
  detectProviderFromKey,
} from '@/lib/api-key-validation';
import { 
  estimateTokens, 
  checkCostThreshold,
  DEFAULT_COST_THRESHOLD_USD,
} from '@/lib/tokens';
import type { VideoMetadata, Playlist, CategorySuggestion } from '@/lib/types';

/**
 * Request body for POST /api/analyze/categorize
 */
interface CategorizeRequest {
  /** Array of video metadata to categorize */
  videos: VideoMetadata[];
  /** LLM API key (BYOK) */
  apiKey: string;
  /** Optional provider ID (auto-detected from API key if not provided) */
  providerId?: string;
  /** Optional existing playlists for matching category names */
  existingPlaylists?: Playlist[];
  /** Optional LLM configuration */
  config?: LLMCategorizationConfig;
  /** Whether user has confirmed cost (required if cost exceeds threshold) */
  costConfirmed?: boolean;
  /** Optional custom cost threshold in USD */
  costThresholdUsd?: number;
}

/**
 * Response type for POST /api/analyze/categorize
 */
interface CategorizeResponse {
  /** Suggested categories with video assignments */
  categories: CategorySuggestion[];
  /** Video IDs that failed to be categorized */
  failedVideoIds: string[];
  /** Detailed information about failed videos */
  failedVideos: Array<{
    videoId: string;
    title: string;
    reason: string;
    retryable: boolean;
  }>;
  /** Total videos processed */
  totalVideos: number;
  /** Number of videos successfully categorized */
  categorizedCount: number;
  /** Provider used for categorization */
  provider: string;
}

/**
 * Error response type
 */
interface ErrorResponse {
  error: string;
  message: string;
  requiresConfirmation?: boolean;
  estimatedCostUsd?: number;
  thresholdUsd?: number;
}

/**
 * POST /api/analyze/categorize
 * 
 * Runs LLM categorization on videos.
 * Requirement 5.1: Analyze video titles, descriptions, tags, and available captions using LLM
 */
export async function POST(
  request: NextRequest
): Promise<NextResponse<CategorizeResponse | ErrorResponse>> {
  try {
    // Get the session to verify authentication
    const session = await auth() as YouTubeSession | null;
    
    if (!session?.accessToken) {
      return NextResponse.json(
        {
          error: 'UNAUTHORIZED',
          message: 'Authentication required. Please sign in with YouTube.',
        },
        { status: 401 }
      );
    }

    // Check for refresh error
    if (session.error === 'RefreshAccessTokenError') {
      return NextResponse.json(
        {
          error: 'AUTH_EXPIRED',
          message: 'Your session has expired. Please sign in again.',
        },
        { status: 401 }
      );
    }

    // Parse request body
    let body: CategorizeRequest;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Invalid request body. Expected JSON.',
        },
        { status: 400 }
      );
    }

    // Validate videos array
    if (!body.videos || !Array.isArray(body.videos) || body.videos.length === 0) {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Videos array is required and must not be empty.',
        },
        { status: 400 }
      );
    }

    // Validate API key
    if (!body.apiKey || typeof body.apiKey !== 'string' || body.apiKey.trim().length === 0) {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'API key is required.',
        },
        { status: 400 }
      );
    }

    // Validate API key format
    const keyValidation = validateApiKeyFormatAutoDetect(body.apiKey);
    if (!keyValidation.valid) {
      return NextResponse.json(
        {
          error: 'INVALID_API_KEY',
          message: keyValidation.error || 'Invalid API key format.',
        },
        { status: 400 }
      );
    }

    // Detect provider from API key
    const detectedProvider = body.providerId || detectProviderFromKey(body.apiKey);
    if (!detectedProvider) {
      return NextResponse.json(
        {
          error: 'INVALID_API_KEY',
          message: 'Could not detect LLM provider from API key format.',
        },
        { status: 400 }
      );
    }

    // Check cost threshold (Requirement 4.5)
    const thresholdUsd = body.costThresholdUsd ?? DEFAULT_COST_THRESHOLD_USD;
    const estimate = estimateTokens(body.videos, detectedProvider);
    const thresholdResult = checkCostThreshold(estimate, thresholdUsd);

    if (thresholdResult.requiresConfirmation && !body.costConfirmed) {
      return NextResponse.json(
        {
          error: 'COST_CONFIRMATION_REQUIRED',
          message: `Estimated cost ($${estimate.estimatedCostUsd.toFixed(4)}) exceeds threshold ($${thresholdUsd.toFixed(2)}). Please confirm to proceed.`,
          requiresConfirmation: true,
          estimatedCostUsd: estimate.estimatedCostUsd,
          thresholdUsd,
        },
        { status: 402 }
      );
    }

    // Run categorization
    let result: CategorizationResult;
    try {
      result = await categorizeVideos(body.videos, {
        apiKey: body.apiKey,
        providerId: body.providerId,
        config: {
          ...body.config,
          maxCategories: Math.min(
            body.config?.maxCategories ?? MAX_CATEGORIES_PER_BATCH,
            MAX_CATEGORIES_PER_BATCH
          ),
        },
        existingPlaylists: body.existingPlaylists,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      // Check for specific error types
      if (errorMessage.includes('Invalid API key') || errorMessage.includes('authentication')) {
        return NextResponse.json(
          {
            error: 'INVALID_API_KEY',
            message: 'API key is invalid or has insufficient permissions.',
          },
          { status: 401 }
        );
      }

      if (errorMessage.includes('rate limit') || errorMessage.includes('quota')) {
        return NextResponse.json(
          {
            error: 'LLM_RATE_LIMIT',
            message: 'LLM API rate limit exceeded. Please try again later.',
          },
          { status: 429 }
        );
      }

      throw error;
    }

    // Calculate categorized count
    const categorizedVideoIds = new Set(
      result.categories.flatMap(c => c.videoIds)
    );
    const categorizedCount = categorizedVideoIds.size;

    const response: CategorizeResponse = {
      categories: result.categories,
      failedVideoIds: result.failedVideoIds,
      failedVideos: result.failedVideos.map(fv => ({
        videoId: fv.videoId,
        title: fv.title,
        reason: fv.reason,
        retryable: fv.retryable,
      })),
      totalVideos: body.videos.length,
      categorizedCount,
      provider: detectedProvider,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error categorizing videos:', error);

    return NextResponse.json(
      {
        error: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred during categorization.',
      },
      { status: 500 }
    );
  }
}
