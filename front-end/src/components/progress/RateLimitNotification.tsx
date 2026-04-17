'use client';

// Rate Limit Notification Component
// Requirements: 7.4, 8.4 - Display wait time when rate limited and automatically retry

import { useEffect, useState } from 'react';
import { Clock, AlertCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Progress } from '@/components/ui/Progress';

export interface RateLimitNotificationProps {
  /** Wait time in seconds before retry */
  waitTimeSeconds: number;
  /** Callback when countdown completes */
  onCountdownComplete?: () => void;
  /** Optional custom message */
  message?: string;
  /** Whether to show the countdown timer */
  showCountdown?: boolean;
}

/**
 * Displays a rate limit notification with countdown timer
 * Requirements: 7.4, 8.4
 */
export function RateLimitNotification({
  waitTimeSeconds,
  onCountdownComplete,
  message,
  showCountdown = true,
}: RateLimitNotificationProps) {
  const [remainingSeconds, setRemainingSeconds] = useState(waitTimeSeconds);

  useEffect(() => {
    setRemainingSeconds(waitTimeSeconds);
  }, [waitTimeSeconds]);

  useEffect(() => {
    if (remainingSeconds <= 0) {
      onCountdownComplete?.();
      return;
    }

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        const next = prev - 1;
        if (next <= 0) {
          clearInterval(timer);
          onCountdownComplete?.();
          return 0;
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [remainingSeconds, onCountdownComplete]);

  const formatTime = (seconds: number): string => {
    if (seconds < 60) {
      return `${seconds} second${seconds !== 1 ? 's' : ''}`;
    }
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (secs === 0) {
      return `${minutes} minute${minutes !== 1 ? 's' : ''}`;
    }
    return `${minutes}m ${secs}s`;
  };

  const progressPercentage =
    ((waitTimeSeconds - remainingSeconds) / waitTimeSeconds) * 100;

  return (
    <Card className="border-amber-200 bg-amber-50">
      <CardContent className="pt-6">
        <div className="flex items-start gap-4">
          <AlertCircle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1 space-y-3">
            <div>
              <h3 className="font-semibold text-gray-900">
                Rate Limit Reached
              </h3>
              <p className="mt-1 text-sm text-gray-700">
                {message ||
                  'YouTube API rate limit has been reached. The operation will automatically retry when the limit resets.'}
              </p>
            </div>

            {showCountdown && remainingSeconds > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <Clock className="w-4 h-4 text-amber-600" />
                  <span>
                    Retrying in{' '}
                    <span className="font-semibold">
                      {formatTime(remainingSeconds)}
                    </span>
                  </span>
                </div>
                <Progress value={progressPercentage} className="h-2" />
              </div>
            ) : null}

            {remainingSeconds === 0 && (
              <p className="text-sm text-green-700 font-medium">
                Retrying now...
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
