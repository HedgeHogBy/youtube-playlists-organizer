# Playlists API Routes

YouTube playlist and video management endpoints.

## Structure

```
playlists/
├── route.ts                    # List/create playlists
└── [id]/                       # Playlist-specific operations
    └── videos/
        ├── route.ts            # List/add videos
        └── [videoId]/
            └── route.ts        # Remove video
```

## Endpoints

### `route.ts` - Playlist Operations

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/playlists` | List all user playlists |
| POST | `/api/playlists` | Create new playlist |

**GET Response:**
```typescript
{
  playlists: Playlist[];
  total: number;
}
```

**POST Request:**
```typescript
{
  title: string;                              // Required
  description?: string;
  privacyStatus?: 'public' | 'private' | 'unlisted';
}
```

**POST Response:**
```typescript
{
  playlist: Playlist;
}
```

### `[id]/videos/route.ts` - Video Operations

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/playlists/[id]/videos` | List videos in playlist |
| POST | `/api/playlists/[id]/videos` | Add video(s) to playlist |

**GET Query Parameters:**
- `maxResults` - Optional limit on videos returned

**GET Response:**
```typescript
{
  videos: Video[];
  total: number;
  playlistId: string;
}
```

**POST Request (single video):**
```typescript
{
  videoId: string;
  position?: number;
}
```

**POST Request (batch):**
```typescript
{
  videoIds: string[];
}
```

**POST Response (single):**
```typescript
{
  playlistItemId: string;
  videoId: string;
}
```

**POST Response (batch):**
```typescript
{
  results: Array<{
    videoId: string;
    playlistItemId?: string;
    error?: { code: string; message: string };
  }>;
  successCount: number;
  failureCount: number;
}
```

### `[id]/videos/[videoId]/route.ts` - Single Video

| Method | Path | Purpose |
|--------|------|---------|
| DELETE | `/api/playlists/[id]/videos/[videoId]` | Remove video |

**Note:** The `videoId` parameter is actually the `playlistItemId` (the ID of the video's entry in the playlist), as required by YouTube API.

**Response:**
```typescript
{
  success: boolean;
  message: string;
  playlistId: string;
  playlistItemId: string;
}
```

## Authentication

All endpoints require a valid session with YouTube access token:

```typescript
// Session is validated on each request
const session = await getServerSession(authOptions);

if (!session?.accessToken) {
  return { error: 'UNAUTHORIZED', status: 401 };
}

if (session.error === 'RefreshAccessTokenError') {
  return { error: 'AUTH_EXPIRED', status: 401 };
}
```

## Error Responses

All endpoints return consistent error format:

```typescript
{
  error: string;        // Error code
  message: string;      // User-friendly message
  retryable?: boolean;  // Can operation be retried
  retryAfter?: number;  // Seconds to wait before retry
}
```

**Error Codes:**
| Code | Status | Description |
|------|--------|-------------|
| `UNAUTHORIZED` | 401 | No valid session |
| `AUTH_EXPIRED` | 401 | Token refresh failed |
| `INVALID_REQUEST` | 400 | Missing/invalid parameters |
| `YOUTUBE_QUOTA` | 429 | API quota exceeded |
| `YOUTUBE_RATE_LIMIT` | 429 | Rate limited |
| `NETWORK_ERROR` | 503 | Network/API unavailable |
| `INTERNAL_ERROR` | 500 | Unexpected error |

## Batch Operations

The POST `/api/playlists/[id]/videos` endpoint supports batch operations:

- Returns HTTP 201 if all videos added successfully
- Returns HTTP 207 (Multi-Status) if some failed
- Returns HTTP 500 if all failed

Each result in the batch includes individual success/error status.
