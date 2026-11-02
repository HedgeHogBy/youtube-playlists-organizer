# Design: Rate Limit Handling with Countdown & Auto-Retry

## Components

### 1. `createYouTubeApiError`

Extracts `Retry-After` header values from HTTP 429/403 responses and injects `retryAfter: seconds` into normalized `AppError` payloads.

### 2. `RateLimitNotification`

Visual React component rendered when `error.code === 'YOUTUBE_RATE_LIMIT'`:

- 1-second countdown ticker with human-readable formatting (`1m 30s`, `45 seconds`).
- Progress bar displaying elapsed wait percentage.
- Accessible ARIA attributes (`role="status"`, `aria-live="polite"`).

### 3. `RateLimitHandler` & `useRateLimitHandler`

Higher-order component and hook managing the automatic retry invocation:

- Listens for `onCountdownComplete`.
- Invokes the failed callback automatically.
- Dismisses the alert on retry success or updates with subsequent error details on failure.
