# Test Utilities

Test helpers, arbitraries, and configuration for Vitest and fast-check.

## Structure

```
test/
├── arbitraries.ts          # fast-check arbitraries for domain types
├── index.ts                # Re-exports all test utilities
├── setup.test.ts           # Vitest setup and global configuration
└── utils.ts                # Test helpers and factories
```

## Files

### `arbitraries.ts`
Custom fast-check arbitraries for property-based testing.

#### Primitive Arbitraries
```typescript
videoIdArbitrary          // YouTube video ID (11 chars)
playlistIdArbitrary       // YouTube playlist ID
channelIdArbitrary        // YouTube channel ID
isoDateArbitrary          // ISO 8601 date string
durationArbitrary         // ISO 8601 duration (PT1H2M3S)
thumbnailUrlArbitrary     // Valid URL for thumbnails
titleArbitrary            // Non-empty trimmed string
tagsArbitrary             // Array of tag strings
contentHashArbitrary      // SHA-256 hex string (64 chars)
```

#### API Key Arbitraries
```typescript
openAiApiKeyArbitrary         // sk-... format
openAiProjectApiKeyArbitrary  // sk-proj-... format
googleApiKeyArbitrary         // AIza... format
anthropicApiKeyArbitrary      // sk-ant-... format
groqApiKeyArbitrary           // gsk_... format
anyValidApiKeyArbitrary       // Random valid key from any provider
invalidApiKeyArbitrary        // Keys that don't match any format
```

#### Domain Type Arbitraries
```typescript
userArbitrary             // User object
playlistArbitrary         // Playlist object
videoArbitrary            // Video object
videoMetadataArbitrary    // VideoMetadata object
categorySuggestionArbitrary // CategorySuggestion object
tokenEstimateArbitrary    // TokenEstimate object
executionResultArbitrary  // ExecutionResult object
playlistSnapshotArbitrary // PlaylistSnapshot object
analysisCacheArbitrary    // AnalysisCache object
executionStateArbitrary   // ExecutionState object
```

#### Specialized Arbitraries
```typescript
partialVideoMetadataArbitrary   // Partial metadata for edge cases
watchLaterPlaylistArbitrary     // Playlist with isWatchLater: true
playlistsWithWatchLaterArbitrary // Array with exactly one Watch Later
limitedCategoriesArbitrary      // Max 10 categories
expiredAnalysisCacheArbitrary   // Cache older than 30 days
freshAnalysisCacheArbitrary     // Cache within 30 days
tokenPairArbitrary              // OAuth token pair
encryptedDataArbitrary          // Encrypted data structure
```

### `utils.ts`
Test helpers and factory functions.

#### Property Test Configuration
```typescript
defaultPropertyConfig   // 100 runs, standard settings
extendedPropertyConfig  // 500 runs, thorough testing
quickPropertyConfig     // 20 runs, verbose, for debugging
```

#### Assertion Helpers
```typescript
assertDefined(value)              // Assert not null/undefined
assertSameElements(a, b)          // Order-independent array comparison
deepEqual(a, b)                   // Deep object equality
```

#### Factory Functions
```typescript
createVideoMetadata(overrides?)   // Create valid VideoMetadata
createPlaylist(overrides?)        // Create valid Playlist
createCategorySuggestion(overrides?) // Create valid CategorySuggestion
createPlaylistSnapshot(overrides?)   // Create valid PlaylistSnapshot
createAnalysisCache(overrides?)      // Create valid AnalysisCache
createExecutionState(overrides?)     // Create valid ExecutionState
createTokenPair(overrides?)          // Create valid TokenPair
createExpiredTokenPair(overrides?)   // Create expired TokenPair
```

#### Validation Helpers
```typescript
isValidIsoDate(str)       // Check ISO 8601 date format
isValidVideoId(str)       // Check YouTube video ID format
isValidOpenAiApiKey(str)  // Check OpenAI key format
isValidContentHash(str)   // Check SHA-256 hash format
```

#### Constants
```typescript
TEST_ENCRYPTION_SECRET    // 32+ char secret for encryption tests
```

### `index.ts`
Re-exports all utilities for convenient importing.

```typescript
import { 
  videoMetadataArbitrary, 
  defaultPropertyConfig,
  createVideoMetadata 
} from '@/test';
```

## Usage Examples

### Property-Based Test
```typescript
import { videoMetadataArbitrary, defaultPropertyConfig } from '@/test';
import * as fc from 'fast-check';

describe('VideoMetadata', () => {
  it('should always have valid videoId', () => {
    fc.assert(
      fc.property(videoMetadataArbitrary, (metadata) => {
        expect(metadata.videoId).toMatch(/^[a-zA-Z0-9_-]{11}$/);
      }),
      defaultPropertyConfig
    );
  });
});
```

### Unit Test with Factory
```typescript
import { createVideoMetadata, createPlaylist } from '@/test';

describe('categorizeVideos', () => {
  it('should categorize videos', async () => {
    const videos = [
      createVideoMetadata({ title: 'JavaScript Tutorial' }),
      createVideoMetadata({ title: 'Python Basics' }),
    ];
    
    const result = await categorizeVideos(videos, options);
    expect(result.categories).toHaveLength(2);
  });
});
```

## Conventions

- Unit tests: `*.test.ts` co-located with source
- Property tests: `*.property.test.ts` co-located with source
- Import from `@/test` for all test utilities
- Use `defaultPropertyConfig` for standard property tests
- Use factories for unit tests, arbitraries for property tests
- Test timeout: 30 seconds (for property-based tests)
