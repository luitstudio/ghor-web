'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronDown, List, Map as MapIcon, MapPin, SearchX, Share2, SlidersHorizontal, X } from 'lucide-react';
import { useBrowseListings, useMapPins, usePopularLocalities } from '@/features/listings/hooks';
import { PropertyCard, PropertyCardSkeleton } from '@/features/listings/components/PropertyCard';
import { MarketplaceHeader, RENT_NOTE, useScrolled } from '@/features/listings/components/MarketplaceHeader';
import { CONTENT_GUTTER, HomeDiscovery, type DiscoveryTarget } from '@/features/listings/components/HomeDiscovery';
import { SampleDataBanner, isSampleListing } from '@/features/listings/sample';
import type { BrowseFilters, PopularLocality, PropertyType } from '@/features/listings/api';
import { amenityLabel } from '@/features/listings/amenities';
import { rentLabel, type SearchValue } from '@/features/listings/searchOptions';
import { SHARING_LABEL, kindLabel, kindPlural } from '@/features/listings/propertyTypes';
import {
  HOME_STATE,
  NO_CRITERIA,
  browseHref,
  countFilters,
  hasCriteria,
  parseBrowse,
  toApiFilters,
  type BrowseSort as Sort,
  type BrowseState,
} from '@/features/listings/browseState';
import { useInstitutions } from '@/features/institutions/hooks';
import { useProfile } from '@/features/auth/hooks';
import { FiltersDialog } from '@/features/listings/components/FiltersDialog';
import { PAGE_MAX } from '@/components/AppShell';
import { appButton, cx } from '@/components/app/ui';
import { EmptyState, ErrorState, InlineAlert, LoadingButton, LoadingRegion, RefreshIndicator, Skeleton } from '@/components/app/states';

// Leaflet needs `window` — never render it on the server.
const ListingsMap = dynamic(() => import('@/features/listings/components/ListingsMap'), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full rounded-none" />,
});

const SORTS: { label: string; value: Sort }[] = [
  { label: 'Newest first', value: 'newest' },
  { label: 'Rent: low to high', value: 'price_asc' },
  { label: 'Rent: high to low', value: 'price_desc' },
];

// ~5 columns on wide screens, 4 on a standard desktop, 3 on a smaller one, 2 on tablets,
// 1 on phones; generous gaps, and the page itself scrolls (no nested scroll areas).
export const MARKET_GRID =
  'grid grid-cols-1 gap-x-6 gap-y-10 min-[560px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1440px]:grid-cols-5';

// The marketplace (consumer pass 2026-12-22, homepage refinement 2026-12-23).
//  - Home mode (nothing searched or filtered): the discovery homepage — shortcuts and
//    horizontal rows of real listings (HomeDiscovery).
//  - Results mode (any search, filter, category, "view all", ?all=1 or the map): a results
//    bar (count, filters, sort), the photography-first grid and a full-bleed map behind a
//    floating "Show map" / "Show list" toggle.
// Categories live in the header. Search, filters, sort and view live in the URL.
export default function BrowseScreen() {
  const { data: profile } = useProfile();
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const scrolled = useScrolled(4);

  // The query string is the state, so refresh, Back/Forward and shared links all work.
  const params = useSearchParams();
  const state = useMemo(() => parseBrowse(params), [params]);
  const { propertyType, locality, q, sort, view } = state;
  const navigate = (next: BrowseState) => {
    const href = browseHref(next);
    // Each search or filter change is one step for the Back button.
    if (href !== window.location.pathname + window.location.search) window.history.pushState(null, '', href);
    setActivePinId(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  // Filters lead to results, and removing the last one stays there.
  const show = (patch: Partial<BrowseState>) => navigate({ ...state, all: true, ...patch });

  const filters: BrowseFilters = useMemo(() => toApiFilters(state), [state]);
  const isFiltered = hasCriteria(state);
  const activeCount = countFilters(state);
  const mode: 'home' | 'results' = isFiltered || state.all || view === 'map' ? 'results' : 'home';

  // Also runs behind the map: it holds the total, and the list is ready to switch to.
  const feed = useBrowseListings({ ...filters, sort }, mode === 'results');
  const { data: localities } = usePopularLocalities();
  const mapQuery = useMapPins(filters, view === 'map');
  const { data: pins, isLoading: pinsLoading } = mapQuery;
  const listings = feed.data?.pages.flatMap((p) => p.items) ?? [];
  const total = feed.data?.pages[0]?.total;
  const { data: institutions } = useInstitutions('', state.institutionIds.length > 0);

  const searchValue: SearchValue = useMemo(
    () => ({ where: locality ?? q, locality, propertyType, rentMin: state.rentMin, rentMax: state.rentMax }),
    [locality, q, propertyType, state.rentMin, state.rentMax],
  );

  const runSearch = (next: SearchValue) =>
    show({
      locality: next.locality,
      q: next.locality ? '' : next.where,
      propertyType: next.propertyType,
      rentMin: next.rentMin,
      rentMax: next.rentMax,
    });
  const openTarget = (t: DiscoveryTarget) =>
    navigate({ ...HOME_STATE, all: true, locality: t.locality, propertyType: t.propertyType, rentMax: t.rentMax, amenities: t.amenities ?? [], view: t.view ?? 'list' });
  const goHome = () => navigate(HOME_STATE);
  // "All homes" with nothing chosen yet stays on the homepage.
  const pickCategory = (next: PropertyType | undefined) => (propertyType || next) && show({ propertyType: next });
  const clearAll = () => show(NO_CRITERIA);
  const pickLocality = (name: string) => navigate({ ...HOME_STATE, all: true, locality: name, view });

  // Every active filter as a removable token, so what's applied is never a mystery.
  const { pg } = state;
  const without = <T,>(list: T[], v: T) => list.filter((x) => x !== v);
  const tokens: { key: string; label: string; remove: () => void }[] = [
    ...(q ? [{ key: 'q', label: `“${q}”`, remove: () => show({ q: '' }) }] : []),
    ...(locality ? [{ key: 'loc', label: locality, remove: () => show({ locality: undefined }) }] : []),
    ...(propertyType ? [{ key: 'type', label: kindPlural(propertyType), remove: () => show({ propertyType: undefined }) }] : []),
    ...pg.sharing.map((v) => ({ key: `s-${v}`, label: SHARING_LABEL[v], remove: () => show({ pg: { ...pg, sharing: without(pg.sharing, v) } }) })),
    ...(pg.bathroom ? [{ key: 'bath', label: pg.bathroom === 'attached' ? 'Attached bathroom' : 'Shared bathroom', remove: () => show({ pg: { ...pg, bathroom: undefined } }) }] : []),
    ...(pg.meals ? [{ key: 'meals', label: 'Food included', remove: () => show({ pg: { ...pg, meals: false } }) }] : []),
    ...(pg.bedFree ? [{ key: 'beds', label: 'Beds available', remove: () => show({ pg: { ...pg, bedFree: false } }) }] : []),
    ...(state.rentMin != null || state.rentMax != null
      ? [{ key: 'rent', label: `${rentLabel(state.rentMin, state.rentMax)}${propertyType === 'pg' ? ' per person' : ''}`, remove: () => show({ rentMin: undefined, rentMax: undefined }) }]
      : []),
    ...(state.available ? [{ key: 'when', label: availableLabel(state.available), remove: () => show({ available: undefined }) }] : []),
    ...state.amenities.map((a) => ({ key: `a-${a}`, label: amenityLabel(a), remove: () => show({ amenities: without(state.amenities, a) }) })),
    ...state.institutionIds.map((id) => ({
      key: `i-${id}`,
      label: `Near ${institutions?.find((i) => i.id === id)?.name ?? 'a college'}`,
      remove: () => show({ institutionIds: without(state.institutionIds, id) }),
    })),
  ];

  const loading = feed.isLoading;
  // Previous results stay on screen (dimmed) while a new filter's results load.
  const refreshing = feed.isPlaceholderData || (view === 'map' && mapQuery.isPlaceholderData);
  const loadFailed = feed.isError && listings.length === 0;
  const noun = (n: number) => (propertyType ? (n === 1 ? kindLabel(propertyType) : kindPlural(propertyType)) : n === 1 ? 'home' : 'homes');
  const lower = (s: string) => (propertyType === 'pg' ? s : s.toLowerCase());
  const where = locality ? ` in ${locality}` : q ? ` for “${q}”` : ' in Guwahati';
  // The number is always the total that match, never how many have loaded so far.
  const countText = loading
    ? 'Finding homes…'
    : loadFailed || refreshing || total == null
      ? `${propertyType ? kindPlural(propertyType) : 'Homes'}${where}`
      : `${total} ${lower(noun(total))}${where}`;
  // Sorting or filtering by rent puts unlike prices side by side; say so.
  const mixedRent =
    !propertyType &&
    (sort !== 'newest' || state.rentMin != null || state.rentMax != null) &&
    listings.some((l) => l.propertyType === 'pg') &&
    listings.some((l) => l.propertyType !== 'pg');

  return (
    <>
      <MarketplaceHeader
        value={searchValue}
        onSearch={runSearch}
        popular={localities}
        category={propertyType}
        onCategory={pickCategory}
        onHome={goHome}
      />

      {mode === 'home' ? (
        <div className={cx(PAGE_MAX, CONTENT_GUTTER)}>
          <h1 className="sr-only">Rooms, flats and PGs for rent in Guwahati</h1>
          <HomeDiscovery popular={localities} onOpen={openTarget} />
        </div>
      ) : (
      <>
      {/* ---------------------------------------------------------- Results bar */}
      <div
        className={cx(
          'sticky top-[76px] z-30 bg-white transition-shadow duration-200 md:top-20',
          scrolled ? 'shadow-[0_1px_0_#EBEBEB,0_6px_12px_-10px_rgba(0,0,0,0.25)]' : 'shadow-[0_1px_0_#EBEBEB]',
        )}
      >
        <div className={cx(PAGE_MAX, CONTENT_GUTTER, 'flex h-16 items-center gap-2 md:h-[72px]')}>
          <h1 id="results-heading" className="mr-1 min-w-0 truncate text-[15px] font-semibold text-app-ink md:text-base" aria-live="polite">
            {countText}
          </h1>
          <RefreshIndicator active={refreshing} />
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {view === 'list' && (
              <div className="max-sm:hidden">
                <SortSelect sort={sort} onChange={(next) => show({ sort: next })} />
              </div>
            )}
            <button
              type="button"
              onClick={() => setFiltersOpen(true)}
              aria-label={activeCount ? `Filters, ${activeCount} applied` : 'Filters'}
              className={cx(
                'relative inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border bg-white px-4 text-sm font-semibold text-app-ink outline-none transition-[border-color,background-color] hover:border-app-ink focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2 md:h-11',
                activeCount ? 'border-app-ink bg-app-subtle' : 'border-app-border',
              )}
            >
              <SlidersHorizontal size={16} strokeWidth={2} aria-hidden />
              Filters
              {activeCount > 0 && (
                <span aria-hidden className="inline-flex size-5 items-center justify-center rounded-full bg-app-ink text-[11px] font-bold text-white">
                  {activeCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {view === 'map' && tokens.length > 0 && (
        <div className={cx(PAGE_MAX, CONTENT_GUTTER, 'no-scrollbar flex h-12 items-center gap-2 overflow-x-auto [&>*]:shrink-0')}>
          <Tokens tokens={tokens} onClear={clearAll} />
        </div>
      )}
      {view === 'map' ? (
        // ------------------------------------------------------------- Map (full bleed)
        <section aria-labelledby="results-heading" style={{ '--tokens': tokens.length ? '48px' : '0px' } as React.CSSProperties} className="relative h-[calc(100dvh-296px-var(--tokens)-env(safe-area-inset-bottom))] min-h-[360px] md:h-[calc(100dvh-268px-var(--tokens))] md:min-h-[460px]">
          {pinsLoading ? (
            <MapSkeleton />
          ) : mapQuery.isError && !pins ? (
            <div className="flex h-full items-center justify-center bg-app-subtle">
              <ErrorState error={mapQuery.error} onRetry={() => mapQuery.refetch()} retrying={mapQuery.isFetching} title="Couldn’t load the map" exit={null} />
            </div>
          ) : (
            <div className={cx('relative h-full transition-opacity duration-200', refreshing && 'opacity-60')} aria-busy={refreshing || undefined}>
              <ListingsMap pins={pins ?? []} activeId={activePinId} onSelect={setActivePinId} className="h-full" />
              {(pins ?? []).length > 0 && (
                <p className="pointer-events-none absolute left-1/2 top-4 z-[500] max-w-[calc(100%-120px)] -translate-x-1/2 truncate rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-app-ink shadow-[0_2px_8px_rgba(0,0,0,0.16)]">
                  {/* Homes whose area couldn't be placed are only in the list. */}
                  {!refreshing && total != null && pins!.length < total ? `${pins!.length} of ${total} on the map` : `${pins!.length} on the map`}
                  <span className="font-normal text-app-muted"> · areas are approximate</span>
                </p>
              )}
              {!refreshing && (pins ?? []).length === 0 && (
                <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center p-4">
                  <div className="pointer-events-auto rounded-2xl bg-white shadow-pop">
                    <EmptyState
                      compact
                      icon={MapIcon}
                      title={isFiltered ? 'No homes on the map for these filters' : 'No homes on the map yet'}
                      description={isFiltered ? 'Try a wider area or budget, or switch to the list.' : 'Homes appear here once their area is confirmed.'}
                      action={
                        isFiltered ? (
                          <button type="button" onClick={clearAll} className={appButton('dark', 'sm')}>Clear filters</button>
                        ) : (
                          <button type="button" onClick={() => show({ view: 'list' })} className={appButton('outline', 'sm')}>Show list</button>
                        )
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
        // ------------------------------------------------------------- Grid
        <section aria-labelledby="results-heading" className={cx(PAGE_MAX, CONTENT_GUTTER, 'pb-28 pt-5 md:pb-24')}>
          <div className={cx('flex flex-wrap items-center gap-x-2 gap-y-2.5', !tokens.length && 'sm:hidden')}>
            <Tokens tokens={tokens} onClear={clearAll} />
            <div className="ml-auto sm:hidden">
              <SortSelect sort={sort} onChange={(next) => show({ sort: next })} />
            </div>
          </div>

          {listings.some((l) => isSampleListing(l.id)) && <SampleDataBanner className="mt-4" />}
          {mixedRent && <p className="mt-4 text-sm text-app-muted">{RENT_NOTE}</p>}

          {loading ? (
            <LoadingRegion label="Loading homes" className="mt-6">
              <div className={MARKET_GRID}>
                {Array.from({ length: 10 }, (_, i) => (
                  <PropertyCardSkeleton key={i} />
                ))}
              </div>
            </LoadingRegion>
          ) : loadFailed ? (
            <ErrorState error={feed.error} onRetry={() => feed.refetch()} retrying={feed.isFetching} title="We couldn’t load homes" exit={null} className="mt-10" />
          ) : listings.length === 0 ? (
            isFiltered ? (
              <FilteredEmpty title={`No ${lower(noun(2))}${where}${activeCount > (locality ? 1 : 0) + (propertyType ? 1 : 0) ? ' with these filters' : ' right now'}`} hasText={!!q} localities={localities} onPick={pickLocality} onClear={clearAll} />
            ) : (
              <InventoryEmpty isOwner={profile?.role === 'owner'} />
            )
          ) : (
            <>
              <div className={cx(MARKET_GRID, 'mt-6 transition-opacity duration-200', refreshing && 'opacity-60')} aria-busy={refreshing || undefined}>
                {listings.map((l, i) => (
                  <PropertyCard key={l.id} listing={l} priority={i < 5} />
                ))}
              </div>
              {feed.isFetchNextPageError && !feed.isFetchingNextPage && (
                <InlineAlert tone="error" className="mx-auto mt-10 max-w-md">
                  Couldn’t load more homes. Check your connection and try again.
                </InlineAlert>
              )}
              {feed.hasNextPage && (
                <div className="mt-14 flex flex-col items-center gap-4">
                  <p className="text-lg font-semibold text-app-ink">Continue exploring homes</p>
                  {total != null && !refreshing && (
                    <p role="status" className="-mt-3 text-sm text-app-muted">
                      Showing {listings.length} of {total}
                    </p>
                  )}
                  <LoadingButton variant="dark" size="lg" onClick={() => feed.fetchNextPage()} loading={feed.isFetchingNextPage} loadingText="Loading more…" className="!h-12 !px-6">
                    {feed.isFetchNextPageError ? 'Try again' : 'Show more'}
                  </LoadingButton>
                </div>
              )}
            </>
          )}
        </section>
      )}
      </>
      )}

      {/* ---------------------------------------------------------- Floating map / list toggle */}
      {mode === 'results' && !(view === 'list' && (loading || loadFailed || listings.length === 0)) && (
        <button
          type="button"
          onClick={() => {
            show({ view: view === 'map' ? 'list' : 'map' });
          }}
          className="fixed bottom-[calc(88px+env(safe-area-inset-bottom))] left-1/2 z-[35] inline-flex h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-app-ink px-5 text-sm font-semibold text-white shadow-pop outline-none transition-transform hover:scale-[1.04] focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2 motion-reduce:transition-none md:bottom-8"
        >
          {view === 'map' ? (
            <>
              Show list <List size={16} strokeWidth={2.25} aria-hidden />
            </>
          ) : (
            <>
              Show map <MapIcon size={16} strokeWidth={2.25} aria-hidden />
            </>
          )}
        </button>
      )}

      <FiltersDialog
        open={filtersOpen}
        value={state}
        localities={localities}
        onApply={(next) => show({ ...next, all: true })}
        onClose={() => setFiltersOpen(false)}
      />
    </>
  );
}

// ---------------------------------------------------------------------------------------

function availableLabel(v: string) {
  return v === 'now' ? 'Available now' : `Free by ${new Date(`${v}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

function Tokens({ tokens, onClear }: { tokens: { key: string; label: string; remove: () => void }[]; onClear: () => void }) {
  return (
    <>
      {tokens.map((t) => (
        <span key={t.key} className="inline-flex h-8 max-w-full items-center gap-1 rounded-full border border-app-border pl-3 pr-1 text-[13px] text-app-ink">
          <span className="truncate">{t.label}</span>
          <button type="button" onClick={t.remove} aria-label={`Remove ${t.label}`} className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-app-muted outline-none hover:bg-app-subtle hover:text-app-ink focus-visible:ring-2 focus-visible:ring-app-ink">
            <X size={13} strokeWidth={2.5} aria-hidden />
          </button>
        </span>
      ))}
      {tokens.length > 1 && (
        <button type="button" onClick={onClear} className="rounded px-1 text-[13px] font-semibold text-app-ink underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-app-ink">
          Clear all
        </button>
      )}
    </>
  );
}

function SortSelect({ sort, onChange }: { sort: Sort; onChange: (s: Sort) => void }) {
  const current = SORTS.find((s) => s.value === sort)!;
  return (
    <label className="relative inline-flex h-9 cursor-pointer items-center gap-1 rounded-full px-3 text-[13px] text-app-ink transition-colors hover:bg-app-subtle focus-within:ring-2 focus-within:ring-app-ink">
      <span className="text-app-muted">Sort:</span>
      <span className="font-semibold">{current.label}</span>
      <ChevronDown size={14} strokeWidth={2.25} aria-hidden />
      <select
        value={sort}
        onChange={(e) => onChange(e.target.value as Sort)}
        aria-label="Sort homes"
        className="absolute inset-0 cursor-pointer appearance-none opacity-0"
      >
        {SORTS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function MapSkeleton() {
  return (
    <LoadingRegion label="Loading map" className="h-full" delay={100}>
      <div className="relative h-full overflow-hidden bg-[#EEF0F2]">
        <Skeleton className="absolute left-[18%] top-[26%] h-8 w-16 rounded-full bg-white" />
        <Skeleton className="absolute left-[46%] top-[40%] h-8 w-16 rounded-full bg-white" />
        <Skeleton className="absolute left-[30%] top-[62%] h-8 w-16 rounded-full bg-white" />
        <Skeleton className="absolute left-[68%] top-[30%] h-8 w-16 rounded-full bg-white" />
      </div>
    </LoadingRegion>
  );
}

function StateMessage({
  icon: Icon,
  title,
  body,
  children,
}: {
  icon: typeof SearchX;
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <Icon size={32} strokeWidth={1.5} className="text-app-ink" aria-hidden />
      <h2 className="mt-5 text-[22px] font-semibold tracking-[-0.01em] text-app-ink">{title}</h2>
      <p className="mt-2 max-w-md text-[15px] leading-6 text-app-muted">{body}</p>
      {children}
    </div>
  );
}

function FilteredEmpty({ title, hasText, localities, onPick, onClear }: { title: string; hasText: boolean; localities?: PopularLocality[]; onPick: (l: string) => void; onClear: () => void }) {
  return (
    <StateMessage icon={SearchX} title={title} body={hasText ? 'Check the spelling, use fewer words, or start from a locality below.' : 'Remove a filter above, or try a wider budget or a nearby area. New homes are added as owners join.'}>
      <button type="button" onClick={onClear} className={cx(appButton('outline', 'lg'), 'mt-6 !h-12 rounded-xl border-app-ink !px-6 hover:bg-app-subtle')}>
        Remove all filters
      </button>
      {!!localities?.length && (
        <div className="mt-12">
          <p className="text-sm font-semibold text-app-ink">Areas with homes right now</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            {localities.slice(0, 6).map((l) => (
              <button
                key={l.locality}
                type="button"
                onClick={() => onPick(l.locality)}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-app-border px-4 text-sm text-app-ink outline-none transition-colors hover:border-app-ink focus-visible:ring-2 focus-visible:ring-app-ink"
              >
                <MapPin size={14} className="text-app-muted" aria-hidden /> {l.locality} <span className="text-app-muted">· {l.count}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </StateMessage>
  );
}

// Zero live inventory is a real launch state, not an error: say what's happening and give
// a next step.
function InventoryEmpty({ isOwner }: { isOwner: boolean }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = `${window.location.origin}/`;
    const text = 'GHOR — rooms, flats and PGs in Guwahati, directly from owners. No brokerage.';
    try {
      if (navigator.share) await navigator.share({ title: 'GHOR', text, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // share sheet dismissed
    }
  }
  return (
    <StateMessage icon={MapPin} title="The first homes are being checked" body="GHOR is onboarding owners across Guwahati. A person reviews every listing before it appears here.">
      {isOwner ? (
        <Link href="/listing/new" className={cx(appButton('dark', 'lg'), 'mt-6 !h-12 rounded-xl !px-6')}>
          List your property
        </Link>
      ) : (
        <button type="button" onClick={share} className={cx(appButton('outline', 'lg'), 'mt-6 !h-12 rounded-xl !px-6')}>
          <Share2 size={16} aria-hidden /> {copied ? 'Link copied' : 'Tell an owner about GHOR'}
        </button>
      )}
    </StateMessage>
  );
}
