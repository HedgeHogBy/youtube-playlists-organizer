# Cost Estimation Specification

## Purpose
Specifies token calculation and cost estimation logic for AI video categorization across supported LLM providers, ensuring transparency before users incur API charges.

## Requirements

### Requirement: 3.1 Token Usage Estimation
The system SHALL estimate prompt token count based on video titles, descriptions, tags, and categorization prompt overhead prior to calling LLM APIs.

#### Scenario: Calculating estimated tokens
- **GIVEN** a set of `N` videos with known metadata lengths
- **WHEN** the cost estimation endpoint or client utility is invoked
- **THEN** the system SHALL calculate the input token count (approx. 4 chars/token + JSON formatting overhead)
- **AND** the system SHALL estimate output tokens based on target category count and video count.

### Requirement: 3.2 Multi-Provider Pricing Estimation
The system SHALL maintain up-to-date pricing models for all supported LLM providers and compute estimated costs in USD.

| Provider | Model | Input Cost ($/1M tokens) | Output Cost ($/1M tokens) |
|----------|-------|--------------------------|---------------------------|
| OpenAI | `gpt-4o-mini` | $0.15 | $0.60 |
| Google | `gemini-1.5-flash` | $0.075 | $0.30 |
| Anthropic | `claude-3-haiku` | $0.25 | $1.25 |
| Groq | `llama-3.1-8b` | $0.00 (Free Tier) | $0.00 (Free Tier) |

#### Scenario: Displaying cost estimates across providers
- **GIVEN** a playlist of 100 videos with an estimated 25,000 input tokens and 2,000 output tokens
- **WHEN** the user views the video preview and estimation screen
- **THEN** the system SHALL display the calculated cost breakdown for each supported provider
- **AND** show that Groq is free tier with rate limits.

### Requirement: 3.3 User Confirmation Prior to API Invocation
The system SHALL require explicit user confirmation of the estimated cost and provider selection before initiating AI categorization.

#### Scenario: User reviews estimate and proceeds
- **GIVEN** an active cost estimate displayed on screen
- **WHEN** the user enters their API key and clicks "Proceed with Analysis"
- **THEN** the system SHALL transition to the AI categorization step.
