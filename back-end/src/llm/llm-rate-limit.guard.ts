import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request } from 'express';

export interface RateLimitWindow {
  name: string;
  windowMs: number;
  maxRequests: number;
}

interface BucketEntry {
  timestamps: number[];
}

const buckets = new Map<string, BucketEntry>();

export function resetLlmRateLimitBuckets(): void {
  buckets.clear();
}

function parsePositiveInt(val: string | undefined, fallback: number): number {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : fallback;
}

export function getCategorizeRateLimitWindows(): RateLimitWindow[] {
  return [
    {
      name: 'per_minute',
      windowMs: 60_000,
      maxRequests: parsePositiveInt(process.env.LLM_RATE_LIMIT_PER_MINUTE, 3),
    },
    {
      name: 'per_hour',
      windowMs: 3_600_000,
      maxRequests: parsePositiveInt(process.env.LLM_RATE_LIMIT_PER_HOUR, 10),
    },
  ];
}

export function getEstimateRateLimitWindows(): RateLimitWindow[] {
  return [
    {
      name: 'per_minute',
      windowMs: 60_000,
      maxRequests: parsePositiveInt(
        process.env.LLM_ESTIMATE_RATE_LIMIT_PER_MINUTE,
        30,
      ),
    },
  ];
}

function extractClientIp(req: Request): string {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown-ip';
}

function extractUserKey(req: Request): string {
  const user = (req as Request & { user?: { id?: string; email?: string } })
    ?.user;
  return user?.id || user?.email || 'anonymous';
}

function checkAndRecordKeys(
  keys: string[],
  windows: RateLimitWindow[],
  now: number,
):
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number; windowName: string } {
  const maxWindowMs = Math.max(...windows.map((w) => w.windowMs));

  for (const key of keys) {
    const entry = buckets.get(key) ?? { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((t) => now - t < maxWindowMs);
    buckets.set(key, entry);

    for (const win of windows) {
      const recent = entry.timestamps.filter((t) => now - t < win.windowMs);
      if (recent.length >= win.maxRequests) {
        const oldestInWindow = recent[0];
        const retryAfterMs = Math.max(
          1000,
          win.windowMs - (now - oldestInWindow),
        );
        return {
          allowed: false,
          retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
          windowName: win.name,
        };
      }
    }
  }

  for (const key of keys) {
    const entry = buckets.get(key) ?? { timestamps: [] };
    entry.timestamps.push(now);
    buckets.set(key, entry);
  }

  return { allowed: true };
}

@Injectable()
export class LlmRateLimitGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const handlerName = context.getHandler()?.name ?? '';
    const isEstimate = handlerName === 'estimateTokens';

    const windows = isEstimate
      ? getEstimateRateLimitWindows()
      : getCategorizeRateLimitWindows();

    const scope = isEstimate ? 'estimate' : 'categorize';
    const userKey = `llm:${scope}:user:${extractUserKey(req)}`;
    const ipKey = `llm:${scope}:ip:${extractClientIp(req)}`;

    const result = checkAndRecordKeys([userKey, ipKey], windows, Date.now());
    if (!result.allowed) {
      throw new HttpException(
        {
          error: 'LLM_RATE_LIMIT',
          message: `Too many AI requests (${result.windowName.replace('_', ' ')} limit reached). Please wait ${result.retryAfterSeconds}s before trying again.`,
          retryAfter: result.retryAfterSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
