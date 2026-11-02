# Tasks: Persist Sorting Preview Session

## 1. Storage Utilities & Store Integration

- [x] 1.1 Create `front-end/src/lib/preview-session.ts` (and re-export in `front-end/src/lib/backup/preview-session.ts`) with `savePreviewSession`, `getPreviewSession`, `getActivePreviewSessions`, `getLatestPendingPreviewSession`, `updatePreviewSessionCategories`, `updatePreviewSessionStatus`, `discardPreviewSession`, `completePreviewSession`, and `hasPreviewContentDrifted`
- [x] 1.2 Add unit tests in `front-end/src/lib/preview-session.test.ts`
- [x] 1.3 Update `front-end/src/store/useAppStore.ts` with `activePreviewSession`, `setActivePreviewSession`, `loadPreviewSession`, `resumePreviewSession`, and `clearActivePreviewSession`

## 2. Analysis, Review & Execution Lifecycle

- [x] 2.1 Persist preview session in `front-end/src/app/analyze/AnalyzeClient.tsx` immediately after categorization succeeds
- [x] 2.2 Implement existing-preview banner and double-charge confirmation dialog in `AnalyzeClient.tsx`
- [x] 2.3 Add billing lifecycle notices in `VideosClient.tsx`, `AnalyzeClient.tsx`, and `ReviewClient.tsx`
- [x] 2.4 Auto-synchronize category edits on `ReviewClient.tsx` via `updatePreviewSessionCategories`
- [x] 2.5 Mark preview session completed in `ExecuteClient.tsx` via `completePreviewSession` and `clearActivePreviewSession`

## 3. Dashboard Resumption UX

- [x] 3.1 Create `front-end/src/components/playlist/ResumePreviewBanner.tsx` and `ResumePreviewBanner.test.tsx`
- [x] 3.2 Update `PlaylistCard.tsx` and `PlaylistGrid.tsx` to display the "Review Ready" badge for playlists in `reviewReadyPlaylistIds`
- [x] 3.3 Integrate `ResumePreviewBanner` and `reviewReadyPlaylistIds` into `front-end/src/app/dashboard/DashboardClient.tsx`
