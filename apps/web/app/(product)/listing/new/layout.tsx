'use client';

import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useProfile } from '@/features/auth/hooks';
import { useRequireAuth } from '@/features/auth/session';
import { OWNER_ACTIVATION, OwnerActivation } from '@/features/auth/components/OwnerActivation';
import { ErrorState } from '@/components/app/states';
import { ListingFormSkeleton } from '@/components/app/skeletons';
import { AUTH_BUTTON, cx } from '@/components/app/ui';
import { signInHref } from '@/lib/returnPath';

// Links to this page confirm the switch to an owner account in a modal first. This covers
// every other way in: the address bar, a new tab, or the /sign-in page. It's a courtesy to
// the member, not access control: apps/api lets any signed-in account create a listing.
export default function NewListingLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { requireAuth } = useRequireAuth();
  const { data: profile, error, refetch, isFetching } = useProfile();

  if (!profile) {
    if (!error) return <ListingFormSkeleton wizard />;
    return <ErrorState headingLevel={1} error={error} onRetry={() => refetch()} retrying={isFetching} />;
  }
  if (profile.fullName && profile.role !== 'seeker') return children;

  return (
    <div className="mx-auto w-full max-w-[480px] px-6 pb-16 pt-8 sm:px-10 md:pt-14">
      <h1 className="text-[26px] font-semibold leading-[1.2] !tracking-[-0.02em] text-app-ink">
        {profile.fullName ? OWNER_ACTIVATION.title : 'Finish setting up first'}
      </h1>
      <p className="mt-2 text-[15px] leading-6 text-app-muted">
        {profile.fullName ? OWNER_ACTIVATION.body : 'Your account needs a name before you can list a home.'}
      </p>
      {profile.fullName ? (
        <OwnerActivation
          confirmLabel="Become an owner and continue"
          // The updated profile is in the cache by now, which swaps this for the form.
          onActivated={() => window.scrollTo({ top: 0, behavior: 'instant' })}
          onDismiss={() => router.push('/')}
          onSessionEnded={() => window.location.assign(signInHref('/listing/new'))}
        />
      ) : (
        <button type="button" onClick={() => requireAuth({ reason: 'list', next: '/listing/new' })} className={cx(AUTH_BUTTON, 'mt-7 rounded-xl')}>
          Finish setting up
        </button>
      )}
    </div>
  );
}
