/**
 * Analysis Estimate API route
 * Requirements: 4.1
 * 
 * POST /api/analyze/estimate - Calculate token usage and cost estimate for video analysis
 */

import { type NextRequest, NextResponse } from 'next/server';

import { auth, type YouTubeSession } from '@/lib/next-auth';
import { 
  estimateTokens, 
  estimateTokensWithBreakdown,
  checkCostThreshold,
  getAvailableProviders,
  getAvailableModels,
  getDefaultModel,
  DEFAULT_COST_THRESHOLD_USD,
} from '@/lib/tokens';
import type { VideoMetadata, TokenEstimate } from '@/lib/types';

/**
 * Request body for POST /api/analyze/estimate
 */
interface EstimateRequest {
  /** Array of video metadata to estimate tokens for */
  videos: VideoMetadata[];
  /** Optional LLM provider (defaults to config default) */
  provider?: string;
  /** Optional LLM model (defaults to config default) */
  model?: string;
  /** Optional custom cost threshold in USD */
  costThresholdUsd?: number;
  /** Whether to include detailed breakdown */
  includeBreakdown?: boolean;
}

/**
 * Response type for POST /api/analyze/estimate
 */
interface EstimateResponse {
  estimate: TokenEstimate;
  /** Whether the cost exceeds the threshold and requires confirmation */
  requiresConfirmation: boolean;
  /** The cost threshold used */
  thresholdUsd: number;
  /** Provider used for estimation */
  provider: string;
  /** Model used for estimation */
  model: string;
  /** Detailed breakdown (if requested) */
  breakdown?: {
    inputTokens: number;
    outputTokens: number;
    inputCostUsd: number;
    outputCostUsd: number;
  };
}

/**
 * Error response type
 */
interface ErrorResponse {
  error: string;
  message: string;
}

/**
 * POST /api/analyze/estimate
 * 
 * Calculates token usage and cost estimate for analyzing videos.
 * Requirement 4.1: Calculate and display estimated token usage and approximate cost in USD
 */
export async function POST(
  request: NextRequest
): Promise<NextResponse<EstimateResponse | ErrorResponse>> {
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
    let body: EstimateRequest;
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
    if (!body.videos || !Array.isArray(body.videos)) {
      return NextResponse.json(
        {
          error: 'INVALID_REQUEST',
          message: 'Videos array is required.',
        },
        { status: 400 }
      );
    }

    // Validate provider if specified
    if (body.provider) {
      const availableProviders = getAvailableProviders();
      if (!availableProviders.includes(body.provider)) {
        return NextResponse.json(
          {
            error: 'INVALID_REQUEST',
            message: `Invalid provider. Available providers: ${availableProviders.join(', ')}`,
          },
          { status: 400 }
        );
      }
    }

    // Validate model if specified
    if (body.model && body.provider) {
      const availableModels = getAvailableModels(body.provider);
      if (!availableModels.includes(body.model)) {
        return NextResponse.json(
          {
            error: 'INVALID_REQUEST',
            message: `Invalid model for provider ${body.provider}. Available models: ${availableModels.join(', ')}`,
          },
          { status: 400 }
        );
      }
    }

    // Get default provider/model if not specified
    const defaults = getDefaultModel();
    const provider = body.provider || defaults.provider;
    const model = body.model || defaults.model;
    const thresholdUsd = body.costThresholdUsd ?? DEFAULT_COST_THRESHOLD_USD;

    // Calculate estimate
    let estimate: TokenEstimate;
    let breakdown: EstimateResponse['breakdown'] | undefined;

    if (body.includeBreakdown) {
      const detailedEstimate = estimateTokensWithBreakdown(body.videos, provider, model);
      estimate = {
        totalTokens: detailedEstimate.totalTokens,
        estimatedCostUsd: detailedEstimate.estimatedCostUsd,
        videosCount: detailedEstimate.videosCount,
        avgTokensPerVideo: detailedEstimate.avgTokensPerVideo,
      };
      breakdown = {
        inputTokens: detailedEstimate.inputTokens,
        outputTokens: detailedEstimate.outputTokens,
        inputCostUsd: detailedEstimate.inputCostUsd,
        outputCostUsd: detailedEstimate.outputCostUsd,
      };
    } else {
      estimate = estimateTokens(body.videos, provider, model);
    }

    // Check cost threshold
    const thresholdResult = checkCostThreshold(estimate, thresholdUsd);

    const response: EstimateResponse = {
      estimate,
      requiresConfirmation: thresholdResult.requiresConfirmation,
      thresholdUsd,
      provider,
      model,
    };

    if (breakdown) {
      response.breakdown = breakdown;
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error calculating estimate:', error);

    return NextResponse.json(
      {
        error: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while calculating the estimate.',
      },
      { status: 500 }
    );
  }
}
