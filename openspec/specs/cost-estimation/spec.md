# Cost Estimation Specification

## Purpose

Specifies token calculation and per-tier cost estimation for AI video categorization, explicit user authorization of the selected tier's cost, server-side cost re-verification, and transparency about when LLM charges are incurred.

## Requirements

### Requirement: 3.1 Token Usage Estimation

The system SHALL estimate prompt token count based on video titles, descriptions, tags, and categorization prompt overhead prior to calling LLM APIs.

#### Scenario: Calculating estimated tokens

- **GIVEN** a set of `N` videos with known metadata lengths
- **WHEN** the cost estimation endpoint or client utility is invoked
- **THEN** the system SHALL calculate the input token count (approx. 4 chars/token + JSON formatting overhead)
- **AND** the system SHALL estimate output tokens based on target category count and video count.

### Requirement: 3.2 Per-Tier Pricing Estimation

The system SHALL compute token usage and estimated USD cost for each available categorization tier using the pricing of that tier's **resolved** model from `llm-config.json`. `POST /api/analyze/estimate` SHALL accept `{ videos, includeBreakdown? }` and return `{ tiers[], defaultTier, thresholdUsd }`, where each tier item contains `tier`, `label`, `description`, `available`, and (when available) `provider`, `model`, `modelName`, `estimate { totalTokens, estimatedCostUsd, videosCount, avgTokensPerVideo }`, and `requiresConfirmation`.

| Model               | Input ($/1M) | Output ($/1M) | Used by           |
| ------------------- | ------------ | ------------- | ----------------- |
| `gemini-3.8-flash`  | $0.75        | $3.75         | fast (primary)    |
| `claude-haiku-5-5`  | $0.10        | $0.50         | fast              |
| `gpt-6-luna`        | $0.10        | $0.50         | fast              |
| `claude-sonnet-5-5` | $2.00        | $10.00        | quality (primary) |
| `gpt-6.1-sol`       | $2.00        | $10.00        | quality           |
| `gemini-4-argon`    | $2.00        | $10.00        | quality           |

#### Scenario: Displaying per-tier estimates

- **GIVEN** a playlist whose metadata has been extracted on `/videos`
- **WHEN** the estimate response is received
- **THEN** the UI SHALL display the estimated cost and token count for each tier (Fast and High Quality)
- **AND** unavailable tiers SHALL be shown as unavailable.

#### Scenario: Quality costs at least as much as fast

- **GIVEN** both tiers resolve to their primary candidates and the same videos
- **WHEN** estimates are computed
- **THEN** the `quality` estimate SHALL be greater than or equal to the `fast` estimate.

### Requirement: 3.3 Explicit Tier Cost Authorization

The system SHALL require the user to explicitly authorize the selected tier's estimated cost before analysis can start, and SHALL send only the tier identifier (never credentials) to the back-end.

#### Scenario: User authorizes and proceeds

- **GIVEN** the user is on `/analyze` with the Fast tier selected
- **WHEN** the authorization checkbox ("I authorize an estimated $X for the Fast tier") is unchecked
- **THEN** "Start Analysis" SHALL be disabled
- **AND** after checking it, clicking "Start Analysis" SHALL send `{ videos, tier, existingPlaylists, costConfirmed }` without any `apiKey`.

### Requirement: 3.4 Server-Side Cost Threshold Enforcement

The back-end SHALL recompute the estimate for the resolved model on every categorize request and, if it exceeds the **server-configured** cost threshold and `costConfirmed` is not `true`, respond with HTTP 402 `COST_CONFIRMATION_REQUIRED` (`requiresConfirmation: true`). Client-supplied threshold values SHALL NOT relax this check.

#### Scenario: Cost above threshold without confirmation

- **GIVEN** a categorize request whose recomputed cost exceeds the threshold
- **WHEN** `costConfirmed` is absent or `false`
- **THEN** the back-end SHALL respond 402 without calling any provider
- **AND** confirming in the UI SHALL resend the request with `costConfirmed: true` in a single click.

### Requirement: 3.5 Billing Lifecycle Transparency

The system SHALL clearly inform users that LLM charges are incurred when AI analysis (preview generation) starts, and that execution on YouTube incurs zero LLM fees.

#### Scenario: Billing notice across the flow

- **GIVEN** a user progressing through `/videos` → `/analyze` → `/review`
- **WHEN** each page renders
- **THEN** `/videos` and `/analyze` SHALL state that charges occur at preview generation and execution is free of LLM fees
- **AND** `/review` SHALL show an "AI Analysis Complete & Billed" notice confirming no further LLM charges for execution.
