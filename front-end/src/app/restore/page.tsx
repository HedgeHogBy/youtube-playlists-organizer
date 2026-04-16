// Restore page - Import and restore playlist from backup
// Requirements: 11.7, 11.8

import { redirect } from 'next/navigation';
import { auth } from '@/lib/next-auth';
import { RestoreClient } from './RestoreClient';

/**
 * Restore page component (Server Component)
 * 
 * Requirements:
 * - 11.7: Provide "Import Backup" option to upload a previously downloaded JSON snapshot
 * - 11.8: Validate JSON structure and display preview of videos to be restored before execution
 */
export default async function RestorePage() {
  // Check if user is authenticated
  const session = await auth();
  
  // Redirect unauthenticated users to landing page
  if (!session?.user) {
    redirect('/');
  }

  return <RestoreClient />;
}
