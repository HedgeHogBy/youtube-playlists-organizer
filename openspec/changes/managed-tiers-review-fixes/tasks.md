# Tasks: Managed LLM Tiers & Preview Persistence Review Fixes

## 1. Critical Security & Functional Fixes

- [x] 1.1 (C1) Restore `@UseGuards(AuthGuard('jwt'))` on `LlmController` in `back-end/src/llm/llm.controller.ts` and add guard verification in `llm.controller.spec.ts`
- [x] 1.2 (C2) Ignore client-supplied `costThresholdUsd` in `LlmController.categorize` (`back-end/src/llm/llm.controller.ts`) and add unit test in `llm.controller.spec.ts`
- [x] 1.3 (C3) Pass `costConfirmedOverride: true` in `handleConfirmCost` (`front-end/src/app/analyze/AnalyzeClient.tsx`) and verify single-click confirmation in `AnalyzeClient.test.tsx`
- [x] 1.4 (C4) Remove `activePreviewSession` from the auto-save `useEffect` dependencies in `front-end/src/app/review/ReviewClient.tsx` and add unit test in `ReviewClient.test.tsx`

## 2. Spec Compliance Gaps

- [x] 2.1 (G1) Back `front-end/src/lib/preview-session.ts` with IndexedDB (`PlaylistOrganizerDB.previewSessions`) and surface quota/storage errors instead of silently swallowing them
- [x] 2.2 (G2) Check `hasPreviewContentDrifted` when resuming a preview session and render a drift warning banner with "Continue with Existing Preview" and "Start New Analysis" actions
- [x] 2.3 (G3) Display `"unknown"` tier for legacy preview sessions (`tier: null`) in `AnalyzeClient.tsx` and `ResumePreviewBanner.tsx`
- [x] 2.4 (G4) Replace remaining BYOK wording in `ReviewClient.tsx`, `front-end/src/app/analyze/page.tsx`, `front-end/src/app/README.md`, `back-end/src/llm/providers/openai.ts`, and add managed-tier error codes (`TIER_UNAVAILABLE`, `LLM_UNAVAILABLE`, `LLM_RATE_LIMIT`)
- [x] 2.5 (G5) Log provider errors server-side (with `scrubCredentials`) in `LlmController.categorize` catch block
- [x] 2.6 (G6) Call `updatePreviewSessionStatus(playlistId, 'in_execution')` when execution begins in `ExecuteClient.tsx`

## 3. Documentation, Build Hygiene & Test Coverage

- [x] 3.1 (D1, D2) Update `back-end/src/llm/README.md`, `docs/steering/tech.md`, and `front-end/src/lib/types.ts` comments to match `back-end/src/llm-config.json` (`gpt-6-luna`, `gpt-6.1-sol`, `claude-haiku-5-5`, `claude-sonnet-5-5`, `gemini-3.8-flash`, `gemini-4-argon`, no Groq)
- [x] 3.2 (D3) Remove `back-end/dist/tsconfig.tsbuildinfo` from git index and add `/dist` to `back-end/.gitignore`
- [x] 3.3 (T1–T4) Add unit tests in `PlaylistCard.test.tsx`, `PlaylistGrid.test.tsx`, `DashboardClient.test.tsx`, `ReviewClient.test.tsx`, and `ExecuteClient.test.tsx` for preview session persistence and "Review Ready" badge behaviors
