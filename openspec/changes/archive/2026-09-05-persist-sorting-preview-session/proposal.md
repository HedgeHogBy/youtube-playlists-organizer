# Proposal: Persist Sorting Preview Session

## Motivation & Background

When a user initiates AI-powered playlist categorization, LLM analysis is executed and token costs are incurred immediately during preview generation. If the user's session is interrupted after preview creation (accidental tab close, browser crash, session timeout, or navigation away) before executing the sorting on YouTube, the user risks losing their unexecuted preview results and paying twice to re-analyze the identical video set.

## Scope of Changes

- **Client-Side Preview Session Storage (`front-end/src/lib/preview-session.ts`)**: Persist complete sorting preview states (`playlistId`, `playlistTitle`, `videos`, `videosCount`, `categories`, `contentHash`, `tokenEstimate`, `tier`, `model`, `status`, `createdAt`, `updatedAt`) in browser storage.
- **Dashboard Resumption UX (`DashboardClient.tsx`, `ResumePreviewBanner.tsx`, `PlaylistCard.tsx`, `PlaylistGrid.tsx`)**: Query active preview sessions on mount, display a prominent `ResumePreviewBanner` ("Resume Review" and "Discard" with confirmation dialog), and render a "Review Ready" badge on matching playlist cards.
- **Double-Charge Protection (`AnalyzeClient.tsx`)**: Check for existing `pending_review` preview sessions matching the playlist's `contentHash` before initiating LLM calls, displaying an existing-preview banner and a "Prevent Duplicate LLM Charges" confirmation prompt.
- **Real-Time Category Sync & Billing Clarity (`VideosClient.tsx`, `ReviewClient.tsx`, `ExecuteClient.tsx`)**: Auto-save user category modifications on `/review`, display clear billing lifecycle notices across `/videos`, `/analyze`, and `/review`, and complete/remove the preview session upon execution completion on `/execute`.
