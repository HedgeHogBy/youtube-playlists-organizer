# LLM Providers Specification

## Purpose
Defines the Bring Your Own Key (BYOK) model, provider detection, API key format validation, and secure handling of user-supplied LLM API keys without persistent server-side storage.

## Requirements

### Requirement: 4.1 Bring Your Own Key (BYOK) Model
The system SHALL require users to supply their own LLM API keys for AI video categorization. API keys SHALL NOT be persisted to the database or logged on the server.

#### Scenario: Key input in client session
- **GIVEN** a user configuring AI analysis
- **WHEN** the user inputs an API key
- **THEN** the key SHALL be held in client memory or temporary request payload only
- **AND** the backend SHALL use the key exclusively for the duration of the categorization request.

### Requirement: 4.2 Automatic API Key Format Detection
The system SHALL inspect the prefix and pattern of the entered API key to automatically detect and select the appropriate LLM provider.

| Provider | Key Prefix / Pattern | Default Model |
|----------|----------------------|---------------|
| OpenAI | `sk-...` or `sk-proj-...` | `gpt-4o-mini` |
| Google | `AIza...` | `gemini-1.5-flash` |
| Anthropic | `sk-ant-...` | `claude-3-haiku` |
| Groq | `gsk_...` | `llama-3.1-8b` |

#### Scenario: OpenAI project key entered
- **GIVEN** an API key starting with `sk-proj-`
- **WHEN** the key validation evaluates the input
- **THEN** the detected provider SHALL be `openai`
- **AND** the UI SHALL show the OpenAI badge with model `gpt-4o-mini`.

#### Scenario: Google AI API key entered
- **GIVEN** an API key starting with `AIzaSy`
- **WHEN** the key validation evaluates the input
- **THEN** the detected provider SHALL be `google`
- **AND** the UI SHALL show the Google Gemini badge with model `gemini-1.5-flash`.

### Requirement: 4.3 API Key Format Validation
The system SHALL validate the format and minimum length of the supplied key before making network requests.

#### Scenario: Invalid key pattern entered
- **GIVEN** a user enters an unrecognized string (e.g., `invalid_key_123`)
- **WHEN** validation occurs
- **THEN** the system SHALL mark the key as invalid
- **AND** display an inline helper listing the accepted key formats for OpenAI, Google, Anthropic, and Groq.
