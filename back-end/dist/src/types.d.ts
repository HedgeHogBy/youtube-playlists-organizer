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
export interface FailedVideo {
    videoId: string;
    title: string;
    reason: string;
    retryable: boolean;
    failedAt: string;
}
export type ManualReviewStatus = 'pending' | 'reviewed' | 'skipped';
export interface VideoForManualReview {
    video: VideoMetadata;
    failure: FailedVideo;
    status: ManualReviewStatus;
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
}
export type ExecutionOperationType = 'create_playlist' | 'add_video' | 'remove_video';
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
export interface AppError {
    code: string;
    message: string;
    userMessage: string;
    retryable: boolean;
    retryAfter?: number;
}
export declare const ErrorCodes: {
    readonly AUTH_EXPIRED: "AUTH_EXPIRED";
    readonly AUTH_REVOKED: "AUTH_REVOKED";
    readonly YOUTUBE_QUOTA: "YOUTUBE_QUOTA";
    readonly YOUTUBE_RATE_LIMIT: "YOUTUBE_RATE_LIMIT";
    readonly NETWORK_ERROR: "NETWORK_ERROR";
    readonly LLM_TIMEOUT: "LLM_TIMEOUT";
    readonly INVALID_API_KEY: "INVALID_API_KEY";
    readonly INVALID_SNAPSHOT: "INVALID_SNAPSHOT";
    readonly CACHE_EXPIRED: "CACHE_EXPIRED";
    readonly CACHE_HASH_MISMATCH: "CACHE_HASH_MISMATCH";
    readonly EXECUTION_INTERRUPTED: "EXECUTION_INTERRUPTED";
    readonly UNKNOWN_ERROR: "UNKNOWN_ERROR";
    readonly RESOURCE_NOT_FOUND: "RESOURCE_NOT_FOUND";
    readonly YOUTUBE_SERVER_ERROR: "YOUTUBE_SERVER_ERROR";
    readonly YOUTUBE_API_ERROR: "YOUTUBE_API_ERROR";
};
export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];
