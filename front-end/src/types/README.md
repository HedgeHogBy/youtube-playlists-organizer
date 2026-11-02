# Types

TypeScript type declarations and augmentations.

## Structure

```
types/
└── next-auth.d.ts          # NextAuth.js type augmentation
```

## `next-auth.d.ts`

Extends default NextAuth.js types with YouTube-specific fields.

### Session Extension

```typescript
declare module 'next-auth' {
  interface Session {
    accessToken?: string; // YouTube API access token
    error?: string; // Token refresh error
    user: {
      id?: string; // User ID
      name?: string | null; // Display name
      email?: string | null; // Email address
      image?: string | null; // Profile picture URL
      channelId?: string; // YouTube channel ID
      channelName?: string; // YouTube channel name
    };
  }
}
```

### JWT Extension

```typescript
declare module 'next-auth/jwt' {
  interface JWT {
    accessToken?: string; // YouTube API access token
    refreshToken?: string; // OAuth refresh token
    accessTokenExpires?: number; // Token expiration timestamp
    error?: string; // Token refresh error
    channelId?: string; // YouTube channel ID
    channelName?: string; // YouTube channel name
    profilePicture?: string; // Profile picture URL
  }
}
```

## Usage

These type augmentations are automatically applied when importing from `next-auth`:

```typescript
import { useSession } from 'next-auth/react';

function MyComponent() {
  const { data: session } = useSession();

  // TypeScript knows about custom fields
  const channelId = session?.user?.channelId;
  const accessToken = session?.accessToken;
  const hasError = session?.error === 'RefreshAccessTokenError';
}
```

## Other Types

Most application types are defined in `src/lib/types.ts`:

| Type                   | Purpose                        |
| ---------------------- | ------------------------------ |
| `User`                 | Authenticated user info        |
| `Playlist`             | YouTube playlist data          |
| `Video`                | Full video data                |
| `VideoMetadata`        | Video data for LLM analysis    |
| `CategorySuggestion`   | AI-suggested category          |
| `FailedVideo`          | Video that failed analysis     |
| `VideoForManualReview` | Failed video for manual review |
| `TokenEstimate`        | Token/cost estimation          |
| `ExecutionResult`      | Playlist operation results     |
| `PlaylistSnapshot`     | Backup snapshot                |
| `AnalysisCache`        | Cached analysis results        |
| `ExecutionState`       | Resumable execution state      |
| `AppError`             | Standardized error format      |
| `ErrorCodes`           | Error code constants           |

## Conventions

- NextAuth type augmentations go in `types/next-auth.d.ts`
- Application domain types go in `lib/types.ts`
- LLM-specific types go in `lib/llm/types.ts`
- Use `declare module` for augmenting third-party types
- Export types from their defining module
