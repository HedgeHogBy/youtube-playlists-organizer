// LLM Service Types
// Requirements: 5.1, 5.2, 5.3, 5.6, 5.7

import type { VideoMetadata, CategorySuggestion, FailedVideo } from '../types';

/**
 * Configuration for LLM categorization
 */
export interface LLMCategorizationConfig {
  /** Maximum number of categories to generate (default: 10) */
  maxCategories?: number;
  /** Temperature for LLM response (0-1, lower = more deterministic) */
  temperature?: number;
  /** Maximum tokens for response */
  maxTokens?: number;
}

/**
 * Raw category from LLM response before validation
 */
export interface RawCategory {
  name: string;
  videoIds: string[];
  confidence?: number;
}

/**
 * Result of LLM categorization
 * Requirements: 5.6 - Mark failed videos for manual review and continue processing
 */
export interface CategorizationResult {
  categories: CategorySuggestion[];
  /** Video IDs that failed to be categorized (simple list for backward compatibility) */
  failedVideoIds: string[];
  /** Detailed information about failed videos for manual review */
  failedVideos: FailedVideo[];
  /** Raw response from LLM for debugging */
  rawResponse?: string;
}

/**
 * Per-call invocation details supplied by the tier resolver.
 * Providers never read credentials from the environment themselves.
 */
export interface LLMInvocation {
  /** Server-managed credential for the provider (never serialized) */
  apiKey: string;
  /** Vendor API model identifier resolved from the tier catalog */
  model: string;
}

/**
 * Error raised by providers when the vendor call fails.
 * `kind` lets the API layer map failures to user-safe error codes.
 */
export type LLMProviderErrorKind =
  | 'auth'
  | 'rate_limit'
  | 'unavailable'
  | 'unknown';

export class LLMProviderError extends Error {
  constructor(
    message: string,
    public readonly kind: LLMProviderErrorKind,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'LLMProviderError';
  }
}

/**
 * Error thrown when a requested categorization tier has no configured provider credentials.
 */
export class TierUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TierUnavailableError';
  }
}

/** Maps an HTTP status from a vendor to an error kind */
export function providerErrorKindFromStatus(
  status: number,
): LLMProviderErrorKind {
  if (status === 401 || status === 403) return 'auth';
  if (status === 429) return 'rate_limit';
  if (status >= 500) return 'unavailable';
  return 'unknown';
}

/**
 * LLM Provider interface - Strategy pattern
 * All LLM providers must implement this interface
 */
export interface LLMProvider {
  /** Provider identifier */
  readonly providerId: string;

  /** Provider display name */
  readonly providerName: string;

  /**
   * Categorize videos using the LLM
   * @param videos - Array of video metadata to categorize
   * @param invocation - Credential and vendor model id resolved from the tier
   * @param config - Optional configuration
   * @returns Categorization result with categories and any failures
   */
  categorizeVideos(
    videos: VideoMetadata[],
    invocation: LLMInvocation,
    config?: LLMCategorizationConfig,
  ): Promise<CategorizationResult>;
}

/**
 * Default configuration values
 */
export const DEFAULT_LLM_CONFIG: Required<LLMCategorizationConfig> = {
  maxCategories: 10,
  temperature: 0.3,
  maxTokens: 4096,
};

/**
 * Maximum categories per batch (Requirements: 5.7)
 */
export const MAX_CATEGORIES_PER_BATCH = 10;
