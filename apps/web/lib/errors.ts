import { ApiError, NetworkError, OfflineError, SessionExpiredError, TimeoutError } from '@/lib/apiClient';

// What went wrong, in the terms the UI needs to choose a message and a recovery action.
// Nothing here ever surfaces a raw server message that looks technical (stack traces,
// exception names, hosts, SQL/Prisma, internal codes).
export type ErrorKind =
  | 'offline' // the browser confirms there is no connection
  | 'timeout' // no response in time; the request may have reached GHOR
  | 'network' // the request failed before any response (DNS, reset, CORS, blocked)
  | 'unavailable' // the gateway couldn't reach GHOR's API (502/503/504)
  | 'server' // GHOR answered with a 5xx
  | 'session' // signed out / session expired (401)
  | 'forbidden' // 403
  | 'notFound' // 404
  | 'rateLimited' // 429
  | 'invalid' // other 4xx — usually a validation message
  | 'unknown';

export function classifyError(e: unknown): ErrorKind {
  if (e instanceof OfflineError) return 'offline';
  if (e instanceof TimeoutError) return 'timeout';
  if (e instanceof NetworkError) return 'network';
  if (e instanceof SessionExpiredError) return 'session';
  if (e instanceof TypeError && /fetch|network|load failed/i.test(e.message)) {
    return typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'network';
  }
  if (e instanceof ApiError) {
    if (e.status === 401) return 'session';
    if (e.status === 403) return 'forbidden';
    if (e.status === 404) return 'notFound';
    if (e.status === 429) return 'rateLimited';
    if (e.status === 502 || e.status === 503 || e.status === 504) return 'unavailable';
    if (e.status >= 500) return 'server';
    if (e.status >= 400) return 'invalid';
  }
  return 'unknown';
}

/** Kinds where trying the same request again can reasonably succeed. */
export function isRetryableKind(kind: ErrorKind) {
  return kind === 'offline' || kind === 'timeout' || kind === 'network' || kind === 'unavailable' || kind === 'server' || kind === 'rateLimited' || kind === 'unknown';
}

// Server text that must never reach a user: exception class names, stack frames, hosts,
// IPs, connection codes, ORM/database wording, and dev-only validation phrasing.
const TECHNICAL =
  /exception|error:|stack|\bat \w+ \(|ECONN|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|\b\d{1,3}(\.\d{1,3}){3}\b|localhost|prisma|postgres|sql|database|constraint|uuid|must be|must not|should not|property |is not allowed|undefined|null|status \d{3}|^Request failed|internal server|upstream|cloudinary_|api_url|not configured/i;

export function isSafeServerMessage(message: string | undefined | null): message is string {
  return !!message && message.length <= 160 && !TECHNICAL.test(message);
}

// Copy for each kind, used by ErrorState titles and by friendlyError().
export const ERROR_COPY: Record<ErrorKind, { title: string; body: string }> = {
  offline: { title: 'You’re offline', body: 'Check your Wi-Fi or mobile data. We’ll be ready when you reconnect.' },
  timeout: { title: 'This is taking too long', body: 'GHOR didn’t respond in time. Your connection may be slow — try again.' },
  network: { title: 'Couldn’t connect to GHOR', body: 'The connection dropped before GHOR could answer. Check your connection and try again.' },
  unavailable: { title: 'GHOR is temporarily unavailable', body: 'We’re having trouble reaching our servers. Please try again in a minute.' },
  server: { title: 'Something went wrong on our side', body: 'GHOR is having trouble right now. Please try again in a minute.' },
  session: { title: 'Your session has ended', body: 'Sign in again to continue — we’ll bring you back here.' },
  forbidden: { title: 'You don’t have access to this', body: 'This page belongs to another account. If you think that’s wrong, sign in with the right number.' },
  notFound: { title: 'This isn’t available', body: 'It may have been removed, or the link may be wrong.' },
  rateLimited: { title: 'Too many requests', body: 'That was a lot in a short time. Wait a moment and try again.' },
  invalid: { title: 'That didn’t work', body: 'Check the details and try again.' },
  unknown: { title: 'Something went wrong', body: 'Please try again.' },
};

// Turns any thrown error into something a renter or owner can act on. API validation
// messages written for developers ("rent must be a positive number") are replaced by the
// caller's context-specific fallback; readable API messages pass through unchanged.
export function friendlyError(e: unknown, fallback: string): string {
  const kind = classifyError(e);
  switch (kind) {
    case 'offline':
      return 'You’re offline. Reconnect and try again — nothing you entered has been lost.';
    case 'timeout':
      return 'GHOR took too long to respond. Check your connection and try again.';
    case 'network':
      return 'Can’t reach GHOR right now. Check your internet connection and try again.';
    case 'unavailable':
    case 'server':
      return 'GHOR is having trouble right now. Please try again in a minute.';
    case 'session':
      return 'Your session has ended. Sign in again to continue.';
    case 'rateLimited':
      return 'That was a lot of requests in a short time. Wait a moment and try again.';
    case 'forbidden':
      return 'You don’t have permission to do that.';
    case 'notFound':
      return 'This no longer exists — it may have been removed.';
    case 'invalid':
      return e instanceof ApiError && isSafeServerMessage(e.message) ? e.message : fallback;
    default:
      return e instanceof Error && isSafeServerMessage(e.message) ? e.message : fallback;
  }
}
