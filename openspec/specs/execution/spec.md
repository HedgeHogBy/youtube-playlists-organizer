# Execution Specification

## Purpose

Specifies automated execution of playlist operations on YouTube (creating target playlists, adding videos, resolving title collisions, moving/removing source videos, and tracking execution state).

## Requirements

### Requirement: 7.1 Automated Playlist Creation and Video Insertion

The system SHALL create new YouTube playlists for categories that do not map to existing playlists, and insert assigned videos into the respective target playlists via the YouTube Data API.

#### Scenario: Executing organization batch

- **GIVEN** approved categories containing video assignments
- **WHEN** execution starts
- **THEN** the system SHALL create any required new playlists on YouTube
- **AND** sequentially insert videos into their target playlists
- **AND** emit real-time progress events after each insertion.

### Requirement: 7.2 Playlist Name Conflict Resolution

When a requested category matches the name of an existing user playlist that was not explicitly linked, the system SHALL prompt the user to choose between reusing the existing playlist, renaming the new playlist, or skipping.

#### Scenario: Collision on playlist title

- **GIVEN** a category titled "Cooking" when the user already has a playlist named "Cooking"
- **WHEN** execution prepares playlist targets
- **THEN** the system SHALL present collision options: "Merge into existing", "Create as 'Cooking (1)'", or "Specify custom name".

### Requirement: 7.3 Backup Verification Before Source Removal

When the user chooses to remove videos from the source playlist (e.g. clearing organized videos out of "Watch Later"), the system SHALL verify that a snapshot backup was successfully created and confirmed before performing delete operations.

#### Scenario: Attempting source deletion without backup

- **GIVEN** an execution plan configured to remove items from source
- **AND** no confirmed backup exists in state
- **WHEN** the user initiates execution
- **THEN** the system SHALL halt execution and prompt the user to download/confirm a backup snapshot before continuing.

### Requirement: 7.4 Execution Summary and Partial Failure Reporting

Upon execution completion, the system SHALL display a comprehensive summary detailing created playlists, successfully moved videos, and any operations that failed.

#### Scenario: Execution finishes with partial failure

- **GIVEN** an execution where 48 out of 50 video operations succeeded and 2 failed due to private/deleted video status
- **WHEN** the process finishes
- **THEN** the UI SHALL show a success badge for 48 videos and list the 2 failed videos with actionable error descriptions and a "Retry Failed" action.

### Requirement: 7.5 Preview Session Completion on Execution

When YouTube playlist execution (or resumed execution) completes successfully for an organized playlist, the system SHALL mark completed and remove the corresponding sorting preview session in browser storage and clear `activePreviewSession` in the store so it is no longer offered as a pending review on the Dashboard.

#### Scenario: Cleaning up preview session after execution

- **GIVEN** an active sorting preview session for playlist `p1`
- **WHEN** `/execute` finishes all playlist operations for `p1`
- **THEN** `completePreviewSession('p1')` and `clearActivePreviewSession()` SHALL be invoked
- **AND** returning to `/dashboard` SHALL no longer show `p1` in the `ResumePreviewBanner`.
