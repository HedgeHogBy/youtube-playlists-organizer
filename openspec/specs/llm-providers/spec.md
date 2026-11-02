# LLM Providers & Managed Tiers Specification

## Purpose

Defines server-managed LLM provider credentials, the declarative categorization tier catalog (`fast`, `quality`), tier-to-model resolution with credential-availability fallback, tier availability discovery, user-safe LLM error handling, and mock-mode tier behavior. Users SHALL NOT supply LLM API keys.

> Replaces the former Bring Your Own Key (BYOK) model (Requirements 4.1–4.3, removed in change `2026-10-managed-llm-tiers`).

## Requirements

### Requirement: 4.1 Backend-Managed LLM Credentials

The system SHALL source all LLM provider credentials exclusively from back-end environment variables and SHALL NOT accept, store, or expose LLM credentials on the client.

| Provider  | Environment Variable(s)                       |
| --------- | --------------------------------------------- |
| OpenAI    | `OPENAI_API_KEY`                              |
| Google    | `GEMINI_API_KEY` (fallback: `GOOGLE_API_KEY`) |
| Anthropic | `ANTHROPIC_API_KEY`                           |

Blank or whitespace-only values SHALL be treated as not configured.

#### Scenario: Credentials read from server environment

- **GIVEN** the NestJS back-end needs to call an LLM provider
- **WHEN** the tier resolver selects that provider
- **THEN** the credential SHALL be read from the back-end process environment only
- **AND** it SHALL never be serialized into any response or log line.

#### Scenario: Client-supplied key rejected

- **GIVEN** a request to `POST /api/analyze/categorize`
- **WHEN** the body contains an `apiKey` field
- **THEN** the back-end SHALL respond with HTTP 400 and error code `INVALID_REQUEST`.

#### Scenario: Credentials never reach the client

- **GIVEN** any configured credential value
- **WHEN** any analyze endpoint returns a success or error response
- **THEN** the response body SHALL NOT contain that value (credential values SHALL be scrubbed from all user-visible messages).

### Requirement: 4.2 Categorization Tier Catalog

The system SHALL define a declarative tier catalog in `back-end/src/llm-config.json`, alongside model pricing. Each tier SHALL have a label, a description, and an ordered list of provider/model candidates. Every candidate SHALL reference a model entry with input cost, output cost, and a vendor `apiModelId`. The default tier SHALL be `fast`.

| Tier      | Label        | Candidates (priority order)                                                    |
| --------- | ------------ | ------------------------------------------------------------------------------ |
| `fast`    | Fast         | `google/gemini-3.8-flash` → `anthropic/claude-haiku-5-5` → `openai/gpt-6-luna` |
| `quality` | High Quality | `anthropic/claude-sonnet-5-5` → `openai/gpt-6.1-sol` → `google/gemini-4-argon` |

#### Scenario: Catalog validation

- **GIVEN** the tier catalog is loaded
- **WHEN** `validateTierCatalog()` runs
- **THEN** both `fast` and `quality` SHALL exist with at least one candidate
- **AND** every candidate SHALL reference a priced model with an `apiModelId` and a registered provider strategy.

#### Scenario: Default tier preselected

- **GIVEN** a user who has not chosen a tier
- **WHEN** the analysis UI renders
- **THEN** the `fast` tier SHALL be preselected.

### Requirement: 4.3 Tier-to-Model Resolution

The system SHALL resolve a requested tier to the first candidate in its ordered list whose provider credential is configured, and SHALL invoke that provider with the resolved vendor `apiModelId` (never a hardcoded default model).

#### Scenario: Fallback to next configured candidate

- **GIVEN** the `quality` tier and only `OPENAI_API_KEY` configured
- **WHEN** `resolveTier('quality')` runs
- **THEN** it SHALL resolve to `openai/gpt-6.1-sol`.

#### Scenario: No candidate available

- **GIVEN** a tier none of whose candidate providers are configured
- **WHEN** `POST /api/analyze/categorize` is called with that tier
- **THEN** the back-end SHALL respond with HTTP 503 and `TIER_UNAVAILABLE` without calling any LLM provider.

#### Scenario: Unknown tier

- **GIVEN** a request with `tier: "turbo"`
- **WHEN** it reaches `POST /api/analyze/categorize`
- **THEN** the back-end SHALL respond with HTTP 400 and `INVALID_TIER`.

### Requirement: 4.4 Tier Availability Discovery

The system SHALL report which tiers can run in the current deployment, without revealing credentials, as part of the estimate response.

#### Scenario: Partially configured deployment

- **GIVEN** only `GEMINI_API_KEY` is configured
- **WHEN** the client calls `POST /api/analyze/estimate`
- **THEN** every catalog tier SHALL be listed with `label`, `description`, and `available`
- **AND** each tier SHALL be available with its Google candidate as the resolved `provider`/`model`.

#### Scenario: Unavailable tiers disabled in UI

- **GIVEN** an estimate response where a tier has `available: false`
- **WHEN** the `TierSelector` renders
- **THEN** that tier SHALL be disabled and SHALL NOT be selectable.

### Requirement: 4.5 Managed LLM Error Handling

The system SHALL translate provider failures into user-safe errors that do not reference API keys or expose vendor payloads.

| Condition                                                | HTTP | Error code            |
| -------------------------------------------------------- | ---- | --------------------- |
| Vendor rejects server credential (401/403) or vendor 5xx | 503  | `LLM_UNAVAILABLE`     |
| Vendor rate limit / quota (429)                          | 429  | `LLM_RATE_LIMIT`      |
| Tier has no configured candidate                         | 503  | `TIER_UNAVAILABLE`    |
| Videos exceed `MAX_VIDEOS_PER_ANALYSIS` (default 500)    | 400  | `MAX_VIDEOS_EXCEEDED` |
| Any other failure                                        | 500  | `INTERNAL_ERROR`      |

#### Scenario: Server key rejected by vendor

- **GIVEN** a configured but revoked provider credential
- **WHEN** categorization runs
- **THEN** the endpoint SHALL respond 503 `LLM_UNAVAILABLE`
- **AND** log the failure server-side (with credentials scrubbed)
- **AND** the UI SHALL suggest retrying or switching tier, never changing an API key.

#### Scenario: Request size cap

- **GIVEN** a categorize request with more videos than `MAX_VIDEOS_PER_ANALYSIS`
- **WHEN** it is validated
- **THEN** the endpoint SHALL respond 400 `MAX_VIDEOS_EXCEEDED` without calling any provider.

### Requirement: 4.6 Authenticated Analysis Endpoints

Because LLM spend is borne by the operator, `POST /api/analyze/estimate` and `POST /api/analyze/categorize` (and their `/api/llm/*` aliases) SHALL require an authenticated session (`AuthGuard('jwt')`), and the back-end SHALL emit a structured usage log (user id, tier, provider, model, token estimate) for every successful categorization.

#### Scenario: Unauthenticated categorize request

- **GIVEN** a request without a valid session cookie
- **WHEN** it calls `POST /api/analyze/categorize`
- **THEN** the back-end SHALL respond with HTTP 401 and SHALL NOT call any LLM provider.

### Requirement: 4.7 Mock Mode Tier Behavior

When `USE_MOCK_DATA=true`, the system SHALL report all tiers as available with a synthetic mock provider and model without requiring any credentials, return deterministic per-tier estimates (quality > fast), and return mock categories that echo the requested tier without calling any LLM API.

#### Scenario: Tiers available without keys in mock mode

- **GIVEN** mock mode and no LLM environment variables
- **WHEN** the client calls `POST /api/analyze/estimate`
- **THEN** both tiers SHALL be `available: true` with `provider: "mock"`
- **AND** the `quality` estimate SHALL be greater than the `fast` estimate.
