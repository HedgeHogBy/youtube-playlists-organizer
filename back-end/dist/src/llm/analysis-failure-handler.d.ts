import type { VideoMetadata, FailedVideo, VideoForManualReview } from '../types';
import type { CategorizationResult, LLMCategorizationConfig, LLMProvider } from './types';
export type AnalysisFailureReason = 'llm_error' | 'parse_error' | 'timeout' | 'rate_limit' | 'invalid_response' | 'not_categorized' | 'unknown';
export interface BatchAnalysisConfig extends LLMCategorizationConfig {
    maxRetries?: number;
    retryDelayMs?: number;
    continueOnFailure?: boolean;
}
export interface BatchAnalysisResult extends CategorizationResult {
    videosForManualReview: VideoForManualReview[];
    totalProcessed: number;
    successCount: number;
    failureCount: number;
    completed: boolean;
}
export declare function createFailedVideo(videoId: string, title: string, reason: AnalysisFailureReason, errorMessage?: string): FailedVideo;
export declare function isRetryableFailure(reason: AnalysisFailureReason): boolean;
export declare function createVideoForManualReview(video: VideoMetadata, failure: FailedVideo): VideoForManualReview;
export declare function convertToManualReview(failedVideos: FailedVideo[], videoMap: Map<string, VideoMetadata>): VideoForManualReview[];
export declare function mergeCategorizationResults(results: CategorizationResult[]): CategorizationResult;
export declare function analyzeVideosWithFailureHandling(videos: VideoMetadata[], provider: LLMProvider, apiKey: string, config?: BatchAnalysisConfig): Promise<BatchAnalysisResult>;
export declare function determineFailureReason(error: Error | null): AnalysisFailureReason;
export declare function getUncategorizedVideos(allVideos: VideoMetadata[], result: CategorizationResult): VideoMetadata[];
export declare function getRetryableFailedVideos(result: BatchAnalysisResult, videoMap: Map<string, VideoMetadata>): VideoMetadata[];
