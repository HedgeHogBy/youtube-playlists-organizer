'use client';

// Cached Analysis Prompt Component
// Requirements: 11.5, 11.9

import React from 'react';
import { AlertCircle, Clock, RefreshCw, Download } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import type { AnalysisCache } from '@/lib/types';
import { getCacheAgeInDays, isExpired } from '@/lib/cache';

export interface CachedAnalysisPromptProps {
  /** The cached analysis to display */
  cache: AnalysisCache;
  /** Callback when user chooses to restore cached analysis */
  onRestore: () => void;
  /** Callback when user chooses to refresh (run new analysis) */
  onRefresh: () => void;
  /** Whether the restore operation is in progress */
  isRestoring?: boolean;
  /** Whether the refresh operation is in progress */
  isRefreshing?: boolean;
}

/**
 * Formats cache age into a human-readable string
 *
 * @param ageInDays - Age in days (floating point)
 * @returns Formatted string like "2 days ago" or "3 hours ago"
 */
function formatCacheAge(ageInDays: number): string {
  if (ageInDays < 1) {
    const hours = Math.floor(ageInDays * 24);
    if (hours === 0) {
      const minutes = Math.floor(ageInDays * 24 * 60);
      return minutes <= 1 ? 'just now' : `${minutes} minutes ago`;
    }
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  }

  const days = Math.floor(ageInDays);
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days} days ago`;

  const months = Math.floor(days / 30);
  return months === 1 ? '1 month ago' : `${months} months ago`;
}

/**
 * CachedAnalysisPrompt Component
 *
 * Displays a prompt to restore cached analysis when available.
 * Shows cache age and prompts for refresh if cache is older than 30 days.
 *
 * Requirements:
 * - 11.5: Show option to restore cached analysis when available
 * - 11.9: Display cache age and prompt for refresh if > 30 days
 */
export function CachedAnalysisPrompt({
  cache,
  onRestore,
  onRefresh,
  isRestoring = false,
  isRefreshing = false,
}: CachedAnalysisPromptProps): React.ReactElement {
  const ageInDays = getCacheAgeInDays(cache);
  const expired = isExpired(cache);
  const shouldPromptRefresh = ageInDays > 30;

  const categoryCount = cache.categories.length;
  const videoCount = cache.categories.reduce(
    (sum, cat) => sum + cat.videoIds.length,
    0,
  );

  return (
    <Card className={expired ? 'border-yellow-500' : 'border-blue-500'}>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <Download className="h-5 w-5 text-blue-500" />
            <CardTitle>Cached Analysis Available</CardTitle>
          </div>
          <Badge variant={expired ? 'destructive' : 'secondary'}>
            {expired ? 'Expired' : 'Valid'}
          </Badge>
        </div>
        <CardDescription>
          Previous analysis found for this playlist
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Cache Age Information */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="h-4 w-4" />
          <span>Analyzed {formatCacheAge(ageInDays)}</span>
        </div>

        {/* Cache Summary */}
        <div className="rounded-lg bg-muted p-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <div className="font-medium">Categories</div>
              <div className="text-2xl font-bold text-primary">
                {categoryCount}
              </div>
            </div>
            <div>
              <div className="font-medium">Videos</div>
              <div className="text-2xl font-bold text-primary">
                {videoCount}
              </div>
            </div>
          </div>
        </div>

        {/* Warning for old cache */}
        {shouldPromptRefresh ? (
          <div className="flex items-start gap-2 rounded-lg border border-yellow-500 bg-yellow-50 p-3 text-sm dark:bg-yellow-950">
            <AlertCircle className="h-4 w-4 text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0" />
            <div className="space-y-1">
              <div className="font-medium text-yellow-800 dark:text-yellow-200">
                Cache is older than 30 days
              </div>
              <div className="text-yellow-700 dark:text-yellow-300">
                The cached analysis may be outdated. Consider running a fresh
                analysis to ensure accuracy.
              </div>
            </div>
          </div>
        ) : null}

        {/* Info about what restoring does */}
        <div className="text-sm text-muted-foreground">
          Restoring will load the previous categorization results without
          running a new analysis, saving time and API costs.
        </div>
      </CardContent>

      <CardFooter className="flex gap-2">
        <Button
          onClick={onRestore}
          disabled={isRestoring || isRefreshing}
          variant="default"
          className="flex-1"
        >
          {isRestoring ? (
            <>
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              Restoring...
            </>
          ) : (
            <>
              <Download className="mr-2 h-4 w-4" />
              Restore Cached Analysis
            </>
          )}
        </Button>

        <Button
          onClick={onRefresh}
          disabled={isRestoring || isRefreshing}
          variant={shouldPromptRefresh ? 'default' : 'outline'}
          className="flex-1"
        >
          {isRefreshing ? (
            <>
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <RefreshCw className="mr-2 h-4 w-4" />
              Run Fresh Analysis
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}

export default CachedAnalysisPrompt;
