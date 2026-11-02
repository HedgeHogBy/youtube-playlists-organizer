# YouTube Playlist Organizer

A monorepo web application that automatically categorizes and distributes videos from YouTube playlists into topic-specific playlists using AI.

## Architecture

This project is structured as an NPM workspace and containerized stack containing:

- **`front-end`**: Next.js 15 (App Router, React 19, standalone output) web application providing the user interface, utilizing Tailwind CSS, shadcn/ui, and Zustand. Proxies `/api/*` requests to the backend with a 300-second timeout for long-running AI categorization and YouTube execution jobs.
- **`back-end`**: NestJS 11 application providing the REST APIs, utilizing Prisma 7 ORM (`@prisma/adapter-mariadb`) connected to MySQL 8.0.
- **`infra`**: Terraform Infrastructure-as-Code (`infra/bootstrap` and `infra/envs/prod`) for deploying the stack to **Google Cloud Run**, **Cloud SQL for MySQL** (or external MySQL such as TiDB Serverless / Aiven), **Artifact Registry**, and **Secret Manager** with keyless GitHub Actions Workload Identity Federation.

```mermaid
flowchart LR
  subgraph Client["Browser"]
    UI["Next.js 15 App Router UI\n(React 19 + Zustand)"]
  end

  subgraph CloudRun["GCP Cloud Run / Docker Compose"]
    FE["ypo-front-end\nNext.js 15 Standalone (:3000)"]
    BE["ypo-back-end\nNestJS 11 API (:3001)\nJwtAuthGuard + LlmRateLimitGuard"]
    MIG["ypo-db-migrate\nPrisma Migrate Job"]
  end

  subgraph Data["Database"]
    DB[("MySQL 8.0\n(Zero OAuth tokens stored)")]
  end

  subgraph External["External APIs"]
    YT["Google OAuth 2.0 &\nYouTube Data API v3"]
    LLM["Managed LLM Providers\n(Gemini / Claude / OpenAI)"]
  end

  UI <-->|"HTTPS + httpOnly SessionToken\n(AES-256-GCM encrypted token)"| FE
  FE <-->|"/api/* rewrite proxy (300s timeout)"| BE
  BE <-->|"Prisma 7 (@prisma/adapter-mariadb)"| DB
  MIG -->|"prisma migrate deploy"| DB
  BE <-->|"OAuth + Playlist Operations"| YT
  BE <-->|"Batch Video Categorization"| LLM
```

### Security & Operational Highlights

- **Zero OAuth Tokens in Database**: Short-lived (1-hour) Google OAuth `accessToken` is encrypted with **AES-256-GCM** (`TOKEN_ENCRYPTION_SECRET`) and stored inside the `httpOnly` `SessionToken` JWT cookie. No OAuth access or refresh tokens are stored in MySQL (`accessToken: null, refreshToken: null`), and tokens are actively revoked at Google on `/api/auth/logout` and `/api/auth/disconnect`.
- **LLM Cost & Abuse Protection**: Server-managed LLM endpoints (`/api/analyze/*`, `/api/llm/*`) are protected by `JwtAuthGuard` and `LlmRateLimitGuard` (enforcing per-user and per-IP sliding-window rate limits per minute and per hour), alongside video count caps (`MAX_VIDEOS_PER_ANALYSIS`) and cost thresholds (`COST_THRESHOLD_USD`).
- **Startup Environment Validation & Health Checks**: Backend validates required environment variables at startup (`src/env.validation.ts`), exposes `GET /healthz` and `GET /api/health` liveness probes, enables graceful shutdown hooks, and sets security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant FE as Next.js 15 (front-end)
  participant BE as NestJS 11 (back-end)
  participant DB as MySQL 8.0
  participant Google as Google OAuth / YouTube API
  participant LLM as LLM Provider

  User->>FE: Click "Connect YouTube"
  FE->>BE: GET /api/auth/google
  BE->>Google: OAuth 2.0 Redirect (short-lived scope)
  Google-->>BE: Callback with 1h accessToken
  BE->>DB: Upsert User profile (accessToken: null, refreshToken: null)
  BE->>BE: Encrypt accessToken (AES-256-GCM) + sign JWT
  BE-->>User: Set httpOnly SessionToken cookie (1h)

  User->>FE: Analyze & Categorize Playlist
  FE->>BE: POST /api/analyze/categorize (Cookie: SessionToken)
  BE->>BE: Verify JWT + LlmRateLimitGuard + decrypt accessToken in-memory
  BE->>LLM: Categorize video batches
  LLM-->>BE: Categories & assignments
  BE-->>FE: Preview categories

  User->>FE: Execute Playlist Creation
  FE->>BE: POST /api/youtube/execute (Cookie: SessionToken)
  BE->>Google: Create playlists & insert videos (using decrypted token)
  Google-->>BE: Execution result
  BE-->>FE: Execution summary
```

## Prerequisites

- **Node.js 24+** (see `.nvmrc`)
- **Docker** and **Docker Compose** (for local MySQL or running the full containerized stack)
- _(Optional for cloud deployment)_ **Terraform >= 1.6** and **Google Cloud SDK (`gcloud`)**

## Getting Started

You can run the project either **entirely in Docker** (quickest end-to-end test) or in **Local Development Mode** with hot reload.

### Option A: Run the Full Stack in Docker (End-to-End Local Test)

Runs `mysql` (`:3306`), automatic Prisma migration job (`migrate`), `back-end` (`:3001`), and `front-end` (`:3000`) inside Docker containers:

```bash
# Build images sequentially and start the full stack in the background
npm run docker:up
```

- Open **`http://localhost:3000`** in your browser.
- By default, `docker-compose.yml` starts with `USE_MOCK_DATA=true` so you can test the full login, playlist selection, AI categorization, and execution flow immediately with one click (no Google OAuth or LLM API keys required).
- To test with real Google OAuth and LLM providers in Docker, pass your credentials via environment variables or a root `.env` file (`USE_MOCK_DATA=false`, `NEXT_PUBLIC_USE_MOCK_DATA=false`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GEMINI_API_KEY`, etc.) and re-run `npm run docker:up`.

Useful Docker scripts:

```bash
npm run docker:logs   # Tail logs from all containers
npm run docker:down   # Stop and remove containers
```

### Option B: Local Development (Hot Reload)

1. **Start the MySQL database**

   From the root of the repository, start only the MySQL container:

   ```bash
   docker compose up -d mysql
   ```

2. **Install dependencies**

   Install node modules for the root and both workspaces:

   ```bash
   npm install
   ```

3. **Set up Environment Variables**

   Copy the example files in both workspaces and fill in any required credentials:

   ```bash
   cp back-end/.env.example back-end/.env
   cp front-end/.env.example front-end/.env
   ```

   Key variables in [`back-end/.env.example`](./back-end/.env.example):
   - `DATABASE_URL`: MySQL connection string (`mysql://root:rootpassword@localhost:3306/youtube_organizer`)
   - `JWT_SECRET` & `TOKEN_ENCRYPTION_SECRET`: 32+ character secrets for session signing and AES-256-GCM OAuth token encryption
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`, `FRONTEND_URL`: Google OAuth 2.0 configuration
   - `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`: Server-managed LLM provider keys
   - `LLM_RATE_LIMIT_PER_MINUTE` (default `3`), `LLM_RATE_LIMIT_PER_HOUR` (default `10`), `LLM_ESTIMATE_RATE_LIMIT_PER_MINUTE` (default `30`)
   - `USE_MOCK_DATA`: Set to `true` for offline/mock development or `false` for live YouTube & LLM APIs

   Key variables in [`front-end/.env.example`](./front-end/.env.example):
   - `BACKEND_INTERNAL_URL`: Backend URL for Next.js `/api/*` rewrites (default `http://localhost:3001`)
   - `NEXT_PUBLIC_USE_MOCK_DATA`: Set to `true` to enable mock mode in the UI

4. **Apply Database Migrations**

   ```bash
   npm run db:migrate --workspace=back-end
   ```

5. **Run the application**

   Start both the Next.js development server (`:3000`) and NestJS backend (`:3001`) concurrently:

   ```bash
   npm run dev
   ```

## Available Scripts

At the root level, [`package.json`](./package.json) provides scripts across workspaces and Docker:

- `npm run dev` - Runs the development servers for all workspaces concurrently.
- `npm run build` - Builds all workspaces for production.
- `npm run test` - Runs unit tests in all workspaces.
- `npm run verify` - Runs complete quality gates (type check, lint, coverage, build) across all workspaces.
- `npm run lint` - Runs ESLint across all workspaces with zero warnings allowed.
- `npm run ts:check` - Runs TypeScript strict mode compiler checks across all workspaces.
- `npm run format` / `npm run format:check` - Formats or checks code formatting with Prettier.
- `npm run docker:up` - Builds `back-end` and `front-end` images and starts the full Docker Compose stack (`mysql`, `migrate`, `back-end`, `front-end`).
- `npm run docker:down` - Stops and removes the full Docker Compose stack.
- `npm run docker:logs` - Tails logs from all services in the Docker Compose stack.
- `npm run db:migrate --workspace=back-end` - Deploys Prisma migrations (`prisma migrate deploy`).
- `npm run db:generate --workspace=back-end` - Regenerates the Prisma client.
- `npm run test:mutate --workspace=front-end` - Runs Stryker mutation testing on `front-end`.
- `npm run openspec` / `npm run opsx` - Runs OpenSpec CLI operations.

## Deployment (Docker, Terraform & GCP Cloud Run)

The repository is pre-configured for containerized deployment to **Google Cloud Run**:

1. **Docker Images** (2 custom images + managed MySQL):
   - [`back-end/Dockerfile`](./back-end/Dockerfile): Multi-stage `node:24-alpine` image containing the compiled NestJS bundle and Prisma CLI/migrations. Reused for both the **`ypo-back-end` Cloud Run Service** and the **`ypo-db-migrate` Cloud Run Job** (`npx prisma migrate deploy`).
   - [`front-end/Dockerfile`](./front-end/Dockerfile): Multi-stage `node:24-alpine` Next.js standalone image for the **`ypo-front-end` Cloud Run Service**.
2. **Terraform Infrastructure (`infra/`)**:
   - [`infra/bootstrap`](./infra/bootstrap/main.tf): Provisions the GCS Terraform state bucket.
   - [`infra/envs/prod`](./infra/envs/prod/main.tf): Provisions Artifact Registry, Secret Manager secrets, least-privilege service accounts (`ypo-backend-sa`, `ypo-frontend-sa`, `ypo-ci-deployer-sa`), GitHub Actions Workload Identity Federation (WIF), optional Cloud SQL MySQL 8.0 (`create_cloud_sql`), the `ypo-db-migrate` Cloud Run Job, and the `ypo-back-end` / `ypo-front-end` Cloud Run v2 Services.
   - See **[`infra/README.md`](./infra/README.md)** for step-by-step provisioning instructions.
3. **CI/CD Pipeline (`.github/workflows/ci-cd.yml`)**:
   - Runs quality gates (`ts:check`, `lint`, `test:cov`, `build`) for both workspaces on every pull request and push to `main`.
   - On pushes to `main` (when `GCP_PROJECT_ID` is configured in GitHub Actions variables), authenticates via WIF, builds and pushes both images to Artifact Registry, executes the `ypo-db-migrate` Cloud Run Job, and deploys `ypo-back-end` and `ypo-front-end`.

```mermaid
flowchart LR
  Push["git push main"] --> Gates["GitHub Actions Quality Gates\n(tsc + eslint + vitest/jest + build)"]
  Gates --> WIF["GCP Auth via\nWorkload Identity Federation"]
  WIF --> Build["Build & Push Images\nto Artifact Registry"]
  Build --> Migrate["Execute Cloud Run Job\n(ypo-db-migrate)"]
  Migrate --> DeployBE["Deploy ypo-back-end\nCloud Run Service"]
  DeployBE --> DeployFE["Deploy ypo-front-end\nCloud Run Service"]
```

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

## Documentation

More detailed documentation is available within each workspace and directory:

- Front-End documentation: [front-end/README.md](./front-end/README.md) and [front-end/src/README.md](./front-end/src/README.md)
- Back-End documentation: [back-end/README.md](./back-end/README.md)
- Cloud Infrastructure & Terraform guide: [infra/README.md](./infra/README.md)
