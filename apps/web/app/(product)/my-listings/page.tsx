'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { KeyRound, Plus } from 'lucide-react';
import { useProfile } from '@/features/auth/hooks';
import { listingsKeys, useMyListings } from '@/features/listings/hooks';
import type { ListingStatus } from '@/features/listings/api';
import { OWNER_STATUSES } from '@/features/listings/ownerStatus';
import { clearDraft, readDraft, type SavedDraft } from '@/features/listings/create/draft';
import { kindLabel } from '@/features/listings/propertyTypes';
import { OwnerListingRow } from '@/features/listings/components/OwnerListingRow';
import { EmptyState, ErrorState, InlineAlert } from '@/components/app/states';
import { MyListingsPageSkeleton, MyListingsRowsSkeleton } from '@/components/app/skeletons';
import { appButton, cx } from '@/components/app/ui';

// The owner's homes, by what's happening to each one. The chosen status lives in the URL
// (?status=in-review), so Back from a listing returns to the same view.
export default function MyListingsPage() {
  return (
    <Suspense fallback={<MyListingsPageSkeleton />}>
      <MyListings />
    </Suspense>
  );
}

function MyListings() {
  const qc = useQueryClient();
  const { data: profile } = useProfile();
  const { data: listings, isLoading, error, refetch, isFetching } = useMyListings();
  const heading = useRef<HTMLHeadingElement>(null);
  const slug = useSearchParams().get('status');
  const chosen = OWNER_STATUSES.find((s) => s.slug === slug);

  // A listing begun here but not saved to GHOR yet, or a saved draft with newer changes.
  const [kept, setKept] = useState<SavedDraft | null>(null);
  useEffect(() => {
    if (profile) setKept(readDraft(profile.id));
  }, [profile]);

  const count = (s: ListingStatus) => listings?.filter((l) => l.status === s).length ?? 0;
  // Newest first. The API sorts by last change, which would move a row as it's acted on.
  const shown = (listings ?? []).filter((l) => !chosen || l.status === chosen.status).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const keptListing = kept?.listingId ? listings?.find((l) => l.id === kept.listingId) : undefined;
  const unfinished = kept && listings && !keptListing && (!chosen || chosen.status === 'draft') ? kept : null;

  // Acting on a row can take the focused button with it: carry on from the heading.
  const ids = shown.map((l) => l.id).join();
  useEffect(() => {
    if (document.activeElement === document.body && heading.current?.dataset.acted) heading.current.focus({ preventScroll: true });
    if (heading.current) delete heading.current.dataset.acted;
  }, [ids]);
  const acted = () => {
    if (heading.current) heading.current.dataset.acted = 'true';
    qc.invalidateQueries({ queryKey: listingsKeys.mine });
  };

  function choose(next: string | null) {
    window.history.replaceState(null, '', next ? `/my-listings?status=${next}` : '/my-listings');
  }

  const newButton = (
    <Link href="/listing/new" className={cx(appButton('primary', 'lg'), '!h-12 !px-5')}>
      <Plus size={18} aria-hidden /> List a property
    </Link>
  );

  return (
    <div className="mx-auto max-w-[1000px] px-5 pb-28 pt-8 sm:px-6 md:px-10 md:pb-24 md:pt-12">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1 ref={heading} tabIndex={-1} className="text-[28px] font-semibold leading-[1.2] !tracking-[-0.02em] text-app-ink !outline-none md:text-[32px]">
          My listings
        </h1>
        {!!(listings?.length || unfinished) && newButton}
      </div>

      {isLoading ? (
        <div role="status" aria-busy="true">
          <span className="sr-only">Loading your listings</span>
          <MyListingsRowsSkeleton />
        </div>
      ) : !listings ? (
        <ErrorState error={error} onRetry={() => refetch()} retrying={isFetching} title="We couldn’t load your listings" exit={null} />
      ) : !listings.length && !unfinished ? (
        <div className="mx-auto flex max-w-md flex-col items-center py-14 text-center md:py-20">
          <KeyRound size={36} strokeWidth={1.5} className="text-app-ink" aria-hidden />
          <h2 className="mt-5 text-[22px] font-semibold tracking-[-0.01em] text-app-ink">No listings yet</h2>
          <p className="mb-7 mt-2 text-[15px] leading-6 text-app-muted">List a room, flat or PG for free. Add the rent and at least three photos, and GHOR checks it before renters see it.</p>
          {newButton}
        </div>
      ) : (
        <>
          <div role="group" aria-label="Show listings by status" className="no-scrollbar -mx-5 mt-6 flex gap-2 overflow-x-auto px-5 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
            <Filter active={!chosen} label="All" n={listings.length} onClick={() => choose(null)} />
            {OWNER_STATUSES.filter((s) => count(s.status) || s === chosen).map((s) => (
              <Filter key={s.slug} active={s === chosen} label={s.plural} n={count(s.status)} onClick={() => choose(s.slug)} />
            ))}
          </div>

          {error && (
            <InlineAlert tone="warning" className="mt-5" action={<button type="button" onClick={() => refetch()} className="font-semibold underline underline-offset-4">Try again</button>}>
              We couldn’t refresh your listings, so this may be out of date.
            </InlineAlert>
          )}

          <div className="mt-3 divide-y divide-app-border-soft">
            {unfinished && <Unfinished kept={unfinished} />}
            {shown.map((l) => (
              <OwnerListingRow
                key={l.id}
                listing={l}
                continueHref={l === keptListing && l.status === 'draft' ? '/listing/new' : undefined}
                onChanged={acted}
                onDeleted={(id) => {
                  if (profile && kept?.listingId === id) {
                    clearDraft(profile.id);
                    setKept(null);
                  }
                  acted();
                }}
              />
            ))}
          </div>
          {!shown.length && !unfinished && (
            <EmptyState
              icon={KeyRound}
              title={chosen ? `Nothing under “${chosen.plural}”` : 'No listings yet'}
              description="Listings move here as their status changes."
              action={<button type="button" onClick={() => choose(null)} className={appButton('outline')}>Show all listings</button>}
            />
          )}
        </>
      )}
    </div>
  );
}

function Filter({ active, label, n, onClick }: { active: boolean; label: string; n: number; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  // On phones the row scrolls: keep the chosen status in sight, also after Back.
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);
  return (
    <button
      ref={ref}
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        'inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-[15px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2',
        active ? 'border-app-ink bg-app-ink font-semibold text-white' : 'border-app-border bg-white text-app-ink hover:border-app-ink',
      )}
    >
      {label} <span className={cx('tabular-nums', active ? 'text-white/75' : 'text-app-muted')}>{n}</span>
    </button>
  );
}

function Unfinished({ kept }: { kept: SavedDraft }) {
  const { title, propertyType, locality } = kept.draft;
  const what = title.trim() || [propertyType ? kindLabel(propertyType) : 'Property', locality.trim() && `in ${locality.trim()}`].filter(Boolean).join(' ');
  return (
    <section aria-label="Unfinished listing" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 py-7">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-app-ink">Unfinished, on this device only</p>
        <p className="mt-1 truncate text-[17px] font-semibold text-app-ink">{what}</p>
        <p className="text-[15px] leading-6 text-app-muted">Finish it, or save it as a draft to open it anywhere.</p>
      </div>
      <Link href="/listing/new" className={cx(appButton('dark'), '!h-11')}>
        Continue
      </Link>
    </section>
  );
}
