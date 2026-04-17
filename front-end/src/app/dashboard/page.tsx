// Dashboard page - Playlist selection
// Requirements: 2.1, 2.2, 2.4, 2.8

import { redirect } from 'next/navigation';
import { auth } from '@/lib/next-auth';
import type { YouTubeSession } from '@/lib/next-auth';
import { DashboardClient } from './DashboardClient';

/**
 * Dashboard page component (Server Component)
 *
 * Requirements:
 * - 2.1: Display PlaylistGrid with user's playlists
 * - 2.2: Handle empty state for users with no playlists
 * - 2.4: Add "Continue" button when playlist selected
 * - 2.8: Handle empty playlist state
 */
export default async function DashboardPage() {
  // Check if user is authenticated
  const session = await auth();

  // Redirect unauthenticated users to landing page
  if (!session?.user) {
    redirect('/');
  }

  const youtubeSession = session as YouTubeSession;

  const appUser = {
    id: youtubeSession.user.id || '',
    channelId: youtubeSession.user.channelId || '',
    channelName:
      youtubeSession.user.channelName || youtubeSession.user.name || '',
    profilePicture: youtubeSession.user.image || '',
  };

  return <DashboardClient user={appUser} />;
}
