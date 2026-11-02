// YouTube API client
// Requirements: 1.3, 2.1, 2.5, 2.6, 7.1, 7.3, 7.7, 3.6, 8.4, 8.5

import type {
  VideoMetadata,
  AppError,
  Playlist,
  Video,
  Chapter,
} from '../types';
import { ErrorCodes } from '../types';
import { mockYoutubeApiRequest } from '../dev-mock/youtube.mock';

export interface YouTubeService {
  getPlaylists(accessToken: string): Promise<unknown[]>;
  getPlaylistVideos(
    accessToken: string,
    playlistId: string,
  ): Promise<unknown[]>;
  createPlaylist(accessToken: string, title: string): Promise<unknown>;
  addVideoToPlaylist(
    accessToken: string,
    playlistId: string,
    videoId: string,
  ): Promise<void>;
  removeVideoFromPlaylist(
    accessToken: string,
    playlistItemId: string,
  ): Promise<void>;
}

// ============================================
// YouTube API Client Base
// Requirements: 1.3, 8.4, 8.5
// ============================================

/**
 * YouTube Data API v3 base URL
 */
export const YOUTUBE_API_BASE_URL = 'https://www.googleapis.com/youtube/v3';

/**
 * Retry configuration for API requests
 * Requirement 8.5: Retry with exponential backoff
 */
export interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}

/**
 * Default retry configuration
 */
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  baseDelayMs: 1000,
  maxDelayMs: 30000,
  backoffMultiplier: 2,
};

/**
 * Token refresh callback type
 * Called when a 401 response is received to get a new access token
 */
export type TokenRefreshCallback = () => Promise<string | null>;

/**
 * YouTube API request options
 */
export interface YouTubeRequestOptions {
  /** HTTP method */
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** Request body (will be JSON stringified) */
  body?: unknown;
  /** Query parameters */
  params?: Record<string, string | number | boolean | undefined>;
  /** Custom retry configuration */
  retryConfig?: Partial<RetryConfig>;
  /** Token refresh callback for 401 handling */
  onTokenRefresh?: TokenRefreshCallback;
}

/**
 * YouTube API response wrapper
 */
export interface YouTubeApiResponse<T> {
  data: T;
  status: number;
  headers: Headers;
}

/**
 * YouTube API error response structure
 */
export interface YouTubeApiErrorResponse {
  error?: {
    code?: number;
    message?: string;
    errors?: Array<{
      domain?: string;
      reason?: string;
      message?: string;
    }>;
  };
}

/**
 * Calculates retry delay with exponential backoff and jitter
 * Requirement 8.5: Exponential backoff for retries
 *
 * @param attempt - Current attempt number (0-indexed)
 * @param config - Retry configuration
 * @returns Delay in milliseconds
 */
export function calculateRetryDelay(
  attempt: number,
  config: RetryConfig = DEFAULT_RETRY_CONFIG,
): number {
  // Calculate exponential delay
  const exponentialDelay =
    config.baseDelayMs * Math.pow(config.backoffMultiplier, attempt);

  // Cap at max delay
  const cappedDelay = Math.min(exponentialDelay, config.maxDelayMs);

  // Add jitter (0-1000ms) to prevent thundering herd
  const jitter = Math.random() * 1000;

  return cappedDelay + jitter;
}

/**
 * Determines if an error is retryable
 * Requirement 8.5: Identify retryable errors
 *
 * @param status - HTTP status code
 * @param errorResponse - Parsed error response
 * @returns true if the request should be retried
 */
export function isRetryableError(
  status: number,
  errorResponse?: YouTubeApiErrorResponse,
): boolean {
  // Network errors (status 0) are retryable
  if (status === 0) return true;

  // Server errors (5xx) are retryable
  if (status >= 500 && status < 600) return true;

  // Rate limit errors (429) are retryable
  if (status === 429) return true;

  // Some 403 errors are retryable (quota exceeded, rate limit)
  if (status === 403) {
    const reason = errorResponse?.error?.errors?.[0]?.reason;
    return (
      reason === 'rateLimitExceeded' ||
      reason === 'userRateLimitExceeded' ||
      reason === 'quotaExceeded'
    );
  }

  return false;
}

/**
 * Determines if a 401 error indicates token expiration (vs revocation)
 * Requirement 1.3: Distinguish between expired and revoked tokens
 *
 * @param errorResponse - Parsed error response
 * @returns true if the token appears to be expired (not revoked)
 */
export function isTokenExpiredError(
  errorResponse?: YouTubeApiErrorResponse,
): boolean {
  const reason = errorResponse?.error?.errors?.[0]?.reason;
  // 'authError' typically means expired, 'forbidden' means revoked
  return reason === 'authError' || reason === 'unauthorized';
}

/**
 * Extracts retry-after value from response headers
 * Requirement 8.4: Handle rate limits with appropriate delays
 *
 * @param headers - Response headers
 * @returns Retry delay in milliseconds, or null if not specified
 */
export function extractRetryAfter(headers: Headers): number | null {
  const retryAfter = headers.get('Retry-After');
  if (!retryAfter) return null;

  // Retry-After can be seconds or HTTP date
  const seconds = parseInt(retryAfter, 10);
  if (!isNaN(seconds)) {
    return seconds * 1000;
  }

  // Try parsing as HTTP date
  const date = new Date(retryAfter);
  if (!isNaN(date.getTime())) {
    return Math.max(0, date.getTime() - Date.now());
  }

  return null;
}

/**
 * Creates an AppError from a YouTube API error response
 * Requirements: 7.4, 8.4 - Display wait time when rate limited
 *
 * @param status - HTTP status code
 * @param errorResponse - Parsed error response
 * @param retryAfter - Optional retry delay in seconds
 * @returns AppError object
 */
export function createYouTubeApiError(
  status: number,
  errorResponse?: YouTubeApiErrorResponse,
  retryAfter?: number,
): AppError {
  const reason = errorResponse?.error?.errors?.[0]?.reason;
  const message = errorResponse?.error?.message || 'Unknown YouTube API error';

  // Map to specific error codes
  if (status === 401) {
    return {
      code: ErrorCodes.AUTH_EXPIRED,
      message,
      userMessage: 'Your session has expired. Please sign in again.',
      retryable: false,
    };
  }

  if (status === 403) {
    if (reason === 'quotaExceeded') {
      return {
        code: ErrorCodes.YOUTUBE_QUOTA,
        message,
        userMessage: 'YouTube API quota exceeded. Please try again tomorrow.',
        retryable: false,
      };
    }
    if (reason === 'rateLimitExceeded' || reason === 'userRateLimitExceeded') {
      const waitTime = retryAfter || 60; // Default to 60 seconds if not specified
      return {
        code: ErrorCodes.YOUTUBE_RATE_LIMIT,
        message,
        userMessage: `Rate limit exceeded. Please wait ${waitTime} seconds before trying again.`,
        retryable: true,
        retryAfter: waitTime,
      };
    }
  }

  if (status === 429) {
    const waitTime = retryAfter || 60; // Default to 60 seconds if not specified
    return {
      code: ErrorCodes.YOUTUBE_RATE_LIMIT,
      message,
      userMessage: `Too many requests. Automatically retrying in ${waitTime} seconds...`,
      retryable: true,
      retryAfter: waitTime,
    };
  }

  if (status >= 500 || status === 0) {
    return {
      code: ErrorCodes.NETWORK_ERROR,
      message,
      userMessage:
        'A network error occurred. Please check your connection and try again.',
      retryable: true,
    };
  }

  return {
    code: ErrorCodes.NETWORK_ERROR,
    message,
    userMessage: message,
    retryable: false,
  };
}

/**
 * Sleeps for the specified duration
 *
 * @param ms - Duration in milliseconds
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Makes an authenticated request to the YouTube Data API
 * Requirements: 1.3, 8.4, 8.5
 *
 * Features:
 * - Automatic token refresh on 401 responses
 * - Retry logic with exponential backoff
 * - Rate limit handling
 *
 * @param endpoint - API endpoint (relative to base URL)
 * @param accessToken - OAuth access token
 * @param options - Request options
 * @returns API response
 * @throws AppError on unrecoverable errors
 */
export async function youtubeApiRequest<T>(
  endpoint: string,
  accessToken: string,
  options: YouTubeRequestOptions = {},
): Promise<YouTubeApiResponse<T>> {
  if (
    process.env.USE_MOCK_DATA === 'true' ||
    process.env.NEXT_PUBLIC_USE_MOCK_DATA === 'true'
  ) {
    return mockYoutubeApiRequest<T>(endpoint, options);
  }
  const {
    method = 'GET',
    body,
    params,
    retryConfig: customRetryConfig,
    onTokenRefresh,
  } = options;

  const retryConfig: RetryConfig = {
    ...DEFAULT_RETRY_CONFIG,
    ...customRetryConfig,
  };

  // Build URL with query parameters
  const url = new URL(`${YOUTUBE_API_BASE_URL}${endpoint}`);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    });
  }

  let currentToken = accessToken;
  let tokenRefreshed = false;

  for (let attempt = 0; attempt <= retryConfig.maxRetries; attempt++) {
    try {
      const response = await fetch(url.toString(), {
        method,
        headers: {
          Authorization: `Bearer ${currentToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
      });

      // Handle successful responses
      if (response.ok) {
        const data = (await response.json()) as T;
        return {
          data,
          status: response.status,
          headers: response.headers,
        };
      }

      // Parse error response
      let errorResponse: YouTubeApiErrorResponse | undefined;
      try {
        errorResponse = (await response.json()) as YouTubeApiErrorResponse;
      } catch {
        // Response body might not be JSON
      }

      // Handle 401 - attempt token refresh once
      // Requirement 1.3: Automatically refresh using stored refresh token
      if (response.status === 401 && !tokenRefreshed && onTokenRefresh) {
        const newToken = await onTokenRefresh();
        if (newToken) {
          currentToken = newToken;
          tokenRefreshed = true;
          // Retry immediately with new token (don't count as retry attempt)
          attempt--;
          continue;
        }
        // Token refresh failed - throw auth error
        throw createYouTubeApiError(401, errorResponse);
      }

      // Check if error is retryable
      const retryAfterMs = extractRetryAfter(response.headers);
      const retryAfterSeconds = retryAfterMs
        ? Math.ceil(retryAfterMs / 1000)
        : undefined;

      if (
        isRetryableError(response.status, errorResponse) &&
        attempt < retryConfig.maxRetries
      ) {
        // Calculate delay - use Retry-After header if available
        const delay = retryAfterMs ?? calculateRetryDelay(attempt, retryConfig);
        await sleep(delay);
        continue;
      }

      // Non-retryable error or max retries exceeded
      throw createYouTubeApiError(
        response.status,
        errorResponse,
        retryAfterSeconds,
      );
    } catch (error) {
      // Handle network errors
      if (error instanceof TypeError && error.message.includes('fetch')) {
        if (attempt < retryConfig.maxRetries) {
          const delay = calculateRetryDelay(attempt, retryConfig);
          await sleep(delay);
          continue;
        }
        throw createYouTubeApiError(0);
      }

      // Re-throw AppError
      if (isAppError(error)) {
        throw error;
      }

      // Wrap unknown errors
      throw {
        code: ErrorCodes.NETWORK_ERROR,
        message: error instanceof Error ? error.message : 'Unknown error',
        userMessage: 'An unexpected error occurred. Please try again.',
        retryable: false,
      } as AppError;
    }
  }

  // Should not reach here, but TypeScript needs this
  throw createYouTubeApiError(0);
}

/**
 * Type guard for AppError
 */
export function isAppError(error: unknown): error is AppError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'message' in error &&
    'userMessage' in error &&
    'retryable' in error
  );
}

/**
 * Raw YouTube API video response structure (partial)
 * This represents the shape of data returned from YouTube Data API v3
 */
export interface RawYouTubeVideoResponse {
  id?: string;
  snippet?: {
    title?: string;
    description?: string;
    tags?: string[];
    channelTitle?: string;
    categoryId?: string;
  };
  contentDetails?: {
    caption?: string;
  };
  // Additional fields may exist but are not used
  [key: string]: unknown;
}

/**
 * Normalizes raw YouTube API response into VideoMetadata
 * Requirements: 3.1, 3.4, 3.5, 3.6
 *
 * Handles missing/restricted fields gracefully and ensures consistent data types
 *
 * @param raw - Raw YouTube API video response
 * @param channelCategory - Channel category (fetched separately)
 * @param captions - Video captions/transcript (fetched separately)
 * @param chapterTitles - Chapter titles (extracted separately)
 * @returns Normalized VideoMetadata object
 */
export function normalizeVideoMetadata(
  raw: RawYouTubeVideoResponse,
  channelCategory?: string,
  captions?: string,
  chapterTitles?: string[],
): VideoMetadata {
  // Extract and normalize required fields with defaults
  const videoId = typeof raw.id === 'string' ? raw.id.trim() : '';
  const title =
    typeof raw.snippet?.title === 'string' ? raw.snippet.title.trim() : '';
  const description =
    typeof raw.snippet?.description === 'string' ? raw.snippet.description : '';
  const channelName =
    typeof raw.snippet?.channelTitle === 'string'
      ? raw.snippet.channelTitle.trim()
      : '';

  // Normalize tags array - ensure it's always an array of strings
  let tags: string[] = [];
  if (Array.isArray(raw.snippet?.tags)) {
    tags = raw.snippet.tags
      .filter((tag): tag is string => typeof tag === 'string')
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0);
  }

  // Normalize channel category
  const normalizedChannelCategory =
    typeof channelCategory === 'string' ? channelCategory.trim() : '';

  // Build normalized metadata object
  const metadata: VideoMetadata = {
    videoId,
    title,
    description,
    tags,
    channelName,
    channelCategory: normalizedChannelCategory,
  };

  // Add optional fields only if they have valid values
  if (typeof captions === 'string' && captions.trim().length > 0) {
    metadata.captions = captions;
  }

  if (Array.isArray(chapterTitles) && chapterTitles.length > 0) {
    const normalizedChapters = chapterTitles
      .filter((title): title is string => typeof title === 'string')
      .map((title) => title.trim())
      .filter((title) => title.length > 0);

    if (normalizedChapters.length > 0) {
      metadata.chapterTitles = normalizedChapters;
    }
  }

  return metadata;
}

// ============================================
// Video Metadata Extraction
// Requirements: 3.1, 3.4, 3.5, 3.6
// ============================================

/**
 * Logger interface for metadata extraction
 * Allows custom logging implementations
 */
export interface MetadataExtractionLogger {
  warn: (message: string, context?: Record<string, unknown>) => void;
  info: (message: string, context?: Record<string, unknown>) => void;
}

/**
 * Default console logger for metadata extraction
 */
export const defaultMetadataLogger: MetadataExtractionLogger = {
  warn: (message: string, context?: Record<string, unknown>) => {
    console.warn(`[MetadataExtraction] ${message}`, context ?? '');
  },
  // Using console.warn for info-level logs to comply with ESLint no-console rule
  info: (message: string, context?: Record<string, unknown>) => {
    if (process.env.NODE_ENV !== 'test') {
      // eslint-disable-next-line no-console
      console.info(`[MetadataExtraction] ${message}`, context ?? '');
    }
  },
};

/**
 * Result of metadata extraction including any missing fields
 */
export interface MetadataExtractionResult {
  metadata: VideoMetadata;
  missingFields: string[];
  restrictedFields: string[];
}

/**
 * Options for metadata extraction
 */
export interface ExtractMetadataOptions {
  /** Custom logger for missing/restricted field warnings */
  logger?: MetadataExtractionLogger;
  /** Whether to log missing fields (default: true) */
  logMissingFields?: boolean;
}

/**
 * Validates and normalizes a string field
 * Returns the normalized string or empty string if invalid
 *
 * @param value - Value to validate
 * @param trim - Whether to trim whitespace (default: true)
 * @returns Normalized string
 */
export function normalizeStringField(
  value: unknown,
  trim: boolean = true,
): string {
  if (typeof value !== 'string') {
    return '';
  }
  return trim ? value.trim() : value;
}

/**
 * Validates and normalizes an array of strings
 * Filters out non-string values and empty strings
 *
 * @param value - Value to validate
 * @returns Normalized string array
 */
export function normalizeStringArrayField(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/**
 * Extracts VideoMetadata from a Video object
 * Requirements: 3.1, 3.4, 3.5, 3.6
 *
 * This function handles missing/restricted fields gracefully by:
 * - Logging warnings for missing required fields
 * - Providing default values for missing fields
 * - Normalizing and validating all data types
 *
 * @param video - Video object to extract metadata from
 * @param options - Extraction options
 * @returns MetadataExtractionResult with metadata and missing field info
 */
export function extractVideoMetadata(
  video: Video,
  options: ExtractMetadataOptions = {},
): MetadataExtractionResult {
  const { logger = defaultMetadataLogger, logMissingFields = true } = options;

  const missingFields: string[] = [];
  const restrictedFields: string[] = [];

  // Extract and validate videoId (required)
  const videoId = normalizeStringField(video.id);
  if (!videoId) {
    missingFields.push('videoId');
    if (logMissingFields) {
      logger.warn('Missing required field: videoId', { video });
    }
  }

  // Extract and validate title (required)
  const title = normalizeStringField(video.title);
  if (!title) {
    missingFields.push('title');
    if (logMissingFields) {
      logger.warn('Missing required field: title', { videoId });
    }
  }

  // Extract description (can be empty)
  const description = normalizeStringField(video.description, false);

  // Extract and validate tags
  const tags = normalizeStringArrayField(video.tags);
  if (tags.length === 0 && video.tags && video.tags.length > 0) {
    // Tags were provided but all were invalid
    restrictedFields.push('tags');
    if (logMissingFields) {
      logger.warn('Tags field contained only invalid values', { videoId });
    }
  }

  // Extract and validate channelName (required for context)
  const channelName = normalizeStringField(video.channelName);
  if (!channelName) {
    missingFields.push('channelName');
    if (logMissingFields) {
      logger.warn('Missing field: channelName', { videoId });
    }
  }

  // Extract channelCategory (optional, often not available)
  const channelCategory = normalizeStringField(video.channelCategory);
  if (!channelCategory) {
    // This is commonly missing, log at info level
    if (logMissingFields) {
      logger.info('Channel category not available', { videoId });
    }
  }

  // Build the metadata object
  const metadata: VideoMetadata = {
    videoId,
    title,
    description,
    tags,
    channelName,
    channelCategory,
  };

  // Extract optional captions
  // We preserve the original captions but only include if non-empty after trimming
  if (video.captions !== undefined) {
    const captions = normalizeStringField(video.captions, false);
    // Only include captions if they have non-whitespace content
    if (captions.trim().length > 0) {
      metadata.captions = captions;
    }
  }

  // Extract optional chapter titles from chapters array
  if (
    video.chapters &&
    Array.isArray(video.chapters) &&
    video.chapters.length > 0
  ) {
    const chapterTitles = video.chapters
      .map((chapter) => normalizeStringField(chapter?.title))
      .filter((title) => title.length > 0);

    if (chapterTitles.length > 0) {
      metadata.chapterTitles = chapterTitles;
    }
  }

  return {
    metadata,
    missingFields,
    restrictedFields,
  };
}

/**
 * Extracts VideoMetadata from multiple Video objects
 * Requirements: 3.1, 3.4, 3.5, 3.6
 *
 * Processes a batch of videos and returns metadata for all,
 * continuing even if some videos have missing fields.
 *
 * @param videos - Array of Video objects
 * @param options - Extraction options
 * @returns Array of MetadataExtractionResult
 */
export function extractVideoMetadataBatch(
  videos: Video[],
  options: ExtractMetadataOptions = {},
): MetadataExtractionResult[] {
  return videos.map((video) => extractVideoMetadata(video, options));
}

/**
 * Extracts just the VideoMetadata objects from a batch of videos
 * Convenience function when you don't need the missing field info
 *
 * @param videos - Array of Video objects
 * @param options - Extraction options
 * @returns Array of VideoMetadata
 */
export function extractVideoMetadataSimple(
  videos: Video[],
  options: ExtractMetadataOptions = {},
): VideoMetadata[] {
  return videos.map((video) => extractVideoMetadata(video, options).metadata);
}

/**
 * Validates that a VideoMetadata object has all required fields
 * Returns true if the metadata is valid for LLM analysis
 *
 * @param metadata - VideoMetadata to validate
 * @returns true if valid, false otherwise
 */
export function isValidVideoMetadata(metadata: VideoMetadata): boolean {
  // Required fields must be non-empty strings
  if (!metadata.videoId || typeof metadata.videoId !== 'string') return false;
  if (!metadata.title || typeof metadata.title !== 'string') return false;
  if (typeof metadata.description !== 'string') return false;
  if (!Array.isArray(metadata.tags)) return false;
  if (typeof metadata.channelName !== 'string') return false;
  if (typeof metadata.channelCategory !== 'string') return false;

  // Optional fields must be correct type if present
  if (metadata.captions !== undefined && typeof metadata.captions !== 'string')
    return false;
  if (
    metadata.chapterTitles !== undefined &&
    !Array.isArray(metadata.chapterTitles)
  )
    return false;

  return true;
}

/**
 * Serializes VideoMetadata to JSON string
 * Requirements: 3.6
 *
 * @param metadata - VideoMetadata object to serialize
 * @returns JSON string representation
 */
export function serializeVideoMetadata(metadata: VideoMetadata): string {
  return JSON.stringify(metadata);
}

/**
 * Deserializes JSON string to VideoMetadata
 * Requirements: 3.6
 *
 * @param json - JSON string to deserialize
 * @returns VideoMetadata object
 * @throws Error if JSON is invalid or doesn't match VideoMetadata structure
 */
export function deserializeVideoMetadata(json: string): VideoMetadata {
  const parsed = JSON.parse(json);

  // Validate required fields
  if (typeof parsed.videoId !== 'string') {
    throw new Error('Invalid VideoMetadata: videoId must be a string');
  }
  if (typeof parsed.title !== 'string') {
    throw new Error('Invalid VideoMetadata: title must be a string');
  }
  if (typeof parsed.description !== 'string') {
    throw new Error('Invalid VideoMetadata: description must be a string');
  }
  if (!Array.isArray(parsed.tags)) {
    throw new Error('Invalid VideoMetadata: tags must be an array');
  }
  if (typeof parsed.channelName !== 'string') {
    throw new Error('Invalid VideoMetadata: channelName must be a string');
  }
  if (typeof parsed.channelCategory !== 'string') {
    throw new Error('Invalid VideoMetadata: channelCategory must be a string');
  }

  // Validate optional fields if present
  if (parsed.captions !== undefined && typeof parsed.captions !== 'string') {
    throw new Error(
      'Invalid VideoMetadata: captions must be a string if present',
    );
  }
  if (
    parsed.chapterTitles !== undefined &&
    !Array.isArray(parsed.chapterTitles)
  ) {
    throw new Error(
      'Invalid VideoMetadata: chapterTitles must be an array if present',
    );
  }

  return parsed as VideoMetadata;
}

// ============================================
// Caption and Chapter Retrieval
// Requirements: 3.2, 3.3
// ============================================

/**
 * YouTube API captions list response structure
 */
export interface YouTubeCaptionsListResponse {
  kind: string;
  etag: string;
  items: YouTubeCaptionItem[];
}

/**
 * YouTube API caption item structure
 */
export interface YouTubeCaptionItem {
  kind: string;
  etag: string;
  id: string;
  snippet?: {
    videoId?: string;
    lastUpdated?: string;
    trackKind?: string;
    language?: string;
    name?: string;
    audioTrackType?: string;
    isCC?: boolean;
    isLarge?: boolean;
    isEasyReader?: boolean;
    isDraft?: boolean;
    isAutoSynced?: boolean;
    status?: string;
  };
}

/**
 * Caption track information
 */
export interface CaptionTrack {
  id: string;
  language: string;
  name: string;
  isAutoGenerated: boolean;
  isCC: boolean;
}

/**
 * Options for caption fetching
 */
export interface GetCaptionsOptions {
  /** Token refresh callback for 401 handling */
  onTokenRefresh?: TokenRefreshCallback;
  /** Preferred language code (e.g., 'en', 'es'). Defaults to 'en' */
  preferredLanguage?: string;
}

/**
 * Fetches available caption tracks for a video
 * Requirements: 3.2
 *
 * Note: This function retrieves the list of available caption tracks.
 * Downloading the actual caption text requires additional OAuth scopes
 * and is typically done through the captions.download endpoint.
 *
 * @param accessToken - OAuth access token
 * @param videoId - ID of the video to fetch captions for
 * @param options - Fetch options
 * @returns Array of available caption tracks, or empty array if none available
 */
export async function getVideoCaptionTracks(
  accessToken: string,
  videoId: string,
  options: GetCaptionsOptions = {},
): Promise<CaptionTrack[]> {
  const { onTokenRefresh } = options;

  try {
    const response = await youtubeApiRequest<YouTubeCaptionsListResponse>(
      '/captions',
      accessToken,
      {
        params: {
          part: 'snippet',
          videoId,
        },
        onTokenRefresh,
      },
    );

    if (!response.data.items || !Array.isArray(response.data.items)) {
      return [];
    }

    return response.data.items.map((item) => ({
      id: item.id || '',
      language: item.snippet?.language || '',
      name: item.snippet?.name || '',
      isAutoGenerated: item.snippet?.trackKind === 'ASR',
      isCC: item.snippet?.isCC || false,
    }));
  } catch (error) {
    // Caption fetching may fail for various reasons (no captions, restricted video, etc.)
    // Log and return empty array to allow processing to continue
    if (process.env.NODE_ENV !== 'test') {
      console.warn(`Failed to fetch captions for video ${videoId}:`, error);
    }
    return [];
  }
}

/**
 * Checks if a video has captions available
 * Requirements: 3.2
 *
 * This is a lightweight check using the video's contentDetails.caption field
 * which indicates if captions are available without making an additional API call.
 *
 * @param captionField - The caption field from video contentDetails ('true' or 'false')
 * @returns true if captions are available
 */
export function hasCaptionsAvailable(captionField?: string): boolean {
  return captionField === 'true';
}

/**
 * Selects the best caption track based on preferences
 * Requirements: 3.2
 *
 * Priority:
 * 1. Manual captions in preferred language
 * 2. Manual captions in any language
 * 3. Auto-generated captions in preferred language
 * 4. Auto-generated captions in any language
 *
 * @param tracks - Available caption tracks
 * @param preferredLanguage - Preferred language code (default: 'en')
 * @returns Best matching caption track, or undefined if none available
 */
export function selectBestCaptionTrack(
  tracks: CaptionTrack[],
  preferredLanguage: string = 'en',
): CaptionTrack | undefined {
  if (tracks.length === 0) return undefined;

  // Separate manual and auto-generated tracks
  const manualTracks = tracks.filter((t) => !t.isAutoGenerated);
  const autoTracks = tracks.filter((t) => t.isAutoGenerated);

  // Try manual tracks first
  const manualPreferred = manualTracks.find(
    (t) => t.language === preferredLanguage,
  );
  if (manualPreferred) return manualPreferred;

  const manualAny = manualTracks[0];
  if (manualAny) return manualAny;

  // Fall back to auto-generated
  const autoPreferred = autoTracks.find(
    (t) => t.language === preferredLanguage,
  );
  if (autoPreferred) return autoPreferred;

  return autoTracks[0];
}

/**
 * Chapter information from YouTube API
 */
export interface YouTubeChapterInfo {
  title: string;
  startTimeSeconds: number;
  thumbnailUrl?: string;
}

/**
 * Options for chapter extraction
 */
export interface ExtractChaptersOptions {
  /** Minimum number of chapters required to consider them valid (default: 3) */
  minChapters?: number;
  /** Whether to include chapters that start at 0:00 (default: true) */
  requireStartAtZero?: boolean;
}

/**
 * Extracts chapters from video description with validation
 * Requirements: 3.3
 *
 * YouTube chapters must meet certain criteria:
 * - At least 3 chapters
 * - First chapter must start at 0:00
 * - Chapters must be in chronological order
 *
 * @param description - Video description text
 * @param options - Extraction options
 * @returns Array of validated Chapter objects
 */
export function extractChaptersWithValidation(
  description?: string,
  options: ExtractChaptersOptions = {},
): Chapter[] {
  const { minChapters = 3, requireStartAtZero = true } = options;

  // Use existing extraction function
  const chapters = extractChaptersFromDescription(description);

  // Validate chapter requirements
  if (chapters.length < minChapters) {
    return [];
  }

  // Check if first chapter starts at 0:00
  if (requireStartAtZero && chapters[0]?.startTime !== 0) {
    return [];
  }

  // Verify chronological order
  for (let i = 1; i < chapters.length; i++) {
    if (chapters[i].startTime <= chapters[i - 1].startTime) {
      return [];
    }
  }

  return chapters;
}

/**
 * Extracts chapter titles from a list of chapters
 * Requirements: 3.3
 *
 * Convenience function to get just the titles for LLM analysis
 *
 * @param chapters - Array of Chapter objects
 * @returns Array of chapter title strings
 */
export function extractChapterTitles(chapters?: Chapter[]): string[] {
  if (!chapters || !Array.isArray(chapters)) {
    return [];
  }

  return chapters
    .map((chapter) => chapter.title?.trim())
    .filter(
      (title): title is string => typeof title === 'string' && title.length > 0,
    );
}

/**
 * Combines chapter information from multiple sources
 * Requirements: 3.3
 *
 * Merges chapters from description parsing with any additional chapter data
 * (e.g., from YouTube's chapter API if available in the future)
 *
 * @param descriptionChapters - Chapters extracted from description
 * @param apiChapters - Chapters from API (if available)
 * @returns Merged and deduplicated chapter list
 */
export function mergeChapterSources(
  descriptionChapters: Chapter[],
  apiChapters?: Chapter[],
): Chapter[] {
  // If no API chapters, return description chapters
  if (!apiChapters || apiChapters.length === 0) {
    return descriptionChapters;
  }

  // If no description chapters, return API chapters
  if (descriptionChapters.length === 0) {
    return apiChapters;
  }

  // Prefer API chapters as they're more authoritative
  // But fall back to description chapters if API has fewer
  if (apiChapters.length >= descriptionChapters.length) {
    return apiChapters;
  }

  return descriptionChapters;
}

/**
 * Result of caption and chapter retrieval for a video
 */
export interface VideoCaptionChapterResult {
  videoId: string;
  captionTracks: CaptionTrack[];
  hasCaptions: boolean;
  selectedCaptionTrack?: CaptionTrack;
  chapters: Chapter[];
  chapterTitles: string[];
}

/**
 * Fetches caption and chapter information for a video
 * Requirements: 3.2, 3.3
 *
 * This is a convenience function that combines caption track fetching
 * and chapter extraction into a single call.
 *
 * @param accessToken - OAuth access token
 * @param videoId - ID of the video
 * @param description - Video description (for chapter extraction)
 * @param captionField - Caption field from video contentDetails
 * @param options - Fetch options
 * @returns Combined caption and chapter information
 */
export async function getVideoCaptionAndChapterInfo(
  accessToken: string,
  videoId: string,
  description?: string,
  captionField?: string,
  options: GetCaptionsOptions = {},
): Promise<VideoCaptionChapterResult> {
  const { preferredLanguage = 'en' } = options;

  // Check if captions are available
  const hasCaptions = hasCaptionsAvailable(captionField);

  // Fetch caption tracks if available
  let captionTracks: CaptionTrack[] = [];
  let selectedCaptionTrack: CaptionTrack | undefined;

  if (hasCaptions) {
    captionTracks = await getVideoCaptionTracks(accessToken, videoId, options);
    selectedCaptionTrack = selectBestCaptionTrack(
      captionTracks,
      preferredLanguage,
    );
  }

  // Extract chapters from description
  const chapters = extractChaptersWithValidation(description);
  const chapterTitles = extractChapterTitles(chapters);

  return {
    videoId,
    captionTracks,
    hasCaptions,
    selectedCaptionTrack,
    chapters,
    chapterTitles,
  };
}

// ============================================
// Playlist Fetching
// Requirements: 2.1, 2.3
// ============================================

/**
 * YouTube API playlist list response structure
 */
export interface YouTubePlaylistListResponse {
  kind: string;
  etag: string;
  nextPageToken?: string;
  prevPageToken?: string;
  pageInfo: {
    totalResults: number;
    resultsPerPage: number;
  };
  items: YouTubePlaylistItem[];
}

/**
 * YouTube API playlist item structure
 */
export interface YouTubePlaylistItem {
  kind: string;
  etag: string;
  id: string;
  snippet?: {
    publishedAt?: string;
    channelId?: string;
    title?: string;
    description?: string;
    thumbnails?: YouTubeThumbnails;
    channelTitle?: string;
    localized?: {
      title?: string;
      description?: string;
    };
  };
  contentDetails?: {
    itemCount?: number;
  };
  status?: {
    privacyStatus?: string;
  };
}

/**
 * Progress callback for playlist fetching
 */
export type PlaylistFetchProgressCallback = (
  current: number,
  total: number,
) => void;

/**
 * Options for getPlaylists function
 */
export interface GetPlaylistsOptions {
  /** Token refresh callback for 401 handling */
  onTokenRefresh?: TokenRefreshCallback;
  /** Progress callback for pagination */
  onProgress?: PlaylistFetchProgressCallback;
  /** Maximum number of playlists to fetch (default: unlimited) */
  maxResults?: number;
}

/**
 * Thumbnail object type from YouTube API
 */
export interface YouTubeThumbnails {
  default?: { url?: string; width?: number; height?: number };
  medium?: { url?: string; width?: number; height?: number };
  high?: { url?: string; width?: number; height?: number };
  standard?: { url?: string; width?: number; height?: number };
  maxres?: { url?: string; width?: number; height?: number };
}

/**
 * Determines the best thumbnail URL from YouTube thumbnails object
 * Prefers higher quality thumbnails when available
 *
 * @param thumbnails - YouTube thumbnails object
 * @returns Best available thumbnail URL or empty string
 */
export function getBestThumbnailUrl(thumbnails?: YouTubeThumbnails): string {
  if (!thumbnails) return '';

  // Prefer higher quality thumbnails
  const url =
    thumbnails.maxres?.url ||
    thumbnails.standard?.url ||
    thumbnails.high?.url ||
    thumbnails.medium?.url ||
    thumbnails.default?.url;

  return url || '';
}

/**
 * Determines if a playlist is the "Watch Later" playlist
 * YouTube's Watch Later playlist has a special ID format: WL
 *
 * @param playlistId - The playlist ID to check
 * @returns true if this is the Watch Later playlist
 */
export function isWatchLaterPlaylist(playlistId: string): boolean {
  return playlistId === 'WL';
}

/**
 * Normalizes a YouTube API playlist item into our Playlist type
 *
 * @param item - Raw YouTube API playlist item
 * @returns Normalized Playlist object
 */
export function normalizePlaylist(item: YouTubePlaylistItem): Playlist {
  const id = item.id || '';
  const title = item.snippet?.title?.trim() || '';
  const description = item.snippet?.description || '';
  const thumbnailUrl = getBestThumbnailUrl(item.snippet?.thumbnails);
  const videoCount = item.contentDetails?.itemCount ?? 0;

  // Use publishedAt as updatedAt since YouTube API doesn't provide last updated
  // For a more accurate updatedAt, we'd need to check the most recent video
  const updatedAt = item.snippet?.publishedAt || new Date().toISOString();

  return {
    id,
    title,
    description,
    thumbnailUrl,
    videoCount,
    updatedAt,
    isWatchLater: isWatchLaterPlaylist(id),
  };
}

/**
 * Fetches all playlists for the authenticated user
 * Requirements: 2.1, 2.3
 *
 * Features:
 * - Handles pagination for large playlist collections
 * - Identifies and flags "Watch Later" playlist
 * - Supports progress tracking
 *
 * @param accessToken - OAuth access token
 * @param options - Fetch options
 * @returns Array of user playlists
 * @throws AppError on API errors
 */
export async function getPlaylists(
  accessToken: string,
  options: GetPlaylistsOptions = {},
): Promise<Playlist[]> {
  const { onTokenRefresh, onProgress, maxResults } = options;

  const playlists: Playlist[] = [];
  let pageToken: string | undefined;
  let totalResults = 0;
  let hasMorePages = true;

  // YouTube API allows max 50 results per page
  const pageSize = 50;

  while (hasMorePages) {
    const response = await youtubeApiRequest<YouTubePlaylistListResponse>(
      '/playlists',
      accessToken,
      {
        params: {
          part: 'snippet,contentDetails,status',
          mine: true,
          maxResults: pageSize,
          pageToken,
        },
        onTokenRefresh,
      },
    );

    const data = response.data;

    // Update total on first page
    if (totalResults === 0) {
      totalResults = data.pageInfo?.totalResults || 0;
    }

    // Process playlist items
    if (data.items && Array.isArray(data.items)) {
      for (const item of data.items) {
        const playlist = normalizePlaylist(item);
        playlists.push(playlist);

        // Check if we've reached maxResults limit
        if (maxResults && playlists.length >= maxResults) {
          hasMorePages = false;
          break;
        }
      }
    }

    // Report progress
    if (onProgress) {
      onProgress(playlists.length, totalResults);
    }

    // Check for more pages
    pageToken = data.nextPageToken;
    if (!pageToken || (maxResults && playlists.length >= maxResults)) {
      hasMorePages = false;
    }
  }

  // Try to fetch Watch Later playlist separately if not already included
  // Watch Later has a special ID "WL" and may not appear in the regular list
  const hasWatchLater = playlists.some((p) => p.isWatchLater);

  if (!hasWatchLater) {
    try {
      const watchLaterResponse =
        await youtubeApiRequest<YouTubePlaylistListResponse>(
          '/playlists',
          accessToken,
          {
            params: {
              part: 'snippet,contentDetails,status',
              id: 'WL',
            },
            onTokenRefresh,
          },
        );

      if (
        watchLaterResponse.data.items &&
        watchLaterResponse.data.items.length > 0
      ) {
        const watchLaterPlaylist = normalizePlaylist(
          watchLaterResponse.data.items[0],
        );
        // Insert Watch Later at the beginning for prominence
        playlists.unshift(watchLaterPlaylist);
      }
    } catch {
      // Watch Later might not be accessible - this is okay, continue without it
      // Some accounts may have Watch Later disabled or restricted
    }
  }

  return playlists;
}

// ============================================
// Video Retrieval from Playlists
// Requirements: 2.5, 2.6
// ============================================

/**
 * YouTube API playlist items list response structure
 */
export interface YouTubePlaylistItemsResponse {
  kind: string;
  etag: string;
  nextPageToken?: string;
  prevPageToken?: string;
  pageInfo: {
    totalResults: number;
    resultsPerPage: number;
  };
  items: YouTubePlaylistVideoItem[];
}

/**
 * YouTube API playlist item (video in playlist) structure
 */
export interface YouTubePlaylistVideoItem {
  kind: string;
  etag: string;
  id: string; // This is the playlistItemId
  snippet?: {
    publishedAt?: string;
    channelId?: string;
    title?: string;
    description?: string;
    thumbnails?: YouTubeThumbnails;
    channelTitle?: string;
    playlistId?: string;
    position?: number;
    resourceId?: {
      kind?: string;
      videoId?: string;
    };
    videoOwnerChannelTitle?: string;
    videoOwnerChannelId?: string;
  };
  contentDetails?: {
    videoId?: string;
    videoPublishedAt?: string;
  };
  status?: {
    privacyStatus?: string;
  };
}

/**
 * YouTube API videos list response structure
 */
export interface YouTubeVideosResponse {
  kind: string;
  etag: string;
  pageInfo: {
    totalResults: number;
    resultsPerPage: number;
  };
  items: YouTubeVideoItem[];
}

/**
 * YouTube API video item structure with full details
 */
export interface YouTubeVideoItem {
  kind: string;
  etag: string;
  id: string;
  snippet?: {
    publishedAt?: string;
    channelId?: string;
    title?: string;
    description?: string;
    thumbnails?: YouTubeThumbnails;
    channelTitle?: string;
    tags?: string[];
    categoryId?: string;
    liveBroadcastContent?: string;
    defaultLanguage?: string;
    localized?: {
      title?: string;
      description?: string;
    };
    defaultAudioLanguage?: string;
  };
  contentDetails?: {
    duration?: string;
    dimension?: string;
    definition?: string;
    caption?: string;
    licensedContent?: boolean;
    regionRestriction?: {
      allowed?: string[];
      blocked?: string[];
    };
    contentRating?: Record<string, unknown>;
    projection?: string;
  };
  status?: {
    uploadStatus?: string;
    privacyStatus?: string;
    license?: string;
    embeddable?: boolean;
    publicStatsViewable?: boolean;
    madeForKids?: boolean;
  };
}

/**
 * Progress callback for video fetching
 */
export type VideoFetchProgressCallback = (
  current: number,
  total: number,
) => void;

/**
 * Options for getPlaylistVideos function
 */
export interface GetPlaylistVideosOptions {
  /** Token refresh callback for 401 handling */
  onTokenRefresh?: TokenRefreshCallback;
  /** Progress callback for pagination */
  onProgress?: VideoFetchProgressCallback;
  /** Maximum number of videos to fetch (default: unlimited) */
  maxResults?: number;
}

/**
 * Parses ISO 8601 duration string to human-readable format
 * YouTube returns duration in ISO 8601 format (e.g., PT1H2M3S)
 *
 * @param isoDuration - ISO 8601 duration string
 * @returns Human-readable duration string (e.g., "1:02:03" or "2:03")
 */
export function parseIsoDuration(isoDuration?: string): string {
  if (!isoDuration) return '0:00';

  // Match hours, minutes, seconds from ISO 8601 duration
  const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return '0:00';

  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  const seconds = parseInt(match[3] || '0', 10);

  // Format as H:MM:SS or M:SS
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Extracts chapters from video description
 * YouTube chapters are typically formatted as timestamps in the description
 * Format: "0:00 Chapter Title" or "00:00 Chapter Title" or "0:00:00 Chapter Title"
 *
 * @param description - Video description text
 * @returns Array of Chapter objects
 */
export function extractChaptersFromDescription(
  description?: string,
): Chapter[] {
  if (!description) return [];

  const chapters: Chapter[] = [];
  const lines = description.split('\n');

  // Regex to match timestamp patterns: 0:00, 00:00, 0:00:00, 00:00:00
  const timestampRegex = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\s+(.+)$/;

  for (const line of lines) {
    const trimmedLine = line.trim();
    const match = trimmedLine.match(timestampRegex);

    if (match) {
      const hours = match[1] ? parseInt(match[1], 10) : 0;
      const minutes = parseInt(match[2], 10);
      const seconds = parseInt(match[3], 10);
      const title = match[4].trim();

      if (title.length > 0) {
        const startTime = hours * 3600 + minutes * 60 + seconds;
        chapters.push({ title, startTime });
      }
    }
  }

  return chapters;
}

/**
 * Normalizes a YouTube video item into our Video type
 * Combines playlist item data with full video details
 *
 * @param playlistItem - Playlist item from playlistItems.list
 * @param videoDetails - Full video details from videos.list
 * @returns Normalized Video object
 */
export function normalizeVideo(
  playlistItem: YouTubePlaylistVideoItem,
  videoDetails?: YouTubeVideoItem,
): Video {
  const playlistItemId = playlistItem.id || '';
  const videoId =
    playlistItem.contentDetails?.videoId ||
    playlistItem.snippet?.resourceId?.videoId ||
    '';

  // Use video details snippet if available for richer data (tags, categoryId)
  const videoSnippet = videoDetails?.snippet;
  const playlistSnippet = playlistItem.snippet;
  const contentDetails = videoDetails?.contentDetails;

  // Prefer video details for most fields, fall back to playlist item
  const title = (videoSnippet?.title || playlistSnippet?.title || '').trim();
  const description =
    videoSnippet?.description || playlistSnippet?.description || '';
  const channelName = (
    videoSnippet?.channelTitle ||
    playlistSnippet?.channelTitle ||
    playlistSnippet?.videoOwnerChannelTitle ||
    ''
  ).trim();
  const thumbnailUrl = getBestThumbnailUrl(
    videoSnippet?.thumbnails || playlistSnippet?.thumbnails,
  );
  const duration = parseIsoDuration(contentDetails?.duration);
  const publishedAt =
    videoSnippet?.publishedAt ||
    playlistItem.contentDetails?.videoPublishedAt ||
    new Date().toISOString();

  // Extract tags from video details (not available in playlist items)
  let tags: string[] = [];
  if (videoSnippet && Array.isArray(videoSnippet.tags)) {
    tags = videoSnippet.tags
      .filter((tag: unknown): tag is string => typeof tag === 'string')
      .map((tag: string) => tag.trim())
      .filter((tag: string) => tag.length > 0);
  }

  // Get category ID from video details (not available in playlist items)
  const categoryId = videoSnippet?.categoryId || '';

  // Extract chapters from description
  const chapters = extractChaptersFromDescription(description);

  // Channel category is not directly available from the API
  // Would need a separate channels.list call to get it
  const channelCategory = '';

  return {
    id: videoId,
    playlistItemId,
    title,
    description,
    tags,
    categoryId,
    thumbnailUrl,
    duration,
    channelName,
    channelCategory,
    chapters: chapters.length > 0 ? chapters : undefined,
    publishedAt,
  };
}

/**
 * Fetches full video details for a batch of video IDs
 * YouTube API allows up to 50 video IDs per request
 *
 * @param accessToken - OAuth access token
 * @param videoIds - Array of video IDs to fetch
 * @param options - Request options
 * @returns Map of video ID to video details
 */
async function fetchVideoDetails(
  accessToken: string,
  videoIds: string[],
  options: { onTokenRefresh?: TokenRefreshCallback } = {},
): Promise<Map<string, YouTubeVideoItem>> {
  const videoMap = new Map<string, YouTubeVideoItem>();

  if (videoIds.length === 0) return videoMap;

  // YouTube API allows max 50 IDs per request
  const batchSize = 50;

  for (let i = 0; i < videoIds.length; i += batchSize) {
    const batch = videoIds.slice(i, i + batchSize);

    try {
      const response = await youtubeApiRequest<YouTubeVideosResponse>(
        '/videos',
        accessToken,
        {
          params: {
            part: 'snippet,contentDetails,status',
            id: batch.join(','),
          },
          onTokenRefresh: options.onTokenRefresh,
        },
      );

      if (response.data.items && Array.isArray(response.data.items)) {
        for (const item of response.data.items) {
          if (item.id) {
            videoMap.set(item.id, item);
          }
        }
      }
    } catch (error) {
      // Log error but continue with remaining batches
      // Videos that fail to fetch will use playlist item data only
      console.warn(
        `Failed to fetch video details for batch starting at ${i}:`,
        error,
      );
    }
  }

  return videoMap;
}

/**
 * Fetches all videos from a playlist with full metadata
 * Requirements: 2.5, 2.6
 *
 * Features:
 * - Handles pagination for large playlists
 * - Extracts full video metadata including duration, thumbnails, channel info
 * - Implements progress tracking during fetch
 *
 * @param accessToken - OAuth access token
 * @param playlistId - ID of the playlist to fetch videos from
 * @param options - Fetch options
 * @returns Array of videos with full metadata
 * @throws AppError on API errors
 */
export async function getPlaylistVideos(
  accessToken: string,
  playlistId: string,
  options: GetPlaylistVideosOptions = {},
): Promise<Video[]> {
  const { onTokenRefresh, onProgress, maxResults } = options;

  const playlistItems: YouTubePlaylistVideoItem[] = [];
  let pageToken: string | undefined;
  let totalResults = 0;
  let hasMorePages = true;

  // YouTube API allows max 50 results per page
  const pageSize = 50;

  // Phase 1: Fetch all playlist items with pagination
  while (hasMorePages) {
    const response = await youtubeApiRequest<YouTubePlaylistItemsResponse>(
      '/playlistItems',
      accessToken,
      {
        params: {
          part: 'snippet,contentDetails,status',
          playlistId,
          maxResults: pageSize,
          pageToken,
        },
        onTokenRefresh,
      },
    );

    const data = response.data;

    // Update total on first page
    if (totalResults === 0) {
      totalResults = data.pageInfo?.totalResults || 0;
    }

    // Process playlist items
    if (data.items && Array.isArray(data.items)) {
      for (const item of data.items) {
        // Skip deleted or private videos
        const privacyStatus = item.status?.privacyStatus;
        if (
          privacyStatus === 'private' ||
          privacyStatus === 'privacyStatusUnspecified'
        ) {
          continue;
        }

        playlistItems.push(item);

        // Check if we've reached maxResults limit
        if (maxResults && playlistItems.length >= maxResults) {
          hasMorePages = false;
          break;
        }
      }
    }

    // Report progress (Phase 1: fetching playlist items)
    if (onProgress) {
      // During phase 1, report progress as percentage of total
      // We'll report 0-50% during playlist item fetch
      const phase1Progress = Math.min(playlistItems.length, totalResults);
      onProgress(phase1Progress, totalResults * 2); // *2 because we have 2 phases
    }

    // Check for more pages
    pageToken = data.nextPageToken;
    if (!pageToken || (maxResults && playlistItems.length >= maxResults)) {
      hasMorePages = false;
    }
  }

  // Phase 2: Fetch full video details for all videos
  const videoIds = playlistItems
    .map(
      (item) =>
        item.contentDetails?.videoId || item.snippet?.resourceId?.videoId,
    )
    .filter((id): id is string => typeof id === 'string' && id.length > 0);

  const videoDetailsMap = await fetchVideoDetails(accessToken, videoIds, {
    onTokenRefresh,
  });

  // Phase 3: Combine playlist items with video details
  const videos: Video[] = [];

  for (let i = 0; i < playlistItems.length; i++) {
    const playlistItem = playlistItems[i];
    const videoId =
      playlistItem.contentDetails?.videoId ||
      playlistItem.snippet?.resourceId?.videoId;

    const videoDetails = videoId ? videoDetailsMap.get(videoId) : undefined;
    const video = normalizeVideo(playlistItem, videoDetails);

    // Only include videos with valid IDs
    if (video.id) {
      videos.push(video);
    }

    // Report progress (Phase 2: processing videos)
    if (onProgress) {
      // Phase 2 progress: 50-100%
      const phase2Progress = totalResults + i + 1;
      onProgress(phase2Progress, totalResults * 2);
    }
  }

  // Final progress update
  if (onProgress) {
    onProgress(videos.length, videos.length);
  }

  return videos;
}

// ============================================
// Playlist Creation and Video Management
// Requirements: 7.1, 7.3, 7.4, 7.7
// ============================================

/**
 * YouTube API playlist insert response structure
 */
export interface YouTubePlaylistInsertResponse {
  kind: string;
  etag: string;
  id: string;
  snippet?: {
    publishedAt?: string;
    channelId?: string;
    title?: string;
    description?: string;
    thumbnails?: YouTubeThumbnails;
    channelTitle?: string;
    localized?: {
      title?: string;
      description?: string;
    };
  };
  status?: {
    privacyStatus?: string;
  };
}

/**
 * YouTube API playlist item insert response structure
 */
export interface YouTubePlaylistItemInsertResponse {
  kind: string;
  etag: string;
  id: string;
  snippet?: {
    publishedAt?: string;
    channelId?: string;
    title?: string;
    description?: string;
    playlistId?: string;
    position?: number;
    resourceId?: {
      kind?: string;
      videoId?: string;
    };
  };
}

/**
 * Options for createPlaylist function
 */
export interface CreatePlaylistOptions {
  /** Token refresh callback for 401 handling */
  onTokenRefresh?: TokenRefreshCallback;
  /** Playlist description (optional) */
  description?: string;
  /** Privacy status: 'public', 'private', or 'unlisted' (default: 'private') */
  privacyStatus?: 'public' | 'private' | 'unlisted';
}

/**
 * Options for addVideoToPlaylist function
 */
export interface AddVideoToPlaylistOptions {
  /** Token refresh callback for 401 handling */
  onTokenRefresh?: TokenRefreshCallback;
  /** Position in the playlist (optional, defaults to end) */
  position?: number;
}

/**
 * Options for removeVideoFromPlaylist function
 */
export interface RemoveVideoFromPlaylistOptions {
  /** Token refresh callback for 401 handling */
  onTokenRefresh?: TokenRefreshCallback;
}

/**
 * Rate limit configuration for video operations
 * YouTube API has strict rate limits for write operations
 */
export interface RateLimitConfig {
  /** Minimum delay between operations in milliseconds (default: 100ms) */
  minDelayMs: number;
  /** Maximum delay for backoff in milliseconds (default: 5000ms) */
  maxDelayMs: number;
  /** Delay multiplier for rate limit errors (default: 2) */
  backoffMultiplier: number;
}

/**
 * Default rate limit configuration
 * Requirement 7.4: Handle YouTube API rate limits with appropriate delays
 */
export const DEFAULT_RATE_LIMIT_CONFIG: RateLimitConfig = {
  minDelayMs: 100,
  maxDelayMs: 5000,
  backoffMultiplier: 2,
};

/**
 * Tracks rate limit state for adaptive throttling
 */
let currentRateLimitDelay = DEFAULT_RATE_LIMIT_CONFIG.minDelayMs;
let lastOperationTime = 0;

/**
 * Applies rate limiting delay before an operation
 * Requirement 7.4: Handle YouTube API rate limits with appropriate delays
 *
 * @param config - Rate limit configuration
 */
async function applyRateLimitDelay(
  config: RateLimitConfig = DEFAULT_RATE_LIMIT_CONFIG,
): Promise<void> {
  const now = Date.now();
  const timeSinceLastOp = now - lastOperationTime;

  // If enough time has passed, reduce the delay (success case)
  if (timeSinceLastOp > config.maxDelayMs) {
    currentRateLimitDelay = config.minDelayMs;
  }

  // Apply the current delay
  if (currentRateLimitDelay > 0) {
    await sleep(currentRateLimitDelay);
  }

  lastOperationTime = Date.now();
}

/**
 * Increases rate limit delay after a rate limit error
 * Requirement 7.4: Handle YouTube API rate limits with appropriate delays
 *
 * @param config - Rate limit configuration
 */
function increaseRateLimitDelay(
  config: RateLimitConfig = DEFAULT_RATE_LIMIT_CONFIG,
): void {
  currentRateLimitDelay = Math.min(
    currentRateLimitDelay * config.backoffMultiplier,
    config.maxDelayMs,
  );
}

/**
 * Resets rate limit delay to minimum (after successful operations)
 *
 * @param config - Rate limit configuration
 */
function resetRateLimitDelay(
  config: RateLimitConfig = DEFAULT_RATE_LIMIT_CONFIG,
): void {
  currentRateLimitDelay = config.minDelayMs;
}

/**
 * Creates a new YouTube playlist
 * Requirement 7.1: Create new YouTube playlists for each category
 *
 * @param accessToken - OAuth access token
 * @param title - Playlist title
 * @param options - Creation options
 * @returns Created playlist object
 * @throws AppError on API errors
 */
export async function createPlaylist(
  accessToken: string,
  title: string,
  options: CreatePlaylistOptions = {},
): Promise<Playlist> {
  const {
    onTokenRefresh,
    description = '',
    privacyStatus = 'private',
  } = options;

  // Validate title
  if (!title || title.trim().length === 0) {
    throw {
      code: ErrorCodes.NETWORK_ERROR,
      message: 'Playlist title is required',
      userMessage: 'Please provide a title for the playlist.',
      retryable: false,
    } as AppError;
  }

  // Apply rate limiting
  await applyRateLimitDelay();

  try {
    const response = await youtubeApiRequest<YouTubePlaylistInsertResponse>(
      '/playlists',
      accessToken,
      {
        method: 'POST',
        params: {
          part: 'snippet,status',
        },
        body: {
          snippet: {
            title: title.trim(),
            description: description.trim(),
          },
          status: {
            privacyStatus,
          },
        },
        onTokenRefresh,
      },
    );

    // Reset rate limit delay on success
    resetRateLimitDelay();

    // Normalize the response to our Playlist type
    const data = response.data;

    return {
      id: data.id || '',
      title: data.snippet?.title?.trim() || title.trim(),
      description: data.snippet?.description || description,
      thumbnailUrl: getBestThumbnailUrl(data.snippet?.thumbnails),
      videoCount: 0, // New playlist has no videos
      updatedAt: data.snippet?.publishedAt || new Date().toISOString(),
      isWatchLater: false, // User-created playlists are never Watch Later
    };
  } catch (error) {
    // Check if it's a rate limit error and increase delay
    if (isAppError(error) && error.code === ErrorCodes.YOUTUBE_RATE_LIMIT) {
      increaseRateLimitDelay();
    }
    throw error;
  }
}

/**
 * Adds a video to a playlist
 * Requirements: 7.3, 7.4
 * - Add videos to their respective playlists via YouTube API
 * - Handle YouTube API rate limits with appropriate delays
 *
 * @param accessToken - OAuth access token
 * @param playlistId - ID of the playlist to add the video to
 * @param videoId - ID of the video to add
 * @param options - Add options
 * @returns The playlist item ID of the added video
 * @throws AppError on API errors
 */
export async function addVideoToPlaylist(
  accessToken: string,
  playlistId: string,
  videoId: string,
  options: AddVideoToPlaylistOptions = {},
): Promise<string> {
  const { onTokenRefresh, position } = options;

  // Validate inputs
  if (!playlistId || playlistId.trim().length === 0) {
    throw {
      code: ErrorCodes.NETWORK_ERROR,
      message: 'Playlist ID is required',
      userMessage: 'Please provide a valid playlist ID.',
      retryable: false,
    } as AppError;
  }

  if (!videoId || videoId.trim().length === 0) {
    throw {
      code: ErrorCodes.NETWORK_ERROR,
      message: 'Video ID is required',
      userMessage: 'Please provide a valid video ID.',
      retryable: false,
    } as AppError;
  }

  // Apply rate limiting
  await applyRateLimitDelay();

  try {
    // Build the request body
    const body: {
      snippet: {
        playlistId: string;
        resourceId: {
          kind: string;
          videoId: string;
        };
        position?: number;
      };
    } = {
      snippet: {
        playlistId: playlistId.trim(),
        resourceId: {
          kind: 'youtube#video',
          videoId: videoId.trim(),
        },
      },
    };

    // Add position if specified
    if (position !== undefined && position >= 0) {
      body.snippet.position = position;
    }

    const response = await youtubeApiRequest<YouTubePlaylistItemInsertResponse>(
      '/playlistItems',
      accessToken,
      {
        method: 'POST',
        params: {
          part: 'snippet',
        },
        body,
        onTokenRefresh,
      },
    );

    // Reset rate limit delay on success
    resetRateLimitDelay();

    // Return the playlist item ID (needed for removal)
    return response.data.id || '';
  } catch (error) {
    // Check if it's a rate limit error and increase delay
    if (isAppError(error) && error.code === ErrorCodes.YOUTUBE_RATE_LIMIT) {
      increaseRateLimitDelay();
    }
    throw error;
  }
}

/**
 * Removes a video from a playlist
 * Requirement 7.7: Optionally remove videos from the original source playlist
 *
 * @param accessToken - OAuth access token
 * @param playlistItemId - The playlist item ID (not the video ID)
 * @param options - Remove options
 * @throws AppError on API errors
 */
export async function removeVideoFromPlaylist(
  accessToken: string,
  playlistItemId: string,
  options: RemoveVideoFromPlaylistOptions = {},
): Promise<void> {
  const { onTokenRefresh } = options;

  // Validate input
  if (!playlistItemId || playlistItemId.trim().length === 0) {
    throw {
      code: ErrorCodes.NETWORK_ERROR,
      message: 'Playlist item ID is required',
      userMessage: 'Please provide a valid playlist item ID.',
      retryable: false,
    } as AppError;
  }

  // Apply rate limiting
  await applyRateLimitDelay();

  try {
    // YouTube API DELETE request for playlist items
    // Note: This endpoint returns 204 No Content on success
    await youtubeApiRequest<void>('/playlistItems', accessToken, {
      method: 'DELETE',
      params: {
        id: playlistItemId.trim(),
      },
      onTokenRefresh,
    });

    // Reset rate limit delay on success
    resetRateLimitDelay();
  } catch (error) {
    // Check if it's a rate limit error and increase delay
    if (isAppError(error) && error.code === ErrorCodes.YOUTUBE_RATE_LIMIT) {
      increaseRateLimitDelay();
    }
    throw error;
  }
}

/**
 * Batch adds multiple videos to a playlist with rate limit handling
 * Convenience function for adding multiple videos with progress tracking
 * Requirements: 7.3, 7.4
 *
 * @param accessToken - OAuth access token
 * @param playlistId - ID of the playlist to add videos to
 * @param videoIds - Array of video IDs to add
 * @param options - Options including progress callback
 * @returns Array of results with video ID and success/error status
 */
export async function addVideosToPlaylist(
  accessToken: string,
  playlistId: string,
  videoIds: string[],
  options: {
    onTokenRefresh?: TokenRefreshCallback;
    onProgress?: (current: number, total: number) => void;
  } = {},
): Promise<
  Array<{ videoId: string; playlistItemId?: string; error?: AppError }>
> {
  const { onTokenRefresh, onProgress } = options;
  const results: Array<{
    videoId: string;
    playlistItemId?: string;
    error?: AppError;
  }> = [];

  for (let i = 0; i < videoIds.length; i++) {
    const videoId = videoIds[i];

    try {
      const playlistItemId = await addVideoToPlaylist(
        accessToken,
        playlistId,
        videoId,
        { onTokenRefresh },
      );

      results.push({ videoId, playlistItemId });
    } catch (error) {
      // Continue with remaining videos even if one fails
      // Requirement 8.6: Continue with remaining items and report failed items
      results.push({
        videoId,
        error: isAppError(error)
          ? error
          : {
              code: ErrorCodes.NETWORK_ERROR,
              message: error instanceof Error ? error.message : 'Unknown error',
              userMessage: 'Failed to add video to playlist.',
              retryable: true,
            },
      });
    }

    // Report progress
    if (onProgress) {
      onProgress(i + 1, videoIds.length);
    }
  }

  return results;
}

/**
 * Batch removes multiple videos from a playlist with rate limit handling
 * Convenience function for removing multiple videos with progress tracking
 * Requirement 7.7: Remove videos from the original source playlist
 *
 * @param accessToken - OAuth access token
 * @param playlistItemIds - Array of playlist item IDs to remove
 * @param options - Options including progress callback
 * @returns Array of results with playlist item ID and success/error status
 */
export async function removeVideosFromPlaylist(
  accessToken: string,
  playlistItemIds: string[],
  options: {
    onTokenRefresh?: TokenRefreshCallback;
    onProgress?: (current: number, total: number) => void;
  } = {},
): Promise<
  Array<{ playlistItemId: string; success: boolean; error?: AppError }>
> {
  const { onTokenRefresh, onProgress } = options;
  const results: Array<{
    playlistItemId: string;
    success: boolean;
    error?: AppError;
  }> = [];

  for (let i = 0; i < playlistItemIds.length; i++) {
    const playlistItemId = playlistItemIds[i];

    try {
      await removeVideoFromPlaylist(accessToken, playlistItemId, {
        onTokenRefresh,
      });
      results.push({ playlistItemId, success: true });
    } catch (error) {
      // Continue with remaining videos even if one fails
      // Requirement 8.6: Continue with remaining items and report failed items
      results.push({
        playlistItemId,
        success: false,
        error: isAppError(error)
          ? error
          : {
              code: ErrorCodes.NETWORK_ERROR,
              message: error instanceof Error ? error.message : 'Unknown error',
              userMessage: 'Failed to remove video from playlist.',
              retryable: true,
            },
      });
    }

    // Report progress
    if (onProgress) {
      onProgress(i + 1, playlistItemIds.length);
    }
  }

  return results;
}
