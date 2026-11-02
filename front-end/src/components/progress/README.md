# Progress Components

Progress tracking and status display components for the YouTube Playlist Organizer.

## Components

### ProgressBar

Displays progress for operations with percentage and optional status text.

**Features:**

- Linear progress bar with percentage display
- Optional status text
- Responsive design
- Accessible with ARIA attributes

**Usage:**

```tsx
import { ProgressBar } from '@/components/progress';

<ProgressBar value={75} max={100} label="Processing videos..." />;
```

### StatusIndicator

Displays operation status with icon and color coding.

**Features:**

- Color-coded status (success, error, warning, info, loading)
- Icon support
- Accessible status messages

**Usage:**

```tsx
import { StatusIndicator } from '@/components/progress';

<StatusIndicator status="success" message="Operation completed" />;
```

### ExecutionResumePrompt

Prompts user to resume interrupted execution.

**Features:**

- Displays execution state information
- Resume and cancel actions
- Shows last successful operation

**Usage:**

```tsx
import { ExecutionResumePrompt } from '@/components/progress';

<ExecutionResumePrompt
  executionState={state}
  onResume={handleResume}
  onCancel={handleCancel}
/>;
```

### RateLimitNotification

Displays rate limit notification with countdown timer and automatic retry.

**Requirements:** 7.4, 8.4

- Display wait time when rate limited
- Implement automatic retry after limit resets

**Features:**

- Countdown timer with formatted time display
- Progress bar showing time until retry
- Automatic callback when countdown completes
- Customizable message
- Optional countdown display

**Usage:**

```tsx
import { RateLimitNotification } from '@/components/progress';

<RateLimitNotification
  waitTimeSeconds={60}
  onCountdownComplete={() => retryOperation()}
  message="Custom rate limit message"
/>;
```

**Props:**

- `waitTimeSeconds` (number, required): Wait time in seconds before retry
- `onCountdownComplete` (function, optional): Callback when countdown completes
- `message` (string, optional): Custom message to display
- `showCountdown` (boolean, optional): Whether to show the countdown timer (default: true)

**Time Formatting:**

- Less than 60 seconds: "30 seconds"
- 60 seconds or more: "2 minutes" or "1m 30s"

## Testing

All components have comprehensive test coverage including:

- Rendering tests
- Interaction tests
- Accessibility tests
- Edge case handling

Run tests:

```bash
npm test -- src/components/progress
```
