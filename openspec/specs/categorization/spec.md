# Categorization Specification

## Purpose

Specifies AI-driven video analysis, prompt construction, category clustering, batch processing constraints, and error recovery for unparseable or failed videos.

## Requirements

### Requirement: 5.1 Categorization Prompt Construction

The system SHALL construct structured prompts incorporating video titles, descriptions, tags, and channel names, instructing the LLM to output valid JSON conforming to the categorization schema.

#### Scenario: Prompt generation for video batch

- **GIVEN** a batch of video metadata items
- **WHEN** `buildCategorizationMessages` is executed
- **THEN** the system SHALL construct a system message defining category creation rules
- **AND** a user message containing sanitized metadata for each video in JSON/markdown list format.

### Requirement: 5.2 Category Limit and Assignment Constraints

The categorization engine SHALL enforce that:

1. At most 10 categories are suggested per batch (configurable via `maxCategories`).
2. Each video is assigned to exactly one primary category.
3. Category names are concise, descriptive, and capitalized.

#### Scenario: Enforcing single-category assignment

- **GIVEN** an LLM output proposing categories
- **WHEN** `parseLLMResponse` parses the response
- **THEN** every successfully parsed video ID SHALL appear in exactly one category group
- **AND** total distinct categories SHALL NOT exceed the configured maximum.

### Requirement: 5.3 Batch Processing and Matching to Existing Playlists

The system SHALL compare suggested categories with the user's existing playlists to identify match opportunities (e.g. suggesting an existing "Tech Talks" playlist when a "Tech" category is generated).

#### Scenario: Matching category to existing playlist

- **GIVEN** a user with an existing playlist titled "Machine Learning Tutorials"
- **AND** an AI-suggested category titled "Machine Learning"
- **WHEN** `matchCategoriesToPlaylists` is executed
- **THEN** the category suggestion SHALL include `matchedPlaylistId` and `matchedPlaylistTitle`
- **AND** the UI SHALL render an "Existing Playlist" indicator.

### Requirement: 5.4 Video Analysis Failure Handling and Manual Review

When an individual video cannot be categorized (due to LLM parse error, timeout, or missing data), the system SHALL NOT abort the entire analysis. Instead, it SHALL mark the video for manual review and continue processing the remainder.

#### Scenario: Partial failure in categorization batch

- **GIVEN** a batch of 20 videos where 1 video causes a parse failure
- **WHEN** the analysis completes
- **THEN** the 19 valid videos SHALL be assigned to their respective categories
- **AND** the failed video SHALL be listed in `failedVideos` / `manualReview` items
- **AND** the user SHALL be alerted to manually assign the failed item.

### Requirement: 5.5 Tier-Based Model Routing and Response Metadata

The categorization service (`POST /api/analyze/categorize`) SHALL accept a `tier` identifier (`fast` or `quality`), resolve the concrete provider strategy and vendor `apiModelId` via `resolveTier(tier)` using server-managed credentials, and return `{ categories, failedVideoIds, failedVideos, totalVideos, categorizedCount, provider, tier, model }`.

#### Scenario: Categorization routed through selected tier

- **GIVEN** a categorize request with `tier: "quality"`
- **WHEN** the back-end resolves `quality` to `anthropic/claude-sonnet-5-5`
- **THEN** `AnthropicProvider.categorizeVideos` SHALL be invoked with `model: "claude-sonnet-5-5"` and the server's `ANTHROPIC_API_KEY`
- **AND** the response SHALL include `tier: "quality"`, `provider: "anthropic"`, and `model: "claude-sonnet-5-5"`.
