'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useBrowseListings } from '@/features/listings/hooks';
import type { BrowseFilters, PopularLocality, PropertyType } from '@/features/listings/api';
import { DiscoveryCard } from '@/features/listings/components/PropertyCard';
import { MapIllustration, PriceTagIllustration, SofaIllustration } from '@/features/listings/components/illustrations';
import { SampleDataBanner, isSampleListing } from '@/features/listings/sample';
import { Skeleton } from '@/components/app/states';
import { cx } from '@/components/app/ui';

// The discovery homepage (2026-12-23): what `/` shows before anyone searches or filters.
// Three shortcuts, then horizontal rows of real listings by area and budget. Every row is
// its own ordinary browse query (the same filters the results page uses), is hidden when
// it has nothing to show, and is never padded with repeats. "View all" opens the results
// page with exactly that row's filters applied.

/** What a shortcut or "view all" applies to the results page. */
export type DiscoveryTarget = {
  locality?: string;
  propertyType?: PropertyType;
  rentMax?: number;
  amenities?: string[];
  view?: 'list' | 'map';
};

type Row = { id: string; title: string; filters: BrowseFilters; target: DiscoveryTarget; showLocality?: boolean };

const ROWS: Row[] = [
  { id: 'beltola', title: 'Explore homes in Beltola', filters: { locality: 'Beltola' }, target: { locality: 'Beltola' } },
  { id: 'six-mile', title: 'Discover homes in Six Mile', filters: { locality: 'Six Mile' }, target: { locality: 'Six Mile' } },
  {
    id: 'budget-rooms',
    title: 'Rooms within your budget',
    filters: { propertyType: 'room', rentMax: 10000, sort: 'price_asc' },
    target: { propertyType: 'room', rentMax: 10000 },
    showLocality: true,
  },
  // PGs (2026-12-23): rent here is per person, so they're a row of their own rather than
  // mixed into the room budgets.
  { id: 'pg', title: 'Explore PG accommodation in Guwahati', filters: { propertyType: 'pg' }, target: { propertyType: 'pg' } },
  { id: 'ganeshguri-flats', title: 'Flats in Ganeshguri', filters: { locality: 'Ganeshguri', propertyType: 'flat' }, target: { locality: 'Ganeshguri', propertyType: 'flat' } },
  { id: 'chandmari', title: 'Explore Chandmari', filters: { locality: 'Chandmari' }, target: { locality: 'Chandmari' } },
];

/** Content gutter for the homepage and results (wider than the header's, as on the benchmark). */
export const CONTENT_GUTTER = 'px-5 sm:px-6 md:px-10 xl:px-16 min-[1440px]:px-24';

export function HomeDiscovery({ popular, onOpen }: { popular: PopularLocality[] | undefined; onOpen: (t: DiscoveryTarget) => void }) {
  const areas = popular?.length ?? 0;
  const [anySample, setAnySample] = useState(false);
  const noteSample = useCallback(() => setAnySample(true), []);

  return (
    <div className="pb-28 md:pb-24">
      {/* ------------------------------------------------------------ Shortcuts */}
      <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pt-5 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0 md:pt-9 lg:gap-5">
        <Shortcut
          Art={MapIllustration}
          title="Explore Guwahati"
          body={areas ? `Homes across ${areas} ${areas === 1 ? 'area' : 'areas'}, on a map` : 'Homes on a map'}
          action="Open map"
          onClick={() => onOpen({ view: 'map' })}
        />
        <Shortcut
          Art={PriceTagIllustration}
          title="Rooms under ₹10,000"
          body="Private rooms in shared homes"
          action="Show rooms"
          onClick={() => onOpen({ propertyType: 'room', rentMax: 10000 })}
        />
        <Shortcut
          Art={SofaIllustration}
          title="Furnished homes"
          body="Move in with the essentials already there"
          action="Show homes"
          onClick={() => onOpen({ amenities: ['furnished'] })}
        />
      </div>

      {anySample && <SampleDataBanner className="mt-8 md:mt-10" />}

      {/* ------------------------------------------------------------ Rows */}
      <div className="mt-8 space-y-10 md:mt-12 md:space-y-12">
        {ROWS.map((row, i) => (
          <DiscoveryRow key={row.id} row={row} priority={i === 0} onOpen={onOpen} onSample={noteSample} />
        ))}
      </div>
    </div>
  );
}

function Shortcut({
  Art,
  title,
  body,
  action,
  onClick,
}: {
  Art: (p: { className?: string }) => React.JSX.Element;
  title: string;
  body: string;
  action: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-[82%] max-w-[360px] shrink-0 snap-start items-center gap-4 rounded-3xl bg-[#F7F7F7] p-4 text-left outline-none transition-colors hover:bg-[#F2F2F2] focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2 md:w-auto md:max-w-none md:flex-col md:items-start md:gap-3 md:p-5 lg:flex-row lg:items-center lg:gap-5 lg:pr-6"
    >
      <Art className="size-16 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.2,0,0,1)] group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100 md:size-14 lg:size-[76px]" />
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold leading-5 text-app-ink md:text-[17px] md:leading-6">{title}</span>
        <span className="mt-0.5 block text-[13px] leading-[18px] text-app-muted md:text-sm md:leading-5">{body}</span>
        <span className="mt-3 inline-flex h-8 items-center rounded-full bg-white px-3.5 text-[13px] font-semibold text-app-ink shadow-[0_0_0_1px_#EBEBEB] transition-shadow group-hover:shadow-[0_0_0_1px_#DDDDDD,0_1px_3px_rgba(0,0,0,0.08)]">
          {action}
        </span>
      </span>
    </button>
  );
}

// Cards per view: ~2.2 on phones (the next card peeks), then 3 / 4 / 5 / 6 / 7.
const ROW_TRACK =
  'grid grid-flow-col gap-3 [--n:2.2] auto-cols-[calc((100%-12px*(var(--n)-1))/var(--n))] sm:[--n:3] md:gap-4 md:auto-cols-[calc((100%-16px*(var(--n)-1))/var(--n))] md:[--n:4] lg:[--n:5] xl:[--n:6] min-[1440px]:[--n:7]';

function DiscoveryRow({ row, priority, onOpen, onSample }: { row: Row; priority: boolean; onOpen: (t: DiscoveryTarget) => void; onSample: () => void }) {
  const q = useBrowseListings(row.filters);
  const items = q.data?.pages[0]?.items ?? [];
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const headingId = `row-${row.id}`;

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  }, []);

  useEffect(() => {
    measure();
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, items.length]);

  useEffect(() => {
    if (items.some((l) => isSampleListing(l.id))) onSample();
  }, [items, onSample]);

  const page = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: dir * (el.clientWidth + 16), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  // An empty or failed row simply isn't shown; the rest of the page still works.
  if (!q.isLoading && items.length === 0) return null;

  return (
    <section aria-labelledby={headingId}>
      <div className="mb-3 flex items-center justify-between gap-4 md:mb-4">
        <h2 id={headingId} className="min-w-0">
          <button
            type="button"
            onClick={() => onOpen(row.target)}
            aria-label={`${row.title}, view all`}
            className="group inline-flex max-w-full items-center gap-1.5 rounded-lg text-left text-lg font-semibold tracking-[-0.01em] text-app-ink outline-none focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2 md:text-[21px]"
          >
            <span className="truncate">{row.title}</span>
            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full transition-colors group-hover:bg-app-hover">
              <ChevronRight size={18} strokeWidth={2.5} aria-hidden />
            </span>
          </button>
        </h2>
        <div className={cx('hidden shrink-0 items-center gap-2 md:flex', edges.start && edges.end && 'md:invisible')}>
          <RowButton dir="prev" disabled={edges.start} onClick={() => page(-1)} label={`Previous homes: ${row.title}`} />
          <RowButton dir="next" disabled={edges.end} onClick={() => page(1)} label={`More homes: ${row.title}`} />
        </div>
      </div>
      <div
        ref={track}
        onScroll={measure}
        className={cx(ROW_TRACK, 'no-scrollbar -mx-5 snap-x snap-mandatory overflow-x-auto scroll-px-5 px-5 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:scroll-px-0 md:px-0')}
      >
        {q.isLoading
          ? Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="snap-start">
                <Skeleton className="aspect-[20/19] w-full rounded-[20px]" />
                <Skeleton className="mt-3 h-3.5 w-4/5 rounded" />
                <Skeleton className="mt-2 h-3 w-1/2 rounded" />
              </div>
            ))
          : items.map((l, i) => (
              <div key={l.id} className="snap-start">
                <DiscoveryCard listing={l} showLocality={row.showLocality} priority={priority && i < 4} />
              </div>
            ))}
      </div>
    </section>
  );
}

function RowButton({ dir, disabled, onClick, label }: { dir: 'prev' | 'next'; disabled: boolean; onClick: () => void; label: string }) {
  const Icon = dir === 'prev' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="inline-flex size-8 items-center justify-center rounded-full bg-[#F2F2F2] text-app-ink outline-none transition-[background-color,opacity,transform] hover:bg-[#EBEBEB] focus-visible:ring-2 focus-visible:ring-app-ink active:scale-95 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-[#F2F2F2] disabled:active:scale-100"
    >
      <Icon size={16} strokeWidth={2.5} aria-hidden />
    </button>
  );
}
