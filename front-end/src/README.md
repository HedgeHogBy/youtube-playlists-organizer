# YouTube Playlist Organizer - Source Code

A Next.js web application that automatically categorizes and distributes videos from YouTube playlists into topic-specific playlists using AI analysis.

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Directory Structure](#directory-structure)
- [Key Features](#key-features)
- [User Flow](#user-flow)
- [Technology Stack](#technology-stack)

## Overview

This application helps users organize their YouTube playlists (especially "Watch Later") by:

1. Connecting via YouTube OAuth for playlist access
2. Analyzing video content using AI (titles, descriptions, tags, captions, chapters)
3. Suggesting topic-based categories for videos
4. Creating new playlists and distributing videos automatically
5. Providing backup/restore capabilities with playlist snapshots

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Frontend (React)                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐│
│  │   Auth   │  │ Playlist │  │ Category │  │    Progress      ││
│  │Components│  │Components│  │Components│  │   Components     ││
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────────┬─────────┘│
│       └─────────────┴─────────────┴─────────────────┘          │
│                              │                                  │
│                    ┌─────────▼─────────┐                       │
│                    │   Zustand Store   │                       │
│                    └─────────┬─────────┘                       │
└──────────────────────────────┼──────────────────────────────────┘
                               │
┌──────────────────────────────┼──────────────────────────────────┐
│                API Routes (Next.js BFF / Legacy)                │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐│
│  │  /auth   │  │/playlists│  │ /analyze │  │    /backup       ││
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────────┬─────────┘│
└───────┼─────────────┼─────────────┼─────────────────┼───────────┘
        │             │             │                 │
┌───────▼─────────────▼─────────────▼─────────────────▼───────────┐
│                 NestJS Backend API (New)                        │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐│
│  │  Prisma  │  │ YouTube  │  │   LLM    │  │ MySQL Database   ││
│  │   ORM    │  │  Service │  │ Service  │  │                  ││
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────────┬─────────┘│
└───────┼─────────────┼─────────────┼─────────────────┼───────────┘
        │             │             │                 │
        ▼             ▼             ▼                 ▼
   Google OAuth   YouTube API   LLM APIs         MySQL (Docker)
```

## Directory Structure

| Directory     | Purpose                                 | Documentation                                  |
| ------------- | --------------------------------------- | ---------------------------------------------- |
| `app/`        | Next.js App Router pages and API routes | [app/README.md](./app/README.md)               |
| `app/api/`    | REST API endpoints                      | [app/api/README.md](./app/api/README.md)       |
| `components/` | React UI components by domain           | [components/README.md](./components/README.md) |
| `lib/`        | Core business logic and utilities       | [lib/README.md](./lib/README.md)               |
| `lib/llm/`    | LLM service for AI categorization       | [lib/llm/README.md](./lib/llm/README.md)       |
| `store/`      | Zustand global state management         | [store/README.md](./store/README.md)           |
| `test/`       | Test utilities and arbitraries          | [test/README.md](./test/README.md)             |
| `types/`      | TypeScript type augmentations           | [types/README.md](./types/README.md)           |

## Key Features

### Authentication

- YouTube OAuth 2.0 with CSRF protection
- Automatic token refresh
- Encrypted token storage in HTTP-only cookies
- Minimal OAuth scopes (read + manage playlists)

### Video Analysis

- Multi-provider LLM support (OpenAI, Google, Anthropic, Groq)
- BYOK (Bring Your Own Key) model
- Token estimation and cost calculation
- Batch processing with failure handling

### Playlist Management

- Fetch user playlists and videos
- Create new topic-based playlists
- Move videos between playlists
- Snapshot and restore capabilities

### User Experience

- Real-time progress indicators
- Interactive category review and editing
- Cost estimates before AI analysis
- Resumable execution state

## User Flow

```
Landing Page → OAuth Connect → Dashboard → Select Playlist
      ↓
Fetch Videos → Cost Estimate → Enter API Key → AI Analysis
      ↓
Review Categories → Edit/Confirm → Execute → Success Summary
```

## Technology Stack

| Layer      | Technology                |
| ---------- | ------------------------- |
| Framework  | Next.js 14.2 (App Router) |
| Language   | TypeScript (strict mode)  |
| Styling    | Tailwind CSS 3.4          |
| State      | Zustand 5                 |
| Auth       | NextAuth.js 4             |
| Testing    | Vitest + fast-check       |
| Deployment | Vercel                    |

## Development

```bash
# Run from workspace root:
npm install       # Install dependencies
npm run dev       # Start development server
npm run build     # Production build
npm test          # Run tests
npm run lint      # Run ESLint
```
