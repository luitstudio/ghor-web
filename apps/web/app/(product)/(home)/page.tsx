import type { Metadata } from 'next';
import { Suspense } from 'react';
import BrowseScreen from '@/features/listings/components/BrowseScreen';

// The homepage IS the marketplace (2026-12-22 product decision): ghor.co.in opens straight
// into property discovery — no marketing splash, no sign-in. /browse permanently redirects
// here with its query string intact (next.config.ts), so old search links and bookmarks keep
// working and only one marketplace URL is indexable. Search, filters, sort, view and the
// selected property all live in the query string, which the canonical URL drops.
export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default function HomePage() {
  // BrowseScreen reads the query string while rendering, which needs a boundary.
  return (
    <Suspense>
      <BrowseScreen />
    </Suspense>
  );
}
