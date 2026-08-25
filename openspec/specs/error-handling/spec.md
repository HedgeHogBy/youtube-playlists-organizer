# Error Handling Specification

## Purpose
Specifies the global error handling architecture, the standardized `AppError` data format, React error boundaries, inline and page-level error components, and non-blocking toast notifications.

## Requirements

### Requirement: 9.1 Standardized AppError Format
All frontend and backend error flows SHALL normalize errors into the canonical `AppError` structure.

```typescript
interface AppError {
  code: string;           // Canonical error code (e.g., 'AUTH_EXPIRED', 'NETWORK_ERROR')
  message: string;        // Technical message for logs/debugging
  userMessage: string;    // Human-friendly explanation for UI display
  retryable: boolean;     // Whether user or system can retry
  retryAfter?: number;    // Optional seconds to wait before retrying
}
```

#### Scenario: Normalizing non-AppError exceptions
- **GIVEN** an unexpected JavaScript `Error` or rejected promise
- **WHEN** `normalizeError(err)` is invoked
- **THEN** it SHALL return an `AppError` with a safe generic user message and `retryable: true` if transient.

### Requirement: 9.2 React Component Error Boundary
The system SHALL provide top-level and page-level Error Boundaries that catch render errors, prevent white screens, and display actionable recovery controls ("Try Again", "Go to Home").

#### Scenario: Uncaught render exception
- **GIVEN** a React rendering crash in a child component
- **WHEN** the `ErrorBoundary` catches the error
- **THEN** the boundary SHALL render the fallback UI with a retry button and error details (in dev mode)
- **AND** log the error stack to the console.

### Requirement: 9.3 Non-Blocking Toast Notifications
The system SHALL support dismissible toast alerts for asynchronous operational feedback (e.g. "Backup downloaded successfully", "Failed to save category").

#### Scenario: Triggering toast alert
- **GIVEN** a completed async action
- **WHEN** `showSuccess("Playlist created")` or `showError(err)` is called
- **THEN** a toast banner SHALL animate into the top-right corner
- **AND** auto-dismiss after the configured timeout (e.g., 3000ms) or when closed by the user.
