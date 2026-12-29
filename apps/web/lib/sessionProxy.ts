// Server-only: forwards an authenticated request to an apps/api route that may reissue the
// session (its answer is { profile, accessToken|null, refreshToken|null }) and keeps the
// httpOnly cookies in step. The generic /api/gateway proxy can't do this: it has no reason
// to know that a response body carries tokens. Used by /api/auth/onboarding and
// /api/auth/become-owner.
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { fetchUpstream, refreshTokens, unavailableResponse } from '@/lib/session';

const API_URL = process.env.API_URL;
const ACCESS_COOKIE = 'ghor_at';
const REFRESH_COOKIE = 'ghor_rt';

type TokenPair = { accessToken: string; refreshToken: string };

function setSession(response: NextResponse, tokens: TokenPair) {
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  };
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, { ...options, maxAge: 60 * 15 });
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, { ...options, maxAge: 60 * 60 * 24 * 30 });
}

export async function forwardWithSession(path: string, method: 'PATCH' | 'POST', body?: string): Promise<Response> {
  if (!API_URL) {
    console.error('[bff] API_URL is not configured');
    return unavailableResponse(503);
  }

  const cookieStore = await cookies();
  const forward = (token?: string) =>
    fetchUpstream(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body,
    });

  let res = await forward(cookieStore.get(ACCESS_COOKIE)?.value);
  let refreshed: TokenPair | null = null;
  if (res.status === 401) {
    const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;
    if (refreshToken) refreshed = await refreshTokens(refreshToken);
    if (refreshed) res = await forward(refreshed.accessToken);
  }

  if (!res.ok) {
    const response = new NextResponse(await res.text(), {
      status: res.status,
      headers: { 'Content-Type': 'application/json' },
    });
    if (refreshed) setSession(response, refreshed);
    return response;
  }

  const result = (await res.json()) as { profile: unknown; accessToken: string | null; refreshToken: string | null };
  const response = NextResponse.json({ profile: result.profile });
  if (result.accessToken && result.refreshToken) {
    setSession(response, { accessToken: result.accessToken, refreshToken: result.refreshToken });
  } else if (refreshed) {
    setSession(response, refreshed);
  }
  return response;
}
