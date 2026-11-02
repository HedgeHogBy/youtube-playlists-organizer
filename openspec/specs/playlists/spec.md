# Playlists Specification

## Purpose

Specifies retrieval, display, and management of user YouTube playlists and playlist video items, including Watch Later prioritization, metadata extraction, pagination, and virtualized list rendering.

## Requirements

### Requirement: 2.1 Fetch User Playlists

The system SHALL retrieve all playlists owned by or accessible to the authenticated user from the YouTube Data API v3.

#### Scenario: Successful playlist list retrieval

- **GIVEN** an authenticated user
- **WHEN** the dashboard loads or requests playlist data
- **THEN** the system SHALL return the user's playlists including `id`, `title`, `description`, `itemCount`, `thumbnails`, and `updatedAt`.

### Requirement: 2.2 Watch Later Playlist Prioritization

The system SHALL identify and prioritize the user's "Watch Later" playlist, displaying it first in the UI with distinctive visual indicators.

#### Scenario: Displaying playlists with Watch Later

- **GIVEN** a list of user playlists containing a Watch Later playlist
- **WHEN** the playlist grid is rendered
- **THEN** the Watch Later playlist SHALL appear at index 0 of the grid
- **AND** it SHALL feature an amber highlight badge distinguishing it from custom playlists.

### Requirement: 2.3 Fetch Playlist Video Items with Pagination

The system SHALL retrieve all videos contained in a selected playlist, handling API pagination transparently while reporting loading progress.

#### Scenario: Fetching large playlist

- **GIVEN** a playlist containing more than 50 videos
- **WHEN** the user selects the playlist for organization
- **THEN** the system SHALL fetch pages of up to 50 items sequentially using YouTube API page tokens
- **AND** the system SHALL emit progress updates `(currentFetched, totalCount)` to update the progress indicator.

### Requirement: 2.4 Video Metadata Extraction and Duration Formatting

The system SHALL extract and structure video metadata needed for AI analysis (title, description, tags, channel, duration, publication date) and convert ISO 8601 duration strings into human-readable time formats.

#### Scenario: ISO 8601 duration conversion

- **GIVEN** a video with ISO duration `PT1H23M45S`
- **WHEN** the video preview card renders
- **THEN** the formatted duration overlay SHALL display `1:23:45`.

#### Scenario: Sub-hour ISO 8601 duration conversion

- **GIVEN** a video with ISO duration `PT4M12S`
- **WHEN** the video preview card renders
- **THEN** the formatted duration overlay SHALL display `4:12`.

### Requirement: 2.5 Virtualized Video Grid for Large Playlists

The system SHALL utilize virtualized rendering for playlists exceeding 100 videos to maintain smooth 60fps scrolling and optimal memory usage.

#### Scenario: Rendering playlist with >100 videos

- **GIVEN** a selected playlist containing 500 videos
- **WHEN** the user scrolls through the video preview list
- **THEN** the DOM SHALL render only visible items and buffer rows
- **AND** total DOM node count SHALL remain bounded regardless of list size.

### Requirement: 2.6 Interrupted Preview Session Banner and Review Ready Badge

When an authenticated user loads the Dashboard and one or more unexecuted sorting preview sessions exist in browser storage, the Dashboard SHALL render a `ResumePreviewBanner` at the top of the page and display a "Review Ready" badge on every matching playlist card in `PlaylistGrid`.

#### Scenario: Dashboard displays resume banner and Review Ready badge

- **GIVEN** a pending sorting preview session for playlist `p1`
- **WHEN** the Dashboard loads playlists including `p1`
- **THEN** the `ResumePreviewBanner` SHALL appear above the playlist grid with "Resume Review" and "Discard" actions
- **AND** the `PlaylistCard` for `p1` SHALL render a "Review Ready" badge.
