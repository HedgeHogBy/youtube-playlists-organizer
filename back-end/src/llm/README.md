# LLM Service

AI-powered video categorization using server-managed categorization tiers (`fast` and `quality`) across multiple LLM providers.

## Structure

```
llm/
├── providers/                      # Provider implementations
│   ├── index.ts                    # Provider exports
│   ├── openai.ts                   # OpenAI (gpt-6-luna, gpt-6.1-sol)
│   ├── google.ts                   # Google (gemini-3.8-flash, gemini-4-argon)
│   └── anthropic.ts                # Anthropic (claude-haiku-5-5, claude-sonnet-5-5)
│
├── analysis-failure-handler.ts     # Failure handling & manual review
├── index.ts                        # Module exports
├── llm.controller.ts               # NestJS controller (/api/analyze/* & /api/llm/*)
├── llm.service.ts                  # NestJS injectable service wrapper
├── prompt.ts                       # Prompt construction
├── response-parser.ts              # LLM response parsing
├── server-config.ts                # Server-only credential configuration
├── service.ts                      # Main categorization service
├── tiers.ts                        # Tier catalog & resolver
└── types.ts                        # LLM-specific types
```

## Overview

The LLM service implements a server-managed tiered model (`fast` and `quality` tiers). Server operators configure provider credentials via environment variables (`OPENAI_API_KEY`, `GEMINI_API_KEY` / `GOOGLE_API_KEY`, `ANTHROPIC_API_KEY`), and clients select a categorization tier without supplying or handling raw API keys.

## Categorization Tiers & Supported Models (`back-end/src/llm-config.json`)

| Tier      | Primary Model                   | Fallback Candidates                                   | Description                                                           |
| --------- | ------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------- |
| `fast`    | `gemini-3.8-flash` (Google)     | `claude-haiku-5-5` (Anthropic), `gpt-6-luna` (OpenAI) | Quick, lower-cost categorization using a high-throughput modern model |
| `quality` | `claude-sonnet-5-5` (Anthropic) | `gpt-6.1-sol` (OpenAI), `gemini-4-argon` (Google)     | Slower, richer-context categorization using a balanced flagship model |

## Main Exports

### `service.ts`

Main categorization service.

```typescript
// Categorize videos with server-managed tier
const result = await categorizeVideos(videos, {
  tier: 'fast',
  existingPlaylists: userPlaylists,
});

// Get provider by ID
const provider = getProviderById('openai');

// Match categories to existing playlists
const matched = matchCategoriesToPlaylists(categories, playlists);
```

### `tiers.ts`

Tier catalog and resolver.

```typescript
// Resolve tier to first configured candidate (provider, model, apiModelId, credential)
const resolved = resolveTier('fast');

// Discover tier availability for the UI (no credentials exposed)
const availability = getTierAvailability();

// Validate catalog integrity
const validation = validateTierCatalog();
```

### `analysis-failure-handler.ts`

Handle failures and mark videos for manual review.

```typescript
// Analyze with automatic failure handling
const result = await analyzeVideosWithFailureHandling(
  videos,
  provider,
  { apiKey: resolved.credential, model: resolved.apiModelId },
  { maxRetries: 2, continueOnFailure: true },
);
```

## Types

### `LLMProvider`

Interface for provider implementations (Strategy pattern).

```typescript
interface LLMInvocation {
  apiKey: string;
  model: string;
}

interface LLMProvider {
  providerId: string;
  providerName: string;
  categorizeVideos(
    videos: VideoMetadata[],
    invocation: LLMInvocation,
    config?: LLMCategorizationConfig,
  ): Promise<CategorizationResult>;
}
```

## Categorization Flow

```
Input Videos + Tier ('fast' | 'quality')
     │
     ▼
┌─────────────────┐
│  Resolve Tier   │ ← Server Env Credentials (GEMINI_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Build Prompt    │ ← Video metadata (title, description, tags, etc.)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Call LLM API    │ ← Provider strategy invoked with { apiKey, model: apiModelId }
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
CategorizeVideosWithTierResult
```
