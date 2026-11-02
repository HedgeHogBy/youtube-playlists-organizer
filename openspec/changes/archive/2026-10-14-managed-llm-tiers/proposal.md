# Proposal: Managed LLM Tiers

## Motivation & Background

Replaces the Bring-Your-Own-Key (BYOK) workflow with a server-managed, tiered LLM architecture (`fast` and `quality` tiers). Previously, users had to obtain an OpenAI, Google, or Anthropic API key, paste it into `/analyze`, and pass secret material through client state and request bodies. Moving credentials to the NestJS backend removes user friction and keeps API keys strictly on the server.

## Scope of Changes

- **BREAKING — Remove BYOK**: Delete `front-end/src/lib/api-key-validation.ts` (and its tests), remove `apiKey`/`setApiKey` from `useAppStore` (with v2 storage migration), remove `supportsApiKey`/`detectProviderForApiKey` from backend LLM providers, and reject any `apiKey` field in `POST /api/analyze/categorize` with `400 INVALID_REQUEST`.
- **Tier Catalog & Resolver (`back-end/src/llm-config.json`, `back-end/src/llm/tiers.ts`, `back-end/src/llm/server-config.ts`)**: Define `fast` (`gemini-3.8-flash`, `claude-haiku-5-5`, `gpt-6-luna`) and `quality` (`claude-sonnet-5-5`, `gpt-6.1-sol`, `gemini-4-argon`) tiers and resolve each tier to the first candidate whose backend environment key (`GEMINI_API_KEY`/`GOOGLE_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`) is configured.
- **Estimate & Categorize Controller (`back-end/src/llm/llm.controller.ts`)**: Expose `/api/analyze/estimate` and `/api/analyze/categorize` (alongside `/api/llm/*`) returning per-tier cost estimates and availability, enforcing cost threshold confirmation (`402 COST_CONFIRMATION_REQUIRED`), mapping provider failures to user-safe codes (`TIER_UNAVAILABLE`, `LLM_UNAVAILABLE`, `LLM_RATE_LIMIT`), and scrubbing server credentials from all error responses.
- **Front-End Tier Selection (`TierSelector.tsx`, `VideosClient.tsx`, `AnalyzeClient.tsx`, `LandingClient.tsx`)**: Display per-tier cost estimates on `/videos`, render `TierSelector` and explicit cost authorization checkbox on `/analyze`, record `tier` and `model` in preview sessions and analysis cache, and update landing page copy.
