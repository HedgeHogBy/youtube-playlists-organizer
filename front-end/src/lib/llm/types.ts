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
   * @param apiKey - API key for the provider
   * @param config - Optional configuration
   * @returns Categorization result with categories and any failures
   */
  categorizeVideos(
    videos: VideoMetadata[],
    apiKey: string,
    config?: LLMCategorizationConfig
  ): Promise<CategorizationResult>;
  
  /**
   * Check if this provider supports the given API key format
   * @param apiKey - API key to check
   * @returns true if the key format matches this provider
   */
  supportsApiKey(apiKey: string): boolean;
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
