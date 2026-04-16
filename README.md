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
   Create `.env` files in both the `front-end` and `back-end` directories according to their respective requirements (e.g., Prisma connection string, Google OAuth credentials).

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

## Documentation

More detailed documentation is available within each workspace:
- Front-End documentation: [front-end/README.md](./front-end/README.md) and [front-end/src/README.md](./front-end/src/README.md)
- Back-End documentation: [back-end/README.md](./back-end/README.md)
