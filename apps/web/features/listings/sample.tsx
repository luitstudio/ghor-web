'use client';

// Local design-review dataset (apps/api/prisma/dev-sample). Sample listings and owners
// use fixed ids under this prefix; the seed refuses to run anywhere but a local
// development database, so these never exist in production. Wherever a sample listing
// appears, it is labelled as fictional, its photos are labelled illustrative, and the
// photo credits are shown (Wikimedia Commons CC BY-SA photos require them).
import { useQuery } from '@tanstack/react-query';
import { FlaskConical } from 'lucide-react';
import { cx } from '@/components/app/ui';

import { isSampleListing } from './sampleId';

export { isSampleListing, SAMPLE_ID_PREFIX } from './sampleId';

type Credit = { author: string; authorUrl: string; source: string; license: string; licenseUrl: string; pageUrl: string };

function useSampleCredits(enabled: boolean) {
  return useQuery({
    queryKey: ['dev-sample-credits'],
    enabled,
    staleTime: Infinity,
    retry: false,
    queryFn: async (): Promise<Record<string, Credit[]>> => {
      const res = await fetch('/dev-sample/credits.json');
      if (!res.ok) return {};
      return res.json();
    },
  });
}

/** Small "Sample" pill for cards and previews. `photo`: the white label laid over a card photo. */
export function SampleChip({ className, variant = 'tag' }: { className?: string; variant?: 'tag' | 'photo' }) {
  return (
    <span
      className={cx(
        variant === 'photo'
          ? 'inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold leading-none text-app-ink shadow-[0_1px_4px_rgba(0,0,0,0.18)]'
          : 'inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-900',
        className,
      )}
    >
      <FlaskConical size={variant === 'photo' ? 13 : 11} className={variant === 'photo' ? 'text-amber-600' : undefined} aria-hidden /> Sample
      <span className="sr-only"> listing — fictional, for design review</span>
    </span>
  );
}

/** Development-data banner for list views that contain sample listings. */
export function SampleDataBanner({ className }: { className?: string }) {
  return (
    <p
      role="note"
      className={cx(
        'flex items-start gap-2 rounded-xl bg-app-subtle px-4 py-3 text-[13px] leading-5 text-app-ink',
        className,
      )}
    >
      <FlaskConical size={15} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
      <span>
        <strong className="font-semibold">Development data.</strong> Listings marked “Sample” are fictional properties
        for design review, shown with illustrative stock photos.
      </span>
    </p>
  );
}

/** Notice for a sample listing's detail view, with the photo credits. */
export function SampleListingNotice({ listingId, className }: { listingId: string; className?: string }) {
  const { data } = useSampleCredits(isSampleListing(listingId));
  const credits = data?.[listingId] ?? [];
  const unique = credits.filter((c, i) => credits.findIndex((d) => d.pageUrl === c.pageUrl) === i);
  return (
    <div
      role="note"
      className={cx('rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950', className)}
    >
      <p className="flex items-center gap-2 font-semibold">
        <FlaskConical size={16} aria-hidden /> Sample listing — not a real property
      </p>
      <p className="mt-1">
        This home, its owner and its details are fictional, created to review GHOR’s design. The photos are
        illustrative stock images, not this property.
      </p>
      {unique.length > 0 && (
        <p className="mt-2 text-xs leading-5 text-amber-900/90">
          Photos:{' '}
          {unique.map((c, i) => (
            <span key={c.pageUrl}>
              {i > 0 && ' · '}
              <a href={c.pageUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                {c.author}
              </a>{' '}
              ({c.source}
              {c.license !== 'Unsplash License' && (
                <>
                  ,{' '}
                  <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                    {c.license}
                  </a>
                </>
              )}
              )
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
