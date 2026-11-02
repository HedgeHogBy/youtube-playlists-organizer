# Proposal: Managed LLM Tiers & Preview Persistence Review Fixes

## Motivation

Following the port of `2026-09-05-persist-sorting-preview-session` and `2026-10-14-managed-llm-tiers` to `youtube-playlists-organizer`, a thorough code review ([`REVIEW.md`](../../../REVIEW.md)) identified 4 critical bugs/security issues, 6 spec compliance gaps, 3 documentation/build cleanup items, and missing component/page unit tests.

## Scope

1. **Critical Fixes (C1–C4)**:
   - Restore `@UseGuards(AuthGuard('jwt'))` on `LlmController` so unauthenticated callers cannot spend operator-managed LLM keys.
   - Ignore client-supplied `costThresholdUsd` in `POST /api/analyze/categorize` so clients cannot bypass the server threshold check.
   - Fix `handleConfirmCost` stale closure in `AnalyzeClient.tsx` so "Confirm and Proceed" sends `costConfirmed: true` on the first click.
   - Fix infinite 300ms write loop in `ReviewClient.tsx` caused by `activePreviewSession` in the `useEffect` dependency array.
2. **Spec Compliance Gaps (G1–G6)**:
   - Migrate `preview-session.ts` storage from `localStorage` to IndexedDB (`PlaylistOrganizerDB`) and surface storage errors instead of swallowing `QuotaExceededError`.
   - Wire `hasPreviewContentDrifted` on session resume to warn when playlist content has changed.
   - Display `"unknown"` tier label for legacy preview sessions without a `tier`.
   - Remove remaining BYOK copy and legacy `INVALID_API_KEY` error code references.
   - Add server-side structured error logging in `LlmController.categorize` catch block.
   - Mark preview session status as `in_execution` when `/execute` starts.
3. **Documentation & Tests (D1–D3, T1–T5)**:
   - Align model tables in `back-end/src/llm/README.md` and `docs/steering/tech.md` with `back-end/src/llm-config.json`.
   - Remove staged `back-end/dist/tsconfig.tsbuildinfo` and add `dist/` to `back-end/.gitignore`.
   - Add unit tests for `PlaylistCard`/`PlaylistGrid` (`isReviewReady`), `DashboardClient` (resume/discard banner), `ReviewClient` (single debounced auto-save), `ExecuteClient` (`completePreviewSession`), and `LlmController` (JWT guard & server cost threshold).
