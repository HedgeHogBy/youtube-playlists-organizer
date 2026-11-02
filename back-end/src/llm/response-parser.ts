// LLM Response Parser and Validator
// Requirements: 5.3, 5.6, 5.7

import type { CategorySuggestion, VideoMetadata, FailedVideo } from '../types';
import type { RawCategory, CategorizationResult } from './types';
import { MAX_CATEGORIES_PER_BATCH } from './types';

/**
 * Error thrown when LLM response parsing fails
 */
export class LLMResponseParseError extends Error {
  public readonly rawResponse: string;

  constructor(message: string, rawResponse: string, cause?: Error) {
    super(message, cause ? { cause } : undefined);
    this.name = 'LLMResponseParseError';
    this.rawResponse = rawResponse;
  }
}

/**
 * Extracts JSON from LLM response that may contain markdown code blocks
 */
export function extractJsonFromResponse(response: string): string {
  // Try to extract JSON from markdown code block
  const jsonBlockMatch = response.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonBlockMatch) {
    return jsonBlockMatch[1].trim();
  }

  // Try to find JSON object directly
  const jsonMatch = response.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    return jsonMatch[0];
  }

  // Return as-is if no patterns match
  return response.trim();
}

/**
 * Parses raw LLM response into RawCategory array
 */
export function parseRawCategories(response: string): RawCategory[] {
  const jsonStr = extractJsonFromResponse(response);

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (error) {
    throw new LLMResponseParseError(
      'Failed to parse LLM response as JSON',
      response,
      error instanceof Error ? error : undefined,
    );
  }

  // Handle different response structures
  let categories: unknown[];

  if (Array.isArray(parsed)) {
    categories = parsed;
  } else if (typeof parsed === 'object' && parsed !== null) {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.categories)) {
      categories = obj.categories;
    } else {
      throw new LLMResponseParseError(
        'LLM response does not contain a categories array',
        response,
      );
    }
  } else {
    throw new LLMResponseParseError(
      'LLM response is not a valid object or array',
      response,
    );
  }

  // Validate and transform each category
  return categories.map((cat, index) => {
    if (typeof cat !== 'object' || cat === null) {
      throw new LLMResponseParseError(
        `Category at index ${index} is not an object`,
        response,
      );
    }

    const catObj = cat as Record<string, unknown>;

    // Validate name
    if (typeof catObj.name !== 'string' || !catObj.name.trim()) {
      throw new LLMResponseParseError(
        `Category at index ${index} has invalid or missing name`,
        response,
      );
    }

    // Validate videoIds
    if (!Array.isArray(catObj.videoIds)) {
      throw new LLMResponseParseError(
        `Category at index ${index} has invalid or missing videoIds array`,
        response,
      );
    }

    const videoIds = catObj.videoIds.filter(
      (id): id is string => typeof id === 'string' && id.trim().length > 0,
    );

    // Parse confidence (optional, default to 0.8)
    let confidence = 0.8;
    if (typeof catObj.confidence === 'number') {
      confidence = Math.max(0, Math.min(1, catObj.confidence));
    }

    return {
      name: catObj.name.trim(),
      videoIds,
      confidence,
    };
  });
}

/**
 * Generates a unique ID for a category
 */
function generateCategoryId(): string {
  return `cat-${Date.now()}-${crypto.randomUUID()}`;
}

/**
 * Validates and transforms raw categories into CategorySuggestion[]
 * Requirements: 5.3 - Suggest category names based on identified topics
 * Requirements: 5.6 - Mark failed videos for manual review
 * Requirements: 5.7 - Limit suggestions to maximum of 10 categories per batch
 */
export function validateAndTransformCategories(
  rawCategories: RawCategory[],
  inputVideos: VideoMetadata[],
  existingPlaylists?: Array<{ id: string; title: string }>,
): {
  categories: CategorySuggestion[];
  failedVideoIds: string[];
  failedVideos: FailedVideo[];
} {
  // Get all input video IDs and create a map for quick lookup
  const inputVideoMap = new Map(inputVideos.map((v) => [v.videoId, v]));
  const inputVideoIds = new Set(inputVideos.map((v) => v.videoId));
  const assignedVideoIds = new Set<string>();
  const categories: CategorySuggestion[] = [];

  // Limit to MAX_CATEGORIES_PER_BATCH (Requirements: 5.7)
  const limitedCategories = rawCategories.slice(0, MAX_CATEGORIES_PER_BATCH);

  for (const raw of limitedCategories) {
    // Filter to only valid video IDs from input
    const validVideoIds = raw.videoIds.filter((id) => {
      if (!inputVideoIds.has(id)) {
        return false;
      }
      if (assignedVideoIds.has(id)) {
        // Video already assigned to another category
        return false;
      }
      return true;
    });

    // Skip empty categories
    if (validVideoIds.length === 0) {
      continue;
    }

    // Mark videos as assigned
    validVideoIds.forEach((id) => assignedVideoIds.add(id));

    // Check for matching existing playlist
    let matchingPlaylistId: string | undefined;
    if (existingPlaylists) {
      const normalizedName = raw.name.toLowerCase().trim();
      const match = existingPlaylists.find(
        (p) => p.title.toLowerCase().trim() === normalizedName,
      );
      if (match) {
        matchingPlaylistId = match.id;
      }
    }

    categories.push({
      id: generateCategoryId(),
      name: raw.name,
      videoIds: validVideoIds,
      matchingPlaylistId,
      confidence: raw.confidence ?? 0.8,
    });
  }

  // Find videos that weren't assigned to any category
  // Requirements: 5.6 - Mark failed videos for manual review
  const failedVideoIds = Array.from(inputVideoIds).filter(
    (id) => !assignedVideoIds.has(id),
  );

  // Create detailed failure information for manual review
  const failedVideos: FailedVideo[] = failedVideoIds.map((videoId) => {
    const video = inputVideoMap.get(videoId);
    return {
      videoId,
      title: video?.title ?? 'Unknown Video',
      reason: 'Video was not assigned to any category by the LLM analysis',
      retryable: true,
      failedAt: new Date().toISOString(),
    };
  });

  return { categories, failedVideoIds, failedVideos };
}

/**
 * Main function to parse and validate LLM response
 * Returns a complete CategorizationResult
 * Requirements: 5.6 - Mark failed videos for manual review
 */
export function parseLLMResponse(
  response: string,
  inputVideos: VideoMetadata[],
  existingPlaylists?: Array<{ id: string; title: string }>,
): CategorizationResult {
  const rawCategories = parseRawCategories(response);
  const { categories, failedVideoIds, failedVideos } =
    validateAndTransformCategories(
      rawCategories,
      inputVideos,
      existingPlaylists,
    );

  return {
    categories,
    failedVideoIds,
    failedVideos,
    rawResponse: response,
  };
}

/**
 * Validates that a CategorizationResult meets requirements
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
    errors.push(
      `Found ${emptyCategories.length} empty categories: ${emptyCategories.map((c) => c.name).join(', ')}`,
    );
  }

  // Check for duplicate video assignments
  const allVideoIds = result.categories.flatMap((c) => c.videoIds);
  const duplicates = allVideoIds.filter(
    (id, index) => allVideoIds.indexOf(id) !== index,
  );
  if (duplicates.length > 0) {
    errors.push(
      `Found duplicate video assignments: ${[...new Set(duplicates)].join(', ')}`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
