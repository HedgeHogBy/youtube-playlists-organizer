# Project Structure

This project is a monorepo consisting of a Next.js front-end and a NestJS back-end.

## Core Architecture

- **`front-end/`**: Next.js 14 web application providing the user interface, utilizing Tailwind CSS, shadcn/ui.
- **`back-end/`**: NestJS application providing the RESTful APIs, utilizing Prisma ORM and pointing to a MySQL database (run via Docker Compose).

## Directory Layout

```
/
├── docker-compose.yml          # MySQL database configuration
├── package.json                # Root workspaces definition
├── front-end/
│   ├── src/
│   │   ├── app/                # Next.js App Router (Pages & Layout)
│   │   ├── components/         # React UI Components (by domain)
│   │   ├── lib/                # Client-side business logic and utilities
│   │   ├── store/              # Zustand global state (useAppStore.ts)
│   │   └── types/              # TypeScript types and NextAuth augmentations
│   └── public/                 # Static assets
│
└── back-end/
    ├── src/
    │   ├── main.ts             # Entry point
    │   ├── app.module.ts       # Root module
    │   ├── auth/               # Auth modules & guards
    │   ├── playlists/          # Playlist and video operation controllers & services
    │   └── common/             # Interceptors, filters, general utilities
    ├── prisma/
    │   └── schema.prisma       # Database schema and migrations
    └── test/                   # E2E test utilities and setup
```

## Conventions

### Front-End Constraints

- Place new UI pages in `front-end/src/app/` using Next.js App Router.
- Group components by feature domain (auth, playlist, ui), not component type.
- Shared UI primitives stay in `src/components/ui/` (shadcn/ui convention).
- Business logic or API client calls to the NestJS backend belong in `front-end/src/lib/`.
- No sensitive database calls are made directly from the frontend.

### Back-End Constraints

- API routes are built using NestJS controllers in `back-end/src/`.
- Services contain all robust business logic, interacting with `PrismaService` which represents the Data layer.
- Ensure proper use of DTOs and decorators for validation (`class-validator`).

### Infrastructure / Deployment

- A local `docker-compose.yml` ensures that a clean MySQL 8.0 instance runs for the backend. Use Prisma to manage migrations and schema structure.
