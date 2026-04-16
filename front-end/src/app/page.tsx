// Landing page - YouTube Playlist Organizer
// Requirements: 1.1, 9.4

import { redirect } from 'next/navigation';
import { auth } from '@/lib/next-auth';
import { LandingClient } from './LandingClient';

/**
 * Landing page component
 * 
 * Requirements:
 * - 1.1: Display ConnectButton for unauthenticated users
 * - 9.4: Handle session expiration gracefully
 * - Redirect authenticated users to dashboard
 */
export default async function Home() {
  // Check if user is authenticated
  const session = await auth();
  
  // Redirect authenticated users to dashboard
  if (session?.user) {
    redirect('/dashboard');
  }

  return <LandingClient />;
}
