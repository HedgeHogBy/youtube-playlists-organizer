// Core domain types for YouTube Playlist Organizer
// Requirements: 2.6, 3.1, 5.3, 8.3, 11.1, 11.4, 11.6

export interface User {
  id: string;
  channelId: string;
  channelName: string;
  profilePicture: string;
}

export interface Playlist {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  videoCount: number;
  updatedAt: string;
  isWatchLater: boolean;
}

export interface Chapter {
  title: string;
  startTime: number;
}

export interface Video {
  id: string;
  playlistItemId: string;
  title: string;
  description: string;
  tags: string[];
  categoryId: string;
  thumbnailUrl: string;
  duration: string;
  channelName: string;
  channelCategory: string;
  captions?: string;
  chapters?: Chapter[];
  publishedAt: string;
}

export interface VideoMetadata {
  videoId: string;
  title: string;
  description: string;
  tags: string[];
  channelName: string;
  channelCategory: string;
  captions?: string;
  chapterTitles?: string[];
}

export interface CategorySuggestion {
  id: string;
  name: string;
  videoIds: string[];
  matchingPlaylistId?: string;
  confidence: number;
}

/**
 * Represents a video that failed during analysis
 * Requirements: 5.6 - Mark failed videos for manual review
 */
export interface FailedVideo {
  /** The video ID that failed */
  videoId: string;
  /** The video title for display purposes */
  title: string;
  /** The reason for the failure */
  reason: string;
  /** Whether this failure is retryable */
  retryable: boolean;
  /** Timestamp when the failure occurred */
  failedAt: string;
}

/**
 * Status for videos that need manual review
 * Requirements: 5.6 - Mark failed videos for manual review
 */
export type ManualReviewStatus = 'pending' | 'reviewed' | 'skipped';

/**
 * A video marked for manual review after analysis failure
 * Requirements: 5.6 - Mark failed videos for manual review
 */
export interface VideoForManualReview {
  /** The video metadata */
  video: VideoMetadata;
  /** The failure information */
  failure: FailedVideo;
  /** Current review status */
  status: ManualReviewStatus;
  /** User-assigned category (if manually reviewed) */
  assignedCategoryId?: string;
}

export interface TokenEstimate {
  totalTokens: number;
  estimatedCostUsd: number;
  videosCount: number;
  avgTokensPerVideo: number;
}

export interface ExecutionResult {
  createdPlaylists: {
    categoryName: string;
    playlistId: string;
    playlistUrl: string;
    videosAdded: number;
  }[];
  failedOperations: {
    operation: string;
    error: string;
    retryable: boolean;
  }[];
  removedFromSource: number;
}

export interface PlaylistSnapshot {
  playlistId: string;
  playlistTitle: string;
  createdAt: string;
  videos: {
    videoId: string;
    playlistItemId: string;
    title: string;
    position: number;
    metadata: VideoMetadata;
  }[];
  contentHash: string;
  categories?: CategorySuggestion[];
}

export interface AnalysisCache {
  playlistId: string;
  contentHash: string;
  categories: CategorySuggestion[];
  cachedAt: string;
  expiresAt: string;
  /** LLM tier used to produce this analysis (managed LLM tiers) */
  tier?: TierId;
  /** Concrete model used to produce this analysis */
  model?: string;
}

// ============================================================================
// Managed LLM tiers
// ============================================================================

export type TierId = 'fast' | 'quality';

export interface TierEstimate {
  tier: TierId;
  label: string;
  description: string;
  available: boolean;
  provider?: string;
  model?: string;
  modelName?: string;
  estimate?: TokenEstimate;
}

export interface TierEstimatesResponse {
  tiers: TierEstimate[];
  defaultTier: TierId;
  thresholdUsd: number;
}

// ============================================================================
// Preview sessions (persisted in client browser storage / IndexedDB)
// ============================================================================

export type PreviewSessionStatus =
  | 'pending_review'
  | 'in_execution'
  | 'completed'
  | 'discarded';

export interface PreviewSession {
  playlistId: string;
  playlistTitle: string;
  contentHash: string;
  categories: CategorySuggestion[];
  videos?: Video[];
  videosCount: number;
  status: PreviewSessionStatus;
  tokenEstimate?: TokenEstimate | null;
  tier?: TierId | null;
  model?: string | null;
  llmBilled?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SortingPreviewSession = PreviewSession;

export type ExecutionOperationType =
  | 'create_playlist'
  | 'add_video'
  | 'remove_video';

export interface CompletedOperation {
  type: ExecutionOperationType;
  playlistId: string;
  videoId?: string;
  timestamp: string;
}

export interface PendingOperation {
  type: ExecutionOperationType;
  categoryId?: string;
  playlistId?: string;
  videoId?: string;
}

export interface ExecutionState {
  executionId: string;
  status: 'in_progress' | 'paused' | 'completed' | 'failed';
  completedOperations: CompletedOperation[];
  pendingOperations: PendingOperation[];
  lastSuccessfulIndex: number;
}

// Error handling types
export interface AppError {
  code: string;
  message: string;
  userMessage: string;
  retryable: boolean;
  retryAfter?: number;
}

export const ErrorCodes = {
  AUTH_EXPIRED: 'AUTH_EXPIRED',
  AUTH_REVOKED: 'AUTH_REVOKED',
  YOUTUBE_QUOTA: 'YOUTUBE_QUOTA',
  YOUTUBE_RATE_LIMIT: 'YOUTUBE_RATE_LIMIT',
  NETWORK_ERROR: 'NETWORK_ERROR',
  LLM_TIMEOUT: 'LLM_TIMEOUT',
  TIER_UNAVAILABLE: 'TIER_UNAVAILABLE',
  LLM_UNAVAILABLE: 'LLM_UNAVAILABLE',
  LLM_RATE_LIMIT: 'LLM_RATE_LIMIT',
  INVALID_API_KEY: 'INVALID_API_KEY',
  INVALID_SNAPSHOT: 'INVALID_SNAPSHOT',
  CACHE_EXPIRED: 'CACHE_EXPIRED',
  CACHE_HASH_MISMATCH: 'CACHE_HASH_MISMATCH',
  EXECUTION_INTERRUPTED: 'EXECUTION_INTERRUPTED',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
  RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
  YOUTUBE_SERVER_ERROR: 'YOUTUBE_SERVER_ERROR',
  YOUTUBE_API_ERROR: 'YOUTUBE_API_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];
