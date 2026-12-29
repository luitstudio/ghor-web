// Layout-matched skeletons (web UI phase 1.2, 2026-12-22). Each mirrors the container,
// columns and proportions of the page it stands in for, so the shell never moves and the
// content doesn't jump when it arrives. Used both by the route-level loading.tsx files
// (shown during navigation while the page's code loads) and by the pages themselves while
// their first request is in flight. All shapes are aria-hidden inside a LoadingRegion,
// which announces one "Loading …" message and delays the fade-in to avoid flashes.

import { LoadingRegion, Skeleton } from './states';

// Local class joiner: this module renders on the server (route loading.tsx files), so it
// can't call helpers exported from 'use client' modules such as ./ui's cx.
const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');


// ---------------------------------------------------------------- Property card / grid

export function PropertyCardSkeleton() {
  return (
    <div>
      <Skeleton className="aspect-[20/19] rounded-2xl" />
      <div className="space-y-2 pt-3">
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-4 w-1/3" />
      </div>
    </div>
  );
}

// Mirrors MARKET_GRID in features/listings/components/BrowseScreen.tsx.
export const PROPERTY_GRID =
  'grid grid-cols-1 gap-x-6 gap-y-10 min-[560px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1440px]:grid-cols-5';
const GUTTER = 'px-5 sm:px-6 md:px-10 xl:px-20';

/** The saved page's grid; the page itself keeps its heading while this shows. */
export function SavedGridSkeleton() {
  return (
    <LoadingRegion label="Loading saved properties">
      <div className={PROPERTY_GRID}>
        {Array.from({ length: 5 }, (_, i) => (
          <PropertyCardSkeleton key={i} />
        ))}
      </div>
    </LoadingRegion>
  );
}

/** The marketplace during navigation: header with the search pill, the toolbar and the grid. */
export function BrowsePageSkeleton() {
  return (
    <LoadingRegion label="Loading homes">
      <div className="hidden h-[168px] border-b border-app-border-soft md:block">
        <div className={cx(GUTTER, 'flex h-20 items-center justify-between')}>
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-11 w-44 rounded-full" />
        </div>
        <div className={cx(GUTTER, 'flex justify-center')}>
          <Skeleton className="h-[66px] w-full max-w-[860px] rounded-full" />
        </div>
      </div>
      <div className="px-5 pb-2 pt-3 md:hidden">
        <Skeleton className="h-14 rounded-full" />
      </div>
      <div className={cx(GUTTER, 'flex h-[68px] items-center gap-8 border-b border-app-border-soft md:h-20')}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col items-center gap-2">
            <Skeleton className="size-6 rounded-md" />
            <Skeleton className="h-3 w-12" />
          </div>
        ))}
        <Skeleton className="ml-auto size-10 rounded-full md:h-12 md:w-24 md:rounded-xl" />
      </div>
      <div className={cx(GUTTER, 'pt-6')}>
        <Skeleton className="h-5 w-48" />
        <div className={cx(PROPERTY_GRID, 'mt-6')}>
          {Array.from({ length: 10 }, (_, i) => (
            <PropertyCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}

// ---------------------------------------------------------------- Listing detail

export function ListingDetailSkeleton() {
  return (
    <LoadingRegion label="Loading listing" className="mx-auto max-w-[1180px] px-5 sm:px-6 sm:pt-6 md:px-10">
      <Skeleton className="hidden h-8 w-80 sm:block" />
      <Skeleton className="-mx-5 aspect-[4/3] rounded-none sm:mx-0 sm:mt-6 sm:aspect-auto sm:h-[min(62vh,480px)] sm:rounded-xl" />
      <div className="mt-8 grid grid-cols-1 gap-x-20 gap-y-10 lg:grid-cols-[minmax(0,1fr)_372px]">
        <div className="space-y-4">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="mt-6 h-28 rounded-2xl" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </LoadingRegion>
  );
}

// ---------------------------------------------------------------- Owner profile

export function OwnerProfileSkeleton() {
  return (
    <LoadingRegion label="Loading owner profile" className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6 lg:px-8">
      <Skeleton className="h-10 w-20 rounded-full" />
      <div className="mt-4 grid grid-cols-1 gap-10 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-14">
        <div className="rounded-2xl bg-white p-7 ring-1 ring-inset ring-navy/[0.08]">
          <div className="flex items-center gap-4 lg:flex-col lg:items-start">
            <Skeleton className="size-16 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-8 w-44" />
              <Skeleton className="h-4 w-36" />
            </div>
          </div>
          <Skeleton className="mt-6 h-20 rounded-xl" />
          <div className="mt-5 space-y-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
        <div>
          <Skeleton className="h-9 w-64" />
          <Skeleton className="mt-2 h-5 w-32" />
          <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i}>
                <Skeleton className="aspect-[4/3] rounded-2xl" />
                <Skeleton className="mt-3 h-5 w-4/5" />
                <Skeleton className="mt-2 h-4 w-1/2" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}

// ---------------------------------------------------------------- My listings

export function MyListingsCardsSkeleton() {
  return (
    <>
      <div className="mt-10 flex gap-5 border-b border-navy/[0.08] pb-3">
        {['w-10', 'w-14', 'w-[72px]'].map((w) => (
          <Skeleton key={w} className={cx('h-6 rounded-full', w)} />
        ))}
      </div>
      <div className="mt-6 space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="grid overflow-hidden rounded-2xl bg-white ring-1 ring-inset ring-navy/[0.08] sm:grid-cols-[280px_minmax(0,1fr)]">
            <Skeleton className="aspect-[16/10] rounded-none sm:aspect-auto sm:min-h-[210px]" />
            <div className="space-y-3 p-5 sm:p-6">
              <div className="flex justify-between gap-4">
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-6 w-20" />
              </div>
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-2/3" />
              <div className="flex gap-2 pt-4">
                <Skeleton className="h-8 w-28 rounded-full" />
                <Skeleton className="h-8 w-16 rounded-full" />
                <Skeleton className="h-8 w-20 rounded-full" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function PageHeaderSkeleton({ kicker = false }: { kicker?: boolean }) {
  return (
    <div className="space-y-2">
      {kicker && <Skeleton className="h-4 w-24" />}
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-5 w-72 max-w-full" />
    </div>
  );
}

export function MyListingsPageSkeleton() {
  return (
    <LoadingRegion label="Loading your listings" className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12 lg:px-8">
      <PageHeaderSkeleton kicker />
      <MyListingsCardsSkeleton />
    </LoadingRegion>
  );
}

// ---------------------------------------------------------------- Create / edit listing

export function ListingFormSkeleton({ wizard = false }: { wizard?: boolean }) {
  if (wizard) {
    return (
      <LoadingRegion label="Loading listing form" className="mx-auto max-w-7xl px-4 pb-36 pt-5 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <Skeleton className="h-10 w-20 rounded-full" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="mt-6 grid grid-cols-1 gap-10 lg:mt-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-14">
          <div className="hidden space-y-5 lg:block">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-8 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-5">
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-5 w-80 max-w-full" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-12 rounded-xl" />
            <Skeleton className="h-12 rounded-xl" />
          </div>
        </div>
      </LoadingRegion>
    );
  }
  return (
    <LoadingRegion label="Loading listing" className="mx-auto max-w-3xl px-4 pb-36 pt-6 sm:px-6">
      <Skeleton className="h-10 w-36 rounded-full" />
      <Skeleton className="mt-4 h-10 w-64" />
      <Skeleton className="mt-3 h-6 w-1/2" />
      <Skeleton className="mt-6 h-72 rounded-2xl" />
      <Skeleton className="mt-6 h-56 rounded-2xl" />
    </LoadingRegion>
  );
}

// ---------------------------------------------------------------- Profile

/** One settings section (features/account), inside its layout. */
export function ProfileSkeleton() {
  return (
    <LoadingRegion label="Loading your account">
      <Skeleton className="h-8 w-56" />
      <div className="mt-6 divide-y divide-app-border-soft">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2.5 py-6">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-60" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

// ---------------------------------------------------------------- Chats

export function ConversationListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <LoadingRegion label="Loading conversations">
      <ul>
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="flex items-center gap-4 px-4 py-4">
            <Skeleton className="size-14 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="flex justify-between gap-3">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-8" />
              </div>
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-3.5 w-2/3" />
            </div>
          </li>
        ))}
      </ul>
    </LoadingRegion>
  );
}

export function ChatsPageSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 sm:pt-12 lg:px-8">
      <PageHeaderSkeleton />
      <div className="mt-8 grid grid-cols-1 overflow-hidden rounded-2xl bg-white ring-1 ring-inset ring-navy/[0.08] lg:h-[calc(100dvh-15rem-81px)] lg:min-h-[520px] lg:grid-cols-[380px_minmax(0,1fr)]">
        <div className="lg:border-r lg:border-navy/[0.08]">
          <ConversationListSkeleton />
        </div>
        <div className="hidden bg-cream lg:block" />
      </div>
    </div>
  );
}

/** Message bubbles only — for the thread body while messages load. */
export function MessagesSkeleton() {
  return (
    <LoadingRegion label="Loading messages" className="space-y-3">
      <Skeleton className="h-10 w-2/3 rounded-2xl" />
      <Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
      <Skeleton className="h-16 w-3/5 rounded-2xl" />
      <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl" />
    </LoadingRegion>
  );
}

/** Whole chat thread during navigation: same frame and heights as the thread page. */
export function ChatThreadSkeleton() {
  return (
    <div className="mx-auto max-w-7xl lg:px-8 lg:pb-6 lg:pt-6">
      <div className="grid h-[calc(100dvh-65px)] grid-cols-1 overflow-hidden bg-white md:h-[calc(100dvh-81px)] lg:h-[calc(100dvh-81px-3rem)] lg:grid-cols-[360px_minmax(0,1fr)] lg:rounded-2xl lg:ring-1 lg:ring-inset lg:ring-navy/[0.08]">
        <div className="hidden border-r border-navy/[0.08] lg:block">
          <div className="px-5 pb-3 pt-5">
            <Skeleton className="h-8 w-24" />
          </div>
          <ConversationListSkeleton rows={6} />
        </div>
        <div className="flex min-h-0 flex-col">
          <div className="flex items-center gap-3 border-b border-navy/[0.08] px-3 py-3 sm:px-5">
            <Skeleton className="size-11 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
          <div className="flex items-center gap-3 border-b border-navy/[0.08] px-4 py-3 sm:px-5">
            <Skeleton className="h-12 w-16 rounded-lg" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <div className="flex min-h-0 flex-1 flex-col justify-end bg-[#FCFAF6] px-4 py-5 sm:px-6">
            <div className="mx-auto w-full max-w-3xl">
              <MessagesSkeleton />
            </div>
          </div>
          <div className="border-t border-navy/[0.08] px-3 pb-3 pt-2.5 sm:px-5">
            <Skeleton className="mx-auto h-14 max-w-3xl rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Notifications

export function NotificationRowsSkeleton() {
  return (
    <LoadingRegion label="Loading notifications" className="mt-8">
      <Skeleton className="mb-3 h-6 w-20" />
      <div className="divide-y divide-navy/[0.06] overflow-hidden rounded-2xl bg-white ring-1 ring-inset ring-navy/[0.08]">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-start gap-4 p-4 sm:p-5">
            <Skeleton className="size-11 rounded-xl" />
            <div className="flex-1 space-y-2">
              <div className="flex justify-between">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-12" />
              </div>
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-20" />
            </div>
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

export function NotificationsPageSkeleton() {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
      <PageHeaderSkeleton />
      <NotificationRowsSkeleton />
    </div>
  );
}
