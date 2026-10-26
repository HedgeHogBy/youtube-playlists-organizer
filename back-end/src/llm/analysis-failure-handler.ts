// Analysis Failure Handler
// Requirements: 5.6 - Handle individual video analysis failures, mark for manual review, continue processing

import type {
  VideoMetadata,
  FailedVideo,
  VideoForManualReview,
} from '../types';
import type {
  CategorizationResult,
  LLMCategorizationConfig,
  LLMProvider,
  LLMInvocation,
} from './types';

/**
 * Error types for analysis failures
 */
export type AnalysisFailureReason =
  | 'llm_error' // LLM API returned an error
  | 'parse_error' // Failed to parse LLM response
  | 'timeout' // Request timed out
  | 'rate_limit' // Rate limited by provider
  | 'invalid_response' // LLM returned invalid/empty response
  | 'not_categorized' // Video was not assigned to any category
  | 'unknown'; // Unknown error

/**
 * Configuration for batch analysis with failure handling
 */
export interface BatchAnalysisConfig extends LLMCategorizationConfig {
  /** Maximum retries per video batch (default: 2) */
  maxRetries?: number;
  /** Delay between retries in ms (default: 1000) */
  retryDelayMs?: number;
  /** Whether to continue on individual failures (default: true) */
  continueOnFailure?: boolean;
}

/**
 * Result of batch analysis with detailed failure tracking
 * Requirements: 5.6 - Mark failed videos for manual review and continue processing
 */
export interface BatchAnalysisResult extends CategorizationResult {
  /** Videos that need manual review */
  videosForManualReview: VideoForManualReview[];
  /** Total videos processed */
  totalProcessed: number;
  /** Number of successfully categorized videos */
  successCount: number;
  /** Number of failed videos */
  failureCount: number;
  /** Whether the batch completed (even with some failures) */
  completed: boolean;
}

/**
 * Creates a FailedVideo record from an error
 * Requirements: 5.6 - Mark failed videos for manual review
 */
export function createFailedVideo(
  videoId: string,
  title: string,
  reason: AnalysisFailureReason,
  errorMessage?: string,
): FailedVideo {
  const reasonMessages: Record<AnalysisFailureReason, string> = {
    llm_error: 'LLM API returned an error',
    parse_error: 'Failed to parse LLM response',
    timeout: 'Analysis request timed out',
    rate_limit: 'Rate limited by LLM provider',
    invalid_response: 'LLM returned invalid or empty response',
    not_categorized: 'Video was not assigned to any category',
    unknown: 'Unknown error occurred during analysis',
  };

  const baseMessage = reasonMessages[reason];
  const fullMessage = errorMessage
    ? `${baseMessage}: ${errorMessage}`
    : baseMessage;

  return {
    videoId,
    title,
    reason: fullMessage,
    retryable: isRetryableFailure(reason),
    failedAt: new Date().toISOString(),
  };
}

/**
 * Determines if a failure reason is retryable
 */
export function isRetryableFailure(reason: AnalysisFailureReason): boolean {
  const retryableReasons: AnalysisFailureReason[] = [
    'llm_error',
    'timeout',
    'rate_limit',
    'invalid_response',
  ];
  return retryableReasons.includes(reason);
}

/**
 * Creates a VideoForManualReview from a failed video
 * Requirements: 5.6 - Mark failed videos for manual review
 */
export function createVideoForManualReview(
  video: VideoMetadata,
  failure: FailedVideo,
): VideoForManualReview {
  return {
    video,
    failure,
    status: 'pending',
  };
}

/**
 * Converts failed videos to manual review items
 * Requirements: 5.6 - Mark failed videos for manual review
 */
export function convertToManualReview(
  failedVideos: FailedVideo[],
  videoMap: Map<string, VideoMetadata>,
): VideoForManualReview[] {
  return failedVideos.map((failure) => {
    const video = videoMap.get(failure.videoId);
    if (!video) {
      // Create minimal video metadata if not found
      const minimalVideo: VideoMetadata = {
        videoId: failure.videoId,
        title: failure.title,
        description: '',
        tags: [],
        channelName: '',
        channelCategory: '',
      };
      return createVideoForManualReview(minimalVideo, failure);
    }
    return createVideoForManualReview(video, failure);
  });
}

/**
 * Merges multiple categorization results
 * Used when processing videos in batches
 * Requirements: 5.6 - Continue processing remaining videos
 */
export function mergeCategorizationResults(
  results: CategorizationResult[],
): CategorizationResult {
  const allCategories = results.flatMap((r) => r.categories);
  const allFailedVideoIds = results.flatMap((r) => r.failedVideoIds);
  const allFailedVideos = results.flatMap((r) => r.failedVideos);

  // Deduplicate failed video IDs
  const uniqueFailedVideoIds = Array.from(new Set(allFailedVideoIds));

  // Deduplicate failed videos by videoId (keep first occurrence)
  const seenVideoIds = new Set<string>();
  const uniqueFailedVideos = allFailedVideos.filter((fv) => {
    if (seenVideoIds.has(fv.videoId)) {
      return false;
    }
    seenVideoIds.add(fv.videoId);
    return true;
  });

  return {
    categories: allCategories,
    failedVideoIds: uniqueFailedVideoIds,
    failedVideos: uniqueFailedVideos,
  };
}

/**
 * Processes videos with individual failure handling
 * Requirements: 5.6 - Handle individual video analysis failures, mark for manual review, continue processing
 *
 * @param videos - Videos to analyze
 * @param provider - LLM provider to use
 * @param invocation - Server-managed credential and resolved vendor model id
 * @param config - Configuration options
 * @returns BatchAnalysisResult with detailed failure tracking
 */
export async function analyzeVideosWithFailureHandling(
  videos: VideoMetadata[],
  provider: LLMProvider,
  invocation: LLMInvocation,
  config?: BatchAnalysisConfig,
): Promise<BatchAnalysisResult> {
  const mergedConfig: BatchAnalysisConfig = {
    maxRetries: 2,
    retryDelayMs: 1000,
    continueOnFailure: true,
    ...config,
  };

  if (videos.length === 0) {
    return {
      categories: [],
      failedVideoIds: [],
      failedVideos: [],
      videosForManualReview: [],
      totalProcessed: 0,
      successCount: 0,
      failureCount: 0,
      completed: true,
    };
  }

  // Create video map for quick lookup
  const videoMap = new Map(videos.map((v) => [v.videoId, v]));

  let result: CategorizationResult;
  let lastError: Error | null = null;
  let attempts = 0;

  // Try to categorize with retries
  while (attempts <= (mergedConfig.maxRetries ?? 2)) {
    try {
      result = await provider.categorizeVideos(
        videos,
        invocation,
        mergedConfig,
      );

      // Successfully got a result
      const videosForManualReview = convertToManualReview(
        result.failedVideos,
        videoMap,
      );

      const successCount = videos.length - result.failedVideoIds.length;

      return {
        ...result,
        videosForManualReview,
        totalProcessed: videos.length,
        successCount,
        failureCount: result.failedVideoIds.length,
        completed: true,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      attempts++;

      if (attempts <= (mergedConfig.maxRetries ?? 2)) {
        // Wait before retrying
        await delay(mergedConfig.retryDelayMs ?? 1000);
      }
    }
  }

  // All retries failed - if continueOnFailure is true, mark all videos as failed
  if (mergedConfig.continueOnFailure) {
    const failureReason = determineFailureReason(lastError);
    const failedVideos: FailedVideo[] = videos.map((v) =>
      createFailedVideo(v.videoId, v.title, failureReason, lastError?.message),
    );

    const videosForManualReview = convertToManualReview(failedVideos, videoMap);

    return {
      categories: [],
      failedVideoIds: videos.map((v) => v.videoId),
      failedVideos,
      videosForManualReview,
      totalProcessed: videos.length,
      successCount: 0,
      failureCount: videos.length,
      completed: true, // Completed but with all failures
    };
  }

  // If continueOnFailure is false, throw the error
  throw lastError ?? new Error('Analysis failed after all retries');
}

/**
 * Determines the failure reason from an error
 */
export function determineFailureReason(
  error: Error | null,
): AnalysisFailureReason {
  if (!error) {
    return 'unknown';
  }

  const message = error.message.toLowerCase();

  if (message.includes('timeout') || message.includes('timed out')) {
    return 'timeout';
  }
  if (message.includes('rate limit') || message.includes('429')) {
    return 'rate_limit';
  }
  if (message.includes('parse') || message.includes('json')) {
    return 'parse_error';
  }
  if (message.includes('empty') || message.includes('invalid')) {
    return 'invalid_response';
  }
  if (message.includes('api') || message.includes('request failed')) {
    return 'llm_error';
  }

  return 'unknown';
}

/**
 * Filters out videos that have already been successfully categorized
 * Useful for retry scenarios
 */
export function getUncategorizedVideos(
  allVideos: VideoMetadata[],
  result: CategorizationResult,
): VideoMetadata[] {
  const categorizedIds = new Set(result.categories.flatMap((c) => c.videoIds));
  return allVideos.filter((v) => !categorizedIds.has(v.videoId));
}

/**
 * Gets retryable failed videos from a result
 */
export function getRetryableFailedVideos(
  result: BatchAnalysisResult,
  videoMap: Map<string, VideoMetadata>,
): VideoMetadata[] {
  return result.failedVideos
    .filter((fv) => fv.retryable)
    .map((fv) => videoMap.get(fv.videoId))
    .filter((v): v is VideoMetadata => v !== undefined);
}

/**
 * Simple delay utility
 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
