# App Directory

Next.js App Router pages and layouts.

## Structure

```
app/
├── analyze/                # Analysis page (tier selection, LLM categorization)
├── api/                    # API route handlers (see api/README.md)
├── dashboard/              # Dashboard page (playlist selection)
├── execute/                # Execute page (playlist creation and video organization)
├── fonts/                  # Local font files (Geist Sans/Mono)
├── restore/                # Restore page (import and restore playlist from backup)
├── review/                 # Review page (category editing and video assignment)
├── videos/                 # Videos page (video preview and cost estimate)
├── favicon.ico             # Site favicon
├── globals.css             # Global Tailwind styles
├── layout.tsx              # Root layout with providers
└── page.tsx                # Landing page (root route)
```

## Files

### `layout.tsx`

Root layout component that wraps all pages. Configures:

- Custom fonts (Geist Sans and Geist Mono)
- Global CSS imports
- HTML lang attribute
- Body styling with antialiased text

### `page.tsx`

Landing page at the root route (`/`). Entry point for the application where users:

- See the application introduction
- Connect their YouTube account via OAuth
- Access the main dashboard after authentication

### `dashboard/`

Dashboard page where authenticated users:

- View all their YouTube playlists
- Select a playlist to organize
- See playlist metadata (video count, last updated)

### `videos/`

Videos page where users:

- Preview videos from the selected playlist
- View cost estimates for AI analysis
- Download playlist snapshots for backup

### `analyze/`

Analysis page where users:

- Select a categorization tier (`fast` or `quality`) and authorize estimated cost
- Run AI-powered video categorization
- View analysis progress
- Resume persisted sorting preview sessions or cached analysis results

### `review/`

Review page where users:

- View AI-generated category suggestions
- Edit categories (rename, merge, split)
- Reassign videos via drag-and-drop
- Remove videos from categorization
- Execute the categorization to create playlists

### `execute/`

Execute page where users:

- Create playlists and organize videos
- View execution progress with real-time updates
- Handle playlist name conflicts
- Confirm backup before source removal
- Resume interrupted executions
- View execution results and retry failed operations

### `restore/`

Restore page where users:

- Import previously downloaded playlist backups
- Validate backup file structure
- Preview videos to be restored
- Customize the restored playlist title
- Execute restoration to create a new playlist

### `globals.css`

Global Tailwind CSS configuration including:

- Tailwind base, components, and utilities
- CSS custom properties for theming
- Global style resets

## Conventions

- Pages use React Server Components by default
- Add `'use client'` directive only when client-side interactivity is needed
- API routes are in the `api/` subdirectory with `route.ts` files
- Layouts cascade down to child routes automatically
