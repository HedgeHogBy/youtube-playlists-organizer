/**
 * Auth.js v5 configuration with YouTube OAuth provider
 * Requirements: 1.2, 1.3
 * 
 * - Configure Auth.js with Google/YouTube OAuth provider
 * - Implement token refresh callback
 * - Set up session management
 */

import NextAuth from 'next-auth';
import type { NextAuthConfig, Session } from 'next-auth';
import type { JWT } from 'next-auth/jwt';
import Google from 'next-auth/providers/google';
import { YOUTUBE_OAUTH_SCOPES } from './auth';
import { mockAuthConfig } from '../dev-mock/auth.mock';

/**
 * Extended JWT type with YouTube tokens
 */
export interface YouTubeJWT extends JWT {
  accessToken?: string;
  refreshToken?: string;
  accessTokenExpires?: number;
  error?: string;
  channelId?: string;
  channelName?: string;
  profilePicture?: string;
}

/**
 * Extended Session type with YouTube user info
 */
export interface YouTubeSession extends Session {
  accessToken?: string;
  error?: string;
  user: {
    id?: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    channelId?: string;
    channelName?: string;
  };
}

/**
 * Refreshes an expired access token using the refresh token
 * Requirement 1.3: Automatically refresh using stored refresh token
 * 
 * @param token - The current JWT with refresh token
 * @returns Updated JWT with new access token or error
 */
async function refreshAccessToken(token: YouTubeJWT): Promise<YouTubeJWT> {
  try {
    const clientId = process.env.AUTH_GOOGLE_ID;
    const clientSecret = process.env.AUTH_GOOGLE_SECRET;

    if (!clientId || !clientSecret) {
      throw new Error('Missing OAuth credentials');
    }

    if (!token.refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
        refresh_token: token.refreshToken,
      }),
    });

    const refreshedTokens = await response.json();

    if (!response.ok) {
      throw new Error(refreshedTokens.error || 'Failed to refresh token');
    }

    return {
      ...token,
      accessToken: refreshedTokens.access_token,
      accessTokenExpires: Date.now() + refreshedTokens.expires_in * 1000,
      // Keep the existing refresh token if a new one wasn't provided
      refreshToken: refreshedTokens.refresh_token ?? token.refreshToken,
      error: undefined,
    };
  } catch (error) {
    console.error('Error refreshing access token:', error);
    return {
      ...token,
      error: 'RefreshAccessTokenError',
    };
  }
}

/**
 * Auth.js v5 configuration options
 */
export const authConfig: NextAuthConfig = {
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID ?? '',
      clientSecret: process.env.AUTH_GOOGLE_SECRET ?? '',
      authorization: {
        params: {
          scope: YOUTUBE_OAUTH_SCOPES.join(' ') + ' openid email profile',
          access_type: 'offline',
          prompt: 'consent',
          include_granted_scopes: 'true',
        },
      },
    }),
  ],

  callbacks: {
    /**
     * JWT callback - handles token storage and refresh
     * Requirement 1.2: Exchange authorization code for tokens
     * Requirement 1.3: Automatic token refresh
     */
    async jwt({ token, account, user }): Promise<YouTubeJWT> {
      // Initial sign in - store tokens from OAuth response
      if (account && user) {
        return {
          ...token,
          accessToken: account.access_token,
          refreshToken: account.refresh_token,
          accessTokenExpires: account.expires_at ? account.expires_at * 1000 : Date.now() + 3600000,
          channelId: user.id,
          channelName: user.name ?? undefined,
          profilePicture: user.image ?? undefined,
        } as YouTubeJWT;
      }

      const youtubeToken = token as YouTubeJWT;

      // Return previous token if the access token has not expired yet
      // Add 60 second buffer to refresh before actual expiration
      if (youtubeToken.accessTokenExpires && Date.now() < youtubeToken.accessTokenExpires - 60000) {
        return youtubeToken;
      }

      // Access token has expired, try to refresh it
      return refreshAccessToken(youtubeToken);
    },

    /**
     * Session callback - exposes token and user info to client
     * Requirement 1.5: Display user's YouTube profile picture and channel name
     */
    async session({ session, token }): Promise<YouTubeSession> {
      const youtubeToken = token as YouTubeJWT;
      
      return {
        ...session,
        accessToken: youtubeToken.accessToken,
        error: youtubeToken.error,
        user: {
          ...session.user,
          id: youtubeToken.sub,
          channelId: youtubeToken.channelId,
          channelName: youtubeToken.channelName,
        },
      } as YouTubeSession;
    },
  },

  pages: {
    signIn: '/',
    error: '/',
  },

  session: {
    strategy: 'jwt',
    // Session max age: 30 days
    maxAge: 30 * 24 * 60 * 60,
  },

  // Enable debug in development
  debug: process.env.NODE_ENV === 'development',
};

// Export the Auth.js handlers and utilities
// Get active config based on environment
export function getAuthConfig() {
  const isMock = process.env.NEXT_PUBLIC_USE_MOCK_DATA === 'true';
  return isMock ? mockAuthConfig as NextAuthConfig : authConfig;
}

// Export the Auth.js handlers and utilities
export const { handlers, auth, signIn, signOut } = NextAuth(getAuthConfig());

/**
 * Type guard to check if session has valid access token
 */
export function hasValidAccessToken(session: YouTubeSession | null): boolean {
  return !!(session?.accessToken && !session.error);
}

/**
 * Type guard to check if session has refresh error
 * Requirement 1.4: Handle token refresh failures
 */
export function hasRefreshError(session: YouTubeSession | null): boolean {
  return session?.error === 'RefreshAccessTokenError';
}
