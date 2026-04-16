# Library

Core business logic, API clients, and utilities.

## Structure

```
lib/
├── llm/                            # LLM service (see llm/README.md)
│
├── api-key-validation.ts           # API key format validation & connectivity testing
├── auth.ts                         # OAuth utilities & token encryption
├── backup.ts                       # Snapshot creation/validation
├── cache.ts                        # Analysis result caching
├── execution.ts                    # Execution state management
├── llm-config.json                 # LLM provider/model configuration
├── next-auth.ts                    # NextAuth.js configuration
├── openai.ts                       # Re-exports from llm/ for compatibility
├── tokens.ts                       # Token estimation & cost calculation
├── types.ts                        # Shared TypeScript types
└── youtube.ts                      # YouTube Data API v3 client
```

## Modules

### `auth.ts`
OAuth utilities and token encryption.

| Export | Purpose |
|--------|---------|
| `generateOAuthUrl()` | Creates YouTube OAuth URL with CSRF protection |
| `generateStateParameter()` | Generates cryptographic state for CSRF |
| `validateAndConsumeState()` | Validates OAuth callback state |
| `encryptToken()` | AES-256-GCM encryption for token storage |
| `decryptToken()` | Decrypts stored tokens |
| `encryptTokenPair()` | Encrypts access + refresh token pair |
| `YOUTUBE_OAUTH_SCOPES` | Minimal required OAuth scopes |

### `next-auth.ts`
NextAuth.js configuration with YouTube OAuth.

| Export | Purpose |
|--------|---------|
| `authOptions` | NextAuth configuration object |
| `hasValidAccessToken()` | Checks if session has valid token |
| `hasRefreshError()` | Checks for token refresh failures |

### `youtube.ts`
YouTube Data API v3 client with retry logic.

| Export | Purpose |
|--------|---------|
| `youtubeApiRequest()` | Makes authenticated API requests |
| `normalizeVideoMetadata()` | Normalizes raw API response |
| `extractVideoMetadata()` | Extracts metadata from Video objects |
| `getVideoCaptionTracks()` | Fetches available caption tracks |
| `extractChaptersFromDescription()` | Parses chapters from description |
| `calculateRetryDelay()` | Exponential backoff calculation |
| `isRetryableError()` | Determines if error is retryable |

### `tokens.ts`
Token estimation and cost calculation for LLM analysis.

| Export | Purpose |
|--------|---------|
| `estimateTokens()` | Estimates tokens for video batch |
| `estimateTokensWithBreakdown()` | Detailed token breakdown |
| `calculateVideoTokens()` | Tokens for single video |
| `compareModelCosts()` | Compare costs across all models |
| `formatCostEstimate()` | Human-readable cost string |
| `checkCostThreshold()` | Check if cost exceeds threshold |
| `getAvailableProviders()` | List supported LLM providers |
| `getAllModels()` | List all available models |

### `api-key-validation.ts`
API key validation and connectivity testing.

| Export | Purpose |
|--------|---------|
| `validateApiKeyFormat()` | Validates key format for provider |
| `detectProviderFromKey()` | Auto-detects provider from key format |
| `testApiKeyConnectivity()` | Tests key with provider API |
| `validateAndTestApiKey()` | Combined format + connectivity check |
| `getSupportedProviders()` | List of supported providers |

### `types.ts`
Shared TypeScript type definitions.

| Type | Purpose |
|------|---------|
| `User` | Authenticated user info |
| `Playlist` | YouTube playlist data |
| `Video` | Full video data |
| `VideoMetadata` | Video data for LLM analysis |
| `CategorySuggestion` | AI-suggested category |
| `TokenEstimate` | Token/cost estimation result |
| `ExecutionResult` | Playlist operation results |
| `PlaylistSnapshot` | Backup snapshot data |
| `AnalysisCache` | Cached analysis results |
| `ExecutionState` | Resumable execution state |
| `AppError` | Standardized error format |

### `backup.ts`
Playlist snapshot creation, validation, and export/import.

| Export | Purpose |
|--------|---------|
| `generateContentHash()` | SHA-256 hash from video IDs for cache key |
| `generateContentHashFromVideos()` | Hash from Video array |
| `createPlaylistSnapshot()` | Creates snapshot from Playlist + Videos |
| `createPlaylistSnapshotFromData()` | Creates snapshot from raw data |
| `createSnapshotVideoEntry()` | Creates single video entry for snapshot |
| `validateSnapshot()` | Validates snapshot structure |
| `exportSnapshot()` | Exports snapshot to JSON string |
| `importSnapshot()` | Imports snapshot from JSON string |
| `safeImportSnapshot()` | Safe import with validation result |
| `getSnapshotVideoCount()` | Returns video count from snapshot |
| `getSnapshotVideoIds()` | Extracts video IDs from snapshot |
| `verifySnapshotContentHash()` | Verifies hash matches videos |
| `compareSnapshots()` | Compares two snapshots for changes |

### `cache.ts`
Analysis result caching with content hash validation and expiration.

| Export | Purpose |
|--------|---------|
| `getCachedAnalysis()` | Retrieves cached analysis by playlist ID and content hash |
| `setCachedAnalysis()` | Stores analysis results in cache |
| `storeCachedAnalysis()` | Stores pre-built AnalysisCache object |
| `getCachedAnalysisByPlaylistId()` | Finds cache by playlist ID only |
| `removeCachedAnalysis()` | Removes specific cache entry |
| `removeAllCachedAnalysisForPlaylist()` | Removes all caches for a playlist |
| `clearExpiredCaches()` | Removes all expired cache entries |
| `clearAllCaches()` | Clears entire cache storage |
| `isExpired()` | Checks if cache has expired (30 days) |
| `getCacheAgeInDays()` | Returns cache age in days |
| `getDaysUntilExpiration()` | Returns days until cache expires |
| `createAnalysisCache()` | Creates new cache entry with expiration |
| `generateCacheKey()` | Generates storage key from playlist ID + hash |
| `generateContentHash()` | Generates content hash from videos |
| `validateCacheContentHash()` | Validates cache matches current content |
| `getCacheStatus()` | Comprehensive cache status information |
| `exportAllCaches()` | Exports all caches to JSON |
| `importCaches()` | Imports caches from JSON |
| `cacheService` | Default CacheService implementation |
| `CACHE_EXPIRATION_MS` | Cache expiration duration (30 days) |

### `execution.ts`
Execution state management for resumable playlist operations.

| Export | Purpose |
|--------|---------|
| `generateExecutionId()` | Generates unique execution ID |
| `createExecutionState()` | Creates state from categories |
| `saveExecutionState()` | Persists state to localStorage |
| `getExecutionState()` | Retrieves stored state |
| `clearExecutionState()` | Clears stored state |
| `markOperationCompleted()` | Marks operation as completed |
| `updateExecutionStatus()` | Updates execution status |
| `canResumeExecution()` | Checks if execution can resume |
| `getNextPendingOperation()` | Gets next pending operation |
| `getRemainingOperationsCount()` | Count of pending operations |
| `getCompletedOperationsCount()` | Count of completed operations |
| `getExecutionProgress()` | Progress percentage (0-100) |
| `resumeExecution()` | Resumes from last successful operation |
| `isValidExecutionState()` | Validates execution state object |

## Conventions

- Business logic is separated from UI components
- API clients handle retries and error normalization
- Types are defined in `types.ts` and imported where needed
- Unit tests are co-located: `*.test.ts`
- Property tests are co-located: `*.property.test.ts`
