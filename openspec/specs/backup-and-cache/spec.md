# Backup and Cache Specification

## Purpose

Specifies playlist snapshot backup generation and JSON download, backup file validation and restore, SHA-256 content hashing for analysis caching, 30-day cache expiration, and resumable execution state.

## Requirements

### Requirement: 10.1 Create and Download Playlist Backup Snapshot

The system SHALL create a full snapshot of the selected playlist (including playlist metadata, video IDs, titles, positions, and video metadata) and allow the user to download it as a formatted JSON file.

#### Scenario: User downloads snapshot

- **GIVEN** a selected playlist with fetched videos
- **WHEN** the user triggers "Download Backup"
- **THEN** the system SHALL construct a `PlaylistSnapshot` object
- **AND** trigger a browser download with a sanitized filename (e.g., `watch-later_backup_2026-08-25.json`).

### Requirement: 10.2 Import and Validate Backup Snapshot

The system SHALL accept uploaded JSON backup files, validate their schema, verify video counts, and provide a preview of the videos to be restored before creating a new playlist.

#### Scenario: Valid snapshot uploaded

- **GIVEN** a user on the `/restore` page uploading a valid snapshot JSON file
- **WHEN** the system validates the file
- **THEN** the preview screen SHALL display the playlist title, date created, and the full list of preview videos with a "Restore Playlist" action.

#### Scenario: Corrupted or invalid JSON uploaded

- **GIVEN** an uploaded file with missing mandatory fields or invalid JSON
- **WHEN** validation runs
- **THEN** the system SHALL reject the file and display explicit validation error messages explaining the missing or invalid fields.

### Requirement: 10.3 Categorization Result Caching with Content Hash

The system SHALL cache AI categorization results keyed by `playlistId` and a SHA-256 `contentHash` computed from the sorted list of video IDs, recording the `tier` and resolved `model` used to produce the analysis.

#### Scenario: Re-analyzing an identical playlist within 30 days

- **GIVEN** a playlist that was previously analyzed and whose videos have not changed (identical content hash)
- **WHEN** the user opens the analysis step
- **THEN** the system SHALL detect the cached analysis (and any persisted sorting preview session)
- **AND** offer to instantly restore the cached categories or resume the existing preview without incurring new LLM token charges.

### Requirement: 10.4 Cache Expiration and Refresh Prompting

Analysis cache entries older than 30 days SHALL be treated as stale. The system SHALL prompt the user to refresh the analysis when viewing expired cache entries.

#### Scenario: Cache older than 30 days

- **GIVEN** a cached analysis older than 30 days
- **WHEN** the cache check executes
- **THEN** `isExpired` SHALL be `true`
- **AND** the UI SHALL inform the user that the cache is older than 30 days and recommend running fresh analysis.

### Requirement: 10.5 Resumable Execution State

The system SHALL persist incremental execution state (completed operations, pending operations, last successful index) so that interrupted executions (network failure, browser close) can be resumed from the point of interruption.

#### Scenario: Resuming interrupted execution

- **GIVEN** an execution that was interrupted after completing 15 of 30 operations
- **WHEN** the user returns to the `/execute` page
- **THEN** the system SHALL display the `ExecutionResumePrompt`
- **AND** clicking "Resume" SHALL continue execution starting from operation 16.
