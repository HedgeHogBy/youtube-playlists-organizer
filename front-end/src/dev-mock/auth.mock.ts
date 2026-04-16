import CredentialsProvider from 'next-auth/providers/credentials';
import type { NextAuthConfig } from 'next-auth';
import type { YouTubeJWT, YouTubeSession } from '@/lib/next-auth';

export const mockAuthConfig: Omit<NextAuthConfig, "raw"> = {
  providers: [
    CredentialsProvider({
      id: 'mock-credentials',
      name: 'Mock Test User',
      credentials: {},
      async authorize() {
        return {
          id: 'mock-user-1',
          name: 'Mock User',
          email: 'mock@example.com',
          image: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Mock',
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }): Promise<YouTubeJWT> {
      if (user) {
        return {
          ...token,
          accessToken: 'mock-access-token',
          refreshToken: 'mock-refresh-token',
          accessTokenExpires: Date.now() + 3600000 * 24 * 30, // 30 days
          channelId: 'mock-channel-id',
          channelName: 'Mock User Channel',
          profilePicture: user.image ?? undefined,
        };
      }
      return token as YouTubeJWT;
    },
    async session({ session, token }): Promise<YouTubeSession> {
      const youtubeToken = token as YouTubeJWT;
      return {
        ...session,
        accessToken: youtubeToken.accessToken,
        error: undefined,
        user: {
          ...session.user,
          id: youtubeToken.sub,
          channelId: youtubeToken.channelId,
          channelName: youtubeToken.channelName,
        },
      };
    },
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60,
  },
  secret: process.env.AUTH_SECRET || 'dummy-secret-for-mock-mode-only-do-not-use-in-prod',
  debug: true,
};
