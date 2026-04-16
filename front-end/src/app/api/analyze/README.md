# Analysis API Routes

Endpoints for video analysis including cost estimation and LLM categorization.

## Endpoints

### POST /api/analyze/estimate

Calculates token usage and cost estimate for analyzing videos.

**Request Body:**
```typescript
{
  videos: VideoMetadata[];      // Required: Videos to estimate
  provider?: string;            // Optional: LLM provider (default: openai)
  model?: string;               // Optional: LLM model (default: gpt-4o-mini)
  costThresholdUsd?: number;    // Optional: Custom cost threshold
  includeBreakdown?: boolean;   // Optional: Include detailed breakdown
}
```

**Response:**
```typescript
{
  estimate: {
    totalTokens: number;
    estimatedCostUsd: number;
    videosCount: number;
    avgTokensPerVideo: number;
  };
  requiresConfirmation: boolean;
  thresholdUsd: number;
  provider: string;
  model: string;
  breakdown?: {                 // Only if includeBreakdown=true
    inputTokens: number;
    outputTokens: number;
    inputCostUsd: number;
    outputCostUsd: number;
  };
}
```

### POST /api/analyze/categorize

Runs LLM categorization on videos using BYOK (Bring Your Own Key).

**Request Body:**
```typescript
{
  videos: VideoMetadata[];      // Required: Videos to categorize
  apiKey: string;               // Required: LLM API key
  providerId?: string;          // Optional: Provider ID (auto-detected)
  existingPlaylists?: Playlist[]; // Optional: For matching categories
  config?: {                    // Optional: LLM configuration
    maxCategories?: number;     // Max 10
    temperature?: number;
    maxTokens?: number;
  };
  costConfirmed?: boolean;      // Required if cost exceeds threshold
  costThresholdUsd?: number;    // Optional: Custom threshold
}
```

**Response:**
```typescript
{
  categories: CategorySuggestion[];
  failedVideoIds: string[];
  failedVideos: Array<{
    videoId: string;
    title: string;
    reason: string;
    retryable: boolean;
  }>;
  totalVideos: number;
  categorizedCount: number;
  provider: string;
}
```

## Error Codes

| Code | Status | Description |
|------|--------|-------------|
| `UNAUTHORIZED` | 401 | Not authenticated |
| `AUTH_EXPIRED` | 401 | Session expired |
| `INVALID_REQUEST` | 400 | Invalid request body |
| `INVALID_API_KEY` | 400/401 | Invalid API key format or permissions |
| `COST_CONFIRMATION_REQUIRED` | 402 | Cost exceeds threshold, confirmation needed |
| `LLM_RATE_LIMIT` | 429 | LLM API rate limit exceeded |
| `INTERNAL_ERROR` | 500 | Unexpected server error |
