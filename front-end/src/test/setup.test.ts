/**
 * Test framework setup verification
 *
 * This test file verifies that:
 * 1. Vitest is properly configured with TypeScript
 * 2. fast-check is working for property-based testing
 * 3. Custom arbitraries generate valid domain objects
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  videoIdArbitrary,
  videoMetadataArbitrary,
  playlistArbitrary,
  categorySuggestionArbitrary,
  playlistSnapshotArbitrary,
  analysisCacheArbitrary,
  executionStateArbitrary,
  openAiApiKeyArbitrary,
  defaultPropertyConfig,
} from './index';

describe('Testing Framework Setup', () => {
  it('should run basic Vitest tests', () => {
    expect(1 + 1).toBe(2);
  });

  it('should support TypeScript types', () => {
    const value: string = 'test';
    expect(typeof value).toBe('string');
  });
});

describe('fast-check Integration', () => {
  it('should run basic property tests', () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer(), (a, b) => {
        return a + b === b + a; // Commutativity
      }),
      defaultPropertyConfig,
    );
  });

  it('should support string properties', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        return s.length >= 0;
      }),
      defaultPropertyConfig,
    );
  });
});

describe('Custom Arbitraries', () => {
  it('should generate valid video IDs', () => {
    fc.assert(
      fc.property(videoIdArbitrary, (videoId) => {
        // YouTube video IDs are 11 characters
        return videoId.length === 11 && /^[a-zA-Z0-9_-]+$/.test(videoId);
      }),
      defaultPropertyConfig,
    );
  });

  it('should generate valid VideoMetadata objects', () => {
    fc.assert(
      fc.property(videoMetadataArbitrary, (metadata) => {
        return (
          typeof metadata.videoId === 'string' &&
          typeof metadata.title === 'string' &&
          metadata.title.trim().length > 0 &&
          Array.isArray(metadata.tags) &&
          typeof metadata.channelName === 'string'
        );
      }),
      defaultPropertyConfig,
    );
  });

  it('should generate valid Playlist objects', () => {
    fc.assert(
      fc.property(playlistArbitrary, (playlist) => {
        return (
          typeof playlist.id === 'string' &&
          typeof playlist.title === 'string' &&
          playlist.title.trim().length > 0 &&
          typeof playlist.videoCount === 'number' &&
          playlist.videoCount >= 0 &&
          typeof playlist.isWatchLater === 'boolean'
        );
      }),
      defaultPropertyConfig,
    );
  });

  it('should generate valid CategorySuggestion objects', () => {
    fc.assert(
      fc.property(categorySuggestionArbitrary, (category) => {
        return (
          typeof category.id === 'string' &&
          typeof category.name === 'string' &&
          Array.isArray(category.videoIds) &&
          category.videoIds.length >= 1 &&
          typeof category.confidence === 'number' &&
          category.confidence >= 0 &&
          category.confidence <= 1
        );
      }),
      defaultPropertyConfig,
    );
  });

  it('should generate valid PlaylistSnapshot objects', () => {
    fc.assert(
      fc.property(playlistSnapshotArbitrary, (snapshot) => {
        return (
          typeof snapshot.playlistId === 'string' &&
          typeof snapshot.playlistTitle === 'string' &&
          typeof snapshot.createdAt === 'string' &&
          Array.isArray(snapshot.videos) &&
          typeof snapshot.contentHash === 'string' &&
          snapshot.contentHash.length === 64
        );
      }),
      defaultPropertyConfig,
    );
  });

  it('should generate valid AnalysisCache objects', () => {
    fc.assert(
      fc.property(analysisCacheArbitrary, (cache) => {
        return (
          typeof cache.playlistId === 'string' &&
          typeof cache.contentHash === 'string' &&
          cache.contentHash.length === 64 &&
          Array.isArray(cache.categories) &&
          cache.categories.length <= 10 &&
          typeof cache.cachedAt === 'string' &&
          typeof cache.expiresAt === 'string'
        );
      }),
      defaultPropertyConfig,
    );
  });

  it('should generate valid ExecutionState objects', () => {
    fc.assert(
      fc.property(executionStateArbitrary, (state) => {
        return (
          typeof state.executionId === 'string' &&
          ['in_progress', 'paused', 'completed', 'failed'].includes(
            state.status,
          ) &&
          Array.isArray(state.completedOperations) &&
          Array.isArray(state.pendingOperations) &&
          typeof state.lastSuccessfulIndex === 'number' &&
          state.lastSuccessfulIndex >= 0
        );
      }),
      defaultPropertyConfig,
    );
  });

  it('should generate valid OpenAI API keys', () => {
    fc.assert(
      fc.property(openAiApiKeyArbitrary, (apiKey) => {
        return apiKey.startsWith('sk-') && apiKey.length >= 48;
      }),
      defaultPropertyConfig,
    );
  });
});
