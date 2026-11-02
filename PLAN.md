# Implementation Plan: Persist Sorting Preview Session & Managed LLM Tiers

This document provides the analysis and step-by-step implementation plan for porting the two OpenSpec changes from `watch-list-sorter` to `youtube-playlists-organizer`:

1. **[`2026-09-05-persist-sorting-preview-session`](./openspec/changes/archive/2026-09-05-persist-sorting-preview-session)**
2. **[`2026-10-14-managed-llm-tiers`](./openspec/changes/archive/2026-10-14-managed-llm-tiers)**

---

## 1. Analysis of Changes & Current State in `youtube-playlists-organizer`

### 1.1 Feature 1: Persist Sorting Preview Session (`2026-09-05-persist-sorting-preview-session`)

- **Goal**: Persist LLM categorization results (`categories`, `videos`, `contentHash`, `tokenEstimate`, `tier`, `model`, `status`) durably on the client so users can close the browser, return later, and resume their sorting preview on `/review` without paying for duplicate LLM calls.
- **Key Capabilities Required**:
  - Durable preview session storage (`savePreviewSession`, `getPreviewSession`, `getActivePreviewSessions`, `getLatestPendingPreviewSession`, `updatePreviewSessionCategories`, `updatePreviewSessionStatus`, `discardPreviewSession`, `completePreviewSession`, `hasPreviewContentDrifted`).
  - Automatic persistence when `/analyze` completes and real-time syncing when category edits (rename, merge, split, move, remove) happen on `/review`.
  - Session lifecycle cleanup (`completePreviewSession` / `discardPreviewSession`) when execution finishes on `/execute` or when discarded on `/dashboard`.
  - Dashboard `ResumePreviewBanner` and `Review Ready` badge on `PlaylistCard` / `PlaylistGrid`.
  - Billing clarity notices on `/videos`, `/analyze` (existing session banner + duplicate charge prevention confirmation modal), and `/review` ("AI Analysis Complete & Billed" banner).

### 1.2 Feature 2: Managed LLM Tiers (`2026-10-14-managed-llm-tiers`)

- **Goal**: Replace Bring-Your-Own-API-Key (BYOK) with server-managed LLM provider credentials and two user-selectable model tiers: **Fast** (`fast`) and **High Quality** (`quality`).
- **Key Capabilities Required**:
  - **Model Catalog**: October 2026 models (`gpt-6-luna`, `gpt-6.1-sol`, `gemini-3.8-flash`, `gemini-4-argon`, `claude-haiku-5-5`, `claude-sonnet-5-5`), `tiers` (`fast`, `quality`), `defaults.tier = "fast"`.
  - **Server Credential Management & Tier Resolution**: Read `OPENAI_API_KEY`, `GEMINI_API_KEY`/`GOOGLE_API_KEY`, `ANTHROPIC_API_KEY` exclusively on the backend; resolve tiers in candidate priority order; never leak credentials in responses or logs.
  - **Estimate & Categorize Endpoints**:
    - `POST /api/analyze/estimate` (and `/api/llm/estimate`): Return per-tier cost estimates (`tiers`, `defaultTier`, `thresholdUsd`), supporting `MOCK_MODE`.
    - `POST /api/analyze/categorize` (and `/api/llm/categorize`): Reject `apiKey` in request body with `400 INVALID_REQUEST`, validate `tier` (`400 INVALID_TIER`), enforce `MAX_VIDEOS_PER_ANALYSIS` (`400 MAX_VIDEOS_EXCEEDED`), resolve tier (`503 TIER_UNAVAILABLE`), enforce cost threshold confirmation (`402 COST_CONFIRMATION_REQUIRED`), map provider errors (`auth` -> `503 LLM_UNAVAILABLE`, `rate_limit` -> `429 LLM_RATE_LIMIT`), scrub credentials from errors, and return `{ categories, failedVideoIds, failedVideos, totalVideos, categorizedCount, provider, tier, model }`.
  - **Front-End Removal of BYOK & Tier Selection UI**:
    - Remove `api-key-validation` module and `apiKey` from Zustand store (with persist v2 migration).
    - Add `TierSelector` component on `/analyze`, per-tier cost breakdown on `/videos`, cost authorization checkbox on `/analyze`, and updated copy on `/` (`LandingClient`).

### 1.3 Inventory: Already Implemented vs. Remaining in `youtube-playlists-organizer`

| Area                                                                      | Status      | Details                                                                                                                                                                                                                        |
| :------------------------------------------------------------------------ | :---------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `back-end/src/llm-config.json`                                            | **Done**    | Updated with Oct 2026 models, `tiers` (`fast`, `quality`), and `defaults.tier`.                                                                                                                                                |
| `back-end/src/tokens.ts`                                                  | **Done**    | Added `LLMTierConfig`, `LLMTierCandidate`, `estimateTokensForModel`, `estimateTokensForTier`, `getLLMConfig`.                                                                                                                  |
| `back-end/src/llm/server-config.ts`                                       | **Done**    | Added `getProviderCredential`, `getConfiguredProviders`, `getConfiguredCredentialValues`, `isMockMode`, `getMaxVideosPerAnalysis`.                                                                                             |
| `back-end/src/llm/tiers.ts`                                               | **Done**    | Added `TierId`, `isTierId`, `getTierCatalog`, `getDefaultTier`, `validateTierCatalog`, `resolveTier`, `getTierAvailability`.                                                                                                   |
| `back-end/src/llm/types.ts` & `providers/*`                               | **Done**    | Updated `LLMInvocation`, `LLMProviderError`, and OpenAI/Google/Anthropic providers + `analysis-failure-handler.ts`.                                                                                                            |
| `front-end/src/lib/api-key-validation*`                                   | **Done**    | Removed BYOK validation files and tests.                                                                                                                                                                                       |
| `front-end/src/lib/types.ts`                                              | **Done**    | Added `TierId`, `TierEstimate`, `TierEstimatesResponse`, `PreviewSessionStatus`, `PreviewSession`, and `tier`/`model` on `AnalysisCache`.                                                                                      |
| `front-end/src/store/useAppStore.ts`                                      | **Partial** | Removed `apiKey`/`setApiKey`; added `selectedTier`, `tierEstimates`, `activePreviewSession`, `loadPreviewSession`, and v2 persist migration. (Can add `resumePreviewSession`/`clearActivePreviewSession` convenience aliases). |
| `back-end/src/llm/service.ts`, `llm.service.ts`, `index.ts`, `openai.ts`  | **Pending** | Still references removed `detectProviderForApiKey` and `provider.supportsApiKey`. Needs refactoring to tier-based execution.                                                                                                   |
| `back-end/src/llm/llm.controller.ts`                                      | **Pending** | Still uses `apiKey` body parameter and stub `estimate` endpoint under `api/llm`. Needs full `estimate` and `categorize` implementation for `/api/analyze/*` and `/api/llm/*`.                                                  |
| `back-end` Unit & Property Tests                                          | **Pending** | Existing tests (`google.spec.ts`, `llm.spec.ts`, `analysis-failure-handler*.spec.ts`) fail due to signature changes; new tests needed for `server-config`, `tiers`, and `llm.controller`.                                      |
| `front-end/src/lib/preview-session.ts`                                    | **Pending** | Needs client-side preview session persistence module + unit tests (`preview-session.test.ts`).                                                                                                                                 |
| `front-end/src/components/analyze/TierSelector.tsx`                       | **Pending** | Needs component + unit tests (`TierSelector.test.tsx`).                                                                                                                                                                        |
| `front-end/src/components/playlist/ResumePreviewBanner.tsx`               | **Pending** | Needs component + unit tests (`ResumePreviewBanner.test.tsx`).                                                                                                                                                                 |
| `front-end/src/components/playlist/PlaylistCard.tsx` & `PlaylistGrid.tsx` | **Pending** | Needs `isReviewReady` ("Review Ready" badge) and `reviewReadyPlaylistIds` prop + tests.                                                                                                                                        |
| `front-end/src/app/dashboard/DashboardClient.tsx`                         | **Pending** | Needs active preview session loading, `ResumePreviewBanner`, Resume/Discard handlers, and `reviewReadyPlaylistIds` integration + tests.                                                                                        |
| `front-end/src/app/videos/VideosClient.tsx`                               | **Pending** | Needs `POST /api/analyze/estimate` integration, per-tier cost display, and billing clarity notice.                                                                                                                             |
| `front-end/src/app/analyze/AnalyzeClient.tsx`                             | **Pending** | Currently broken (imports deleted `api-key-validation` and `state.apiKey`). Needs `TierSelector`, cost confirmation checkbox, existing preview banner, duplicate-charge modal, and preview session persistence + tests.        |
| `front-end/src/app/review/ReviewClient.tsx`                               | **Pending** | Needs real-time syncing of category edits to preview session storage and "AI Analysis Complete & Billed" notice + tests.                                                                                                       |
| `front-end/src/app/execute/ExecuteClient.tsx`                             | **Pending** | Needs `completePreviewSession` cleanup when execution completes + tests.                                                                                                                                                       |
| `front-end/src/app/LandingClient.tsx`                                     | **Pending** | Needs replacement of BYOK section with Tiered AI Categorization notice + test updates.                                                                                                                                         |
| `front-end` Store & Auth Tests                                            | **Pending** | Update `useAppStore.test.ts` and `UserMenu.test.tsx` to remove `setApiKey` calls and test tier/preview session state.                                                                                                          |
| Documentation                                                             | **Pending** | Update `README.md`, `front-end/src/store/README.md`, `back-end/src/llm/README.md`, `docs/steering/tech.md`.                                                                                                                    |

---

## 2. Step-by-Step Implementation Plan

### Step 1: Complete Back-End Managed LLM Tiers (`back-end/src/`)

1. **Refactor `back-end/src/llm/service.ts`**:
   - Replace `apiKey` and `providerId` in `CategorizeVideosOptions` with `tier: TierId`.
   - Remove `detectProviderForApiKey`.
   - Resolve the tier via `resolveTier(tier)`. Throw `TierUnavailableError` if no provider is configured for the tier.
   - Invoke `resolved.provider.categorizeVideos(videos, { apiKey: resolved.credential, model: resolved.apiModelId }, mergedConfig)` (or mock categorization when `isMockMode()` is enabled).
   - Return `CategorizationWithTierResult` (`CategorizationResult & { tier: TierId; model: string; provider: string }`).
2. **Update `back-end/src/llm/index.ts`, `back-end/src/llm/llm.service.ts`, and `back-end/src/openai.ts`**:
   - Export tier-based functions and types (`TierId`, `isTierId`, `getTierCatalog`, `getDefaultTier`, `validateTierCatalog`, `resolveTier`, `getTierAvailability`, `TierUnavailableError`).
   - Update `LlmService` to expose `estimateTiers(videos)` and `categorize(options)`.
3. **Update `back-end/src/llm/llm.controller.ts`**:
   - Bind controller to `@Controller(['api/analyze', 'api/llm'])` so frontend requests to `/api/analyze/estimate` and `/api/analyze/categorize` as well as `/api/llm/*` are handled.
   - Implement `POST estimate`:
     - Validate `videos` array (`400 INVALID_REQUEST` if missing/invalid).
     - Support `isMockMode()` with deterministic per-tier estimates where `quality.estimatedCostUsd > fast.estimatedCostUsd`.
     - Compute per-tier estimates across `getTierCatalog()` using `resolveTier()`, `estimateTokensForTier()`, `estimateTokensWithBreakdown()`, and `checkCostThreshold()`.
     - Return `{ tiers, defaultTier, thresholdUsd }`.
   - Implement `POST categorize`:
     - Reject requests containing `apiKey` (`400 INVALID_REQUEST`).
     - Validate `videos` non-empty array (`400 INVALID_REQUEST`) and `videos.length <= getMaxVideosPerAnalysis()` (`400 MAX_VIDEOS_EXCEEDED`).
     - Validate `isTierId(tier)` (`400 INVALID_TIER`).
     - Support `isMockMode()` returning deterministic mock categories with `tier`, `model`, and `provider: 'mock'`.
     - Resolve tier via `resolveTier(tier)` (`503 TIER_UNAVAILABLE` if null).
     - Check cost threshold via `estimateTokensWithBreakdown` + `checkCostThreshold`; if exceeded and `!costConfirmed`, return `402 COST_CONFIRMATION_REQUIRED`.
     - Call `categorizeVideos({ videos, tier, config: { existingPlaylists } })`.
     - Map `LLMProviderError`: `auth` -> `503 LLM_UNAVAILABLE`, `rate_limit` -> `429 LLM_RATE_LIMIT`, others -> `500 INTERNAL_ERROR`. Scrub any configured credential strings from error messages before responding.
4. **Update & Add Back-End Tests**:
   - Update `back-end/src/llm/providers/google.spec.ts`, `back-end/src/llm/llm.spec.ts`, `back-end/src/llm/analysis-failure-handler.spec.ts`, and `back-end/src/llm/analysis-failure-handler.property.spec.ts`.
   - Add unit tests for `server-config.ts`, `tiers.ts`, and `llm.controller.ts` (covering estimate, categorize, error mapping, and credential non-leakage).

### Step 2: Implement Sorting Preview Session Persistence (`front-end/src/lib/`)

1. **Create `front-end/src/lib/preview-session.ts`** (and re-export in `front-end/src/lib/backup/preview-session.ts` for path compatibility):
   - Implement durable client-side storage for `PreviewSession` records keyed by `playlistId`.
   - Implement `savePreviewSession`, `getPreviewSession`, `getActivePreviewSessions`, `getLatestPendingPreviewSession`, `updatePreviewSessionCategories`, `updatePreviewSessionStatus`, `discardPreviewSession`, `completePreviewSession`, and `hasPreviewContentDrifted`.
2. **Update `front-end/src/store/useAppStore.ts`**:
   - Ensure `loadPreviewSession` (and alias `resumePreviewSession` / `clearActivePreviewSession`) cleanly restores `selectedPlaylist`, `videos`, `categories`, `selectedTier`, `tokenEstimate`, and `activePreviewSession`.
3. **Create Unit Tests (`front-end/src/lib/preview-session.test.ts`)**:
   - Test saving, retrieving, updating categories, completing, discarding, content drift detection, and tier/model metadata retention.

### Step 3: Implement & Update Front-End Components (`front-end/src/components/`)

1. **Create `front-end/src/components/analyze/TierSelector.tsx` & `TierSelector.test.tsx`**:
   - Render Fast and High Quality tier cards with descriptions, token count, estimated USD cost, Exceeds threshold badge, Unavailable badge + disabled state, and alert when all tiers are unavailable.
2. **Create `front-end/src/components/playlist/ResumePreviewBanner.tsx` & `ResumePreviewBanner.test.tsx`**:
   - Render prominent banner showing playlist title, video count, category count, relative timestamp, zero-additional-LLM-cost notice, and "Resume Preview" / "Discard" buttons.
3. **Update `front-end/src/components/playlist/PlaylistCard.tsx` & `PlaylistGrid.tsx` (and tests)**:
   - Add `isReviewReady?: boolean` prop to `PlaylistCard` to display a "Review Ready" badge.
   - Add `reviewReadyPlaylistIds?: Set<string>` prop to `PlaylistGrid` and pass `isReviewReady` down to each `PlaylistCard`.

### Step 4: Update Front-End Pages & Client Views (`front-end/src/app/`)

1. **Update `front-end/src/app/dashboard/DashboardClient.tsx` & `DashboardClient.test.tsx`**:
   - Load active preview sessions on mount via `getActivePreviewSessions()`.
   - Render `ResumePreviewBanner` when a pending session exists; wire "Resume Preview" (`loadPreviewSession` + `router.push('/review')`) and "Discard" (`discardPreviewSession` + state update).
   - Pass `reviewReadyPlaylistIds` to `PlaylistGrid`.
2. **Update `front-end/src/app/videos/VideosClient.tsx`**:
   - Fetch per-tier estimates from `POST /api/analyze/estimate` when videos load.
   - Save `tierEstimates` in `useAppStore` and update `tokenEstimate` for the active/default tier.
   - Render per-tier cost estimates (Fast vs. High Quality) and the billing lifecycle notice ("LLM charges are incurred exclusively during preview generation...").
3. **Update `front-end/src/app/analyze/AnalyzeClient.tsx` & create `AnalyzeClient.test.tsx`**:
   - Remove all BYOK inputs, key validation, and `apiKey` store references.
   - Fetch `/api/analyze/estimate` if `tierEstimates` is not yet populated.
   - Render `TierSelector` and cost authorization checkbox (`I authorize an estimated $X for the <Fast|High Quality> tier`).
   - Check for existing pending preview session via `getPreviewSession(selectedPlaylist.id)`; show "Saved Sorting Preview Found" banner with "Resume Saved Preview" button and intercept "Start Analysis" with a "Prevent Duplicate LLM Charges" confirmation modal showing the existing preview's tier and the selected tier's estimated cost.
   - Call `POST /api/analyze/categorize` with `{ videos, tier: selectedTier, existingPlaylists, costConfirmed }`.
   - Persist result in both `AnalysisCache` and `savePreviewSession` (including `tier` and `model`), and set `activePreviewSession`.
4. **Update `front-end/src/app/review/ReviewClient.tsx` & `ReviewClient.test.tsx`**:
   - Sync category modifications (rename, merge, split, move, remove) to the active preview session via `updatePreviewSessionCategories`.
   - Render the "AI Analysis Complete & Billed" confirmation banner explaining that editing categories and executing playlist changes incur zero additional LLM fees.
5. **Update `front-end/src/app/execute/ExecuteClient.tsx` & `ExecuteClient.test.tsx`**:
   - Call `completePreviewSession(selectedPlaylist.id)` and `setActivePreviewSession(null)` upon successful execution completion (both initial execution and resumed execution).
6. **Update `front-end/src/app/LandingClient.tsx` & `front-end/src/app/page.test.tsx`**:
   - Replace "Bring Your Own API Key" card with "Tiered AI Categorization" card.
7. **Fix Store & Auth Tests**:
   - Update `front-end/src/store/useAppStore.test.ts` and `front-end/src/components/auth/UserMenu.test.tsx` to remove `apiKey`/`setApiKey` references and add tests for `selectedTier`, `tierEstimates`, `activePreviewSession`, `loadPreviewSession`, and v2 store migration.

### Step 5: Update Documentation & Run Full Verification

1. Update `README.md`, `front-end/src/store/README.md`, `back-end/src/llm/README.md`, and `docs/steering/tech.md`.
2. Run type-checking and test suites across both workspaces (`back-end` and `front-end`) and verify everything passes cleanly.
