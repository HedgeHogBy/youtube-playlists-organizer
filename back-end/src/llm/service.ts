// LLM Categorization Service
// Requirements: 5.1, 5.2, 5.3, 5.7

import type { VideoMetadata, CategorySuggestion, Playlist } from '../types';
import type {
  LLMProvider,
  LLMCategorizationConfig,
  CategorizationResult,
} from './types';
import { MAX_CATEGORIES_PER_BATCH } from './types';
import {
  openaiProvider,
  googleProvider,
  anthropicProvider,
  groqProvider,
} from './providers';

/**
 * Registry of all available LLM providers
 * Uses Strategy pattern - each provider implements the same interface
 */
const providerRegistry: LLMProvider[] = [
  openaiProvider,
  googleProvider,
  anthropicProvider,
  groqProvider,
];

/**
 * Gets a provider by its ID
 */
export function getProviderById(providerId: string): LLMProvider | null {
  return providerRegistry.find((p) => p.providerId === providerId) || null;
}

/**
 * Gets all available providers
 */
export function getAllProviders(): LLMProvider[] {
  return [...providerRegistry];
}

/**
 * Detects the appropriate provider for an API key
 * Returns null if no provider matches the key format
 */
export function detectProviderForApiKey(apiKey: string): LLMProvider | null {
  for (const provider of providerRegistry) {
    if (provider.supportsApiKey(apiKey)) {
      return provider;
    }
  }
  return null;
}

/**
 * Options for the categorization service
 */
export interface CategorizeVideosOptions {
  /** API key for the LLM provider */
  apiKey: string;
  /** Optional provider ID (auto-detected from API key if not provided) */
  providerId?: string;
  /** Optional configuration overrides */
  config?: LLMCategorizationConfig;
  /** Existing playlists for matching category names */
  existingPlaylists?: Playlist[];
}

/**
 * Main categorization service function
 * Requirements: 5.1 - Analyze video titles, descriptions, tags, and available captions
 * Requirements: 5.2 - Incorporate chapter titles to understand content structure
 * Requirements: 5.3 - Suggest category names based on identified topics
 * Requirements: 5.7 - Limit suggestions to maximum of 10 categories per batch
 *
 * @param videos - Array of video metadata to categorize
 * @param options - Categorization options including API key
 * @returns Categorization result with categories and any failures
 */
export async function categorizeVideos(
  videos: VideoMetadata[],
  options: CategorizeVideosOptions,
): Promise<CategorizationResult> {
  const { apiKey, providerId, config, existingPlaylists } = options;

  // Get provider
  let provider: LLMProvider | null = null;

  if (providerId) {
    provider = getProviderById(providerId);
    if (!provider) {
      throw new Error(`Unknown provider: ${providerId}`);
    }
  } else {
    provider = detectProviderForApiKey(apiKey);
    if (!provider) {
      throw new Error(
        'Could not detect LLM provider from API key. ' +
          'Supported formats: OpenAI (sk-...), Google (AIza...), Anthropic (sk-ant-...), Groq (gsk_...)',
      );
    }
  }

  // Validate API key format
  if (!provider.supportsApiKey(apiKey)) {
    throw new Error(
      `API key format does not match ${provider.providerName} expected format`,
    );
  }

  // Handle empty videos
  if (videos.length === 0) {
    return {
      categories: [],
      failedVideoIds: [],
      failedVideos: [],
    };
  }

  // Ensure max categories is enforced in config
  const mergedConfig: LLMCategorizationConfig = {
    ...config,
    maxCategories: Math.min(
      config?.maxCategories ?? MAX_CATEGORIES_PER_BATCH,
      MAX_CATEGORIES_PER_BATCH,
    ),
  };

  // Call provider
  const result = await provider.categorizeVideos(videos, apiKey, mergedConfig);

  // Post-process: match categories to existing playlists
  if (existingPlaylists && existingPlaylists.length > 0) {
    result.categories = matchCategoriesToPlaylists(
      result.categories,
      existingPlaylists,
    );
  }

  // Enforce category limit (Requirements: 5.7)
  if (result.categories.length > MAX_CATEGORIES_PER_BATCH) {
    result.categories = result.categories.slice(0, MAX_CATEGORIES_PER_BATCH);
  }

  return result;
}

/**
 * Matches category names to existing playlists (case-insensitive)
 * Requirements: 5.4 - Check existing YouTube playlists and map matching categories
 *
 * For any suggested category name that matches an existing user playlist name
 * (case-insensitive), the CategorySuggestion will include the matchingPlaylistId reference.
 *
 * @param categories - Array of category suggestions to match
 * @param existingPlaylists - Array of existing user playlists
 * @returns Categories with matchingPlaylistId populated where matches are found
 */
export function matchCategoriesToPlaylists(
  categories: CategorySuggestion[],
  existingPlaylists: Playlist[],
): CategorySuggestion[] {
  return categories.map((category) => {
    const matchingPlaylist = findMatchingPlaylist(
      category.name,
      existingPlaylists,
    );

    if (matchingPlaylist && !category.matchingPlaylistId) {
      return {
        ...category,
        matchingPlaylistId: matchingPlaylist.id,
      };
    }

    return category;
  });
}

/**
 * Finds a playlist that matches the given category name (case-insensitive)
 * Requirements: 5.4 - Check existing YouTube playlists and map matching categories
 *
 * @param categoryName - The category name to match
 * @param playlists - Array of existing playlists to search
 * @returns The matching playlist or null if no match found
 */
export function findMatchingPlaylist(
  categoryName: string,
  playlists: Playlist[],
): Playlist | null {
  const normalizedName = categoryName.toLowerCase().trim();
  return (
    playlists.find((p) => p.title.toLowerCase().trim() === normalizedName) ||
    null
  );
}

/**
 * Validates that categorization result meets requirements
 */
export function validateCategorizationResult(result: CategorizationResult): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Check category count limit (Requirements: 5.7)
  if (result.categories.length > MAX_CATEGORIES_PER_BATCH) {
    errors.push(
      `Too many categories: ${result.categories.length} (max: ${MAX_CATEGORIES_PER_BATCH})`,
    );
  }

  // Check for empty categories
  const emptyCategories = result.categories.filter(
    (c) => c.videoIds.length === 0,
  );
  if (emptyCategories.length > 0) {
    errors.push(`Found ${emptyCategories.length} empty categories`);
  }

  // Check for duplicate video assignments
  const allVideoIds = result.categories.flatMap((c) => c.videoIds);
  const seen = new Set<string>();
  const duplicates: string[] = [];

  for (const id of allVideoIds) {
    if (seen.has(id)) {
      duplicates.push(id);
    }
    seen.add(id);
  }

  if (duplicates.length > 0) {
    const uniqueDuplicates = Array.from(new Set(duplicates));
    errors.push(
      `Found duplicate video assignments: ${uniqueDuplicates.join(', ')}`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// Re-export types and constants
export { MAX_CATEGORIES_PER_BATCH } from './types';
export type {
  LLMProvider,
  LLMCategorizationConfig,
  CategorizationResult,
  RawCategory,
} from './types';
