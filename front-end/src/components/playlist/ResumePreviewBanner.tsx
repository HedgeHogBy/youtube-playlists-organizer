'use client';

// ResumePreviewBanner component - Displays interrupted sorting preview session banner
// Requirements: 4.1, 4.2

import * as React from 'react';
import {
  Sparkles,
  Trash2,
  ArrowRight,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/Dialog';
import type { PreviewSession } from '@/lib/types';

export interface ResumePreviewBannerProps {
  /** The interrupted preview session to display */
  session: PreviewSession;
  /** Callback when user clicks Resume Review */
  onResume: () => void;
  /** Callback when user confirms discard */
  onDiscard: () => void;
  /** Optional loading state for resumption */
  isResuming?: boolean;
  /** Optional loading state for discard */
  isDiscarding?: boolean;
  /** Optional CSS class name */
  className?: string;
}

/**
 * Formats a timestamp into human-readable relative time
 */
function formatSessionAge(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMinutes < 1) return 'just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString();
}

/**
 * ResumePreviewBanner displays interrupted sorting preview session details
 * on the Dashboard and Landing views with "Resume Review" and "Discard" CTAs.
 */
export function ResumePreviewBanner({
  session,
  onResume,
  onDiscard,
  isResuming = false,
  isDiscarding = false,
  className = '',
}: ResumePreviewBannerProps) {
  const [showDiscardConfirm, setShowDiscardConfirm] = React.useState(false);

  const handleConfirmDiscard = () => {
    setShowDiscardConfirm(false);
    onDiscard();
  };

  return (
    <>
      <Card
        className={`border-blue-300 bg-gradient-to-r from-blue-50 to-indigo-50 shadow-sm ${className}`}
        data-testid="resume-preview-banner"
      >
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-blue-100 p-2.5 text-blue-600 flex-shrink-0 mt-0.5">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-gray-900">
                    Unfinished Sorting Preview
                  </h3>
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">
                    <Clock className="h-3 w-3" />
                    {formatSessionAge(session.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-gray-700">
                  <span className="font-medium text-gray-900">
                    {session.playlistTitle}
                  </span>
                  {' • '}
                  <span>{session.videosCount} videos</span>
                  {' • '}
                  <span>{session.categories.length} categories suggested</span>
                  {' • '}
                  <span>
                    Tier:{' '}
                    {session.tier === 'quality'
                      ? 'High Quality'
                      : session.tier === 'fast'
                        ? 'Fast'
                        : 'unknown'}
                  </span>
                </p>
                <p className="text-xs text-gray-500">
                  Analysis tokens are already paid. Resuming review incurs zero
                  additional API charges.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowDiscardConfirm(true)}
                disabled={isResuming || isDiscarding}
                className="border-gray-300 text-gray-700 hover:bg-gray-100 hover:text-red-600 w-full sm:w-auto"
                data-testid="discard-preview-button"
              >
                <Trash2 className="h-4 w-4 mr-1.5" />
                Discard
              </Button>
              <Button
                size="sm"
                onClick={onResume}
                disabled={isResuming || isDiscarding}
                className="bg-blue-600 hover:bg-blue-700 text-white w-full sm:w-auto"
                data-testid="resume-review-button"
              >
                {isResuming ? 'Resuming...' : 'Resume Review'}
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Discard Confirmation Dialog */}
      <Dialog open={showDiscardConfirm} onOpenChange={setShowDiscardConfirm}>
        <DialogContent className="max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-gray-900">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Discard Sorting Preview?
            </DialogTitle>
            <DialogDescription className="text-gray-600 mt-2">
              Are you sure you want to discard the sorting preview for{' '}
              <strong>{session.playlistTitle}</strong>? The suggested categories
              and assignments will be permanently removed. If you wish to
              organize this playlist later, a new AI analysis will be required.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              onClick={() => setShowDiscardConfirm(false)}
              disabled={isDiscarding}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDiscard}
              disabled={isDiscarding}
              data-testid="confirm-discard-button"
            >
              {isDiscarding ? 'Discarding...' : 'Yes, Discard Preview'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default ResumePreviewBanner;
