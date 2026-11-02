# Production YouTube OAuth Setup Guide

To run the application using real YouTube data instead of mock fixtures, configure OAuth 2.0 credentials in Google Cloud Console and set up environment variables.

## Step 1: Create a Google Cloud Project

1. Navigate to the [Google Cloud Console](https://console.cloud.google.com/).
2. Click the project dropdown and select **New Project**.
3. Name the project (e.g. "YouTube Playlist Organizer") and click **Create**.

## Step 2: Enable the YouTube Data API v3

1. In the navigation menu, open **APIs & Services** > **Library**.
2. Search for **YouTube Data API v3**.
3. Click on it and select **Enable**.

## Step 3: Configure OAuth Consent Screen

1. Go to **APIs & Services** > **OAuth consent screen**.
2. Select **External** User Type and click **Create**.
3. Fill in required App name, User support email, and Developer contact information.
4. On the **Scopes** page, add:
   - `https://www.googleapis.com/auth/youtube.readonly`
   - `https://www.googleapis.com/auth/youtube`
5. Under **Test Users**, add the Google email accounts you plan to test with.

## Step 4: Create OAuth Credentials

1. Go to **APIs & Services** > **Credentials**.
2. Click **Create Credentials** > **OAuth client ID**.
3. Application type: **Web application**.
4. Set **Authorized JavaScript origins**:
   - `http://localhost:3000` (development)
   - `https://your-production-domain.com` (production)
5. Set **Authorized redirect URIs**:
   - `http://localhost:3000/api/auth/callback/google` (development NextAuth)
   - `http://localhost:3001/api/auth/callback` (NestJS backend callback)
6. Copy the generated **Client ID** and **Client Secret**.

## Step 5: Configure Environment Variables

Configure `.env.local` in `front-end/` and `.env` in `back-end/`:

```env
# Frontend (.env.local)
NEXT_PUBLIC_USE_MOCK_DATA=false
AUTH_GOOGLE_ID=your-google-client-id
AUTH_GOOGLE_SECRET=your-google-client-secret
AUTH_SECRET=your-base64-random-secret
TOKEN_ENCRYPTION_SECRET=your-2nd-base64-random-secret

# Backend (.env)
DATABASE_URL="mysql://myuser:mypassword@localhost:3306/watch_list_sorter"
JWT_SECRET="your-auth-secret-here"
YOUTUBE_CLIENT_ID="your-google-client-id"
YOUTUBE_CLIENT_SECRET="your-google-client-secret"
```
