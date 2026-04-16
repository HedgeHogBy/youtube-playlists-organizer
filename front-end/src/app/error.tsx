'use client';

// Next.js error page
// Requirements: 1.7, 2.9, 8.5

import { useEffect } from 'react';
import { ErrorPage } from '@/components/error';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log error to console in development
    if (process.env.NODE_ENV === 'development') {
      console.error('Next.js error page:', error);
    }
  }, [error]);

  return <ErrorPage error={error} onRetry={reset} />;
}
