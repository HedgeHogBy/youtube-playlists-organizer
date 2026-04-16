// Execute page - Playlist creation and video organization
// Requirements: 7.1, 7.2, 7.3, 7.5, 7.6, 8.1, 8.2, 8.3, 11.3, 11.6

import { redirect } from 'next/navigation';
import { auth } from '@/lib/next-auth';
import { ExecuteClient } from './ExecuteClient';

/**
 * Execute page component (Server Component)
 * 
 * Requirements:
 * - 7.1: Create new YouTube playlists for each category
 * - 7.2: Prompt user for playlist name conflicts
 * - 7.3: Add videos to their respective playlists
 * - 7.5: Provide direct links to newly created playlists
 * - 7.6: Allow retrying individual failed operations
 * - 8.1: Display progress indicator with current operation
 * - 8.2: Show real-time status updates with estimated completion time
 * - 8.3: Display summary of created playlists and organized videos
 * - 11.3: Require backup confirmation before source removal
 * - 11.6: Provide resume capability for interrupted executions
 */
export default async function ExecutePage() {
  // Check if user is authenticated
  const session = await auth();
  
  // Redirect unauthenticated users to landing page
  if (!session?.user) {
    redirect('/');
  }

  return <ExecuteClient />;
}
