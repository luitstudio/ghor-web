// Client-side HTTP helper for calling apps/api — but never directly. Every request goes
// through this app's own /api/gateway/* route handler (see app/api/gateway/[...path]/route.ts),
// which reads the httpOnly session cookies server-side and attaches/refreshes the Bearer
// token. Browser JS never sees an access or refresh token, per root CLAUDE.md §3's
// "httpOnly cookie, not localStorage" decision — this file has no token storage of any
// kind, unlike apps/mobile's lib/apiClient.ts (expo-secure-store).
//
// Phase 1.2 (2026-12-22): failures are typed so the UI can say what actually happened —
// a confirmed offline device, a request that timed out, a connection that failed, or an
// HTTP error from GHOR — instead of one generic "couldn't load".
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// Thrown when the gateway reports the session is gone (no cookie, or refresh failed).
// Callers that need a redirect-to-sign-in reaction should catch this specifically.
export class SessionExpiredError extends Error {
  constructor() {
    super('Session expired');
    this.name = 'SessionExpiredError';
  }
}

/** The browser reports no network connection (navigator.onLine === false). */
export class OfflineError extends Error {
  constructor() {
    super('You are offline');
    this.name = 'OfflineError';
  }
}

/** No response within REQUEST_TIMEOUT_MS. The request may still have reached GHOR. */
export class TimeoutError extends Error {
  constructor() {
    super('The request timed out');
    this.name = 'TimeoutError';
  }
}

/** The request failed before any response arrived, while the browser says it is online. */
export class NetworkError extends Error {
  constructor() {
    super('Network request failed');
    this.name = 'NetworkError';
  }
}

export const REQUEST_TIMEOUT_MS = 20_000;

export function isOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (Array.isArray(body?.message)) return body.message.join(', ');
    if (typeof body?.message === 'string') return body.message;
  } catch {
    // response body wasn't JSON — fall through to the generic message below
  }
  return `Request failed with status ${res.status}`;
}

// fetch() with a timeout and typed transport failures. A caller's own AbortSignal still
// cancels the request (and then the AbortError passes through untouched).
export async function fetchWithTimeout(input: string, init: RequestInit = {}, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  if (isOffline()) throw new OfflineError();
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, timeoutMs);
  const outer = init.signal;
  const onOuterAbort = () => ctrl.abort();
  outer?.addEventListener('abort', onOuterAbort);
  try {
    return await fetch(input, { ...init, signal: ctrl.signal });
  } catch (e) {
    if (outer?.aborted) throw e;
    if (timedOut) throw new TimeoutError();
    if (isOffline()) throw new OfflineError();
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', onOuterAbort);
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetchWithTimeout(`/api/gateway${path}`, {
    ...options,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });

  if (res.status === 401) throw new SessionExpiredError();
  if (!res.ok) throw new ApiError(res.status, await parseErrorMessage(res));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
