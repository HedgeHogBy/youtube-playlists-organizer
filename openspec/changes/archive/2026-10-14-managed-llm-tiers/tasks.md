# Tasks: Managed LLM Tiers

## 1. Back-End Configuration, Tier Catalog & Resolver

- [x] 1.1 Create `back-end/src/llm/server-config.ts` and `server-config.spec.ts` reading `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` / `GOOGLE_API_KEY`
- [x] 1.2 Update `back-end/src/llm-config.json` and `back-end/src/tokens.ts` with October 2026 models, `tiers` (`fast`, `quality`), `apiModelId`, and `estimateTokensForTier`
- [x] 1.3 Create `back-end/src/llm/tiers.ts` and `tiers.spec.ts` with `TierId`, `isTierId`, `resolveTier`, `getTierAvailability`, and `validateTierCatalog`

## 2. Provider Strategy & Controller Refactor

- [x] 2.1 Refactor `LLMProvider` interface in `back-end/src/llm/types.ts` and provider implementations (`openai.ts`, `google.ts`, `anthropic.ts`) to accept `{ apiKey, model }` and throw `LLMProviderError`
- [x] 2.2 Refactor `back-end/src/llm/service.ts` and `llm.service.ts` to resolve `tier` and return `{ categories, failedVideoIds, failedVideos, tier, model, provider }`
- [x] 2.3 Update `back-end/src/llm/llm.controller.ts` and `llm.controller.spec.ts` for `/api/analyze/estimate` and `/api/analyze/categorize`

## 3. Front-End State, Tier Selector & Removal of BYOK

- [x] 3.1 Delete `front-end/src/lib/api-key-validation.ts` and its unit/property test files
- [x] 3.2 Update `front-end/src/store/useAppStore.ts` to replace `apiKey` with `selectedTier` and `tierEstimates` (persist version 2 migration)
- [x] 3.3 Create `front-end/src/components/analyze/TierSelector.tsx` and `TierSelector.test.tsx`
- [x] 3.4 Update `VideosClient.tsx`, `AnalyzeClient.tsx` (`AnalyzeClient.test.tsx`), and `LandingClient.tsx` (`page.test.tsx`)
