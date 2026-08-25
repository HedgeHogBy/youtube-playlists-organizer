/**
 * Custom fast-check arbitraries for domain types
 * Used for property-based testing across the application
 *
 * These generators create random but valid instances of domain types
 * for comprehensive property testing.
 */

import * as fc from 'fast-check';
import type {
  User,
  Playlist,
  Video,
  Chapter,
  VideoMetadata,
  CategorySuggestion,
  TokenEstimate,
  ExecutionResult,
  PlaylistSnapshot,
  AnalysisCache,
  ExecutionState,
  CompletedOperation,
  PendingOperation,
} from '../types';
import type { TokenPair, EncryptedData } from '../auth/auth.types';
import type {
  YouTubePlaylistItem,
  YouTubeThumbnails,
} from '../youtube/youtube.api';

// ============================================
// Primitive Arbitraries
// ============================================

/** YouTube video ID format: 11 characters alphanumeric with - and _ */
export const videoIdArbitrary = fc.stringMatching(/^[a-zA-Z0-9_-]{11}$/);

/** YouTube playlist ID format: starts with PL or similar prefix */
export const playlistIdArbitrary = fc
  .array(
    fc.constantFrom(
      ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'.split(
        '',
      ),
    ),
    { minLength: 10, maxLength: 50 },
  )
  .map((chars) => chars.join(''));

/** YouTube channel ID format */
export const channelIdArbitrary = fc
  .array(
    fc.constantFrom(
      ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'.split(
        '',
      ),
    ),
    { minLength: 20, maxLength: 30 },
  )
  .map((chars) => chars.join(''));

/** ISO 8601 date string */
export const isoDateArbitrary = fc
  .date({
    min: new Date('2005-01-01T00:00:00.000Z'), // YouTube launch year
    max: new Date('2030-12-31T23:59:59.999Z'),
  })
  .filter((d) => !isNaN(d.getTime()))
  .map((d) => d.toISOString());

/** YouTube duration format (ISO 8601 duration) */
export const durationArbitrary = fc
  .tuple(fc.nat({ max: 23 }), fc.nat({ max: 59 }), fc.nat({ max: 59 }))
  .map(([h, m, s]) => {
    if (h > 0) return `PT${h}H${m}M${s}S`;
    if (m > 0) return `PT${m}M${s}S`;
    return `PT${s}S`;
  });

/** Valid URL for thumbnails */
export const thumbnailUrlArbitrary = fc.webUrl({
  withFragments: false,
  withQueryParameters: false,
});

/** Non-empty trimmed string for titles */
export const titleArbitrary = fc
  .string({ minLength: 1, maxLength: 100 })
  .filter((s) => s.trim().length > 0);

/** Description text (can be empty) */
export const descriptionArbitrary = fc.string({ maxLength: 5000 });

/** Tag string (non-empty, reasonable length) */
export const tagArbitrary = fc
  .string({ minLength: 1, maxLength: 50 })
  .filter((s) => s.trim().length > 0);

/** Array of tags */
export const tagsArbitrary = fc.array(tagArbitrary, { maxLength: 20 });

/** SHA-256 hash string (64 hex characters) */
export const contentHashArbitrary = fc
  .array(fc.constantFrom(...'0123456789abcdef'.split('')), {
    minLength: 64,
    maxLength: 64,
  })
  .map((chars) => chars.join(''));

/** OpenAI API key format */
export const openAiApiKeyArbitrary = fc
  .tuple(
    fc.constant('sk-'),
    fc.array(
      fc.constantFrom(
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.split(
          '',
        ),
      ),
      { minLength: 45, maxLength: 50 },
    ),
  )
  .map(([prefix, rest]) => prefix + rest.join(''));

/** OpenAI project API key format (sk-proj-) */
export const openAiProjectApiKeyArbitrary = fc
  .tuple(
    fc.constant('sk-proj-'),
    fc.array(
      fc.constantFrom(
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.split(
          '',
        ),
      ),
      { minLength: 40, maxLength: 50 },
    ),
  )
  .map(([prefix, rest]) => prefix + rest.join(''));

/** Google API key format (AIza + 35 chars = 39 total) */
export const googleApiKeyArbitrary = fc
  .tuple(
    fc.constant('AIza'),
    fc.array(
      fc.constantFrom(
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'.split(
          '',
        ),
      ),
      { minLength: 35, maxLength: 35 },
    ),
  )
  .map(([prefix, rest]) => prefix + rest.join(''));

/** Anthropic API key format (sk-ant- + 32+ chars) */
export const anthropicApiKeyArbitrary = fc
  .tuple(
    fc.constant('sk-ant-'),
    fc.array(
      fc.constantFrom(
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-'.split(
          '',
        ),
      ),
      { minLength: 32, maxLength: 50 },
    ),
  )
  .map(([prefix, rest]) => prefix + rest.join(''));

/** Any valid LLM API key (randomly picks from supported providers) */
export const anyValidApiKeyArbitrary = fc.oneof(
  openAiApiKeyArbitrary,
  openAiProjectApiKeyArbitrary,
  googleApiKeyArbitrary,
  anthropicApiKeyArbitrary,
);

/** Invalid API key (doesn't match any provider format) */
export const invalidApiKeyArbitrary = fc.oneof(
  fc.constant(''),
  fc.string({ minLength: 1, maxLength: 10 }),
  fc
    .string({ minLength: 1, maxLength: 50 })
    .filter((s) => !s.startsWith('sk-') && !s.startsWith('AIza')),
);

// ============================================
// Domain Type Arbitraries
// ============================================

/** Chapter arbitrary */
export const chapterArbitrary: fc.Arbitrary<Chapter> = fc.record({
  title: titleArbitrary,
  startTime: fc.nat({ max: 36000 }), // Max 10 hours in seconds
});

/** User arbitrary */
export const userArbitrary: fc.Arbitrary<User> = fc.record({
  id: fc.uuid(),
  channelId: channelIdArbitrary,
  channelName: titleArbitrary,
  profilePicture: thumbnailUrlArbitrary,
});

/** Playlist arbitrary */
export const playlistArbitrary: fc.Arbitrary<Playlist> = fc.record({
  id: playlistIdArbitrary,
  title: titleArbitrary,
  description: descriptionArbitrary,
  thumbnailUrl: thumbnailUrlArbitrary,
  videoCount: fc.nat({ max: 5000 }),
  updatedAt: isoDateArbitrary,
  isWatchLater: fc.boolean(),
});

/** Video arbitrary */
export const videoArbitrary: fc.Arbitrary<Video> = fc.record({
  id: videoIdArbitrary,
  playlistItemId: playlistIdArbitrary,
  title: titleArbitrary,
  description: descriptionArbitrary,
  tags: tagsArbitrary,
  categoryId: fc
    .array(fc.constantFrom(...'0123456789'.split('')), {
      minLength: 1,
      maxLength: 3,
    })
    .map((chars) => chars.join('')),
  thumbnailUrl: thumbnailUrlArbitrary,
  duration: durationArbitrary,
  channelName: titleArbitrary,
  channelCategory: fc.string({ maxLength: 50 }),
  captions: fc.option(fc.string({ maxLength: 10000 }), { nil: undefined }),
  chapters: fc.option(fc.array(chapterArbitrary, { maxLength: 20 }), {
    nil: undefined,
  }),
  publishedAt: isoDateArbitrary,
});

/** VideoMetadata arbitrary */
export const videoMetadataArbitrary: fc.Arbitrary<VideoMetadata> = fc.record({
  videoId: videoIdArbitrary,
  title: titleArbitrary,
  description: descriptionArbitrary,
  tags: tagsArbitrary,
  channelName: titleArbitrary,
  channelCategory: fc.string({ maxLength: 50 }),
  captions: fc.option(fc.string({ maxLength: 10000 }), { nil: undefined }),
  chapterTitles: fc.option(fc.array(titleArbitrary, { maxLength: 20 }), {
    nil: undefined,
  }),
});

/** CategorySuggestion arbitrary */
export const categorySuggestionArbitrary: fc.Arbitrary<CategorySuggestion> =
  fc.record({
    id: fc.uuid(),
    name: titleArbitrary,
    videoIds: fc.uniqueArray(videoIdArbitrary, { minLength: 1, maxLength: 50 }),
    matchingPlaylistId: fc.option(playlistIdArbitrary, { nil: undefined }),
    confidence: fc.float({ min: 0, max: 1, noNaN: true }),
  });

/** TokenEstimate arbitrary */
export const tokenEstimateArbitrary: fc.Arbitrary<TokenEstimate> = fc.record({
  totalTokens: fc.nat({ max: 1000000 }),
  estimatedCostUsd: fc.float({ min: 0, max: 100, noNaN: true }),
  videosCount: fc.nat({ max: 5000 }),
  avgTokensPerVideo: fc.nat({ max: 10000 }),
});

/** ExecutionResult arbitrary */
export const executionResultArbitrary: fc.Arbitrary<ExecutionResult> =
  fc.record({
    createdPlaylists: fc.uniqueArray(
      fc
        .record({
          categoryName: titleArbitrary,
          playlistId: playlistIdArbitrary,
        })
        .chain(({ categoryName, playlistId }) =>
          fc.record({
            categoryName: fc.constant(categoryName),
            playlistId: fc.constant(playlistId),
            playlistUrl: fc.constant(
              `https://www.youtube.com/playlist?list=${playlistId}`,
            ),
            videosAdded: fc.nat({ max: 500 }),
          }),
        ),
      {
        maxLength: 10,
        comparator: (a, b) =>
          a.categoryName === b.categoryName || a.playlistId === b.playlistId,
      },
    ),
    failedOperations: fc.array(
      fc.record({
        operation: fc.constantFrom(
          'create_playlist',
          'add_video',
          'remove_video',
        ),
        error: fc
          .string({ minLength: 1, maxLength: 200 })
          .filter((s) => s.trim().length > 0),
        retryable: fc.boolean(),
      }),
      { maxLength: 20 },
    ),
    removedFromSource: fc.nat({ max: 5000 }),
  });

/** PlaylistSnapshot arbitrary */
export const playlistSnapshotArbitrary: fc.Arbitrary<PlaylistSnapshot> =
  fc.record({
    playlistId: playlistIdArbitrary,
    playlistTitle: titleArbitrary,
    createdAt: isoDateArbitrary,
    videos: fc.array(
      fc.record({
        videoId: videoIdArbitrary,
        playlistItemId: playlistIdArbitrary,
        title: titleArbitrary,
        position: fc.nat({ max: 5000 }),
        metadata: videoMetadataArbitrary,
      }),
      { maxLength: 100 },
    ),
    contentHash: contentHashArbitrary,
  });

/** AnalysisCache arbitrary */
export const analysisCacheArbitrary: fc.Arbitrary<AnalysisCache> = fc.record({
  playlistId: playlistIdArbitrary,
  contentHash: contentHashArbitrary,
  categories: fc.array(categorySuggestionArbitrary, { maxLength: 10 }),
  cachedAt: isoDateArbitrary,
  expiresAt: isoDateArbitrary,
});

/** CompletedOperation arbitrary */
export const completedOperationArbitrary: fc.Arbitrary<CompletedOperation> =
  fc.record({
    type: fc.constantFrom(
      'create_playlist',
      'add_video',
      'remove_video',
    ) as fc.Arbitrary<CompletedOperation['type']>,
    playlistId: playlistIdArbitrary,
    videoId: fc.option(videoIdArbitrary, { nil: undefined }),
    timestamp: isoDateArbitrary,
  });

/** PendingOperation arbitrary */
export const pendingOperationArbitrary: fc.Arbitrary<PendingOperation> =
  fc.record({
    type: fc.constantFrom(
      'create_playlist',
      'add_video',
      'remove_video',
    ) as fc.Arbitrary<PendingOperation['type']>,
    categoryId: fc.option(fc.uuid(), { nil: undefined }),
    playlistId: fc.option(playlistIdArbitrary, { nil: undefined }),
    videoId: fc.option(videoIdArbitrary, { nil: undefined }),
  });

/** ExecutionState arbitrary */
export const executionStateArbitrary: fc.Arbitrary<ExecutionState> = fc.record({
  executionId: fc.uuid(),
  status: fc.constantFrom('in_progress', 'paused', 'completed', 'failed'),
  completedOperations: fc.array(completedOperationArbitrary, {
    maxLength: 100,
  }),
  pendingOperations: fc.array(pendingOperationArbitrary, { maxLength: 100 }),
  lastSuccessfulIndex: fc.nat({ max: 100 }),
});

// ============================================
// Specialized Arbitraries for Edge Cases
// ============================================

/** Video with missing optional fields (for resilience testing) */
export const partialVideoMetadataArbitrary: fc.Arbitrary<
  Partial<VideoMetadata>
> = fc.record({
  videoId: fc.option(videoIdArbitrary, { nil: undefined }),
  title: fc.option(titleArbitrary, { nil: undefined }),
  description: fc.option(descriptionArbitrary, { nil: undefined }),
  tags: fc.option(tagsArbitrary, { nil: undefined }),
  channelName: fc.option(titleArbitrary, { nil: undefined }),
  channelCategory: fc.option(fc.string({ maxLength: 50 }), { nil: undefined }),
  captions: fc.option(fc.string({ maxLength: 10000 }), { nil: undefined }),
  chapterTitles: fc.option(fc.array(titleArbitrary, { maxLength: 20 }), {
    nil: undefined,
  }),
});

/** Playlist that is Watch Later */
export const watchLaterPlaylistArbitrary: fc.Arbitrary<Playlist> =
  playlistArbitrary.map((p) => ({
    ...p,
    isWatchLater: true,
    title: 'Watch Later',
  }));

/** Array of playlists with exactly one Watch Later */
export const playlistsWithWatchLaterArbitrary: fc.Arbitrary<Playlist[]> = fc
  .tuple(
    watchLaterPlaylistArbitrary,
    fc.array(
      playlistArbitrary.map((p) => ({ ...p, isWatchLater: false })),
      { minLength: 0, maxLength: 20 },
    ),
  )
  .map(([watchLater, others]) => {
    // Shuffle to randomize position
    const all = [watchLater, ...others];
    return all.sort(() => Math.random() - 0.5);
  });

/** Categories limited to max 10 (for category count limit testing) */
export const limitedCategoriesArbitrary: fc.Arbitrary<CategorySuggestion[]> =
  fc.array(categorySuggestionArbitrary, { minLength: 0, maxLength: 10 });

/** Expired analysis cache (older than 30 days) */
export const expiredAnalysisCacheArbitrary: fc.Arbitrary<AnalysisCache> =
  fc.record({
    playlistId: playlistIdArbitrary,
    contentHash: contentHashArbitrary,
    categories: fc.array(categorySuggestionArbitrary, { maxLength: 10 }),
    cachedAt: fc
      .date({
        min: new Date('2020-01-01'),
        max: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000), // At least 31 days ago
      })
      .filter((d) => !isNaN(d.getTime()))
      .map((d) => d.toISOString()),
    expiresAt: fc
      .date({
        min: new Date('2020-01-01'),
        max: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // Already expired
      })
      .filter((d) => !isNaN(d.getTime()))
      .map((d) => d.toISOString()),
  });

/** Fresh analysis cache (less than 30 days old) */
export const freshAnalysisCacheArbitrary: fc.Arbitrary<AnalysisCache> =
  fc.record({
    playlistId: playlistIdArbitrary,
    contentHash: contentHashArbitrary,
    categories: fc.array(categorySuggestionArbitrary, { maxLength: 10 }),
    cachedAt: fc
      .date({
        min: new Date(Date.now() - 29 * 24 * 60 * 60 * 1000), // Within last 29 days
        max: new Date(),
      })
      .filter((d) => !isNaN(d.getTime()))
      .map((d) => d.toISOString()),
    expiresAt: fc
      .date({
        min: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000), // At least 1 day in future
        max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      })
      .filter((d) => !isNaN(d.getTime()))
      .map((d) => d.toISOString()),
  });

// ============================================
// Token and Encryption Arbitraries
// ============================================

/** OAuth access token format (Google style) */
export const accessTokenArbitrary = fc
  .tuple(
    fc.constant('ya29.'),
    fc.array(
      fc.constantFrom(
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.split(
          '',
        ),
      ),
      { minLength: 100, maxLength: 200 },
    ),
  )
  .map(([prefix, rest]) => prefix + rest.join(''));

/** OAuth refresh token format (Google style) */
export const refreshTokenArbitrary = fc
  .tuple(
    fc.constant('1//'),
    fc.array(
      fc.constantFrom(
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.split(
          '',
        ),
      ),
      { minLength: 50, maxLength: 100 },
    ),
  )
  .map(([prefix, rest]) => prefix + rest.join(''));

/** Token pair arbitrary */
export const tokenPairArbitrary: fc.Arbitrary<TokenPair> = fc.record({
  accessToken: accessTokenArbitrary,
  refreshToken: refreshTokenArbitrary,
  expiresAt: fc
    .date({
      min: new Date(),
      max: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // Up to 1 year in future
    })
    .map((d) => d.getTime()),
});

/** Encryption secret (at least 32 characters) */
export const encryptionSecretArbitrary = fc
  .array(
    fc.constantFrom(
      ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+-='.split(
        '',
      ),
    ),
    { minLength: 32, maxLength: 64 },
  )
  .map((chars) => chars.join(''));

/** Plaintext string for encryption testing */
export const plaintextArbitrary = fc.string({ minLength: 1, maxLength: 1000 });

/** Encrypted data arbitrary (for testing isEncrypted validation) */
export const encryptedDataArbitrary: fc.Arbitrary<EncryptedData> = fc.record({
  // Base64 encoded: salt (16) + iv (12) + authTag (16) + ciphertext (variable)
  // Minimum 45 bytes = 60 base64 chars
  encrypted: fc
    .array(
      fc.constantFrom(
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.split(
          '',
        ),
      ),
      { minLength: 60, maxLength: 200 },
    )
    .map((chars) => chars.join('')),
  version: fc.constant(1),
});

export const youtubeThumbnailsArbitrary: fc.Arbitrary<YouTubeThumbnails> =
  fc.record({
    default: fc.option(
      fc.record({
        url: thumbnailUrlArbitrary,
        width: fc.integer({ min: 120 }),
        height: fc.integer({ min: 90 }),
      }),
      { nil: undefined },
    ),
    medium: fc.option(
      fc.record({
        url: thumbnailUrlArbitrary,
        width: fc.integer({ min: 320 }),
        height: fc.integer({ min: 180 }),
      }),
      { nil: undefined },
    ),
    high: fc.option(
      fc.record({
        url: thumbnailUrlArbitrary,
        width: fc.integer({ min: 480 }),
        height: fc.integer({ min: 360 }),
      }),
      { nil: undefined },
    ),
    standard: fc.option(
      fc.record({
        url: thumbnailUrlArbitrary,
        width: fc.integer({ min: 640 }),
        height: fc.integer({ min: 480 }),
      }),
      { nil: undefined },
    ),
    maxres: fc.option(
      fc.record({
        url: thumbnailUrlArbitrary,
        width: fc.integer({ min: 1280 }),
        height: fc.integer({ min: 720 }),
      }),
      { nil: undefined },
    ),
  });

export const youtubePlaylistItemArbitrary: fc.Arbitrary<YouTubePlaylistItem> =
  fc.record({
    kind: fc.constant('youtube#playlist'),
    etag: fc.string(),
    id: fc.oneof(playlistIdArbitrary, fc.constant('WL')),
    snippet: fc.option(
      fc.record({
        publishedAt: fc.option(isoDateArbitrary, { nil: undefined }),
        title: fc.option(titleArbitrary, { nil: undefined }),
        description: fc.option(fc.string(), { nil: undefined }),
        thumbnails: fc.option(youtubeThumbnailsArbitrary, { nil: undefined }),
      }),
      { nil: undefined },
    ),
    contentDetails: fc.option(
      fc.record({
        itemCount: fc.option(fc.integer({ min: 0 }), { nil: undefined }),
      }),
      { nil: undefined },
    ),
  });
