# YouTube Playlist Organizer

A web application that automatically categorizes and distributes videos from a user's YouTube playlists (e.g., "Watch Later") into topic-specific playlists using AI analysis.

## Core Functionality

- YouTube OAuth integration for playlist access
- AI-powered video categorization using LLM analysis of titles, descriptions, tags, and captions
- Interactive category review and editing before execution
- Automated playlist creation and video organization via YouTube API
- Backup/restore capabilities with playlist snapshots

## Key User Flow

Landing → OAuth → Dashboard → Select Playlist → Fetch Videos → Cost Estimate → BYOK (API Key) → AI Analysis → Review Categories → Execute → Success Summary
