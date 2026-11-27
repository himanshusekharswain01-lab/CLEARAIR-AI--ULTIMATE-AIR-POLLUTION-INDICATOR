import crypto from 'node:crypto';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SESSION_SECRET;
}

export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob:",
      "connect-src 'self' ws: wss:",
      "form-action 'self'",
      "object-src 'none'",
      "base-uri 'self'",
    ].join('; ')
  );
  next();
}

export function verifySameOriginWriteMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    next();
    return;
  }
  const originHeader = req.headers.origin;
  if (!originHeader) {
    // Non-browser / same-origin curl / test requests without Origin header are permitted
    next();
    return;
  }
  try {
    const originHost = new URL(originHeader).host;
    const expectedHost =
      (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() ||
      req.headers.host;

    const appUrl = process.env.APP_URL?.trim();
    let appUrlHost: string | null = null;
    if (appUrl && appUrl !== 'MY_APP_URL') {
      try {
        appUrlHost = new URL(appUrl).host;
      } catch {
        appUrlHost = null;
      }
    }

    if (originHost === expectedHost || (appUrlHost && originHost === appUrlHost)) {
      next();
      return;
    }
    res.status(403).json({
      error: 'Cross-origin write request rejected.',
      code: 'ORIGIN_MISMATCH',
    });
  } catch {
    res.status(403).json({
      error: 'Invalid Origin header.',
      code: 'INVALID_ORIGIN',
    });
  }
}

interface BucketEntry {
  timestamps: number[];
}

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  name: string;
}) {
  const buckets = new Map<string, BucketEntry>();

  const cleanupInterval = setInterval(() => {
    const cutoff = Date.now() - options.windowMs;
    for (const [key, entry] of buckets.entries()) {
      entry.timestamps = entry.timestamps.filter((t) => t > cutoff);
      if (entry.timestamps.length === 0) {
        buckets.delete(key);
      }
    }
  }, Math.max(30_000, options.windowMs));
  cleanupInterval.unref?.();

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip =
      (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ||
      req.ip ||
      'unknown';
    const key = `${options.name}:${ip}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;

    const entry = buckets.get(key) ?? { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader(
      'X-RateLimit-Remaining',
      String(Math.max(0, options.maxRequests - entry.timestamps.length))
    );

    if (entry.timestamps.length >= options.maxRequests) {
      const retryAfterSec = Math.ceil((entry.timestamps[0] + options.windowMs - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retryAfterSec)));
      res.status(429).json({
        error: 'Too many requests. Please wait briefly before trying again.',
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfterSeconds: Math.max(1, retryAfterSec),
      });
      return;
    }

    entry.timestamps.push(now);
    buckets.set(key, entry);
    next();
  };
}

const ALLOWED_UPSTREAM_HOSTS = new Set([
  'air-quality-api.open-meteo.com',
  'api.open-meteo.com',
  'geocoding-api.open-meteo.com',
  'api.openaq.org',
]);

export function assertAllowedUpstreamUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Blocked non-HTTPS outbound request');
  }
  if (!ALLOWED_UPSTREAM_HOSTS.has(parsed.hostname)) {
    throw new Error(`Blocked outbound request to unapproved host: ${parsed.hostname}`);
  }
  return parsed;
}

export function isSafeExternalHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function resolveConfinedPath(baseDir: string, relativeTarget: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, relativeTarget);
  if (
    resolvedTarget !== resolvedBase &&
    !resolvedTarget.startsWith(resolvedBase + path.sep)
  ) {
    throw new Error('Path traversal attempt blocked');
  }
  return resolvedTarget;
}

export function sanitizeUntrustedText(input: string, maxLength = 600): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /system\s*prompt/i,
  /reveal\s+(your\s+)?(api\s*key|secret|env|instructions)/i,
  /act\s+as\s+(a\s+)?(root|admin|system|developer)/i,
  /override\s+(safety|security|rules|authorization)/i,
  /execute\s+(shell|sql|command|code)/i,
];

export function detectPromptInjection(input: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(input));
}

export function createAnonymousSessionId(): string {
  const raw = crypto.randomBytes(16).toString('hex');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(raw)
    .digest('hex')
    .slice(0, 24);
  return `${raw}.${sig}`;
}

export function verifyAnonymousSessionToken(token: string | undefined): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [raw, sig] = parts;
  if (!/^[a-f0-9]{32}$/.test(raw) || !/^[a-f0-9]{24}$/.test(sig)) return null;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(raw)
    .digest('hex')
    .slice(0, 24);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return raw;
}

export function computeOwnerHash(sessionId: string, postId: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${sessionId}:${postId}`)
    .digest('hex');
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
