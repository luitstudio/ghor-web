'use client';

// Whether this visitor has a session, as read server-side from the httpOnly refresh
// cookie by app/(product)/layout.tsx (browser JS can't read that cookie). The public
// marketplace uses it to skip account-only requests for guests and to ask a guest who
// tries a protected action (chat, call, report, save, list a property) to sign in — in a modal
// over the current page, then carry on with that action. Outside a provider it reads
// `true`, so every account page keeps its existing behaviour.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { safeReturnPath } from '@/lib/returnPath';
import { setAnalyticsEnabled } from '@/lib/analytics';
import { useAppToast } from '@/components/app/toast';
import { profileKey, type Profile } from './api';
import { AuthModal, needsActivation, type AuthReason } from './components/AuthModal';

type AuthRequest = {
  /** What the guest was trying to do: sets the modal's wording. */
  reason: AuthReason;
  /** Same-site path that completes the action. Default: stay exactly where they are. */
  next?: string;
  /** For an action that needs no navigation: runs here once they're ready, instead of `next`. */
  onReady?: () => void;
};

type SessionValue = {
  signedIn: boolean;
  /** True when nothing stands in the way; otherwise opens the modal and returns false. */
  ensureReady: (request: AuthRequest) => boolean;
};

const SessionContext = createContext<SessionValue>({ signedIn: true, ensureReady: () => true });

function currentPath() {
  return window.location.pathname + window.location.search;
}

export function SessionProvider({ signedIn: initial, children }: { signedIn: boolean; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  const toast = useAppToast();
  // Signing in through the modal doesn't reload the page. Signing out always does.
  const [override, setOverride] = useState<boolean | null>(null);
  const signedIn = override ?? initial;
  const [open, setOpen] = useState<(AuthRequest & { member: Profile | null }) | null>(null);
  // A code was accepted in the open modal, but the page still shows the guest view.
  const accepted = useRef(false);

  useEffect(() => setAnalyticsEnabled(signedIn), [signedIn]);

  // The page stays; what depends on who's looking (owner phone, "can review", unread
  // counts) is fetched again, and refresh() drops anything the router cached for a guest.
  const startSession = useCallback(() => {
    accepted.current = false;
    setAnalyticsEnabled(true);
    setOverride(true);
    qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== profileKey[0] });
    router.refresh();
  }, [qc, router]);

  // Browser navigation to another page while it's open: it belongs to the page it was
  // opened on.
  useEffect(() => {
    setOpen(null);
    if (accepted.current) startSession();
  }, [pathname, startSession]);

  const ensureReady = useCallback(
    (request: AuthRequest) => {
      // Signed in without a name: onboarding was interrupted, so finish it first. A renter
      // who wants to list confirms the switch to an owner account first.
      const profile = signedIn ? qc.getQueryData<Profile>(profileKey) : undefined;
      if (signedIn && (!profile || (profile.fullName && !needsActivation(request.reason, profile)))) return true;
      setOpen({ ...request, member: profile ?? null });
      return false;
    },
    [signedIn, qc],
  );

  const handleDone = useCallback(
    (profile: Profile) => {
      const next = safeReturnPath(open?.next ?? currentPath());
      if (new URL(next, window.location.origin).pathname !== window.location.pathname) {
        if (!signedIn) {
          // A full load, so no signed-out prefetch can bounce it to sign-in.
          window.location.assign(next);
          return;
        }
        qc.setQueryData(profileKey, profile);
        setOpen(null);
        router.push(next);
        return;
      }
      qc.setQueryData(profileKey, profile);
      setOpen(null);
      // Same page: hand the action to it as ?intent=… (see the listing page).
      if (open?.onReady) open.onReady();
      else if (next !== currentPath()) router.replace(next, { scroll: false });
      else if (open?.reason === 'owner') {
        toast.success('You’re now a property owner', { duration: 8000, action: { label: 'List a property', onClick: () => router.push('/listing/new') } });
      } else toast.success('You’re logged in');
      startSession();
    },
    [open, signedIn, qc, router, toast, startSession],
  );

  const handleClose = useCallback(
    (member: Profile | null) => {
      setOpen(null);
      if (member) qc.setQueryData(profileKey, member);
      if (!accepted.current) return;
      if (member?.fullName) toast.success('You’re logged in');
      else if (member) {
        toast.info('You’re logged in', { description: 'Your account still needs a name. You can finish setting it up from the menu.' });
      }
      startSession();
    },
    [qc, toast, startSession],
  );

  const handleAccepted = useCallback(() => {
    accepted.current = true;
  }, []);

  const handleExpired = useCallback(() => {
    accepted.current = false;
    setOverride(false);
    qc.removeQueries({ queryKey: profileKey });
  }, [qc]);

  const value = useMemo(() => ({ signedIn, ensureReady }), [signedIn, ensureReady]);
  return (
    <SessionContext.Provider value={value}>
      {children}
      {open && (
        <AuthModal
          reason={open.reason}
          member={open.member}
          onAccepted={handleAccepted}
          onExpired={handleExpired}
          onClose={handleClose}
          onDone={handleDone}
        />
      )}
    </SessionContext.Provider>
  );
}

export function useSignedIn() {
  return useContext(SessionContext).signedIn;
}

/**
 * `requireAuth(request)` returns true for a member. A guest gets the sign-in modal, and a
 * member who never finished onboarding gets the rest of it, and a renter who wants to list
 * gets the owner confirmation; then it returns false, and `request.next` or
 * `request.onReady` runs once they're done.
 *
 * `guardLink(request)` is the same for a link: put it on onClick. The href stays real, so
 * opening it in a new tab still works, through the /sign-in page.
 */
export function useRequireAuth() {
  const { signedIn, ensureReady } = useContext(SessionContext);
  const guardLink = useCallback(
    (request: AuthRequest) => (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!ensureReady(request)) e.preventDefault();
    },
    [ensureReady],
  );
  return { signedIn, requireAuth: ensureReady, guardLink };
}
