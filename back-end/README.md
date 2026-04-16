# YouTube Playlist Organizer - Back-End

This is the backend service for the YouTube Playlist Organizer application, built with [NestJS](https://nestjs.com/). It provides an API layer and handles data persistence using Prisma with a MySQL database.

## Tech Stack

- **Framework**: NestJS
- **Language**: TypeScript
- **Database**: MySQL 8.0
- **ORM**: Prisma
- **Infrastructure**: Docker Compose (for local development database)

## Setup & Prerequisites

1. Ensure you have Docker and Docker Compose installed.
2. The root folder contains a `docker-compose.yml` to spin up the MySQL database.
3. Make sure you install dependencies from the root of the workspace or locally:

```bash
cd back-end
npm install
```

## Running the Database

A Docker Compose file is provided to start the MySQL database locally. From the root directory, run:

```bash
docker-compose up -d
```

Copy the example `.env` file or configure it appropriately for connecting to your local MySQL instance using Prisma.

## Compiling and Running the Project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Database Migrations (Prisma)

When making changes to your `prisma/schema.prisma` file, you'll need to generate the Prisma client and apply migrations:

```bash
# Apply database migrations
$ npx prisma migrate dev

# Generate Prisma client
$ npx prisma generate
```

## Testing

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```
