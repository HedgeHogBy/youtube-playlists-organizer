# Proposal: Migrate Backend to NestJS with Prisma and MySQL

## Motivation & Background

The application initially originated with frontend Next.js API route handlers. As features grew (multi-provider LLM orchestration, complex playlist synchronization, MySQL persistence, and Passport YouTube auth strategies), decoupling the architecture into a dedicated NestJS backend provided better modularity, dependency injection, and scalable API design.

## Scope of Changes

- Reorganize the repository into an NPM Workspaces monorepo with `front-end/` (Next.js 14) and `back-end/` (NestJS).
- Implement database connectivity using Prisma ORM against a local MySQL 8.0 instance managed via `docker-compose.yml`.
- Scaffold NestJS modules: `AuthModule` (Passport strategies, JWT sessions), `PlaylistsModule`, `AnalyzeModule`, `ExecutionModule`, `BackupModule`, and `CacheModule`.
- Wire frontend HTTP clients to call the NestJS REST backend endpoints.

## Rollout & Compatibility

- Local development is unified via root `npm run dev`, `npm run build`, and `npm test` workspace commands.
- Database schema migrations are handled cleanly through Prisma (`prisma migrate dev`).
