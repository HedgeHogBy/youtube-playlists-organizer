# Design: Persist Sorting Preview Session

## Architecture & Data Flow

```
[ /analyze (Categorize Success) ]
        │
        ▼
savePreviewSession({ playlistId, videos, categories, contentHash, tier, model })
        │
        ├──► [ /dashboard ] ──► getActivePreviewSessions()
        │                        ├── ResumePreviewBanner (Resume / Discard)
        │                        └── PlaylistGrid ("Review Ready" badge)
        │
        ├──► [ /review ]    ──► updatePreviewSessionCategories() (debounced 300ms)
        │
        └──► [ /execute ]   ──► completePreviewSession() & clearActivePreviewSession()
```

## Data Model (`PreviewSession`)

Defined in `front-end/src/lib/types.ts` and managed by `front-end/src/lib/preview-session.ts`:

- `playlistId`: Primary key (one active preview per playlist)
- `playlistTitle`: Display name of the playlist
- `contentHash`: SHA-256 hash of video IDs
- `categories`: `CategorySuggestion[]` (kept in sync with user edits)
- `videos`: `Video[]`
- `videosCount`: Number of videos in the preview
- `status`: `'pending_review' | 'in_execution' | 'completed' | 'discarded'`
- `tokenEstimate`: `TokenEstimate | null`
- `tier`: `'fast' | 'quality' | null`
- `model`: `string | null`
- `createdAt` / `updatedAt`: ISO timestamps

## Payment & Cost Timing

1. **Analysis Phase (`/analyze`)**: LLM tokens are consumed when `/api/analyze/categorize` runs.
2. **Review Phase (`/review`)**: Category renames, merges, splits, and video reassignments happen locally and sync to the stored preview session with zero LLM calls.
3. **Execution Phase (`/execute`)**: Uses YouTube Data API v3 quota only; incurs zero LLM fees.
