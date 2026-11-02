# YouTube Playlist Organizer

A monorepo web application that automatically categorizes and distributes videos from YouTube playlists into topic-specific playlists using AI.

## Architecture

This project is structured as an NPM workspace containing:

- **`front-end`**: Next.js 14 web application providing the user interface, utilizing Tailwind CSS, shadcn/ui, and Zustand.
- **`back-end`**: NestJS application providing the APIs, utilizing Prisma ORM and pointing to a Dockerized MySQL database.

## Prerequisites

- Node.js (version 20+ recommended)
- Docker and Docker Compose (to run the local MySQL instance)

## Getting Started

1. **Start the database**  
   From the root of the repository, start the MySQL database using Docker Compose:

   ```bash
   docker-compose up -d
   ```

2. **Install dependencies**  
   Install node modules for both the front-end and back-end workspaces:

   ```bash
   npm install
   ```

3. **Set up Environment Variables**  
   Create `.env` files in both the `front-end` and `back-end` directories according to their respective requirements (e.g., Prisma connection string, Google OAuth credentials, and server-managed LLM provider API keys such as `OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`).

4. **Run the application**  
   From the root of the repository, you can run both apps concurrently:
   ```bash
   npm run dev
   ```
   This command starts the Next.js development server and the NestJS backend simultaneously using npm workspaces.

## Available Scripts

At the root level, the `package.json` provides scripts that act on all workspaces:

- `npm run dev` - Runs the development servers for all workspaces.
- `npm run build` - Builds all workspaces for production.
- `npm run test` - Runs tests in all workspaces.
- `npm run verify` - Runs complete quality gates (type check, lint, coverage, build) across all workspaces.
- `npm run lint` - Runs ESLint across all workspaces with zero warnings allowed.
- `npm run ts:check` - Runs TypeScript strict mode compiler checks across all workspaces.
- `npm run format` / `npm run format:check` - Formats or checks code formatting with Prettier.
- `npm run test:mutate --workspace=front-end` - Runs Stryker mutation testing on front-end.
- `npm run openspec` / `npm run opsx` - Runs OpenSpec CLI operations.

## Quality Gates & Local Git Hooks

Local quality gates are automated using [Lefthook](https://github.com/evilmartians/lefthook):

1. **`pre-commit`** (runs fast on staged files):
   - **Secret Scanning**: Runs `secretlint` to block hardcoded API keys and tokens.
   - **Hygiene Gate**: Rejects merge conflict markers, whitespace errors, forbidden files (`.env*`, build outputs, coverage reports), and large binary files (>500KB).
   - **Formatting & Linting**: Auto-fixes and stages files with `prettier` and `eslint --max-warnings 0` for both front-end and back-end.
   - **Prisma Validation**: Formats and validates `schema.prisma` whenever modified.

2. **`commit-msg`**:
   - Enforces [Conventional Commits](https://www.conventionalcommits.org/) format using `commitlint` (e.g. `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`).

3. **`pre-push`** (runs parallel verification across both workspaces):
   - **Front-End**: `tsc --noEmit` + `eslint --max-warnings 0` + `vitest run --coverage` (enforcing statements 88%, branches 90%, functions 88%, lines 88%) + `next build`.
   - **Back-End**: `tsc --noEmit` (strict mode) + `eslint --max-warnings 0` + `jest --coverage` (enforcing statements 84%, branches 84%, functions 70%, lines 85%) + `nest build`.

Hooks are installed automatically via `npm install` (via `postinstall: lefthook install`). You can run them manually anytime:

```bash
npx lefthook run pre-commit
npx lefthook run pre-push --all-files
```

## OpenSpec & Specifications

This repository uses [OpenSpec](https://github.com/fission-ai/openspec) for spec-driven development (SDD). System capabilities and behavioral requirements are documented in version-controlled markdown specifications with formal RFC 2119 criteria and BDD (Given/When/Then) test scenarios.

### Configuration

- [`openspec/config.yaml`](./openspec/config.yaml) - Project context, conventions, rules, and operational guidance.

### Canonical Specifications (`openspec/specs/`)

- [Authentication & OAuth](openspec/specs/auth/spec.md) ([OAuth Setup Guide](openspec/specs/auth/oauth-setup-guide.md))
- [Playlists & Video Retrieval](openspec/specs/playlists/spec.md)
- [Cost Estimation](openspec/specs/cost-estimation/spec.md)
- [LLM Providers & Managed Tiers](openspec/specs/llm-providers/spec.md)
- [AI Video Categorization](openspec/specs/categorization/spec.md)
- [Category Review & Editing](openspec/specs/category-review/spec.md)
- [Execution & Playlist Operations](openspec/specs/execution/spec.md)
- [Rate Limiting & Countdown](openspec/specs/rate-limiting/spec.md)
- [Error Handling & AppError](openspec/specs/error-handling/spec.md)
- [Backup, Recovery & Caching](openspec/specs/backup-and-cache/spec.md)
- [Sorting Preview Persistence](openspec/specs/sorting-preview-persistence/spec.md)
- [UI Design System](openspec/specs/ui-design-system/spec.md)

### Change History (`openspec/changes/archive/`)

- [`2026-08-backend-nestjs-migration`](./openspec/changes/archive/2026-08-backend-nestjs-migration/) - Monorepo split & NestJS/Prisma migration.
- [`2026-08-rate-limit-handling`](./openspec/changes/archive/2026-08-rate-limit-handling/) - YouTube API rate limit countdown and auto-retry.
- [`2026-09-05-persist-sorting-preview-session`](./openspec/changes/archive/2026-09-05-persist-sorting-preview-session/) - Client-side sorting preview persistence, dashboard resumption banner, and double-charge protection.
- [`2026-10-14-managed-llm-tiers`](./openspec/changes/archive/2026-10-14-managed-llm-tiers/) - Server-managed LLM credentials and tiered categorization (`fast` and `quality` tiers).

## Documentation

More detailed documentation is available within each workspace:

- Front-End documentation: [front-end/README.md](./front-end/README.md) and [front-end/src/README.md](./front-end/src/README.md)
- Back-End documentation: [back-end/README.md](./back-end/README.md)
