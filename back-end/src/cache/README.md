# Cache API Routes

API routes for analysis caching functionality.

## Endpoints

### GET /api/cache/analysis/[id]

Gets cached analysis for a playlist.

**Query Parameters:**

- `contentHash` (optional): Content hash to match against cached data

**Response:**

```json
{
  "exists": true,
  "expired": false,
  "contentHashMatch": true,
  "cache": { ... },
  "categories": [ ... ],
  "ageInDays": 5.2,
  "daysUntilExpiration": 24.8
}
```

## Requirements

- 11.4: Cache categorization results
- 11.5: Offer to restore cached analysis
- 11.9: Prompt refresh if cache > 30 days
