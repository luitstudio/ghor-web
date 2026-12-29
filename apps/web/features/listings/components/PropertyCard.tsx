'use client';

import { useRef, useState, type MouseEvent, type TouchEvent } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Images, Star } from 'lucide-react';
import type { Listing } from '../api';
import { availability } from '../format';
import { formatRent } from '@/components/ui';
import { cx } from '@/components/app/ui';
import { SafeImage } from '@/components/app/states';
import { SampleChip, isSampleListing } from '../sample';
import { kindLabel, pgSummary, rentUnit } from '../propertyTypes';
import { SaveButton } from '@/features/saved/components/SaveButton';

// Marketplace card, consumer pass (2026-12-22). Photography first: a near-square photo
// with a carousel of the listing's real photos (arrows on hover/focus, swipe on touch,
// quiet dots), then four short lines —
//   Flat in Beltola                         ★ 4.8   (only with real reviews)
//   Furnished 2 BHK near Beltola Tiniali    (the owner's title)
//   Available from 5 Jan · Furnished        (only what the listing really says)
//   ₹15,500 / month                         (a PG: "PG in Jalukbari", sharing · food, "/ person / month")
// No border, no white box and no invented badges. A heart on the photo saves the home. Sample listings keep their "Sample" label on the photo.
//
// The card is one real link to /listing/[id]; the heart and carousel buttons sit beside the link
// (not inside it), so they never navigate.

/** Kept for callers that still import it; the browse preview panel is retired. */
export const PREVIEW_MEDIA = '(min-width: 1024px)';
const MAX_DOTS = 5;
const PHOTO = 'aspect-[20/19]';

export function PropertyCard({
  listing,
  priority = false,
  onHover,
  sizes = '(min-width: 1640px) 20vw, (min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw',
  className,
}: {
  listing: Listing;
  priority?: boolean;
  onHover?: (id: string | null) => void;
  sizes?: string;
  className?: string;
}) {
  const photos = listing.images;
  const count = photos.length;
  const [index, setIndex] = useState(0);
  // Photos after the first load only once someone starts browsing them.
  const [touched, setTouched] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  const go = (d: number) => {
    setTouched(true);
    setIndex((i) => Math.min(count - 1, Math.max(0, i + d)));
  };
  const step = (d: number) => (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    go(d);
  };

  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0]!;
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start || count < 2) return;
    const t = e.changedTouches[0]!;
    const dx = t.clientX - start.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(t.clientY - start.y)) {
      swiped.current = true;
      go(dx < 0 ? 1 : -1);
    }
  };

  const avail = availability(listing.availableFrom);
  // A PG leads with what PG renters compare first (sharing, meals); everything else with
  // move-in and furnishing. Only facts the owner stated.
  const pg = pgSummary(listing);
  const details = pg.length
    ? pg
    : ([avail ? avail.replace(/^From /, 'Available from ') : null, listing.amenities?.furnished ? 'Furnished' : null].filter(Boolean) as string[]);
  const kind = kindLabel(listing.propertyType);
  const rated = listing.avgRating != null && listing.reviewCount > 0;

  // Dots: a sliding window of at most five.
  const dotStart = Math.min(Math.max(0, index - 2), Math.max(0, count - MAX_DOTS));
  const dots = Array.from({ length: Math.min(count, MAX_DOTS) }, (_, i) => dotStart + i);

  return (
    <div
      className={cx('group/card relative min-w-0', className)}
      onMouseEnter={onHover ? () => onHover(listing.id) : undefined}
      onMouseLeave={onHover ? () => onHover(null) : undefined}
    >
      <Link
        href={`/listing/${listing.id}`}
        data-listing-card
        data-listing-id={listing.id}
        onClick={(e) => {
          // A swipe through the photos is not a tap on the card.
          if (swiped.current) {
            e.preventDefault();
            swiped.current = false;
          }
        }}
        className="block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-4"
      >
        <div className={cx('relative overflow-hidden rounded-2xl bg-app-subtle [transform:translateZ(0)]', PHOTO)} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          {count ? (
            <div
              className="flex h-full transition-transform duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none"
              style={{ transform: `translateX(-${index * 100}%)` }}
            >
              {photos.map((p, i) => (
                <div key={p.id} className="relative h-full w-full shrink-0">
                  {(i === 0 || (touched && Math.abs(i - index) <= 1)) && (
                    <SafeImage
                      src={p.cloudinaryUrl}
                      // The card's text is its accessible name; a repeated title would be noise.
                      alt=""
                      fill
                      priority={priority && i === 0}
                      sizes={sizes}
                      className="object-cover"
                    />
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-1.5 text-sm text-app-muted">
              <Images size={20} aria-hidden /> No photos yet
            </div>
          )}
          {isSampleListing(listing.id) && <SampleChip variant="photo" className="absolute left-3 top-3" />}
          {count > 1 && (
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-3 flex items-center justify-center gap-[5px]">
              {dots.map((d) => {
                const edge = (d === dotStart && dotStart > 0) || (d === dotStart + MAX_DOTS - 1 && d < count - 1);
                return (
                  <span
                    key={d}
                    className={cx(
                      'rounded-full bg-white shadow-[0_0_2px_rgba(0,0,0,0.35)] transition-opacity duration-200',
                      edge ? 'size-1' : 'size-1.5',
                      d === index ? 'opacity-100' : 'opacity-60',
                    )}
                  />
                );
              })}
            </div>
          )}
        </div>

        <div className="pt-3">
          <div className="flex items-start justify-between gap-3">
            <h2 className="min-w-0 truncate text-[15px] font-semibold leading-5 text-app-ink">
              {kind} in {listing.locality}
            </h2>
            {rated && (
              <span className="inline-flex shrink-0 items-center gap-1 text-[15px] leading-5 text-app-ink">
                <Star size={12} className="fill-app-ink" strokeWidth={0} aria-hidden />
                {listing.avgRating!.toFixed(1)}
                <span className="sr-only"> average from {listing.reviewCount} reviews</span>
              </span>
            )}
          </div>
          <p className="truncate text-[15px] leading-5 text-app-muted">{listing.title}</p>
          {/* Always rendered, so cards in a row keep one height. */}
          <p className="truncate text-[15px] leading-5 text-app-muted">{details.join(' · ') || '\u00a0'}</p>
          <p className="mt-1.5 text-[15px] leading-5 text-app-ink">
            <span className="font-semibold">{formatRent(listing.rent)}</span> {rentUnit(listing.propertyType)}
          </p>
        </div>
      </Link>

      {count > 1 && (
        <div className={cx('pointer-events-none absolute inset-x-0 top-0 max-md:hidden', PHOTO)}>
          <CarouselButton side="left" hidden={index === 0} onClick={step(-1)} />
          <CarouselButton side="right" hidden={index === count - 1} onClick={step(1)} />
          <span className="sr-only" aria-live="polite">
            {touched ? `Photo ${index + 1} of ${count}` : ''}
          </span>
        </div>
      )}
      <SaveButton listingId={listing.id} ownerId={listing.ownerId} title={listing.title} className="absolute right-0.5 top-0.5" />
    </div>
  );
}

function CarouselButton({ side, hidden, onClick }: { side: 'left' | 'right'; hidden: boolean; onClick: (e: MouseEvent) => void }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      tabIndex={hidden ? -1 : 0}
      aria-hidden={hidden || undefined}
      aria-label={side === 'left' ? 'Previous photo' : 'Next photo'}
      onClick={onClick}
      className={cx(
        'absolute top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-app-ink shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_2px_4px_rgba(0,0,0,0.18)] outline-none transition-[opacity,transform] duration-200 motion-reduce:transition-none',
        'hover:scale-[1.04] hover:bg-white focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-app-ink',
        side === 'left' ? 'left-3' : 'right-3',
        hidden ? 'pointer-events-none opacity-0' : 'pointer-events-auto opacity-0 group-hover/card:opacity-100',
      )}
    >
      <Icon size={16} strokeWidth={2.5} aria-hidden />
    </button>
  );
}

/**
 * The compact discovery card for the homepage rows (2026-12-23): one near-square photo with
 * a 20px radius and two short lines — the owner's title and "₹15,500 / month" (plus the
 * area only where a row mixes areas). No carousel, so rows of six or seven stay calm.
 */
export function DiscoveryCard({ listing, showLocality = false, priority = false }: { listing: Listing; showLocality?: boolean; priority?: boolean }) {
  const photo = listing.images[0];
  return (
    <div className="group/card relative min-w-0">
      <Link
        href={`/listing/${listing.id}`}
        data-listing-card
        data-listing-id={listing.id}
        className="block rounded-[20px] outline-none focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-4"
      >
        <div className="relative aspect-[20/19] overflow-hidden rounded-[20px] bg-app-subtle [transform:translateZ(0)]">
          {photo ? (
            <SafeImage
              src={photo.cloudinaryUrl}
              alt=""
              fill
              priority={priority}
              sizes="(min-width: 1640px) 15vw, (min-width: 1280px) 17vw, (min-width: 1024px) 21vw, (min-width: 768px) 28vw, 46vw"
              className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.2,0,0,1)] group-hover/card:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover/card:scale-100"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-app-muted">
              <Images size={20} aria-hidden />
              <span className="sr-only">No photos yet</span>
            </div>
          )}
          {isSampleListing(listing.id) && <SampleChip variant="photo" className="absolute left-2.5 top-2.5 !gap-1 !px-2.5 !py-1 !text-xs" />}
        </div>
        <div className="px-0.5 pt-2.5">
          {listing.propertyType === 'pg' ? (
            // PG: "PG in Jalukbari" / "Double sharing · Food included" / "₹5,500 / person / month".
            <>
              <h3 className="truncate text-[14px] font-semibold leading-[18px] text-app-ink">PG in {listing.locality}</h3>
              <p className="mt-0.5 truncate text-[13px] leading-[18px] text-app-muted">{pgSummary(listing).join(' · ') || listing.title}</p>
              <p className="truncate text-[13px] leading-[18px] text-app-ink">
                <span className="font-semibold">{formatRent(listing.rent)}</span> {rentUnit('pg')}
              </p>
            </>
          ) : (
            <>
              <h3 className="truncate text-[14px] font-semibold leading-[18px] text-app-ink">{listing.title}</h3>
              <p className="mt-0.5 truncate text-[13px] leading-[18px] text-app-muted">
                {formatRent(listing.rent)} / month{showLocality ? ` · ${listing.locality}` : ''}
              </p>
            </>
          )}
        </div>
      </Link>
      <SaveButton listingId={listing.id} ownerId={listing.ownerId} title={listing.title} className="absolute right-0 top-0" />
    </div>
  );
}

// One definition, shared with the route loading boundaries (components/app/skeletons.tsx).
export { PropertyCardSkeleton } from '@/components/app/skeletons';
