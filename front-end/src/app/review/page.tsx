// Review page - Category review and editing
// Requirements: 6.1, 6.2, 6.3, 6.4, 6.5

import { redirect } from 'next/navigation';
import { auth } from '@/lib/next-auth';
import { ReviewClient } from './ReviewClient';

/**
 * Review page component (Server Component)
 * 
 * Requirements:
 * - 6.1: Display CategoryList with all suggested categories
 * - 6.2: Enable category editing (rename, merge, split)
 * - 6.3: Enable video reassignment via drag-and-drop
 * - 6.4: Allow removing videos from categorization
 * - 6.5: Provide "Execute Categorization" button
 */
export default async function ReviewPage() {
  // Check if user is authenticated
  const session = await auth();
  
  // Redirect unauthenticated users to landing page
  if (!session?.user) {
    redirect('/');
  }

  return <ReviewClient />;
}
