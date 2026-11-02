# API Modules

NestJS Backend Architecture for YouTube Playlists Organizer.

## Table of Contents

| Document                                   | Description                            |
| ------------------------------------------ | -------------------------------------- |
| [auth/README.md](auth/README.md)           | OAuth authentication endpoints         |
| [playlists/README.md](playlists/README.md) | Playlist and video operations          |
| [analyze/README.md](analyze/README.md)     | Cost estimation and LLM categorization |
| [backup/README.md](backup/README.md)       | Playlist backup and restore            |
| [cache/README.md](cache/README.md)         | Analysis caching                       |
| [execution/README.md](execution/README.md) | Execution state management             |

## Structure

```
src/
├── app.module.ts                   # Root injection module
├── main.ts                         # NestJS bootstrapping
├── auth/                           # Authentication framework
│   ├── auth.controller.ts          # Strategy orchestration
│   ├── auth.module.ts
│   ├── auth.service.ts
│   └── strategies/                 # Passport.js implementations
├── youtube/                        # YouTube API wrappers
│   ├── youtube.api.ts
│   └── youtube.service.ts
├── playlists/                      # Playlist Management
│   ├── playlists.controller.ts
│   └── playlists.service.ts
├── analyze/                        # Analysis module
│   ├── analyze.controller.ts
│   └── analyze.service.ts
├── execution/                      # NestJS Execution state
│   ├── execution.api.ts            # Legacy state types
│   ├── execution.controller.ts     # Endpoints bridging `api/execution/...`
│   ├── execution.module.ts
│   └── execution.service.ts        # Prisma / Execution orchestration
├── backup/                         # Nested Snapshot framework
│   ├── backup.api.ts
│   ├── backup.controller.ts
│   ├── backup.module.ts
│   └── backup.service.ts
├── cache/                          # NextJS Cache replaced by DB cache
│   ├── cache.controller.ts
│   ├── cache.module.ts
│   └── cache.service.ts
└── llm/                            # AI/Categorization engine
    ├── prompt.ts
    ├── service.ts
    ├── providers/                  # Groq, OpenAI, Anthropic adapters
    └── ...
```

## Endpoints

### Authentication

| Route                     | Method   | Purpose                                        |
| ------------------------- | -------- | ---------------------------------------------- |
| `/api/auth/[...nextauth]` | GET/POST | NextAuth.js catch-all handler                  |
| `/api/auth/callback`      | GET      | Process OAuth callback with authorization code |
| `/api/auth/disconnect`    | POST     | Revoke YouTube access and clear tokens         |
| `/api/auth/youtube`       | GET      | Initiate YouTube OAuth flow                    |

### Playlists

| Route                                  | Method | Purpose                           |
| -------------------------------------- | ------ | --------------------------------- |
| `/api/playlists`                       | GET    | List all user playlists           |
| `/api/playlists/[id]/videos`           | GET    | Get videos in a specific playlist |
| `/api/playlists/[id]/videos`           | POST   | Add video to playlist             |
| `/api/playlists/[id]/videos/[videoId]` | DELETE | Remove video from playlist        |

### Analysis

| Route                     | Method | Purpose                                 |
| ------------------------- | ------ | --------------------------------------- |
| `/api/analyze/estimate`   | POST   | Calculate token usage and cost estimate |
| `/api/analyze/categorize` | POST   | Run LLM categorization on videos        |

### Backup & Recovery

| Route                       | Method | Purpose                        |
| --------------------------- | ------ | ------------------------------ |
| `/api/backup/snapshot`      | POST   | Create playlist snapshot       |
| `/api/backup/snapshot/[id]` | GET    | Get snapshot for a playlist    |
| `/api/backup/restore`       | POST   | Restore from uploaded snapshot |

### Cache

| Route                      | Method | Purpose                          |
| -------------------------- | ------ | -------------------------------- |
| `/api/cache/analysis/[id]` | GET    | Get cached analysis for playlist |

### Execution

| Route                   | Method | Purpose                 |
| ----------------------- | ------ | ----------------------- |
| `/api/execution/resume` | POST   | Resume paused execution |

## Conventions

- The architecture is built fundamentally around NestJS Modules.
- Each core functionality relies heavily on dependency injection (`PrismaService`, `YoutubeService`).
- Endpoint surfaces are exposed natively as NestJS Controllers (`@Controller()`, `@Get()`, `@Post()`).
- Data flows into the MySQL relational database systematically through `Prisma Client` bindings.
- All errors correspond to the standardized `AppError` framework and propagate seamlessly to UI components.

## Error Response Format

```typescript
{
  error: {
    code: string; // Error code (e.g., 'AUTH_EXPIRED')
    message: string; // Technical message
    userMessage: string; // User-friendly message
  }
}
```

## Authentication

All API endpoints are protected using NestJS Guards (`@UseGuards(AuthGuard('jwt'))`).
The YouTube OAuth flow is processed via Passport (`passport-google-oauth20`):

1. The user logs in via `/api/auth/google`.
2. The `accessToken`, `refreshToken`, and user payload are stored in the MySQL database (Prisma `User` model).
3. The platform issues a stateless JSON Web Token (JWT) sent securely as an `HttpOnly` cookie (`SessionToken`).
4. All subsequent API queries decode the cookie automatically, attaching the `req.user` payload seamlessly and guarding entry if the session has expired.
