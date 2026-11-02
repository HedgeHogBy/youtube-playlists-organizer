# Design: Managed LLM Tiers & Preview Persistence Review Fixes

See [`REVIEW.md`](../../../REVIEW.md) for exact file and line references for each finding.

## Key Technical Decisions

### 1. Guarding `LlmController` (`C1`) and Enforcing Server Cost Threshold (`C2`)

- Apply `@UseGuards(AuthGuard('jwt'))` at the controller level on `LlmController`, matching `CacheController`, `BackupController`, `ExecutionController`, and `YoutubeController`.
- In `LlmController.categorize`, compute `thresholdUsd` strictly from server configuration (`DEFAULT_COST_THRESHOLD_USD` or `process.env.COST_THRESHOLD_USD`), ignoring `body.costThresholdUsd`.

### 2. Fixing Stale Closure on Cost Confirmation (`C3`)

- Change `handleStartAnalysis` in `AnalyzeClient.tsx` to `handleStartAnalysis(options?: { bypassDoubleChargeCheck?: boolean; costConfirmedOverride?: boolean })`.
- In `handleConfirmCost()`, invoke `handleStartAnalysis({ costConfirmedOverride: true })` so the immediate `fetch('/api/analyze/categorize')` payload includes `costConfirmed: true`.

### 3. Breaking the Auto-Save Loop on `/review` (`C4`)

- In `ReviewClient.tsx`, remove `activePreviewSession` from the auto-save `useEffect` dependency list (`[categories, selectedPlaylistId, setActivePreviewSession]`).
- Inside the debounced callback, read `useAppStore.getState().activePreviewSession` (or use the `PreviewSession` returned by `updatePreviewSessionCategories`) and only update when `categories` actually changed.

### 4. Durable IndexedDB Storage (`G1`)

- Implement an IndexedDB object store (`previewSessions`, keyPath `playlistId`) inside `front-end/src/lib/preview-session.ts` with automatic fallback for test environments lacking `indexedDB`.
