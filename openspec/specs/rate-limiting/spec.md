# Rate Limiting Specification

## Purpose

Defines error interception, retry delay calculation, visual countdown feedback, exponential backoff, and automatic operation retrying when encountering YouTube API rate limits (HTTP 429 / 403 quota).

## Requirements

### Requirement: 8.1 Rate Limit Detection and Delay Parsing

The system SHALL intercept HTTP 429 (Too Many Requests) and rate-limited HTTP 403 responses from YouTube, parse the `Retry-After` header or apply adaptive exponential backoff, and extract the wait duration in seconds.

#### Scenario: Intercepting 429 response with Retry-After

- **GIVEN** a YouTube API call returns HTTP 429 with `Retry-After: 45`
- **WHEN** `createYouTubeApiError` normalizes the error
- **THEN** the error SHALL have code `YOUTUBE_RATE_LIMIT`, `retryable: true`, and `retryAfter: 45`.

#### Scenario: Intercepting rate limit error without Retry-After header

- **GIVEN** a rate limit error without a specified `Retry-After` value
- **WHEN** the error is normalized
- **THEN** the system SHALL assign a safe default delay of 60 seconds.

### Requirement: 8.2 Rate Limit Visual Countdown Notification

The system SHALL render a user-friendly notification featuring an amber warning state, formatted remaining time (e.g. "1m 30s"), and a smooth progress bar indicating elapsed wait time.

#### Scenario: Displaying active countdown

- **GIVEN** a rate limit delay of 90 seconds
- **WHEN** `RateLimitNotification` mounts
- **THEN** it SHALL display "Please wait 1m 30s before retrying" and decrement every 1 second
- **AND** the progress bar SHALL show the percentage of time elapsed.

### Requirement: 8.3 Automatic Retry on Limit Expiry

When the countdown timer reaches zero, the system SHALL automatically trigger the registered retry callback without requiring manual user intervention.

#### Scenario: Countdown completes

- **GIVEN** an active `RateLimitHandler` running a countdown
- **WHEN** the remaining time reaches 0
- **THEN** `onCountdownComplete` SHALL execute the retry operation
- **AND** on success, the error notification SHALL be dismissed.
