# Category Review Specification

## Purpose

Specifies the interactive review interface enabling users to inspect, edit, rename, merge, split, reassign, and remove videos from suggested categories prior to execution.

## Requirements

### Requirement: 6.1 Display Category Suggestions with Preview

The system SHALL present AI-generated categories in a responsive grid, showing thumbnail previews (2x2 grid of assigned videos), video counts, confidence scores, and existing playlist badges.

#### Scenario: Rendering category cards

- **GIVEN** categorized video results
- **WHEN** the user navigates to the review step
- **THEN** each category SHALL display its title, video count badge, confidence percentage, and thumbnail preview
- **AND** categories mapped to existing playlists SHALL display an "Existing Playlist" badge.

### Requirement: 6.2 Category Editing: Rename, Merge, and Split

The system SHALL provide controls to modify categories:

1. **Rename**: Edit category title inline or via modal.
2. **Merge**: Combine all videos from a source category into a target category.
3. **Split**: Select specific videos in a category and extract them into a newly created category.

#### Scenario: Merging two categories

- **GIVEN** two categories "React Basics" (5 videos) and "React Advanced" (3 videos)
- **WHEN** the user merges "React Advanced" into "React Basics"
- **THEN** "React Basics" SHALL contain all 8 videos
- **AND** "React Advanced" SHALL be removed from the category list.

#### Scenario: Splitting a category

- **GIVEN** a category "Web Development" containing 10 videos
- **WHEN** the user selects 4 CSS videos and provides new category name "CSS & Design"
- **THEN** a new category "CSS & Design" SHALL be created with the 4 selected videos
- **AND** the remaining 6 videos SHALL stay in "Web Development".

### Requirement: 6.3 Drag-and-Drop Video Reassignment

The system SHALL allow users to move individual videos between categories using accessible drag-and-drop or item action menus.

#### Scenario: Moving video between categories

- **GIVEN** video `V1` in category `A` and category `B` visible on screen
- **WHEN** the user drags `V1` and drops it onto category `B`
- **THEN** `V1` SHALL be removed from category `A` and added to category `B`
- **AND** both category counts and preview thumbnails SHALL update immediately.

### Requirement: 6.4 Video Removal from Categorization

The system SHALL allow users to exclude specific videos from the categorization process.

#### Scenario: Removing video from review

- **GIVEN** a video `V2` in category `A`
- **WHEN** the user clicks the remove action on `V2`
- **THEN** `V2` SHALL be excluded from the pending playlist operations
- **AND** category `A` count SHALL decrement.

### Requirement: 6.5 Automatic Preview Session Synchronization and Billing Notice

When categories are displayed or modified on `/review`, the system SHALL automatically synchronize category edits (renames, merges, splits, video reassignments, and removals) to the persisted sorting preview session in browser storage, and SHALL display a billing confirmation banner stating that AI analysis tokens have already been consumed and YouTube execution incurs zero additional LLM fees.

#### Scenario: Editing categories updates persisted preview session

- **GIVEN** an active sorting preview session on `/review`
- **WHEN** the user renames a category or moves a video between categories
- **THEN** the persisted preview session SHALL be updated with the modified `categories` array and a new `updatedAt` timestamp.
