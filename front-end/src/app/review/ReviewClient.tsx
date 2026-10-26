'use client';

// ReviewClient component - Category review and editing interface
// Requirements: 6.1, 6.2, 6.3, 6.4, 6.5

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { CategoryList } from '@/components/category/CategoryList';
import { CategoryEditor } from '@/components/category/CategoryEditor';
import { VideoAssignment } from '@/components/category/VideoAssignment';
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  updatePreviewSessionCategories,
  hasPreviewContentDrifted,
} from '@/lib/preview-session';

/**
 * ReviewClient provides the interface for reviewing and editing AI-generated categories.
 *
 * Requirements:
 * - 6.1: Display CategoryList with all suggested categories
 * - 6.2: Enable category editing (rename, merge, split)
 * - 6.3: Enable video reassignment via drag-and-drop
 * - 6.4: Allow removing videos from categorization
 * - 6.5: Provide "Execute Categorization" button
 * - Sorting Preview Persistence: Auto-sync category edits to stored preview session
 */
export function ReviewClient() {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<
    'overview' | 'edit' | 'assign'
  >('overview');
  const [driftDismissed, setDriftDismissed] = React.useState(false);

  // Get state from store
  const categories = useAppStore((state) => state.categories);
  const videos = useAppStore((state) => state.videos);
  const selectedPlaylistId = useAppStore((state) => state.selectedPlaylistId);
  const currentSnapshot = useAppStore((state) => state.currentSnapshot);
  const activePreviewSession = useAppStore(
    (state) => state.activePreviewSession,
  );
  const selectedPlaylist = useAppStore((state) =>
    state.playlists.find((p) => p.id === state.selectedPlaylistId),
  );

  // Get actions from store
  const renameCategory = useAppStore((state) => state.renameCategory);
  const mergeCategories = useAppStore((state) => state.mergeCategories);
  const splitCategory = useAppStore((state) => state.splitCategory);
  const moveVideo = useAppStore((state) => state.moveVideo);
  const removeVideoFromCategory = useAppStore(
    (state) => state.removeVideoFromCategory,
  );
  const setActivePreviewSession = useAppStore(
    (state) => state.setActivePreviewSession,
  );

  // Redirect if no categories
  React.useEffect(() => {
    if (categories.length === 0) {
      router.push('/analyze');
    }
  }, [categories.length, router]);

  // Auto-synchronize category modifications (renames, merges, splits, assignments)
  React.useEffect(() => {
    if (!selectedPlaylistId || categories.length === 0) return;

    const timer = setTimeout(() => {
      updatePreviewSessionCategories(selectedPlaylistId, categories)
        .then((updatedSession) => {
          const currentSession = useAppStore.getState().activePreviewSession;
          if (
            currentSession &&
            currentSession.playlistId === selectedPlaylistId
          ) {
            setActivePreviewSession(
              updatedSession ?? {
                ...currentSession,
                categories,
                updatedAt: new Date().toISOString(),
              },
            );
          }
        })
        .catch((err) => {
          console.error(
            'Failed to auto-save categories to preview session:',
            err,
          );
        });
    }, 300);

    return () => clearTimeout(timer);
  }, [categories, selectedPlaylistId, setActivePreviewSession]);

  const isContentDrifted = React.useMemo(() => {
    if (!activePreviewSession) return false;
    if (
      currentSnapshot &&
      currentSnapshot.playlistId === activePreviewSession.playlistId &&
      hasPreviewContentDrifted(
        activePreviewSession,
        currentSnapshot.contentHash,
      )
    ) {
      return true;
    }
    if (
      selectedPlaylist &&
      selectedPlaylist.videoCount > 0 &&
      activePreviewSession.videosCount > 0 &&
      selectedPlaylist.videoCount !== activePreviewSession.videosCount
    ) {
      return true;
    }
    return false;
  }, [activePreviewSession, currentSnapshot, selectedPlaylist]);

  // Calculate statistics
  const totalVideos = React.useMemo(() => {
    const uniqueVideoIds = new Set<string>();
    categories.forEach((cat) => {
      cat.videoIds.forEach((id) => uniqueVideoIds.add(id));
    });
    return uniqueVideoIds.size;
  }, [categories]);

  const uncategorizedVideos = videos.length - totalVideos;

  const handleExecute = () => {
    router.push('/execute');
  };

  const handleBack = () => {
    router.push('/analyze');
  };

  if (categories.length === 0) {
    return null; // Will redirect
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
            <span>{selectedPlaylist?.title ?? 'Playlist'}</span>
            <span>→</span>
            <span>Review Categories</span>
          </div>
          <h1 className="text-3xl font-bold text-gray-900">
            Review & Edit Categories
          </h1>
          <p className="mt-2 text-gray-600">
            Review the AI-generated categories, make adjustments, and organize
            your videos before creating playlists.
          </p>
        </div>

        {/* Statistics */}
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Categories"
            value={categories.length}
            icon={<Sparkles className="h-5 w-5 text-violet-500" />}
          />
          <StatCard
            label="Videos Categorized"
            value={totalVideos}
            icon={<CheckIcon className="h-5 w-5 text-emerald-500" />}
          />
          <StatCard
            label="Uncategorized"
            value={uncategorizedVideos}
            icon={<AlertIcon className="h-5 w-5 text-amber-500" />}
            warning={uncategorizedVideos > 0}
          />
        </div>

        {/* Playlist Content Drift Warning (G2) */}
        {isContentDrifted && !driftDismissed ? (
          <div
            className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
            data-testid="content-drift-warning"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">
                  Playlist Content Changed:
                </span>{' '}
                The videos in this YouTube playlist have changed since this
                sorting preview was generated. You can continue organizing with
                the existing preview or run a fresh analysis.
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDriftDismissed(true)}
                className="border-amber-400 text-amber-900 hover:bg-amber-100"
              >
                Continue with Existing Preview
              </Button>
              <Button
                size="sm"
                onClick={() => router.push('/analyze')}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                Start New Analysis
              </Button>
            </div>
          </div>
        ) : null}

        {/* Billing Confirmation Indicator (Requirement 3.2) */}
        <div className="mb-6 flex items-start sm:items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5 sm:mt-0" />
          <div className="flex-1">
            <span className="font-semibold">
              AI Analysis Complete & Billed:
            </span>{' '}
            LLM tokens for this categorization preview have already been
            consumed. Executing playlist creation on YouTube consumes YouTube
            API quota with{' '}
            <strong className="font-semibold">zero additional LLM fees</strong>.
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="mb-6 border-b border-gray-200">
          <nav className="-mb-px flex space-x-8" aria-label="Tabs">
            <TabButton
              active={activeTab === 'overview'}
              onClick={() => setActiveTab('overview')}
            >
              Overview
            </TabButton>
            <TabButton
              active={activeTab === 'edit'}
              onClick={() => setActiveTab('edit')}
            >
              Edit Categories
            </TabButton>
            <TabButton
              active={activeTab === 'assign'}
              onClick={() => setActiveTab('assign')}
            >
              Assign Videos
            </TabButton>
          </nav>
        </div>

        {/* Tab Content */}
        <div className="mb-8">
          {activeTab === 'overview' && (
            <CategoryList categories={categories} videos={videos} />
          )}

          {activeTab === 'edit' && (
            <CategoryEditor
              categories={categories}
              videos={videos}
              onRenameCategory={renameCategory}
              onMergeCategories={mergeCategories}
              onSplitCategory={splitCategory}
            />
          )}

          {activeTab === 'assign' && (
            <VideoAssignment
              categories={categories}
              videos={videos}
              onMoveVideo={moveVideo}
              onRemoveVideo={removeVideoFromCategory}
            />
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between border-t border-gray-200 pt-6">
          <Button variant="outline" onClick={handleBack}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Analysis
          </Button>

          <Button
            onClick={handleExecute}
            size="lg"
            className="bg-blue-600 hover:bg-blue-700"
          >
            Execute Categorization
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

// Helper Components

interface StatCardProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  warning?: boolean;
}

function StatCard({ label, value, icon, warning }: StatCardProps) {
  return (
    <div
      className={cn(
        'rounded-lg border bg-white p-6 shadow-sm',
        warning && 'border-amber-200 bg-amber-50',
      )}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{label}</p>
          <p className="mt-2 text-3xl font-bold text-gray-900">{value}</p>
        </div>
        <div className="rounded-full bg-gray-100 p-3">{icon}</div>
      </div>
    </div>
  );
}

interface TabButtonProps {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function TabButton({ active, onClick, children }: TabButtonProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'whitespace-nowrap border-b-2 px-1 py-4 text-sm font-medium transition-colors',
        active
          ? 'border-blue-500 text-blue-600'
          : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700',
      )}
      aria-current={active ? 'page' : undefined}
    >
      {children}
    </button>
  );
}

function CheckIcon({ className }: { className?: string }) {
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
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <path d="m9 11 3 3L22 4" />
    </svg>
  );
}

function AlertIcon({ className }: { className?: string }) {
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

export default ReviewClient;
