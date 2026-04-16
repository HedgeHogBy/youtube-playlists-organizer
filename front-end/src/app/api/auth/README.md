# Auth API Routes

YouTube OAuth 2.0 authentication endpoints using Auth.js v5.

## Structure

```
auth/
├── [...nextauth]/          # Auth.js v5 catch-all handler
│   └── route.ts
├── callback/               # OAuth callback processing
│   └── route.ts
├── disconnect/             # Account disconnection
│   └── route.ts
└── youtube/                # OAuth flow initiation
    └── route.ts
```

## Endpoints

### `[...nextauth]/route.ts`

Auth.js v5 catch-all handler for session management.

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/auth/signin` | Sign in page |
| GET | `/api/auth/signout` | Sign out page |
| GET | `/api/auth/callback/google` | OAuth callback |
| GET | `/api/auth/session` | Get current session |
| POST | `/api/auth/signin/google` | Initiate OAuth |
| POST | `/api/auth/signout` | Sign out |

### `youtube/route.ts`

Initiates YouTube OAuth 2.0 authorization flow.

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/auth/youtube` | Returns auth URL and state |
| GET | `/api/auth/youtube` | Redirects to Google OAuth |

**POST Response:**
```typescript
{
  authUrl: string;  // Google OAuth authorization URL
  state: string;    // CSRF protection state parameter
}
```

**Security:**
- Generates cryptographic state parameter for CSRF protection
- Requests minimal OAuth scopes (youtube.readonly, youtube)

### `callback/route.ts`

Handles OAuth callback from Google/YouTube.

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/auth/callback` | Process OAuth callback |

**Query Parameters:**
- `code` - Authorization code from Google
- `state` - CSRF state parameter
- `error` - Error code (if authorization failed)
- `error_description` - Error details

**Flow:**
1. Validates state parameter (CSRF protection)
2. Exchanges authorization code for tokens
3. Encrypts tokens with AES-256-GCM
4. Stores in HTTP-only cookie
5. Redirects to `/dashboard`

**Error Handling:**
- `access_denied` - User denied permission
- `invalid_scope` - Invalid OAuth scopes
- `missing_code` - No authorization code
- `invalid_state` - CSRF validation failed
- `token_exchange` - Token exchange failed

### `disconnect/route.ts`

Disconnects user's YouTube account.

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/auth/disconnect` | Revoke tokens and clear session |
| DELETE | `/api/auth/disconnect` | Same as POST |

**Response:**
```typescript
{
  success: boolean;
  message: string;
}
```

**Flow:**
1. Retrieves encrypted tokens from cookie
2. Revokes tokens via Google API
3. Clears all auth cookies (token + NextAuth)
4. Returns success response

## Security Features

- **CSRF Protection**: State parameter validated on callback
- **Token Encryption**: AES-256-GCM with scrypt key derivation
- **HTTP-Only Cookies**: Tokens not accessible via JavaScript
- **Secure Cookies**: HTTPS-only in production
- **Minimal Scopes**: Only youtube.readonly and youtube
- **Token Revocation**: Proper cleanup on disconnect

## Environment Variables

```env
# Auth.js v5 environment variables (preferred)
AUTH_GOOGLE_ID=             # OAuth client ID
AUTH_GOOGLE_SECRET=         # OAuth client secret
AUTH_URL=                   # Application base URL

# Legacy environment variables (still supported)
GOOGLE_CLIENT_ID=           # OAuth client ID (fallback)
GOOGLE_CLIENT_SECRET=       # OAuth client secret (fallback)
NEXTAUTH_URL=               # Application base URL (fallback)

# Token encryption
TOKEN_ENCRYPTION_SECRET=    # 32+ char encryption key
```
