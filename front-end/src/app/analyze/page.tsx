// Analyze page - Tier selection and AI video categorization
// Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 5.6, 11.5, 11.9

import { redirect } from 'next/navigation';
import { auth } from '@/lib/next-auth';
import { AnalyzeClient } from './AnalyzeClient';

/**
 * Analyze page component (Server Component)
 *
 * Requirements:
 * - 4.1–4.4: Provide managed categorization tier selection (Fast vs High Quality) with per-tier cost authorization
 * - 4.5: Require explicit user confirmation when cost exceeds threshold
 * - 5.6: Handle analysis errors gracefully
 * - 11.5: Show cached analysis and persisted preview session options if available
 * - 11.9: Prompt user to refresh if cache is older than 30 days
 */
export default async function AnalyzePage() {
  // Check if user is authenticated
  const session = await auth();

  // Redirect unauthenticated users to landing page
  if (!session?.user) {
    redirect('/');
  }

  return <AnalyzeClient />;
}
