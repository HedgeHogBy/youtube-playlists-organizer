// Videos page - Display videos from selected playlist
// Requirements: 2.5, 2.7, 2.8, 4.1, 11.1, 11.2

import { redirect } from 'next/navigation';
import { auth } from '@/lib/next-auth';
import { VideosClient } from './VideosClient';

/**
 * Videos page component (Server Component)
 * 
 * Requirements:
 * - 2.5: Fetch and display videos from selected playlist
 * - 2.7: Display video preview grid with thumbnails, titles, and duration overlays
 * - 2.8: Handle empty playlist state
 * - 4.1: Display cost estimate after metadata extraction
 * - 11.1: Create playlist snapshot for backup
 * - 11.2: Add SnapshotDownload component for backup
 */
export default async function VideosPage() {
  // Check if user is authenticated
  const session = await auth();
  
  // Redirect unauthenticated users to landing page
  if (!session?.user) {
    redirect('/');
  }

  return <VideosClient />;
}
