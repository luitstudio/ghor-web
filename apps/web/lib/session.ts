// Server-only session helpers shared by the BFF route handlers (app/api/**).
//
// Refresh de-duplication (code review 2026-09-26): apps/api rotates refresh tokens and
// lets each one be redeemed exactly once. When a page fires several requests at the
// moment the access token expires, each would try to refresh with the same old token;
// one wins, the rest get 401 and — before this — deleted the session cookies, randomly
// logging the user out. Now concurrent (and near-concurrent) refreshes of the same token
// share one apps/api call and all set the same new pair.
//
// Scope: per server process. Multiple serverless instances could still race each other,
// which is much rarer (same user, same instant, different instance); revisit with a
// shared store if it shows up in practice.

type TokenPair = { accessToken: string; refreshToken: string };

const RESULT_TTL_MS = 30_000;
const inflight = new Map<string, Promise<TokenPair | null>>();

export async function refreshTokens(refreshToken: string): Promise<TokenPair | null> {
  const existing = inflight.get(refreshToken);
  if (existing) return existing;

  const attempt = (async () => {
    const res = await fetch(`${process.env.API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return null;
    return (await res.json()) as TokenPair;
  })().catch(() => null);

  inflight.set(refreshToken, attempt);
  // Keep the result briefly so requests that arrive just after the winner finished (and
  // still carry the old cookie) reuse it rather than presenting a revoked token.
  attempt.finally(() => {
    setTimeout(() => inflight.delete(refreshToken), RESULT_TTL_MS);
  });
  return attempt;
}

// Upstream calls from the BFF routes. If apps/api can't be reached (down, DNS, reset) or
// doesn't answer within UPSTREAM_TIMEOUT_MS, answer with a small JSON 502/504 instead of
// letting the route handler throw — which Next turns into an HTML 500 the client can't
// tell apart from a real server bug. The message is deliberately generic: no host, port
// or error code reaches the browser (the cause is logged server-side only).
const UPSTREAM_TIMEOUT_MS = 15_000;

export function unavailableResponse(status: 502 | 503 | 504 = 502): Response {
  return new Response(JSON.stringify({ message: 'GHOR is temporarily unavailable', code: 'UPSTREAM_UNAVAILABLE' }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function fetchUpstream(url: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
    console.error(`[bff] upstream ${timedOut ? 'timeout' : 'unreachable'}:`, e instanceof Error ? e.message : e);
    return unavailableResponse(timedOut ? 504 : 502);
  }
}
