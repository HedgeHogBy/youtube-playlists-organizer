---
inclusion: always
---

# Project Structure

## Directory Layout

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API route handlers
│   │   ├── auth/          # OAuth, callbacks, disconnect
│   │   └── playlists/     # Playlist and video operations
│   ├── page.tsx           # Landing page (root route)
│   ├── layout.tsx         # Root layout with providers
│   └── globals.css        # Global Tailwind styles
│
├── components/            # React components by domain
│   ├── auth/              # Authentication UI
│   ├── playlist/          # Playlist display components
│   ├── category/          # Category management UI
│   ├── progress/          # Progress indicators
│   ├── backup/            # Snapshot/restore UI
│   └── ui/                # Reusable primitives (Button, Input, Modal, VirtualList)
│
├── lib/                   # Core business logic and utilities
│   ├── youtube.ts         # YouTube Data API v3 client
│   ├── openai.ts          # OpenAI API client (GPT-4o-mini)
│   ├── auth.ts            # Auth utilities
│   ├── next-auth.ts       # NextAuth.js configuration
│   ├── tokens.ts          # Token estimation for cost calculation
│   ├── backup.ts          # Snapshot creation/validation
│   ├── cache.ts           # Analysis result caching
│   ├── execution.ts       # Execution state management
│   └── types.ts           # Shared TypeScript types
│
├── store/
│   └── useAppStore.ts     # Zustand global state
│
├── test/                  # Test utilities and setup
│   ├── arbitraries.ts     # fast-check arbitraries
│   ├── utils.ts           # Test helpers
│   └── setup.test.ts      # Vitest setup
│
└── types/
    └── next-auth.d.ts     # NextAuth type augmentation
```

## Conventions

- Place new pages under `src/app/` using Next.js App Router conventions
- API routes go in `src/app/api/` with `route.ts` files
- Components are grouped by feature domain, not by type
- Shared UI primitives belong in `src/components/ui/`
- Business logic and API clients belong in `src/lib/`
- Unit tests: `*.test.ts` co-located with source files
- Property tests: `*.property.test.ts` co-located with source files
- Type definitions extend existing files in `src/types/` or `src/lib/types.ts`

## API Route Structure

| Route | Purpose |
|-------|---------|
| `/api/auth/[...nextauth]` | NextAuth.js handler |
| `/api/auth/callback` | OAuth callback processing |
| `/api/auth/disconnect` | Revoke YouTube access |
| `/api/auth/youtube` | YouTube-specific auth |
| `/api/playlists` | List user playlists |
| `/api/playlists/[id]/videos` | Videos in a playlist |
| `/api/playlists/[id]/videos/[videoId]` | Single video operations |
| `/api/analyze/*` | Cost estimation and LLM categorization (planned) |
| `/api/backup/*` | Snapshot and restore operations (planned) |
| `/api/cache/*` | Analysis cache retrieval (planned) |
| `/api/execution/*` | Execution state and resume (planned) |
