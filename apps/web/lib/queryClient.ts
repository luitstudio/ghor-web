import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { SessionExpiredError } from '@/lib/apiClient';
import { classifyError } from '@/lib/errors';
import { signInHref } from '@/lib/returnPath';

// A dead session (refresh token revoked/expired but the cookie still present) used to
// leave every screen showing "couldn't load" errors, because middleware.ts only checks
// the cookie exists. Now the first SessionExpiredError clears the cookies and sends the
// user to sign in, returning them to the same page afterwards.
let redirecting = false;
function onSessionExpired(error: unknown) {
  if (!(error instanceof SessionExpiredError) || redirecting || typeof window === 'undefined') return;
  redirecting = true;
  const next = window.location.pathname + window.location.search;
  // On the public marketplace (browse, listing detail, owner profile) a dead session just
  // becomes a guest visit; anywhere else, sign in and come back.
  const publicPage = /^\/(|owner\/[^/]+|listing\/(?!new$)[^/]+)$/.test(window.location.pathname);
  fetch('/api/auth/logout', { method: 'POST' })
    .catch(() => undefined)
    .finally(() =>
      publicPage ? window.location.reload() : window.location.replace(signInHref(next)),
    );
}

// Reads retry only what can succeed quickly on a second try: a dropped connection or a
// 5xx — never an expired session, a 4xx (validation, not found, forbidden), a confirmed
// offline device (that waits for the "online" event, via refetchOnReconnect) or a timeout
// (each attempt already waited 20s; the error state's Try again is faster than more waiting).
const retryableRead = (error: unknown) => {
  const kind = classifyError(error);
  return kind === 'network' || kind === 'unavailable' || kind === 'server';
};

// Same defaults as apps/mobile/src/lib/queryClient.ts — keep the two in sync.
export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onSessionExpired }),
  mutationCache: new MutationCache({ onError: onSessionExpired }),
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000,
      retry: (count, error) => retryableRead(error) && count < 2,
      retryDelay: (attempt) => Math.min(800 * 2 ** attempt, 4000),
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      // Run (and fail fast with OfflineError) instead of pausing silently while offline,
      // so screens show an offline state rather than an endless skeleton.
      networkMode: 'always',
    },
    mutations: {
      // Never retried automatically: creating a listing, sending a message or changing a
      // status is not idempotent, and a timed-out request may already have succeeded.
      // Every mutation surface offers an explicit, user-initiated retry instead.
      retry: false,
      networkMode: 'always',
    },
  },
});
