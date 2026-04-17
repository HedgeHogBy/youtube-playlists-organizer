# API Routes

REST API endpoints using Next.js App Router conventions.

## Table of Contents

| Document | Description |
|----------|-------------|
| [auth/README.md](auth/README.md) | OAuth authentication endpoints |
| [playlists/README.md](playlists/README.md) | Playlist and video operations |
| [analyze/README.md](analyze/README.md) | Cost estimation and LLM categorization |
| [backup/README.md](backup/README.md) | Playlist backup and restore |
| [cache/README.md](cache/README.md) | Analysis caching |
| [execution/README.md](execution/README.md) | Execution state management |

## Structure

```
api/
├── auth/                           # Authentication endpoints
│   ├── [...nextauth]/              # NextAuth.js handler
│   ├── callback/                   # OAuth callback processing
│   ├── disconnect/                 # Revoke YouTube access
│   └── youtube/                    # YouTube-specific auth
│
├── analyze/                        # Analysis endpoints
│   ├── estimate/                   # Token/cost estimation
│   │   └── route.ts
│   └── categorize/                 # LLM categorization
│       └── route.ts
│
├── backup/                         # Backup endpoints
│   ├── snapshot/                   # Create/get snapshots
│   │   ├── route.ts
│   │   └── [id]/
│   │       └── route.ts
│   └── restore/                    # Restore from snapshot
│       └── route.ts
│
├── cache/                          # Cache endpoints
│   └── analysis/
│       └── [id]/                   # Get cached analysis
│           └── route.ts
│
├── execution/                      # Execution endpoints
│   └── resume/                     # Resume paused execution
│       └── route.ts
│
└── playlists/                      # Playlist operations
    ├── route.ts                    # List user playlists
    └── [id]/                       # Playlist-specific operations
        └── videos/                 # Video operations
            ├── route.ts            # List videos in playlist
            └── [videoId]/          # Single video operations
                └── route.ts
```

## Endpoints

### Authentication

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/auth/[...nextauth]` | GET/POST | NextAuth.js catch-all handler |
| `/api/auth/callback` | GET | Process OAuth callback with authorization code |
| `/api/auth/disconnect` | POST | Revoke YouTube access and clear tokens |
| `/api/auth/youtube` | GET | Initiate YouTube OAuth flow |

### Playlists

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/playlists` | GET | List all user playlists |
| `/api/playlists/[id]/videos` | GET | Get videos in a specific playlist |
| `/api/playlists/[id]/videos` | POST | Add video to playlist |
| `/api/playlists/[id]/videos/[videoId]` | DELETE | Remove video from playlist |

### Analysis

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/analyze/estimate` | POST | Calculate token usage and cost estimate |
| `/api/analyze/categorize` | POST | Run LLM categorization on videos |

### Backup & Recovery

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/backup/snapshot` | POST | Create playlist snapshot |
| `/api/backup/snapshot/[id]` | GET | Get snapshot for a playlist |
| `/api/backup/restore` | POST | Restore from uploaded snapshot |

### Cache

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/cache/analysis/[id]` | GET | Get cached analysis for playlist |

### Execution

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/execution/resume` | POST | Resume paused execution |

## Conventions

- Each route is a `route.ts` file with named exports (`GET`, `POST`, `PUT`, `DELETE`)
- Use `NextRequest` and `NextResponse` from `next/server`
- Validate request bodies and query parameters
- Return appropriate HTTP status codes
- Handle errors with consistent error response format

## Error Response Format

```typescript
{
  error: {
    code: string;      // Error code (e.g., 'AUTH_EXPIRED')
    message: string;   // Technical message
    userMessage: string; // User-friendly message
  }
}
```

## Authentication

All playlist endpoints require a valid session with YouTube access token. The token is:
1. Stored in an encrypted HTTP-only cookie
2. Automatically refreshed when expired
3. Validated on each request via NextAuth.js session
