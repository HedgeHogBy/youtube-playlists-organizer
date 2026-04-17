import type { VideoMetadata, TokenEstimate, AppError } from './types';

export function estimateTokens(videos: VideoMetadata[]): TokenEstimate {
  // Simple baseline estimate used in the browser frontend
  const estimatedTokens = videos.length * 150;
  return {
    totalTokens: estimatedTokens,
    estimatedCostUsd: estimatedTokens * 0.000001,
    videosCount: videos.length,
    avgTokensPerVideo: 150,
  };
}
