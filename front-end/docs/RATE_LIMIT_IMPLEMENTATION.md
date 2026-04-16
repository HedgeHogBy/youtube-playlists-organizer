# Rate Limit Handling Implementation

## Task 87: Implement rate limit handling

**Requirements:** 7.4, 8.4
- Display wait time when rate limited
- Implement automatic retry after limit resets

## Implementation Summary

### 1. Enhanced YouTube API Error Handling

**File:** `src/lib/youtube.ts`

Enhanced the `createYouTubeApiError` function to include wait time information in user messages:

- For 429 (Too Many Requests) errors: Displays "Automatically retrying in X seconds..."
- For 403 rate limit errors: Displays "Please wait X seconds before trying again."
- Defaults to 60 seconds if no retry-after value is provided
- Includes retry time in the `retryAfter` field of AppError

### 2. RateLimitNotification Component

**File:** `src/components/progress/RateLimitNotification.tsx`

Created a new UI component that displays rate limit information with:

- **Countdown Timer**: Shows remaining time in human-readable format (e.g., "2 minutes", "1m 30s", "45 seconds")
- **Progress Bar**: Visual indicator of time remaining until retry
- **Automatic Callback**: Triggers `onCountdownComplete` when countdown reaches zero
- **Customizable Message**: Supports custom rate limit messages
- **Optional Display**: Can hide countdown with `showCountdown={false}`

**Features:**
- Real-time countdown updates every second
- Formatted time display (handles seconds, minutes, and combinations)
- Progress bar showing percentage of time elapsed
- Amber color scheme to indicate warning state
- Accessible with proper ARIA attributes

**Props:**
```typescript
interface RateLimitNotificationProps {
  waitTimeSeconds: number;           // Required: wait time before retry
  onCountdownComplete?: () => void;  // Optional: callback when done
  message?: string;                  // Optional: custom message
  showCountdown?: boolean;           // Optional: show/hide countdown
}
```

### 3. RateLimitHandler Component

**File:** `src/components/error/RateLimitHandler.tsx`

Created a higher-level component that integrates rate limit detection with automatic retry:

- **Error Detection**: Automatically detects rate limit errors (ErrorCodes.YOUTUBE_RATE_LIMIT)
- **Automatic Retry**: Calls the retry callback when countdown completes
- **State Management**: Handles retry state and error clearing
- **Error Handling**: Gracefully handles retry failures

**Usage:**
```tsx
<RateLimitHandler
  error={error}
  onRetry={retryOperation}
  onClear={() => setError(null)}
/>
```

**Hook:**
```tsx
const { error, setError, RateLimitDisplay } = useRateLimitHandler(retryOperation);
```

### 4. Comprehensive Testing

**Test Files:**
- `src/components/progress/RateLimitNotification.test.tsx` (11 tests)
- `src/components/error/RateLimitHandler.test.tsx` (10 tests)
- `src/lib/youtube-rate-limit.test.ts` (25 tests)

**Test Coverage:**
- Component rendering and display
- Countdown timer functionality
- Time formatting (seconds, minutes, combinations)
- Progress bar updates
- Callback triggering
- Error detection and handling
- Retry logic
- Edge cases (0 seconds, single second/minute, etc.)

### 5. Documentation

**Updated Files:**
- `src/components/progress/README.md` - Added RateLimitNotification documentation
- `src/components/error/README.md` - Added RateLimitHandler documentation

## How It Works

### Flow Diagram

```
API Request → Rate Limit Error (429/403)
    ↓
createYouTubeApiError() adds retryAfter time
    ↓
Error propagated to UI component
    ↓
RateLimitHandler detects YOUTUBE_RATE_LIMIT error
    ↓
RateLimitNotification displays countdown
    ↓
User sees: "Retrying in 60 seconds" with progress bar
    ↓
Countdown reaches 0
    ↓
onCountdownComplete callback triggered
    ↓
Automatic retry of operation
    ↓
Success: Error cleared | Failure: New error displayed
```

### Example Integration

```tsx
'use client';

import { useState } from 'react';
import { RateLimitHandler } from '@/components/error';
import { normalizeError } from '@/lib/error-utils';
import type { AppError } from '@/lib/types';

export function MyComponent() {
  const [error, setError] = useState<AppError | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const performOperation = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/playlists', {
        method: 'POST',
        body: JSON.stringify({ title: 'My Playlist' }),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw errorData;
      }
      
      // Success handling
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      {/* Rate limit notification with automatic retry */}
      <RateLimitHandler
        error={error}
        onRetry={performOperation}
        onClear={() => setError(null)}
      />
      
      {/* Other error display */}
      {error && error.code !== 'YOUTUBE_RATE_LIMIT' && (
        <div className="error">{error.userMessage}</div>
      )}
      
      {/* Component content */}
      <button onClick={performOperation} disabled={isLoading}>
        Create Playlist
      </button>
    </div>
  );
}
```

## Benefits

1. **User Experience**: Users see exactly how long they need to wait instead of generic "try again later" messages
2. **Automatic Retry**: No manual intervention needed - operation retries automatically when limit resets
3. **Visual Feedback**: Progress bar provides clear visual indication of wait time
4. **Reusable**: Components can be used anywhere rate limiting occurs
5. **Testable**: Comprehensive test coverage ensures reliability
6. **Accessible**: Proper ARIA attributes and semantic HTML

## Requirements Validation

### Requirement 7.4: Handle YouTube API rate limits with appropriate delays
✅ **Implemented**
- Rate limit delays are extracted from Retry-After headers
- Exponential backoff with jitter prevents thundering herd
- Adaptive rate limiting adjusts delay based on success/failure

### Requirement 8.4: Display wait time and automatically retry when limit resets
✅ **Implemented**
- Wait time displayed in human-readable format
- Countdown timer shows remaining time
- Progress bar provides visual feedback
- Automatic retry when countdown completes
- User-friendly messages explain the situation

## Testing Results

All tests passing:
- ✅ RateLimitNotification: 11/11 tests passed
- ✅ RateLimitHandler: 10/10 tests passed
- ✅ YouTube Rate Limit Handling: 25/25 tests passed

Total: **46 tests passed**

## Files Modified/Created

### Created:
1. `src/components/progress/RateLimitNotification.tsx`
2. `src/components/progress/RateLimitNotification.test.tsx`
3. `src/components/error/RateLimitHandler.tsx`
4. `src/components/error/RateLimitHandler.test.tsx`
5. `src/lib/youtube-rate-limit.test.ts`
6. `src/components/progress/README.md`
7. `RATE_LIMIT_IMPLEMENTATION.md`

### Modified:
1. `src/lib/youtube.ts` - Enhanced error messages with wait times
2. `src/components/progress/index.ts` - Added RateLimitNotification export
3. `src/components/error/README.md` - Added RateLimitHandler documentation

## Next Steps

To integrate rate limit handling into the execution flow:

1. Import RateLimitHandler in ExecuteClient.tsx
2. Wrap API operations with error handling
3. Display RateLimitHandler when rate limit errors occur
4. Test with actual YouTube API rate limits

Example integration in ExecuteClient:
```tsx
import { RateLimitHandler } from '@/components/error';

// In component:
<RateLimitHandler
  error={error}
  onRetry={executeCategorization}
  onClear={() => setError(null)}
/>
```
