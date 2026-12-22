'use client';

import { useSimilarListings } from '../hooks';
import { PropertyCard } from './PropertyCard';

// A row of homes at the bottom of listing detail (root CLAUDE.md §2), in the same card as
// the marketplace. Renders nothing at all when there are no matches.
export function SimilarListings({ listingId }: { listingId: string }) {
  const { data: listings } = useSimilarListings(listingId);
  if (!listings?.length) return null;

  return (
    <section className="border-t border-app-border-soft pt-10">
      <h2 className="text-[22px] font-semibold tracking-[-0.01em] text-app-ink">Similar homes nearby</h2>
      <p className="mt-1 text-[15px] text-app-muted">Same area, similar rent or near the same college.</p>
      <div className="no-scrollbar -mx-5 mt-6 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-5 px-5 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:-mx-10 md:scroll-px-10 md:px-10">
        {listings.map((listing) => (
          <PropertyCard
            key={listing.id}
            listing={listing}
            sizes="(min-width: 768px) 260px, 72vw"
            className="w-[72vw] max-w-[280px] shrink-0 snap-start sm:w-[260px]"
          />
        ))}
      </div>
    </section>
  );
}
