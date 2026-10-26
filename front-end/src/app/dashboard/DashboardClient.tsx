'use client';

// Dashboard Client Component - Playlist selection interface
// Requirements: 2.1, 2.2, 2.4, 2.8, 4.1, 4.2, 4.3

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { PlaylistGrid } from '@/components/playlist/PlaylistGrid';
import { ResumePreviewBanner } from '@/components/playlist/ResumePreviewBanner';
import { Button } from '@/components/ui/Button';
import { UserMenu } from '@/components/auth/UserMenu';
import { useAppStore } from '@/store/useAppStore';
import {
  getActivePreviewSessions,
  discardPreviewSession,
} from '@/lib/preview-session';
import type { Playlist, PreviewSession, User } from '@/lib/types';

/**
 * DashboardClient component handles playlist fetching and selection
 *
 * Requirements:
 * - 2.1: Fetch and display all user playlists
 * - 2.2: Display playlists in responsive grid with metadata
 * - 2.4: Enable playlist selection with "Continue" button
 * - 2.8: Handle empty playlist state
 * - 4.1, 4.2: Interrupted session detection and ResumePreviewBanner
 * - 4.3: Review Ready badges on playlists
 */
export function DashboardClient({ user }: { user: User }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [activeSessions, setActiveSessions] = React.useState<PreviewSession[]>(
    [],
  );

  // Zustand store state and actions
  const playlists = useAppStore((state) => state.playlists);
  const selectedPlaylistId = useAppStore((state) => state.selectedPlaylistId);
  const setPlaylists = useAppStore((state) => state.setPlaylists);
  const selectPlaylist = useAppStore((state) => state.selectPlaylist);
  const setUser = useAppStore((state) => state.setUser);
  const loadPreviewSession = useAppStore((state) => state.loadPreviewSession);
  const setActivePreviewSession = useAppStore(
    (state) => state.setActivePreviewSession,
  );

  // Hydrate user
  React.useEffect(() => {
    if (user) {
      setUser(user);
    }
  }, [user, setUser]);

  // Fetch playlists on mount (Requirement 2.1)
  React.useEffect(() => {
    async function fetchPlaylists() {
      try {
        setIsLoading(true);
        setError(null);

        const response = await fetch('/api/playlists');

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));

          // Handle authentication errors
          if (response.status === 401) {
            router.push('/');
            return;
          }

          throw new Error(
            errorData.message || 'Failed to fetch playlists. Please try again.',
          );
        }

        const data = await response.json();
        setPlaylists(data.playlists || []);
      } catch (err) {
        console.error('Error fetching playlists:', err);
        setError(
          err instanceof Error
            ? err.message
            : 'An unexpected error occurred. Please try again.',
        );
      } finally {
        setIsLoading(false);
      }
    }

    fetchPlaylists();
  }, [setPlaylists, router]);

  // Query unexecuted preview sessions on mount (Requirement 4.2)
  React.useEffect(() => {
    async function loadActivePreviewSessions() {
      try {
        const sessions = await getActivePreviewSessions();
        setActiveSessions(sessions);
      } catch (err) {
        console.error('Failed to load active preview sessions:', err);
      }
    }

    loadActivePreviewSessions();
  }, []);

  // Handle preview resumption (Requirement 4.2)
  const handleResumePreview = React.useCallback(
    (session: PreviewSession) => {
      loadPreviewSession(session);
      router.push('/review');
    },
    [loadPreviewSession, router],
  );

  // Handle preview discard (Requirement 4.2)
  const handleDiscardPreview = React.useCallback(
    async (session: PreviewSession) => {
      try {
        await discardPreviewSession(session.playlistId);
        setActiveSessions((prev) =>
          prev.filter((s) => s.playlistId !== session.playlistId),
        );
        setActivePreviewSession(null);
      } catch (err) {
        console.error('Failed to discard preview session:', err);
      }
    },
    [setActivePreviewSession],
  );

  // Set of playlist IDs with ready preview sessions (Requirement 4.3)
  const reviewReadyPlaylistIds = React.useMemo(() => {
    return new Set(activeSessions.map((s) => s.playlistId));
  }, [activeSessions]);

  // Handle playlist selection (Requirement 2.4)
  const handleSelectPlaylist = React.useCallback(
    (playlist: Playlist) => {
      // Toggle selection: if already selected, deselect; otherwise select
      if (selectedPlaylistId === playlist.id) {
        selectPlaylist(null);
      } else {
        selectPlaylist(playlist.id);
      }
    },
    [selectedPlaylistId, selectPlaylist],
  );

  // Handle continue button click (Requirement 2.4)
  const handleContinue = React.useCallback(() => {
    if (selectedPlaylistId) {
      router.push(`/videos?playlistId=${selectedPlaylistId}`);
    }
  }, [selectedPlaylistId, router]);

  // Handle retry after error
  const handleRetry = React.useCallback(() => {
    window.location.reload();
  }, []);

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      {/* Header */}
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Select a Playlist
          </h1>
          <p className="mt-2 text-gray-600">
            Choose a playlist to organize. We recommend starting with your Watch
            Later playlist.
          </p>
        </div>
        <UserMenu />
      </div>

      {/* Resume Preview Banner (Requirements: 4.1, 4.2) */}
      {activeSessions.length > 0 && !isLoading ? (
        <div className="mb-8">
          <ResumePreviewBanner
            session={activeSessions[0]}
            onResume={() => handleResumePreview(activeSessions[0])}
            onDiscard={() => handleDiscardPreview(activeSessions[0])}
          />
        </div>
      ) : null}

      {/* Error State */}
      {error && !isLoading ? (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4">
          <div className="flex items-start gap-3">
            <AlertCircleIcon className="h-5 w-5 text-red-600 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-red-900">
                Failed to load playlists
              </h3>
              <p className="mt-1 text-sm text-red-700">{error}</p>
              <Button
                onClick={handleRetry}
                variant="outline"
                size="sm"
                className="mt-3 border-red-300 text-red-700 hover:bg-red-100"
              >
                Try Again
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Playlist Grid (Requirements 2.1, 2.2, 2.8, 4.3) */}
      <PlaylistGrid
        playlists={playlists}
        selectedPlaylistId={selectedPlaylistId}
        reviewReadyPlaylistIds={reviewReadyPlaylistIds}
        onSelectPlaylist={handleSelectPlaylist}
        isLoading={isLoading}
        skeletonCount={8}
      />

      {/* Continue Button (Requirement 2.4) */}
      {selectedPlaylistId && !isLoading ? (
        <div className="mt-8 flex justify-center">
          <Button onClick={handleContinue} size="lg" className="min-w-[200px]">
            <ArrowRightIcon className="h-5 w-5" />
            Continue
          </Button>
        </div>
      ) : null}
    </div>
  );
}

// Icon components
function AlertCircleIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" x2="12" y1="8" y2="12" />
      <line x1="12" x2="12.01" y1="16" y2="16" />
    </svg>
  );
}

function ArrowRightIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}
