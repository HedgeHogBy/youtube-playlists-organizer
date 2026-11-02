# Review: Managed LLM Tiers & Sorting Preview Persistence Port

Reviewed against:

- [`PLAN.md`](../PLAN.md)
- `watch-list-sorter/openspec/changes/archive/2026-10-14-managed-llm-tiers`
- `watch-list-sorter/openspec/changes/archive/2026-09-05-persist-sorting-preview-session`

Status at review time: back-end `ts:check` + 494 tests pass, front-end `ts:check` + 534 tests pass.
The tests passing does **not** mean the work matches the spec. The findings below were missed by the current test suite.

Every fix below is tracked as a task in
[`openspec/changes/managed-tiers-review-fixes`](openspec/changes/managed-tiers-review-fixes/tasks.md).

---

## 🔴 Critical

### C1. `LlmController` lost its JWT auth guard (security regression)

- **Where**: [`llm.controller.ts`](back-end/src/llm/llm.controller.ts#L107)
- **Problem**: The original controller had `@UseGuards(AuthGuard('jwt'))`. The rewrite dropped it. `POST /api/analyze/categorize` is now **unauthenticated** and spends the **operator's** server-managed LLM keys, so anyone who can reach the backend can run up LLM costs. Every other controller (`cache`, `backup`, `execution`, `youtube`) is guarded.
- **Fix**: Restore `@UseGuards(AuthGuard('jwt'))` on the class. In `llm.controller.spec.ts`, use `.overrideGuard(AuthGuard('jwt'))`, and add a test that an unauthenticated request is rejected.

### C2. Clients can bypass the cost threshold

- **Where**: [`llm.controller.ts`](back-end/src/llm/llm.controller.ts#L437) (`body.costThresholdUsd ?? DEFAULT_COST_THRESHOLD_USD`)
- **Problem**: The spec says the **server** recomputes the cost and enforces the threshold. Right now a client can send `costThresholdUsd: 1e9` and skip the `402 COST_CONFIRMATION_REQUIRED` step. With managed keys, the operator pays for that.
- **Fix**: Ignore the client-supplied threshold on `categorize` and use only the server config (`DEFAULT_COST_THRESHOLD_USD` or an env override). `estimate` can keep echoing the server threshold.

### C3. "Confirm and Proceed" loops back into another 402

- **Where**: [`AnalyzeClient.tsx`](front-end/src/app/analyze/AnalyzeClient.tsx#L328-L333)
- **Problem**: `handleConfirmCost` calls `setCostConfirmed(true)` and then `handleStartAnalysis()` straight away. The closure still holds `costConfirmed === false`, so the request goes out unconfirmed and the server answers with another 402. The user has to click twice. (The watch-list-sorter tests work around the same bug instead of fixing it.)
- **Fix**: Have `handleStartAnalysis` take `{ bypassDoubleChargeCheck, costConfirmedOverride }` and call it with `costConfirmedOverride: true` from `handleConfirmCost`.

### C4. Review auto-save triggers itself in an endless write loop

- **Where**: [`ReviewClient.tsx`](front-end/src/app/review/ReviewClient.tsx#L64-L96)
- **Problem**: The effect depends on `activePreviewSession` and calls `setActivePreviewSession({...})` with a new object each time. That re-runs the effect, so storage is rewritten every 300 ms for as long as `/review` is open.
- **Fix**: Remove `activePreviewSession` from the dependencies. Read it with `useAppStore.getState()` inside the timer, or set the session returned by `updatePreviewSessionCategories`. Add a test that confirms only one write per edit.

---

## 🟠 Spec gaps (behaviour required by the source specs but not implemented)

### G1. Preview sessions are stored in `localStorage`, not IndexedDB

- **Where**: [`preview-session.ts`](front-end/src/lib/preview-session.ts#L31-L56)
- **Spec**: _"Sorting Preview Storage in IndexedDB"_. The design rejected `localStorage` because of its ~5 MB quota.
- **Problem**: Each session stores the full `videos[]`. `writeSessionsMap` **swallows `QuotaExceededError` silently**, so a large playlist can lose its preview without any warning. That is exactly the double-charge situation the feature exists to prevent.
- **Fix (recommended)**: Move to IndexedDB, either with native `indexedDB` (no new dependency) or with `dexie`, behind the same async API. Migrate existing `localStorage` entries once. Show a non-blocking warning toast if persisting fails.
- **Alternative**: Store sessions in the back-end with a Prisma `PreviewSession` model and a guarded `api/preview-sessions` controller. That fits this repo's NestJS + MySQL setup and also works across devices. It is a bigger change, so treat it as a separate decision.

### G2. Playlist content drift is never detected

- **Spec**: _"Detecting playlist content drift"_: when resuming, warn if the content hash changed.
- **Problem**: `hasPreviewContentDrifted` exists but nothing calls it. Resuming from the Dashboard never checks.
- **Fix**: On `/review`, after the videos are re-fetched (or on the Dashboard, comparing `playlist.videoCount` with `session.videosCount` as a quick check), show a warning with two choices: "Continue with existing preview" and "Re-analyze".

### G3. Legacy previews without a tier don't say "unknown"

- **Spec**: _"Loading legacy preview without tier → display its tier as unknown"_.
- **Where**: the `AnalyzeClient` banner and the double-charge dialog leave the tier text out entirely.
- **Fix**: Show "an unknown tier" when `session.tier` is null. Show the tier in `ResumePreviewBanner` as well.

### G4. Leftover BYOK wording (task 7.5 / 8.2)

- [`ReviewClient.tsx`](front-end/src/app/review/ReviewClient.tsx#L168): "billed to your provider" → "LLM tokens for this preview have already been consumed".
- [`app/analyze/page.tsx`](front-end/src/app/analyze/page.tsx#L1-L12): header comments still mention "API key input with validation".
- [`app/README.md`](front-end/src/app/README.md): "Provide their LLM API key".
- `INVALID_API_KEY` in `ErrorCodes`, `error-utils.ts` (front and back), and `components/error/README.md`. Replace it with `TIER_UNAVAILABLE`, `LLM_UNAVAILABLE`, and `LLM_RATE_LIMIT`, each with a user-safe message.
- `providers/openai.ts` doc comment: "Supports both sk- and sk-proj- API key formats".
- `test/arbitraries.ts` and `test/utils.ts` (front and back): the API-key arbitraries are no longer used. Delete them.

### G5. No server-side error logging on provider failures (task 5.3)

- **Spec**: _"Server key rejected by vendor → … log the failure server-side"_.
- **Fix**: In the `categorize` catch block, add `console.error(JSON.stringify({ event: 'categorization_failed', tier, provider, kind, status, message: scrubCredentials(msg) }))`.

### G6. `in_execution` status is never set

- `ExecuteClient` never calls `updatePreviewSessionStatus(id, 'in_execution')` when execution starts, so an interrupted execution still shows as plain "Review Ready".
- **Fix**: Mark the session `in_execution` on start and complete it on success. The banner should label `in_execution` sessions as "Execution in progress".

---

## 🟡 Documentation errors introduced by this port

### D1. Model names in the docs don't match `llm-config.json`

- [`back-end/src/llm/README.md`](back-end/src/llm/README.md#L28-L33) and [`docs/steering/tech.md`](docs/steering/tech.md#L25-L31) list `gpt-5.4-mini`, `claude-haiku-4.5`, `gpt-5.4`, and `gemini-3.8-pro`. The real catalog is:
  - **fast**: `gemini-3.8-flash` → `claude-haiku-5-5` → `gpt-6-luna`
  - **quality**: `claude-sonnet-5-5` → `gpt-6.1-sol` → `gemini-4-argon`
- The LLM README also still lists `groq.ts` (that file doesn't exist), mentions `GROQ_API_KEY` (not supported), and shows the old `LLMProvider` interface with `apiKey` and `supportsApiKey`.

### D2. Misleading comment in `types.ts`

- [`types.ts`](front-end/src/lib/types.ts#L171-L173) says "Preview sessions (persisted on the backend)". They are actually stored in the browser.

### D3. Build artifact staged for commit

- `back-end/dist/tsconfig.tsbuildinfo` is staged. Unstage it and add `dist/` to `back-end/.gitignore`.

---

## 🔵 Gaps against PLAN.md

| PLAN step                                  | Gap                                                                                       |
| ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| 3. `PlaylistCard`/`PlaylistGrid` (+ tests) | No tests for the `isReviewReady` badge or for `reviewReadyPlaylistIds`                    |
| 4. `DashboardClient` (+ tests)             | `DashboardClient.test.tsx` doesn't cover the banner, resume, or discard                   |
| 4. `ReviewClient` (+ tests)                | No test for the auto-sync (it would have caught C4) or for the billed banner              |
| 4. `ExecuteClient` (+ tests)               | No test that `completePreviewSession` runs on success                                     |
| 1. `llm.controller.spec.ts`                | No test asserting the auth guard (C1) or that the threshold ignores the client value (C2) |

## Minor / nice-to-have

- In mock mode, `estimate` returns real model names (`claude-sonnet-5-5`) with `provider: 'mock'`, but `getTierAvailability()` returns `mock-fast` / `mock-quality`. Use the synthetic `mock-*` model everywhere, as the spec asks.
- `loadPreviewSession` overwrites the user's saved `selectedTier` with the session's tier. Decide whether that's intended.
- "Restore Cached Analysis" does not create or refresh a preview session.
