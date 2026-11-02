# Technology Stack

This application utilizes a decoupled client-server architecture inside an NPM Workspace monorepo.

## Front-End Stack (`/front-end`)

- **Next.js 14** (App Router used primarily for pages and static routing, but less so for internal API handlers).
- **React** (Server Components and Client Hooks).
- **TypeScript** (Strict mode enabled).
- **Tailwind CSS 3.4** for styling.
- **shadcn/ui** for UI components (built on Radix UI primitives).
- **Zustand 5** for client-side state management.
- **Auth.js (NextAuth.js)** for OAuth and session handling on the edge/frontend.
- **Testing**: Vitest with globals enabled + `@testing-library/react`.

## Back-End Stack (`/back-end`)

- **NestJS**: Provides the REST API backend framework.
- **TypeScript**: Shared syntax ensuring type-safety.
- **Prisma**: Object-Relational Mapper (ORM) used to interface cleanly and statically with the database.
- **MySQL 8.0**: Relational Database driven by Docker Compose.
- **Testing**: Jest for Unit tests and E2E tests (`npm run test:e2e`).

## External APIs

- YouTube Data API v3 for playlist operations.

### LLM APIs for Video Categorization

Supported providers for AI-powered categorization using server-managed tiers (`fast` and `quality` defined in `back-end/src/llm-config.json`):

| Tier      | Primary Provider & Model        | Fallback Candidates                                   | Notes                           |
| --------- | ------------------------------- | ----------------------------------------------------- | ------------------------------- |
| `fast`    | Google (`gemini-3.8-flash`)     | Anthropic (`claude-haiku-5-5`), OpenAI (`gpt-6-luna`) | Fast, low cost                  |
| `quality` | Anthropic (`claude-sonnet-5-5`) | OpenAI (`gpt-6.1-sol`), Google (`gemini-4-argon`)     | High accuracy, deeper reasoning |

## Code Conventions

### TypeScript

- Use strict mode (`"strict": true`).
- Use path aliases (e.g. `@/*` for `src/` inside both Next.js and NestJS).
- Prefer explicit return types on exported functions, especially API controllers and services.

### API & State Interfacing

- The Next.js frontend calls the NestJS backend via HTTP REST methods.
- Define shared types if necessary or keep clear contracts (DTOs on the backend, identical interfaces on frontend).
- Use Zustand for managing the global state on the client side (`front-end/src/store/useAppStore.ts`).

### Testing

- `npm run test` executes tests in all workspaces from the project root.
- Vitest is favored on the frontend, standard NestJS testing module wrappers are favored on the backend.

### Running Subsystems

The project is built with NPM Workspaces. So we can `npm install` at the root, and leverage:

```bash
npm run dev
npm run build
npm test
```

To run and execute concurrently across both `front-end` and `back-end` apps.
