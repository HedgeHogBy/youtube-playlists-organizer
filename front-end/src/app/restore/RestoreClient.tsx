'use client';

// Restore Client - Handles playlist restoration from backup
// Requirements: 11.7, 11.8

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  ExternalLink,
  ArrowLeft,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { SnapshotImport } from '@/components/backup/SnapshotImport';
import { RestorePreview } from '@/components/backup/RestorePreview';
import type { PlaylistSnapshot } from '@/lib/types';

interface RestoreResult {
  success: boolean;
  playlistId: string;
  playlistUrl: string;
  videosRestored: number;
  failedVideos: Array<{
    videoId: string;
    title: string;
    error: string;
  }>;
}

export function RestoreClient() {
  const router = useRouter();

  // Local state
  const [snapshot, setSnapshot] = useState<PlaylistSnapshot | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreResult, setRestoreResult] = useState<RestoreResult | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // Handle snapshot import
  const handleImport = useCallback((importedSnapshot: PlaylistSnapshot) => {
    setSnapshot(importedSnapshot);
    setCustomTitle(`${importedSnapshot.playlistTitle} (Restored)`);
    setError(null);
    setValidationErrors([]);
    setRestoreResult(null);
  }, []);

  // Handle validation errors
  const handleValidationError = useCallback((errors: string[]) => {
    setValidationErrors(errors);
    setSnapshot(null);
  }, []);

  // Execute restoration
  const executeRestore = useCallback(
    async (snapshotToRestore: PlaylistSnapshot) => {
      setIsRestoring(true);
      setError(null);

      try {
        const response = await fetch('/api/backup/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            snapshotJson: JSON.stringify(snapshotToRestore),
            previewOnly: false,
            newPlaylistTitle: customTitle || undefined,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to restore playlist');
        }

        const data = await response.json();

        if (data.preview) {
          // This shouldn't happen in execute mode, but handle it
          throw new Error('Unexpected preview response');
        }

        setRestoreResult(data);
      } catch (err) {
        console.error('Restore error:', err);
        const errorMessage =
          err instanceof Error
            ? err.message
            : 'An unexpected error occurred during restoration';
        setError(errorMessage);
      } finally {
        setIsRestoring(false);
      }
    },
    [customTitle],
  );

  // Cancel and reset
  const handleCancel = useCallback(() => {
    setSnapshot(null);
    setCustomTitle('');
    setError(null);
    setValidationErrors([]);
    setRestoreResult(null);
  }, []);

  // Start new restoration
  const handleStartNew = useCallback(() => {
    setSnapshot(null);
    setCustomTitle('');
    setError(null);
    setValidationErrors([]);
    setRestoreResult(null);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 md:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Restore Playlist
            </h1>
            <p className="mt-2 text-gray-600">
              Import a backup file to restore your playlist
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => router.push('/dashboard')}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Dashboard
          </Button>
        </div>

        {/* Success Result */}
        {restoreResult ? (
          <Card className="border-green-200 bg-green-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-green-900">
                <CheckCircle2 className="w-6 h-6 text-green-600" />
                Restoration Complete
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Restored Playlist */}
              <div>
                <h3 className="font-semibold text-gray-900 mb-3">
                  Restored Playlist
                </h3>
                <div className="flex items-center justify-between p-4 bg-white rounded-lg border border-gray-200">
                  <div>
                    <p className="font-medium text-gray-900">
                      {customTitle || snapshot?.playlistTitle}
                    </p>
                    <p className="text-sm text-gray-600">
                      {restoreResult.videosRestored} video
                      {restoreResult.videosRestored !== 1 ? 's' : ''} restored
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      window.open(restoreResult.playlistUrl, '_blank')
                    }
                    className="gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open Playlist
                  </Button>
                </div>
              </div>

              {/* Failed Videos */}
              {restoreResult.failedVideos.length > 0 && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">
                    Failed Videos ({restoreResult.failedVideos.length})
                  </h3>
                  <div className="space-y-2">
                    {restoreResult.failedVideos.map((video) => (
                      <div
                        key={video.videoId}
                        className="p-3 bg-red-50 rounded-lg border border-red-200"
                      >
                        <p className="font-medium text-gray-900">
                          {video.title}
                        </p>
                        <p className="text-sm text-red-700 mt-1">
                          {video.error}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          Video ID: {video.videoId}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t">
                <Button onClick={() => router.push('/dashboard')}>
                  Return to Dashboard
                </Button>
                <Button variant="outline" onClick={handleStartNew}>
                  Restore Another Playlist
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Import Section */}
            {!snapshot && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Upload className="w-5 h-5" />
                    Import Backup
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <SnapshotImport
                    onImport={handleImport}
                    onValidationError={handleValidationError}
                    disabled={isRestoring}
                  />
                </CardContent>
              </Card>
            )}

            {/* Validation Errors */}
            {validationErrors.length > 0 && (
              <Card className="border-red-200 bg-red-50">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <XCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900">
                        Invalid Backup File
                      </h3>
                      <p className="mt-1 text-sm text-gray-700">
                        The uploaded file is not a valid playlist backup:
                      </p>
                      <ul className="mt-2 list-inside list-disc text-sm text-gray-700 space-y-1">
                        {validationErrors.slice(0, 5).map((err) => (
                          <li key={err}>{err}</li>
                        ))}
                        {validationErrors.length > 5 && (
                          <li>
                            ...and {validationErrors.length - 5} more errors
                          </li>
                        )}
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Error Display */}
            {error ? (
              <Card className="border-red-200 bg-red-50">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <XCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900">
                        Restoration Error
                      </h3>
                      <p className="mt-1 text-sm text-gray-700">{error}</p>
                      <Button
                        onClick={() => setError(null)}
                        variant="outline"
                        size="sm"
                        className="mt-4"
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {/* Preview and Restore */}
            {snapshot ? (
              <Card>
                <CardHeader>
                  <CardTitle>Preview Restoration</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Custom Title Input */}
                  <div className="space-y-2">
                    <Label htmlFor="customTitle">Playlist Title</Label>
                    <Input
                      id="customTitle"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="Enter playlist title"
                      disabled={isRestoring}
                    />
                    <p className="text-xs text-gray-500">
                      The playlist will be created with this title. Leave empty
                      to use the original title with &ldquo;(Restored)&rdquo;
                      suffix.
                    </p>
                  </div>

                  {/* Important Notice */}
                  <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-medium text-gray-900">
                        A new playlist will be created
                      </p>
                      <p className="text-gray-600 mt-1">
                        Videos will be added to a new playlist. Your original
                        playlists will not be modified.
                      </p>
                    </div>
                  </div>

                  {/* Restore Preview Component */}
                  <RestorePreview
                    snapshot={snapshot}
                    onConfirm={executeRestore}
                    onCancel={handleCancel}
                    isRestoring={isRestoring}
                    maxHeight={400}
                  />
                </CardContent>
              </Card>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
