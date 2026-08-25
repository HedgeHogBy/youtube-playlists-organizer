# Error Handling Components

Global error handling system for the YouTube Playlist Organizer.

**Requirements:** 1.7, 2.9, 8.5

## Components

### ErrorBoundary

React Error Boundary component that catches errors in child components and displays a user-friendly error message with retry option.

```tsx
import { ErrorBoundary } from '@/components/error';

<ErrorBoundary>
  <YourComponent />
</ErrorBoundary>
```

**Features:**
- Catches React component errors
- Displays user-friendly error messages
- Shows retry button for retryable errors
- Shows technical details in development mode
- Provides "Go to Home" fallback option

**Custom Fallback:**
```tsx
<ErrorBoundary
  fallback={(error, reset) => (
    <div>
      <h1>Custom Error UI</h1>
      <button onClick={reset}>Try Again</button>
    </div>
  )}
>
  <YourComponent />
</ErrorBoundary>
```

### ErrorMessage

Inline error message component for displaying errors within a page.

```tsx
import { ErrorMessage } from '@/components/error';

<ErrorMessage
  error={error}
  onRetry={() => refetch()}
  onDismiss={() => setError(null)}
/>
```

**Features:**
- Inline error display with icon
- Retry button for retryable errors
- Dismiss button (optional)
- Countdown timer for rate-limited errors
- Accessible with ARIA attributes

### ErrorPage

Full-page error display component.

```tsx
import { ErrorPage } from '@/components/error';

<ErrorPage
  error={error}
  onRetry={() => refetch()}
  showHomeButton={true}
/>
```

**Features:**
- Centered full-page error display
- Large error icon
- Retry and home navigation buttons
- Technical details in development mode

### Toast / ToastContainer

Toast notification system for non-blocking error messages.

```tsx
import { useToast } from '@/lib/hooks/useToast';
import { ToastContainer } from '@/components/error';

function MyComponent() {
  const { toasts, removeToast, showError, showSuccess } = useToast();

  const handleAction = async () => {
    try {
      await someAction();
      showSuccess('Action completed successfully');
    } catch (error) {
      showError(error);
    }
  };

  return (
    <>
      <button onClick={handleAction}>Do Something</button>
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </>
  );
}
```

**Features:**
- Auto-dismiss after configurable duration
- Success, error, and info variants
- Stacked notifications in top-right corner
- Manual dismiss option
- Smooth animations

### RateLimitHandler

Handles rate limit errors with automatic retry functionality.

**Requirements:** 7.4, 8.4
- Display wait time when rate limited
- Implement automatic retry after limit resets

```tsx
import { RateLimitHandler } from '@/components/error';

function MyComponent() {
  const [error, setError] = useState<AppError | null>(null);

  const retryOperation = async () => {
    try {
      await performOperation();
    } catch (err) {
      setError(normalizeError(err));
    }
  };

  return (
    <>
      <RateLimitHandler
        error={error}
        onRetry={retryOperation}
        onClear={() => setError(null)}
      />
      {/* Your component content */}
    </>
  );
}
```

**Features:**
- Automatically detects rate limit errors
- Displays countdown timer with wait time
- Automatically retries when countdown completes
- Shows progress bar during countdown
- Clears error state after successful retry
- Handles retry failures gracefully

**Using the Hook:**
```tsx
import { useRateLimitHandler } from '@/components/error';

function MyComponent() {
  const { error, setError, RateLimitDisplay } = useRateLimitHandler(retryOperation);

  const performAction = async () => {
    try {
      await someAction();
    } catch (err) {
      setError(normalizeError(err));
    }
  };

  return (
    <>
      <RateLimitDisplay />
      <button onClick={performAction}>Perform Action</button>
    </>
  );
}
```

## Utilities

### error-utils.ts

Error handling utilities for normalizing and working with errors.

```tsx
import {
  normalizeError,
  isRetryableError,
  getRetryDelay,
  getUserErrorMessage,
  createAppError,
} from '@/lib/error-utils';

// Normalize any error to AppError
const appError = normalizeError(error);

// Check if error is retryable
if (isRetryableError(error)) {
  // Show retry button
}

// Get retry delay for rate-limited errors
const delay = getRetryDelay(error);

// Get user-friendly message
const message = getUserErrorMessage(error);

// Create custom AppError
const customError = createAppError(
  'CUSTOM_ERROR',
  'Technical message',
  'User-friendly message',
  true, // retryable
  60 // retry after seconds
);
```

### useToast Hook

Hook for managing toast notifications.

```tsx
import { useToast } from '@/lib/hooks/useToast';

const {
  toasts,        // Array of current toasts
  addToast,      // Add custom toast
  removeToast,   // Remove toast by ID
  showSuccess,   // Show success toast
  showError,     // Show error toast
  showInfo,      // Show info toast
  clearAll,      // Clear all toasts
} = useToast();

// Show success message
showSuccess('Operation completed', 3000);

// Show error
showError(error, 5000);

// Show info
showInfo('Processing...', 2000);
```

## Next.js Error Pages

### error.tsx

Page-level error boundary for Next.js App Router.

Automatically catches errors in page components and displays ErrorPage.

### global-error.tsx

Global error boundary that catches errors in the root layout.

Required for catching errors that occur in the root layout itself.

## Error Types

### AppError

Standardized error object used throughout the application.

```typescript
interface AppError {
  code: string;           // Error code (e.g., 'NETWORK_ERROR')
  message: string;        // Technical message for logging
  userMessage: string;    // User-friendly message for display
  retryable: boolean;     // Whether the error can be retried
  retryAfter?: number;    // Seconds to wait before retry (for rate limits)
}
```

### Error Codes

Predefined error codes in `src/lib/types.ts`:

- `AUTH_EXPIRED` - YouTube session expired
- `AUTH_REVOKED` - YouTube access revoked
- `YOUTUBE_QUOTA` - YouTube API quota exceeded
- `YOUTUBE_RATE_LIMIT` - YouTube API rate limit hit
- `NETWORK_ERROR` - Network connection failed
- `LLM_TIMEOUT` - LLM analysis timeout
- `INVALID_API_KEY` - Invalid LLM API key
- `INVALID_SNAPSHOT` - Invalid backup snapshot
- `CACHE_EXPIRED` - Analysis cache expired
- `CACHE_HASH_MISMATCH` - Cache content mismatch
- `EXECUTION_INTERRUPTED` - Execution interrupted

## Usage Examples

### API Route Error Handling

```tsx
// app/api/playlists/route.ts
import { NextResponse } from 'next/server';
import { createAppError, ErrorCodes } from '@/lib/error-utils';

export async function GET() {
  try {
    const data = await fetchPlaylists();
    return NextResponse.json(data);
  } catch (error) {
    if (error.status === 401) {
      const appError = createAppError(
        ErrorCodes.AUTH_EXPIRED,
        'Token expired',
        'Your session has expired. Please reconnect.',
        false
      );
      return NextResponse.json(appError, { status: 401 });
    }
    throw error; // Let error boundary handle it
  }
}
```

### Component Error Handling

```tsx
'use client';

import { useState } from 'react';
import { ErrorMessage } from '@/components/error';

export function MyComponent() {
  const [error, setError] = useState<unknown>(null);

  const handleAction = async () => {
    try {
      setError(null);
      await someAction();
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div>
      {error && (
        <ErrorMessage
          error={error}
          onRetry={handleAction}
          onDismiss={() => setError(null)}
        />
      )}
      <button onClick={handleAction}>Do Something</button>
    </div>
  );
}
```

### Page-Level Error Handling

```tsx
'use client';

import { ErrorPage } from '@/components/error';

export default function MyPage() {
  const { data, error, refetch } = useQuery();

  if (error) {
    return <ErrorPage error={error} onRetry={refetch} />;
  }

  return <div>{/* Page content */}</div>;
}
```

## Testing

Error handling components and utilities are fully tested:

- `src/lib/error-utils.test.ts` - Utility function tests
- `src/components/error/ErrorMessage.test.tsx` - Component tests

Run tests:
```bash
npm test error
```

## Accessibility

All error components follow accessibility best practices:

- Semantic HTML with proper ARIA attributes
- `role="alert"` for error messages
- Keyboard navigation support
- Focus management for retry actions
- Screen reader friendly error messages
- Sufficient color contrast (WCAG AA compliant)

## Design

Error components follow the design system defined in `openspec/specs/ui-design-system/spec.md`:

- Red color scheme for errors (`red-50`, `red-500`, `red-900`)
- Green for success (`green-50`, `green-500`)
- Blue for info (`blue-50`, `blue-500`)
- Consistent spacing and typography
- Smooth transitions and animations
- Responsive design for all screen sizes
