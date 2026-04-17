# LLM Service

AI-powered video categorization using multiple LLM providers.

## Structure

```
llm/
├── providers/                      # Provider implementations
│   ├── index.ts                    # Provider exports
│   ├── openai.ts                   # OpenAI (gpt-4o-mini)
│   ├── google.ts                   # Google (gemini-1.5-flash)
│   ├── anthropic.ts                # Anthropic (claude-3-haiku)
│   └── groq.ts                     # Groq (llama-3.1-8b)
│
├── analysis-failure-handler.ts     # Failure handling & manual review
├── index.ts                        # Module exports
├── prompt.ts                       # Prompt construction
├── response-parser.ts              # LLM response parsing
├── service.ts                      # Main categorization service
└── types.ts                        # LLM-specific types
```

## Overview

The LLM service implements a BYOK (Bring Your Own Key) model where users provide their own API keys. It supports multiple providers with automatic key format detection.

## Supported Providers

| Provider | Model | Input Cost | Output Cost | Key Format |
|----------|-------|------------|-------------|------------|
| OpenAI | gpt-4o-mini | $0.15/1M | $0.60/1M | `sk-...` or `sk-proj-...` |
| Google | gemini-1.5-flash | $0.075/1M | $0.30/1M | `AIza...` |
| Anthropic | claude-3-haiku | $0.25/1M | $1.25/1M | `sk-ant-...` |
| Groq | llama-3.1-8b | Free | Free | `gsk_...` |

## Main Exports

### `service.ts`
Main categorization service.

```typescript
// Categorize videos with auto-detected provider
const result = await categorizeVideos(videos, {
  apiKey: 'sk-...',
  existingPlaylists: userPlaylists,
});

// Get provider by ID
const provider = getProviderById('openai');

// Detect provider from API key
const provider = detectProviderForApiKey('sk-...');

// Match categories to existing playlists
const matched = matchCategoriesToPlaylists(categories, playlists);
```

### `prompt.ts`
Prompt construction for video categorization.

```typescript
// Build categorization messages for chat API
const messages = buildCategorizationMessages(videos);

// Format single video for prompt
const formatted = formatVideoForPrompt(video);

// System prompt constant
CATEGORIZATION_SYSTEM_PROMPT
```

### `response-parser.ts`
Parse and validate LLM responses.

```typescript
// Parse complete LLM response
const result = parseLLMResponse(response, inputVideos);

// Extract JSON from markdown code blocks
const json = extractJsonFromResponse(response);

// Parse raw categories
const categories = parseRawCategories(response);
```

### `analysis-failure-handler.ts`
Handle failures and mark videos for manual review.

```typescript
// Analyze with automatic failure handling
const result = await analyzeVideosWithFailureHandling(
  videos,
  provider,
  apiKey,
  { maxRetries: 2, continueOnFailure: true }
);

// Create failed video record
const failed = createFailedVideo(videoId, title, 'timeout');

// Convert failures to manual review items
const reviewItems = convertToManualReview(failedVideos, videoMap);

// Check if failure is retryable
const canRetry = isRetryableFailure('rate_limit'); // true
```

## Types

### `LLMProvider`
Interface for provider implementations (Strategy pattern).

```typescript
interface LLMProvider {
  providerId: string;
  providerName: string;
  categorizeVideos(videos, apiKey, config?): Promise<CategorizationResult>;
  supportsApiKey(apiKey): boolean;
}
```

### `CategorizationResult`
Result of video categorization.

```typescript
interface CategorizationResult {
  categories: CategorySuggestion[];
  failedVideoIds: string[];
  failedVideos: FailedVideo[];
  rawResponse?: string;
}
```

### `LLMCategorizationConfig`
Configuration options.

```typescript
interface LLMCategorizationConfig {
  maxCategories?: number;  // Default: 10
  temperature?: number;    // Default: 0.3
  maxTokens?: number;      // Default: 4096
}
```

## Categorization Flow

```
Input Videos
     │
     ▼
┌─────────────────┐
│ Detect Provider │ ← API Key
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Build Prompt    │ ← Video metadata (title, description, tags, etc.)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Call LLM API    │ ← Provider-specific implementation
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Parse Response  │ ← Extract JSON, validate structure
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Match Playlists │ ← Link to existing user playlists
└────────┬────────┘
         │
         ▼
CategorizationResult
```

## Constraints

- Maximum 10 categories per batch (configurable)
- Each video assigned to exactly one category
- Failed videos marked for manual review
- Retryable failures: timeout, rate limit, LLM errors
- Non-retryable: parse errors, not categorized

## Adding a New Provider

1. Create `providers/newprovider.ts` implementing `LLMProvider`
2. Export from `providers/index.ts`
3. Add to `providerRegistry` in `service.ts`
4. Add key pattern to `api-key-validation.ts`
