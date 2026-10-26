'use client';

/**
 * Landing page client component
 * Handles session expiration messages and redirects
 * Requirements: 9.4
 */

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { ConnectButton } from '@/components/auth/ConnectButton';
import {
  Sparkles,
  FolderOpen,
  Zap,
  Shield,
  AlertCircle,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

/**
 * Alert component for session messages
 */
function SessionAlert({
  type,
  message,
  onDismiss,
}: {
  type: 'info' | 'warning' | 'error';
  message: string;
  onDismiss: () => void;
}) {
  const styles = {
    info: 'bg-blue-50 border-blue-200 text-blue-900',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
    error: 'bg-red-50 border-red-200 text-red-900',
  };

  const icons = {
    info: AlertCircle,
    warning: AlertCircle,
    error: XCircle,
  };

  const Icon = icons[type];

  return (
    <div
      className={`mb-6 p-4 rounded-lg border ${styles[type]} flex items-start gap-3`}
    >
      <Icon className="w-5 h-5 flex-shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="text-sm font-medium">{message}</p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        onClick={onDismiss}
        className="flex-shrink-0 h-auto p-1"
        aria-label="Dismiss"
      >
        <XCircle className="w-4 h-4" />
      </Button>
    </div>
  );
}

/**
 * Landing page client component
 * Requirement 9.4: Handle session expiration gracefully
 */
export function LandingClient() {
  const searchParams = useSearchParams();
  const [showAlert, setShowAlert] = React.useState(false);
  const [alertType, setAlertType] = React.useState<
    'info' | 'warning' | 'error'
  >('info');
  const [alertMessage, setAlertMessage] = React.useState('');

  React.useEffect(() => {
    // Check for session expiration
    if (searchParams.get('session_expired') === 'true') {
      setAlertType('warning');
      setAlertMessage(
        'Your session has expired due to inactivity. Please sign in again to continue.',
      );
      setShowAlert(true);
    }
    // Check for redirect from protected route
    else if (searchParams.get('redirected') === 'true') {
      setAlertType('info');
      setAlertMessage('Please sign in to access that page.');
      setShowAlert(true);
    }
  }, [searchParams]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50">
      {/* Hero Section */}
      <main className="container mx-auto px-4 py-16 md:py-24 max-w-6xl">
        <div className="flex flex-col items-center text-center gap-8">
          {/* Session Alert */}
          {showAlert ? (
            <div className="w-full max-w-2xl">
              <SessionAlert
                type={alertType}
                message={alertMessage}
                onDismiss={() => setShowAlert(false)}
              />
            </div>
          ) : null}

          {/* Logo/Icon */}
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-500 rounded-2xl">
              <FolderOpen className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900">
              YouTube Playlist Organizer
            </h1>
          </div>

          {/* Tagline */}
          <p className="text-xl md:text-2xl text-gray-600 max-w-3xl">
            Automatically categorize and organize your YouTube videos into
            topic-specific playlists using AI
          </p>

          {/* CTA */}
          <div className="mt-4">
            <ConnectButton size="lg" />
          </div>

          {/* Trust indicator */}
          <p className="text-sm text-gray-500 flex items-center gap-2">
            <Shield className="w-4 h-4" />
            Secure OAuth authentication • Your data stays private
          </p>
        </div>

        {/* Features Grid */}
        <div className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Feature 1 */}
          <div className="flex flex-col items-center text-center gap-4 p-6 bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="p-3 bg-violet-100 rounded-full">
              <Sparkles className="w-6 h-6 text-violet-600" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900">
              AI-Powered Analysis
            </h3>
            <p className="text-gray-600">
              Advanced AI analyzes video titles, descriptions, tags, and
              captions to suggest intelligent categories
            </p>
          </div>

          {/* Feature 2 */}
          <div className="flex flex-col items-center text-center gap-4 p-6 bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="p-3 bg-blue-100 rounded-full">
              <FolderOpen className="w-6 h-6 text-blue-600" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900">
              Smart Organization
            </h3>
            <p className="text-gray-600">
              Automatically create topic-specific playlists and distribute your
              videos with full control over the results
            </p>
          </div>

          {/* Feature 3 */}
          <div className="flex flex-col items-center text-center gap-4 p-6 bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="p-3 bg-emerald-100 rounded-full">
              <Zap className="w-6 h-6 text-emerald-600" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900">
              Fast & Efficient
            </h3>
            <p className="text-gray-600">
              Process hundreds of videos in minutes. Review, edit, and customize
              categories before execution
            </p>
          </div>
        </div>

        {/* How It Works */}
        <div className="mt-24">
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900 text-center mb-12">
            How It Works
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Step 1 */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-8 h-8 bg-blue-500 text-white rounded-full font-semibold text-sm">
                  1
                </div>
                <h4 className="font-semibold text-gray-900">Connect</h4>
              </div>
              <p className="text-sm text-gray-600 ml-11">
                Securely connect your YouTube account with OAuth
              </p>
            </div>

            {/* Step 2 */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-8 h-8 bg-blue-500 text-white rounded-full font-semibold text-sm">
                  2
                </div>
                <h4 className="font-semibold text-gray-900">Select</h4>
              </div>
              <p className="text-sm text-gray-600 ml-11">
                Choose a playlist to organize (like Watch Later)
              </p>
            </div>

            {/* Step 3 */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-8 h-8 bg-blue-500 text-white rounded-full font-semibold text-sm">
                  3
                </div>
                <h4 className="font-semibold text-gray-900">Analyze</h4>
              </div>
              <p className="text-sm text-gray-600 ml-11">
                AI analyzes your videos and suggests categories
              </p>
            </div>

            {/* Step 4 */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-8 h-8 bg-blue-500 text-white rounded-full font-semibold text-sm">
                  4
                </div>
                <h4 className="font-semibold text-gray-900">Organize</h4>
              </div>
              <p className="text-sm text-gray-600 ml-11">
                Review, edit, and execute to create organized playlists
              </p>
            </div>
          </div>
        </div>

        {/* Tiered AI Categorization Notice */}
        <div className="mt-24 p-6 bg-amber-50 border border-amber-200 rounded-xl">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="flex-shrink-0">
              <div className="p-2 bg-amber-100 rounded-lg">
                <Sparkles className="w-5 h-5 text-amber-600" />
              </div>
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900 mb-1">
                Tiered AI Categorization
              </h3>
              <p className="text-sm text-gray-700">
                Choose between Fast and High Quality AI models with
                server-managed credentials. We&apos;ll show you the exact
                estimated cost before processing, so you&apos;re always in
                control.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200 mt-24">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <p className="text-center text-sm text-gray-500">
            YouTube Playlist Organizer • Built with Next.js and AI
          </p>
        </div>
      </footer>
    </div>
  );
}
