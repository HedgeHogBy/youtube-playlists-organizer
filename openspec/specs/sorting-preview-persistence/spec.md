# Sorting Preview Persistence Specification

## Purpose
Specifies durable client-side persistence of unexecuted sorting previews (AI categorization results plus user edits), interrupted-session detection and resumption, double-charge protection, playlist content drift detection, and preview session lifecycle cleanup.

## Data Model

```typescript
interface PreviewSession {
  playlistId: string;              // Key: one active preview per playlist
  playlistTitle: string;
  contentHash: string;             // SHA-256 of the playlist video IDs
  categories: CategorySuggestion[];
  videos?: Video[];
  videosCount: number;
  status: 'pending_review' | 'in_execution' | 'completed' | 'discarded';
  tokenEstimate?: TokenEstimate | null;
  tier?: 'fast' | 'quality' | null; // null for legacy sessions
  model?: string | null;            // resolved catalog model
  createdAt: string;               // ISO
  updatedAt: string;               // ISO, bumped on every edit
}
```

Storage helpers live in `front-end/src/lib/preview-session.ts` (re-exported from `front-end/src/lib/backup/preview-session.ts`).

## Requirements

### Requirement: 12.1 Sorting Preview Storage
The system SHALL persist the complete sorting preview session to durable browser storage (IndexedDB) immediately after successful AI categorization. Persistence failures SHALL be surfaced to the user as a non-blocking warning and SHALL NOT be silently ignored.

#### Scenario: Storing newly generated preview
- **GIVEN** AI categorization completes for a playlist
- **WHEN** the categorize response is received on `/analyze`
- **THEN** a preview session SHALL be stored containing playlist ID, title, video count, content hash, categories with assignments, tier and resolved model, timestamps, and status `pending_review`.

#### Scenario: Preserving user modifications
- **GIVEN** a stored preview session for the playlist under review
- **WHEN** the user renames, merges, splits, moves, or removes videos on `/review`
- **THEN** the stored session SHALL be updated (debounced) with the new categories and `updatedAt`
- **AND** each user edit SHALL result in a bounded number of writes (no self-triggering save loop).

#### Scenario: Loading legacy preview without tier
- **GIVEN** a stored session with no `tier`
- **WHEN** it is loaded
- **THEN** it SHALL be treated as valid and its tier SHALL be displayed as unknown.

### Requirement: 12.2 Interrupted Session Detection and Resumption
The system SHALL detect unexecuted preview sessions on the Dashboard and offer a clear resumption workflow.

#### Scenario: Displaying resume banner
- **GIVEN** an authenticated user with at least one `pending_review` session
- **WHEN** the user opens `/dashboard`
- **THEN** a `ResumePreviewBanner` SHALL show the playlist title, video count, category count, and elapsed time since creation
- **AND** the matching playlist card SHALL display a "Review Ready" badge.

#### Scenario: Resuming preview review
- **GIVEN** the resume banner is visible
- **WHEN** the user selects "Resume Review"
- **THEN** the session SHALL be loaded into the store (playlist, videos, categories, tier) and the user SHALL be routed to `/review`.

#### Scenario: Discarding unexecuted preview
- **GIVEN** the resume banner is visible
- **WHEN** the user selects "Discard" and confirms in the dialog
- **THEN** the session SHALL be deleted and the banner and badge SHALL disappear.

### Requirement: 12.3 Tier-Aware Double-Charge Protection
Before triggering a new LLM analysis, the system SHALL check for a `pending_review` session with a matching content hash and, if found, prompt the user to resume it instead of paying again.

#### Scenario: Existing preview found on /analyze
- **GIVEN** a pending session with the current content hash
- **WHEN** the user opens `/analyze`
- **THEN** a "Saved Sorting Preview Found" banner SHALL name the tier that produced it and offer "Resume Preview".

#### Scenario: Re-analyze prompt names the tier and cost
- **GIVEN** a pending session with the current content hash
- **WHEN** the user authorizes cost and clicks "Start Analysis"
- **THEN** a "Prevent Duplicate LLM Charges" prompt SHALL state the tier of the existing preview and the estimated charge for the currently selected tier
- **AND** offer "Resume Existing Preview (Free)", "Re-Analyze Anyway", and "Cancel".

### Requirement: 12.4 Preview Session Lifecycle and Cleanup
The system SHALL keep preview session status in sync with execution and remove completed sessions.

#### Scenario: Execution in progress
- **GIVEN** a pending session
- **WHEN** execution starts on `/execute`
- **THEN** the session status SHALL become `in_execution`.

#### Scenario: Completing preview session upon successful execution
- **GIVEN** an active session for the executed playlist
- **WHEN** execution (or resumed execution) completes successfully
- **THEN** the session SHALL be removed from storage and the store's active session cleared.

#### Scenario: Detecting playlist content drift
- **GIVEN** a stored session whose content hash differs from the playlist's current videos
- **WHEN** the user resumes it
- **THEN** the system SHALL warn that the playlist changed since the preview was generated
- **AND** offer to continue with the existing preview or start a new analysis.
