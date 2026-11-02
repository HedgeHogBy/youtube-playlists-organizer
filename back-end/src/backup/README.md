# Backup API Routes

API routes for playlist backup and restore functionality.

## Endpoints

### POST /api/backup/snapshot

Creates a playlist snapshot containing video IDs, titles, positions, and metadata.

**Request Body:**

```json
{
  "playlistId": "string",
  "playlistTitle": "string"
}
```

**Response:**

```json
{
  "snapshot": { ... },
  "json": "string (for download)",
  "videoCount": 42
}
```

### GET /api/backup/snapshot/[id]

Gets a snapshot for a specific playlist by ID.

**Response:**

```json
{
  "snapshot": { ... },
  "json": "string (for download)",
  "videoCount": 42
}
```

### POST /api/backup/restore

Validates and restores a playlist from a JSON snapshot.

**Request Body:**

```json
{
  "snapshotJson": "string",
  "previewOnly": false,
  "newPlaylistTitle": "optional string"
}
```

**Preview Response (previewOnly=true):**

```json
{
  "valid": true,
  "errors": [],
  "snapshot": { ... },
  "videoCount": 42,
  "preview": true
}
```

**Execute Response (previewOnly=false):**

```json
{
  "success": true,
  "playlistId": "string",
  "playlistUrl": "string",
  "videosRestored": 42,
  "failedVideos": [],
  "preview": false
}
```

## Requirements

- 11.1: Create playlist snapshot
- 11.2: Download backup as JSON
- 11.7: Import backup from JSON
- 11.8: Validate JSON structure and preview
