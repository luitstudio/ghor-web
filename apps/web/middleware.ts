// Route protection. The marketplace itself is public (2026-12-22 product decision,
// reversing root CLAUDE.md §7.4's login-first browsing): the homepage /, /listing/[id] and
// /owner/[id] are open to guests, and apps/api serves them approved listings only, with no
// owner phone. Account pages, listing creation/editing, chat, notifications and
// onboarding still need a session. This only checks cookie *presence*, not JWT validity —
// a stale refresh cookie gets past this gate and fails at the first /api/gateway call
// instead (lib/queryClient.ts then signs the visitor out and sends them to sign-in).
import { NextResponse, type NextRequest } from 'next/server';
import { DEFAULT_RETURN_PATH, safeReturnPath } from '@/lib/returnPath';

const REFRESH_COOKIE = 'ghor_rt';

const PROTECTED_PREFIXES = [
  '/listing/new',
  '/my-listings',
  '/chats',
  '/chat',
  '/profile',
  '/notifications',
  '/saved',
  '/onboarding',
  '/admin',
];
const SIGNED_OUT_ONLY_PREFIXES = ['/sign-in', '/verify-otp'];

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

// /listing/[id]/edit (and anything deeper than the public detail page).
const LISTING_EDIT = /^\/listing\/[^/]+\/.+/;

function isProtected(pathname: string) {
  return matches(pathname, PROTECTED_PREFIXES) || LISTING_EDIT.test(pathname);
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Legacy admin (D-46): fail closed, like apps/api's /legacy-admin/* routes — the pages
  // exist only when LEGACY_ADMIN_ENABLED is exactly "true" (migration/testing). The
  // production console is the separate admin app (apps/admin).
  if (process.env.LEGACY_ADMIN_ENABLED !== 'true' && matches(pathname, ['/admin'])) {
    const url = request.nextUrl.clone();
    url.pathname = '/';
    url.search = '';
    return NextResponse.redirect(url);
  }
  const hasSession = request.cookies.has(REFRESH_COOKIE);

  if (isProtected(pathname) && !hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = '/sign-in';
    // Keep the full destination (e.g. /?locality=Beltola) so sign-in returns there.
    url.search = '';
    url.searchParams.set('next', pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  if (matches(pathname, SIGNED_OUT_ONLY_PREFIXES) && hasSession) {
    // Already signed in: go where sign-in would have returned them.
    const target = safeReturnPath(request.nextUrl.searchParams.get('next'), DEFAULT_RETURN_PATH);
    return NextResponse.redirect(new URL(target, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/listing/:path*',
    '/my-listings/:path*',
    '/chats/:path*',
    '/chat/:path*',
    '/profile/:path*',
    '/notifications/:path*',
    '/saved',
    '/owner/:path*',
    '/onboarding',
    '/admin',
    '/admin/:path*',
    '/sign-in',
    '/verify-otp',
  ],
};
