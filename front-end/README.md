# YouTube Playlist Organizer - Front-End

The frontend web application that automatically categorizes and distributes videos from YouTube playlists (e.g., "Watch Later") into topic-specific playlists using AI analysis. This is part of the larger `youtube-playlists-organizer` monorepo.

## Features

- YouTube OAuth integration for playlist access
- AI-powered video categorization using LLM analysis (titles, descriptions, tags, captions)
- Multi-provider support: OpenAI, Google, Anthropic, Groq (BYOK model)
- Interactive category review and editing before execution
- Automated playlist creation and video organization
- Backup/restore capabilities with playlist snapshots
- Cost estimation before AI analysis

## Documentation

| Document                                             | Description                           |
| ---------------------------------------------------- | ------------------------------------- |
| [src/README.md](src/README.md)                       | Source code overview and architecture |
| [src/app/README.md](src/app/README.md)               | Next.js App Router pages and layouts  |
| [src/app/api/README.md](src/app/api/README.md)       | REST API endpoints                    |
| [src/components/README.md](src/components/README.md) | React UI components                   |
| [src/lib/README.md](src/lib/README.md)               | Core business logic and utilities     |
| [src/lib/llm/README.md](src/lib/llm/README.md)       | LLM service for AI categorization     |
| [src/store/README.md](src/store/README.md)           | Zustand state management              |
| [src/test/README.md](src/test/README.md)             | Test utilities and arbitraries        |
| [src/types/README.md](src/types/README.md)           | TypeScript type declarations          |

## Tech Stack

- Next.js 14.2 (App Router)
- TypeScript (strict mode)
- Tailwind CSS 3.4
- shadcn/ui (Radix UI primitives)
- Zustand 5
- NextAuth.js 4
- Vitest + fast-check

## Getting Started

Note: it is recommended to run commands from the workspace root (e.g. `npm run dev`) which will start both the frontend and the backend. To run specifically the frontend:

```bash
npm install       # Install dependencies (or run `npm install` at the workspace root)
npm run dev       # Start development server (http://localhost:3000)
npm run build     # Production build
npm test          # Run tests
npm run lint      # Run ESLint
```

Ensure the NestJS backend and the MySQL database (via Docker Compose) are running to fully use the application.

## User Flow

```
Landing → OAuth → Dashboard → Select Playlist → Fetch Videos
    ↓
Cost Estimate → Enter API Key → AI Analysis → Review Categories
    ↓
Execute → Success Summary
```

## Deploy on Vercel

The easiest way to deploy is using the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme).

See [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for details.
