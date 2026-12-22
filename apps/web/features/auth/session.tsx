'use client';

// Whether this visitor has a session, as read server-side from the httpOnly refresh
// cookie by app/(product)/layout.tsx (browser JS can't read that cookie). The public
// marketplace uses it to skip account-only requests for guests and to send a guest who
// tries a protected action (chat, call, report, list a property) to sign-in, with a
// validated return path. Outside a provider it reads `true`, so every account page keeps
// its existing behaviour.
import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { signInHref } from '@/lib/returnPath';
import { setAnalyticsEnabled } from '@/lib/analytics';

const SessionContext = createContext(true);

export function SessionProvider({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  useEffect(() => setAnalyticsEnabled(signedIn), [signedIn]);
  return <SessionContext.Provider value={signedIn}>{children}</SessionContext.Provider>;
}

export function useSignedIn() {
  return useContext(SessionContext);
}

function currentPath() {
  return window.location.pathname + window.location.search;
}

/**
 * `requireAuth(next?)` returns true for a signed-in visitor. For a guest it navigates to
 * sign-in (returning to `next`, default: this page) and returns false.
 */
export function useRequireAuth() {
  const signedIn = useSignedIn();
  const router = useRouter();
  const requireAuth = useCallback(
    (next?: string) => {
      if (signedIn) return true;
      router.push(signInHref(next ?? currentPath()));
      return false;
    },
    [signedIn, router],
  );
  return { signedIn, requireAuth };
}
