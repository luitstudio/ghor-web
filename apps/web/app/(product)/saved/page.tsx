'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Heart, House } from 'lucide-react';
import { useSave, useSaved } from '@/features/saved/hooks';
import { SavedFrame } from '@/features/saved/components/SavedFrame';
import { PropertyCard } from '@/features/listings/components/PropertyCard';
import { ErrorState } from '@/components/app/states';
import { PROPERTY_GRID, SavedGridSkeleton } from '@/components/app/skeletons';
import { appButton, cx } from '@/components/app/ui';

export default function SavedPage() {
  const { items, error, refetch, isFetching } = useSaved();
  const heading = useRef<HTMLHeadingElement>(null);

  // Removing a card takes the focused button with it: carry on from the heading.
  const count = items?.length ?? 0;
  const previous = useRef(count);
  useEffect(() => {
    if (count < previous.current && document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
    previous.current = count;
  }, [count]);

  let content;
  if (items?.length) {
    content = (
      <ul className={PROPERTY_GRID}>
        {items.map(({ listingId, listing }, i) => (
          <li key={listingId} className="min-w-0">
            {listing ? <PropertyCard listing={listing} priority={i < 5} /> : <UnavailableCard listingId={listingId} />}
          </li>
        ))}
      </ul>
    );
  } else if (isFetching) {
    // Also when an old, empty list is being brought up to date.
    content = error ? <LoadFailed error={error} onRetry={refetch} retrying /> : <SavedGridSkeleton />;
  } else if (error) {
    content = <LoadFailed error={error} onRetry={refetch} />;
  } else {
    content = <Empty />;
  }

  return (
    <SavedFrame headingRef={heading} meta={count ? `${count} ${count === 1 ? 'home' : 'homes'}` : undefined}>
      {content}
    </SavedFrame>
  );
}

function LoadFailed({ error, onRetry, retrying }: { error: unknown; onRetry: () => unknown; retrying?: boolean }) {
  return <ErrorState error={error} onRetry={onRetry} retrying={retrying} title="We couldn’t load your saved properties" />;
}

function Empty() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-14 text-center md:py-20">
      <Heart size={36} strokeWidth={1.5} className="text-app-ink" aria-hidden />
      <h2 className="mt-5 text-[22px] font-semibold tracking-[-0.01em] text-app-ink">No saved properties yet</h2>
      <p className="mt-2 text-[15px] leading-6 text-app-muted">Tap the heart on any home you like and it’ll be waiting for you here.</p>
      <Link href="/" className={cx(appButton('primary', 'lg'), 'mt-7 !h-12 !rounded-xl !px-6')}>
        Explore properties
      </Link>
    </div>
  );
}

// The API says only that the home isn't public any more, not why or which one it was.
// Same proportions as a property card, so the grid stays even.
function UnavailableCard({ listingId }: { listingId: string }) {
  const { set } = useSave(listingId);
  return (
    <div>
      <div className="flex aspect-[20/19] items-center justify-center rounded-2xl bg-app-subtle text-app-muted">
        <House size={32} strokeWidth={1.4} aria-hidden />
      </div>
      <div className="pt-3">
        <h2 className="text-[15px] font-semibold leading-5 text-app-ink">No longer available</h2>
        <p className="text-[15px] leading-5 text-app-muted">It may have been rented or removed.</p>
        <button
          type="button"
          // No undo: a home that isn't public can't be saved again.
          onClick={() => set(false)}
          className="mt-1.5 inline-flex min-h-8 items-center rounded text-[15px] font-semibold text-app-ink underline underline-offset-4 outline-none hover:text-black focus-visible:ring-2 focus-visible:ring-app-ink"
        >
          Remove from saved
        </button>
      </div>
    </div>
  );
}
