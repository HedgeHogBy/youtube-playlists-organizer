# Design: Managed LLM Tiers

## Architecture Overview

```
[ Next.js Frontend ]
  ├── /videos   ──► POST /api/analyze/estimate { videos }
  │                 ◄── { tiers: [fast, quality], defaultTier, thresholdUsd }
  └── /analyze  ──► POST /api/analyze/categorize { videos, tier, existingPlaylists, costConfirmed }
                    │
                    ▼
[ NestJS Backend (LlmController & LlmService) ]
  ├── server-config.ts: Reads OPENAI_API_KEY, GEMINI_API_KEY / GOOGLE_API_KEY, ANTHROPIC_API_KEY
  ├── tiers.ts:         Resolves TierId ('fast' | 'quality') -> ResolvedTier { provider, model, apiModelId, credential }
  ├── tokens.ts:        Computes per-tier token & USD cost from resolved model pricing
  └── providers/*:      Invokes OpenAI / Google / Anthropic with { apiKey, model }
```

## Tier Catalog (`back-end/src/llm-config.json`)

- **`fast` tier ("Fast")**:
  1. `google` / `gemini-3.8-flash` ($0.75 / $3.75 per 1M tokens)
  2. `anthropic` / `claude-haiku-5-5` ($0.10 / $0.50 per 1M tokens)
  3. `openai` / `gpt-6-luna` ($0.10 / $0.50 per 1M tokens)
- **`quality` tier ("High Quality")**:
  1. `anthropic` / `claude-sonnet-5-5` ($2.00 / $10.00 per 1M tokens)
  2. `openai` / `gpt-6.1-sol` ($2.00 / $10.00 per 1M tokens)
  3. `google` / `gemini-4-argon` ($2.00 / $10.00 per 1M tokens)

## Security & Error Scrubbing

- Server credentials are read only from `process.env` in `back-end/src/llm/server-config.ts`.
- Any request containing `apiKey` is rejected with `400 INVALID_REQUEST`.
- `scrubCredentials()` redacts any configured secret string from error messages and failed-video reasons before returning to the client.
