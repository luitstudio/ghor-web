'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ChevronDown, List, Map as MapIcon, MapPin, SearchX, Share2, SlidersHorizontal, X } from 'lucide-react';
import { useBrowseListings, useMapPins, usePopularLocalities } from '@/features/listings/hooks';
import { PropertyCard, PropertyCardSkeleton } from '@/features/listings/components/PropertyCard';
import { MarketplaceHeader, useScrolled } from '@/features/listings/components/MarketplaceHeader';
import { CONTENT_GUTTER, HomeDiscovery, type DiscoveryTarget } from '@/features/listings/components/HomeDiscovery';
import { SampleDataBanner, isSampleListing } from '@/features/listings/sample';
import type { BrowseFilters, PopularLocality, PropertyType } from '@/features/listings/api';
import { amenityLabel } from '@/features/listings/amenities';
import { rentLabel, type SearchValue } from '@/features/listings/searchOptions';
import { kindPlural } from '@/features/listings/propertyTypes';
import { useProfile } from '@/features/auth/hooks';
import { EMPTY_FILTERS, FiltersDialog, countActiveFilters, type ExtraFilters, type FiltersValue } from '@/features/listings/components/FiltersDialog';
import { PAGE_MAX } from '@/components/AppShell';
import { appButton, cx } from '@/components/app/ui';
import { EmptyState, ErrorState, InlineAlert, LoadingButton, LoadingRegion, RefreshIndicator, Skeleton } from '@/components/app/states';

// Leaflet needs `window` — never render it on the server.
const ListingsMap = dynamic(() => import('@/features/listings/components/ListingsMap'), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full rounded-none" />,
});

type Sort = NonNullable<BrowseFilters['sort']>;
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
  const [propertyType, setPropertyType] = useState<PropertyType | undefined>(undefined);
  const [q, setQ] = useState('');
  const [locality, setLocality] = useState<string | undefined>(undefined);
  const [sort, setSort] = useState<Sort>('newest');
  const [view, setView] = useState<'list' | 'map'>('list');
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [extra, setExtra] = useState<ExtraFilters>(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const scrolled = useScrolled(4);

  // Read the URL once, so refresh, back/forward and shared links keep the search
  // (e.g. /?locality=Beltola, or an old /browse link redirected here).
  const [urlReady, setUrlReady] = useState(false);
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const num = (k: string) => {
      const n = Number(sp.get(k));
      return Number.isFinite(n) && n > 0 ? n : undefined;
    };
    const t = sp.get('type');
    if (t === 'room' || t === 'flat' || t === 'pg') setPropertyType(t);
    if (sp.get('q')) setQ(sp.get('q')!);
    if (sp.get('locality')) setLocality(sp.get('locality')!);
    const s = sp.get('sort');
    if (s === 'price_asc' || s === 'price_desc') setSort(s);
    if (sp.get('view') === 'map') setView('map');
    if (sp.get('all') === '1') setShowAll(true);
    const amen = sp.get('amenities');
    if (amen || num('rentMin') || num('rentMax')) {
      setExtra({ ...EMPTY_FILTERS, rentMin: num('rentMin'), rentMax: num('rentMax'), amenities: amen ? amen.split(',').filter(Boolean) : [] });
    }
    setUrlReady(true);
  }, []);

  const filters: BrowseFilters = useMemo(
    () => ({
      propertyType,
      q: q || undefined,
      locality,
      rentMin: extra.rentMin,
      rentMax: extra.rentMax,
      amenities: extra.amenities.length ? extra.amenities.join(',') : undefined,
      institutionIds: extra.institutionIds.length ? extra.institutionIds.join(',') : undefined,
    }),
    [propertyType, q, locality, extra],
  );
  const activeCount = countActiveFilters(extra);
  const isFilteredNow = !!propertyType || !!q || !!locality || activeCount > 0;

  useEffect(() => {
    if (!urlReady) return;
    const sp = new URLSearchParams();
    if (q) sp.set('q', q);
    if (locality) sp.set('locality', locality);
    if (propertyType) sp.set('type', propertyType);
    if (sort !== 'newest') sp.set('sort', sort);
    if (view === 'map') sp.set('view', 'map');
    if (showAll && !isFilteredNow) sp.set('all', '1');
    if (extra.rentMin != null) sp.set('rentMin', String(extra.rentMin));
    if (extra.rentMax != null) sp.set('rentMax', String(extra.rentMax));
    if (extra.amenities.length) sp.set('amenities', extra.amenities.join(','));
    const next = sp.toString() ? `?${sp}` : window.location.pathname;
    if (next !== window.location.search && !(next === window.location.pathname && !window.location.search)) {
      window.history.replaceState(window.history.state, '', next);
    }
  }, [urlReady, q, locality, propertyType, sort, view, extra, showAll, isFilteredNow]);

  const isFiltered = isFilteredNow;
  const mode: 'home' | 'results' = isFiltered || showAll || view === 'map' ? 'results' : 'home';

  // Queries wait for the URL to be read, so a shared/refreshed filtered link doesn't first
  // fetch the unfiltered feed it is about to discard.
  const feed = useBrowseListings({ ...filters, sort }, urlReady && mode === 'results');
  const { data: localities } = usePopularLocalities();
  const mapQuery = useMapPins(filters, urlReady && view === 'map');
  const { data: pins, isLoading: pinsLoading } = mapQuery;
  const listings = feed.data?.pages.flatMap((p) => p.items) ?? [];

  const searchValue: SearchValue = useMemo(
    () => ({ where: locality ?? q, locality, propertyType, rentMin: extra.rentMin, rentMax: extra.rentMax }),
    [locality, q, propertyType, extra.rentMin, extra.rentMax],
  );

  const toTop = () => window.scrollTo({ top: 0, behavior: 'auto' });

  const runSearch = useCallback((next: SearchValue) => {
    setLocality(next.locality);
    setQ(next.locality ? '' : next.where.trim());
    setPropertyType(next.propertyType);
    setExtra((e) => ({ ...e, rentMin: next.rentMin, rentMax: next.rentMax }));
    // An empty search still means "show me homes": open the full results.
    setShowAll(true);
    setActivePinId(null);
    toTop();
  }, []);

  const openTarget = useCallback((t: DiscoveryTarget) => {
    setQ('');
    setLocality(t.locality);
    setPropertyType(t.propertyType);
    setExtra({ ...EMPTY_FILTERS, rentMax: t.rentMax, amenities: t.amenities ?? [] });
    setSort('newest');
    setView(t.view ?? 'list');
    setShowAll(true);
    setActivePinId(null);
    toTop();
  }, []);

  const goHome = useCallback(() => {
    setQ('');
    setLocality(undefined);
    setPropertyType(undefined);
    setExtra(EMPTY_FILTERS);
    setSort('newest');
    setView('list');
    setShowAll(false);
    setActivePinId(null);
    toTop();
  }, []);

  const pickCategory = (next: PropertyType | undefined) => {
    setPropertyType(next);
    // "All homes" from a category returns to the full results, not the homepage.
    if (propertyType || next) setShowAll(true);
    setActivePinId(null);
    toTop();
  };

  const applyFilters = (next: FiltersValue) => {
    setPropertyType(next.propertyType);
    if (next.locality !== locality) {
      setLocality(next.locality);
      setQ('');
    }
    setExtra(next.extra);
    setShowAll(true);
    setActivePinId(null);
    toTop();
  };

  const toggleAmenity = (key: string) =>
    setExtra((e) => ({ ...e, amenities: e.amenities.includes(key) ? e.amenities.filter((a) => a !== key) : [...e.amenities, key] }));
  const clearAll = () => {
    setPropertyType(undefined);
    setQ('');
    setLocality(undefined);
    setExtra(EMPTY_FILTERS);
  };
  const pickLocality = (name: string) => {
    setQ('');
    setLocality(name);
    toTop();
  };

  // Every active filter as a removable token, so what's applied is never a mystery.
  const tokens: { key: string; label: string; remove: () => void }[] = [
    ...(q ? [{ key: 'q', label: `“${q}”`, remove: () => setQ('') }] : []),
    ...(locality ? [{ key: 'loc', label: locality, remove: () => setLocality(undefined) }] : []),
    ...(propertyType ? [{ key: 'type', label: kindPlural(propertyType), remove: () => setPropertyType(undefined) }] : []),
    ...(extra.rentMin != null || extra.rentMax != null
      ? [{ key: 'rent', label: rentLabel(extra.rentMin, extra.rentMax), remove: () => setExtra((e) => ({ ...e, rentMin: undefined, rentMax: undefined })) }]
      : []),
    ...extra.amenities.map((a) => ({ key: `a-${a}`, label: amenityLabel(a), remove: () => toggleAmenity(a) })),
    ...(extra.institutionIds.length
      ? [{ key: 'inst', label: `Near ${extra.institutionIds.length} place${extra.institutionIds.length === 1 ? '' : 's'}`, remove: () => setExtra((e) => ({ ...e, institutionIds: [] })) }]
      : []),
  ];

  const loading = !urlReady || feed.isLoading || (mode === 'results' && feed.fetchStatus === 'idle' && !feed.data);
  // Previous results stay on screen (dimmed) while a new filter's results load.
  const refreshing = feed.isPlaceholderData || (view === 'map' && mapQuery.isPlaceholderData);
  const loadFailed = feed.isError && listings.length === 0;
  const where = locality ? ` in ${locality}` : ' in Guwahati';
  const countText = view === 'map' && pins
    ? `${pins.length} ${pins.length === 1 ? 'home' : 'homes'}${where}`
    : loading
    ? 'Finding homes…'
    : loadFailed
      ? `Homes${where}`
      : `${listings.length}${feed.hasNextPage ? '+' : ''} ${listings.length === 1 ? 'home' : 'homes'}${where}`;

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

      {!urlReady ? (
        <div className={cx(PAGE_MAX, CONTENT_GUTTER, 'min-h-[60vh]')} />
      ) : mode === 'home' ? (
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
                <SortSelect sort={sort} onChange={setSort} />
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

      {view === 'map' ? (
        // ------------------------------------------------------------- Map (full bleed)
        <section aria-labelledby="results-heading" className="relative h-[calc(100dvh-296px-env(safe-area-inset-bottom))] min-h-[360px] md:h-[calc(100dvh-268px)] md:min-h-[460px]">
          {loading || pinsLoading ? (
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
                  {pins!.length} {pins!.length === 1 ? 'home' : 'homes'}{where}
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
                          <button type="button" onClick={() => setView('list')} className={appButton('outline', 'sm')}>Show list</button>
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
            {tokens.map((t) => (
              <span key={t.key} className="inline-flex h-8 items-center gap-1 rounded-full border border-app-border pl-3 pr-1 text-[13px] text-app-ink">
                {t.label}
                <button type="button" onClick={t.remove} aria-label={`Remove ${t.label}`} className="inline-flex size-6 items-center justify-center rounded-full text-app-muted outline-none hover:bg-app-subtle hover:text-app-ink focus-visible:ring-2 focus-visible:ring-app-ink">
                  <X size={13} strokeWidth={2.5} aria-hidden />
                </button>
              </span>
            ))}
            {tokens.length > 1 && (
              <button type="button" onClick={clearAll} className="rounded px-1 text-[13px] font-semibold text-app-ink underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-app-ink">
                Clear all
              </button>
            )}
            <div className="ml-auto sm:hidden">
              <SortSelect sort={sort} onChange={setSort} />
            </div>
          </div>

          {listings.some((l) => isSampleListing(l.id)) && <SampleDataBanner className="mt-4" />}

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
              <FilteredEmpty localities={localities} onPick={pickLocality} onClear={clearAll} />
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
            setActivePinId(null);
            setView(view === 'map' ? 'list' : 'map');
            setShowAll(true);
            toTop();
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
        value={{ propertyType, locality, extra }}
        localities={localities}
        onApply={applyFilters}
        onClose={() => setFiltersOpen(false)}
      />
    </>
  );
}

// ---------------------------------------------------------------------------------------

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

function FilteredEmpty({ localities, onPick, onClear }: { localities?: PopularLocality[]; onPick: (l: string) => void; onClear: () => void }) {
  return (
    <StateMessage icon={SearchX} title="No exact matches" body="Try changing or removing some of your filters, a wider budget or a nearby area. New homes are added as owners join.">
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
