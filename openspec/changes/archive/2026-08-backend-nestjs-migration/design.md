# Design: NestJS Backend Architecture with Prisma and MySQL

## Architecture Overview

```
[ Next.js 14 Frontend (:3000) ]
              │ (HTTP REST / Cookies)
              ▼
  [ NestJS Backend (:3001) ]
  ├── AuthController & AuthService (Passport Google/YouTube OAuth, JWT)
  ├── PlaylistsController & Service (YouTube API wrappers)
  ├── AnalyzeController & LLM Service (OpenAI, Gemini, Claude, Groq)
  ├── BackupController & Service (JSON Snapshots)
  ├── CacheController & Service (Content Hash validation)
  └── ExecutionController & Service (State Machine & Resume)
              │ (Prisma Client)
              ▼
   [ MySQL 8.0 (Docker) ]
```

## Data Persistence (Prisma Schema)

- `User`: User profile, YouTube channel details, encrypted tokens.
- `PlaylistCache`: Cached categorization results keyed by `playlistId` + `contentHash`.
- `ExecutionRecord`: Resumable execution progress and history.

## Security

- Stateless JWTs exchanged via secure `HttpOnly` cookies (`SessionToken`).
- YouTube API access and refresh tokens encrypted at rest.
- User LLM API keys remain client-side (BYOK).
