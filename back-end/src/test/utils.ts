/**
 * Test utilities and helpers for property-based testing
 *
 * This module provides common test utilities, assertion helpers,
 * and configuration for property-based tests.
 */

import type * as fc from 'fast-check';

// ============================================
// Property Test Configuration
// ============================================

/**
 * Default configuration for property-based tests
 * Runs 100 iterations as specified in the design document
 */
export const defaultPropertyConfig: fc.Parameters<unknown> = {
  numRuns: 100,
  verbose: false,
  endOnFailure: true,
};

/**
 * Extended configuration for more thorough testing
 * Use for critical properties that need more coverage
 */
export const extendedPropertyConfig: fc.Parameters<unknown> = {
  numRuns: 500,
  verbose: false,
  endOnFailure: true,
};

/**
 * Quick configuration for development/debugging
 * Use during development to speed up test runs
 */
export const quickPropertyConfig: fc.Parameters<unknown> = {
  numRuns: 20,
  verbose: true,
  endOnFailure: true,
};

/**
 * Reduced configuration for CPU-intensive tests (e.g., encryption with scrypt)
 * Uses fewer runs since crypto operations are deterministic and don't need
 * as many iterations to verify correctness
 */
export const encryptionPropertyConfig: fc.Parameters<unknown> = {
  numRuns: 25,
  verbose: false,
  endOnFailure: true,
};

// ============================================
// Assertion Helpers
// ============================================

/**
 * Asserts that a value is defined (not null or undefined)
 */
export function assertDefined<T>(
  value: T | null | undefined,
  message?: string,
): asserts value is T {
  if (value === null || value === undefined) {
    throw new Error(message ?? 'Expected value to be defined');
  }
}

/**
 * Asserts that two arrays contain the same elements (order-independent)
 */
export function assertSameElements<T>(
  actual: T[],
  expected: T[],
  compareFn?: (a: T, b: T) => boolean,
): boolean {
  if (actual.length !== expected.length) return false;

  const compare = compareFn ?? ((a, b) => a === b);
  const remaining = [...expected];

  for (const item of actual) {
    const index = remaining.findIndex((e) => compare(item, e));
    if (index === -1) return false;
    remaining.splice(index, 1);
  }

  return remaining.length === 0;
}

/**
 * Deep equality check for objects
 */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (typeof a !== typeof b) return false;

  if (typeof a === 'object' && typeof b === 'object') {
    const aObj = a as Record<string, unknown>;
    const bObj = b as Record<string, unknown>;

    const aKeys = Object.keys(aObj);
    const bKeys = Object.keys(bObj);

    if (aKeys.length !== bKeys.length) return false;

    return aKeys.every((key) => deepEqual(aObj[key], bObj[key]));
  }

  return false;
}

// ============================================
// Test Data Factories
// ============================================

import type {
  VideoMetadata,
  Playlist,
  CategorySuggestion,
  PlaylistSnapshot,
  AnalysisCache,
  ExecutionState,
} from '../types';
import type { TokenPair } from '../auth/auth.types';

/**
 * Creates a minimal valid VideoMetadata object
 */
export function createVideoMetadata(
  overrides: Partial<VideoMetadata> = {},
): VideoMetadata {
  return {
    videoId: 'dQw4w9WgXcQ',
    title: 'Test Video',
    description: 'A test video description',
    tags: ['test', 'video'],
    channelName: 'Test Channel',
    channelCategory: 'Entertainment',
    ...overrides,
  };
}

/**
 * Creates a minimal valid Playlist object
 */
export function createPlaylist(overrides: Partial<Playlist> = {}): Playlist {
  return {
    id: 'PLtest123456789',
    title: 'Test Playlist',
    description: 'A test playlist',
    thumbnailUrl: 'https://example.com/thumb.jpg',
    videoCount: 10,
    updatedAt: new Date().toISOString(),
    isWatchLater: false,
    ...overrides,
  };
}

/**
 * Creates a minimal valid CategorySuggestion object
 */
export function createCategorySuggestion(
  overrides: Partial<CategorySuggestion> = {},
): CategorySuggestion {
  return {
    id: 'cat-123',
    name: 'Test Category',
    videoIds: ['dQw4w9WgXcQ'],
    confidence: 0.9,
    ...overrides,
  };
}

/**
 * Creates a minimal valid PlaylistSnapshot object
 */
export function createPlaylistSnapshot(
  overrides: Partial<PlaylistSnapshot> = {},
): PlaylistSnapshot {
  return {
    playlistId: 'PLtest123456789',
    playlistTitle: 'Test Playlist',
    createdAt: new Date().toISOString(),
    videos: [],
    contentHash: 'a'.repeat(64),
    ...overrides,
  };
}

/**
 * Creates a minimal valid AnalysisCache object
 */
export function createAnalysisCache(
  overrides: Partial<AnalysisCache> = {},
): AnalysisCache {
  const now = new Date();
  const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  return {
    playlistId: 'PLtest123456789',
    contentHash: 'a'.repeat(64),
    categories: [],
    cachedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    ...overrides,
  };
}

/**
 * Creates a minimal valid ExecutionState object
 */
export function createExecutionState(
  overrides: Partial<ExecutionState> = {},
): ExecutionState {
  return {
    executionId: 'exec-123',
    status: 'in_progress',
    completedOperations: [],
    pendingOperations: [],
    lastSuccessfulIndex: 0,
    ...overrides,
  };
}

// ============================================
// Validation Helpers
// ============================================

/**
 * Validates that a string is a valid ISO 8601 date
 */
export function isValidIsoDate(str: string): boolean {
  const date = new Date(str);
  return !isNaN(date.getTime()) && date.toISOString() === str;
}

/**
 * Validates that a string looks like a YouTube video ID
 */
export function isValidVideoId(str: string): boolean {
  return /^[a-zA-Z0-9_-]{11}$/.test(str);
}

/**
 * Validates that a string looks like an OpenAI API key
 */
export function isValidOpenAiApiKey(str: string): boolean {
  return str.startsWith('sk-') && str.length >= 48;
}

/**
 * Validates that a hash is a valid SHA-256 hex string
 */
export function isValidContentHash(str: string): boolean {
  return /^[a-f0-9]{64}$/i.test(str);
}

// ============================================
// Token Factories
// ============================================

/**
 * Creates a minimal valid TokenPair object
 */
export function createTokenPair(overrides: Partial<TokenPair> = {}): TokenPair {
  return {
    accessToken: 'ya29.test-access-token-for-testing-purposes',
    refreshToken: '1//test-refresh-token-for-testing',
    expiresAt: Date.now() + 3600000, // 1 hour from now
    ...overrides,
  };
}

/**
 * Creates an expired TokenPair object
 */
export function createExpiredTokenPair(
  overrides: Partial<TokenPair> = {},
): TokenPair {
  return {
    accessToken: 'ya29.expired-access-token',
    refreshToken: '1//expired-refresh-token',
    expiresAt: Date.now() - 3600000, // 1 hour ago
    ...overrides,
  };
}

/**
 * Test encryption secret (32+ characters)
 */
export const TEST_ENCRYPTION_SECRET =
  'test-secret-key-that-is-at-least-32-characters-long';
