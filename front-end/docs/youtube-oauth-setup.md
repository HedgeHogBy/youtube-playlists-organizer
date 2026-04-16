# Production YouTube OAuth Setup Guide

To run your application using real YouTube data instead of the mock environment, you must create a Google Cloud project, configure OAuth 2.0 credentials, and set up your environment variables for production. 

Follow these step-by-step instructions:

## Step 1: Create a Google Cloud Project

1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Click the project dropdown in the top bar and select **New Project**.
3. Enter a project name (e.g., "YouTube Watch List Sorter") and click **Create**.
4. Once created, select your new project from the dropdown.

## Step 2: Enable the YouTube Data API v3

1. In the left navigation menu, go to **APIs & Services** > **Library**.
2. Search for **"YouTube Data API v3"**.
3. Click on it and select **Enable**.

## Step 3: Configure the OAuth Consent Screen

1. In the left navigation menu, go to **APIs & Services** > **OAuth consent screen**.
2. Select **User Type**:
   - **Internal**: If you have a Google Workspace and only want users inside your org.
   - **External**: If you want anyone with a Google account to use it (required for standard users).
3. Click **Create**.
4. Fill out the app information (App name, User support email, Developer contact information).
5. On the **Scopes** page, click **Add or Remove Scopes**.
6. At the bottom under "Manually add scopes", add the following scopes separated by commas:
   - `https://www.googleapis.com/auth/youtube.readonly`
   - `https://www.googleapis.com/auth/youtube`
7. Click **Save and Continue**.
8. Under **Test Users**, add the Google email account(s) you plan to test with (if your app status is "Testing").
9. Click **Save and Continue**, then review the summary.

> [!WARNING]
> While the app is in the "Testing" publishing status, authorization will only work for the test users you explicitly add. For wide usage, you would need to publish the app and verify the sensitive scopes with Google.

## Step 4: Create OAuth Credentials

1. Go to **APIs & Services** > **Credentials**.
2. Click **Create Credentials** at the top and choose **OAuth client ID**.
3. Select **Application type**: **Web application**.
4. Name it (e.g., "Web Client 1").
5. Under **Authorized JavaScript origins**, add your production URL:
   - e.g., `https://your-production-domain.com` 
   - (For local testing, you can add `http://localhost:3000`)
6. Under **Authorized redirect URIs**, add the NextAuth callback URL:
   - e.g., `https://your-production-domain.com/api/auth/callback/google`
   - (For local testing: `http://localhost:3000/api/auth/callback/google`)
7. Click **Create**.
8. **Copy your Client ID and Client Secret**. You will need these for your environment variables.

## Step 5: Configure Environment Variables

On your production server (or in Vercel/similar host), configure the following environment variables. Do NOT use the `dev:mock` command which sets `NEXT_PUBLIC_USE_MOCK_DATA=true`.

Generate two random secrets for `AUTH_SECRET` and `TOKEN_ENCRYPTION_SECRET`. You can do this by running `openssl rand -base64 32` in your terminal.

Create a `.env.local` (or add to your host's environment settings):

```env
# Ensure the app knows it is using real data, not mocked data
NEXT_PUBLIC_USE_MOCK_DATA=false

# Google OAuth Credentials (from Step 4)
AUTH_GOOGLE_ID=your-google-client-id
AUTH_GOOGLE_SECRET=your-google-client-secret

# Authentication details
AUTH_SECRET=your_base64_generated_random_string_here
AUTH_URL=https://your-production-domain.com # (Optional on Vercel)

# Required by src/lib/auth.ts to securely encrypt JWTs at rest
TOKEN_ENCRYPTION_SECRET=your_2nd_base64_generated_random_string_here
```

## Step 6: Build and Run in Production

If you are running the application on your own server/hosting:

1. Install dependencies:
   ```bash
   npm install
   ```
2. Build the Next.js app for production:
   ```bash
   npm run build
   ```
3. Start the application:
   ```bash
   npm start
   ```

> [!IMPORTANT]
> - Ensure you are starting the application with `npm start` and not `npm run dev:mock`. The `dev:mock` script forces `NEXT_PUBLIC_USE_MOCK_DATA=true` which bypasses NextAuth and uses mock lists.
> - When logging in for the first time, Google will display a warning screen if you haven't fully verified the application because you are requesting sensitive scopes (managing YouTube data). Since it's likely just for you, you can bypass the warnings by clicking **Advanced** -> **Go to [App Name] (unsafe)**.
