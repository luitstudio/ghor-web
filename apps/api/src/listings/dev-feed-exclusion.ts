import { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

// Development-only: keep specific listings out of the public discovery surfaces (browse feed,
// map, popular areas, similar homes) during local design review, without touching their
// records. Configured by DEV_FEED_HIDE_LISTING_IDS (comma-separated UUIDs) in the local env
// file, never in the repository. Completely inert unless NODE_ENV is exactly 'development',
// so it can never hide anything in staging or production.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let cached: string[] | null = null;

export function devHiddenListingIds(): string[] {
  if (cached) return cached;
  const ids =
    process.env.NODE_ENV === 'development'
      ? (process.env.DEV_FEED_HIDE_LISTING_IDS ?? '')
          .split(',')
          .map((s) => s.trim())
          .filter((s) => UUID.test(s))
      : [];
  if (ids.length) {
    new Logger('DevFeedExclusion').warn(
      `Development only: ${ids.length} listing(s) hidden from discovery feeds`,
    );
  }
  cached = ids;
  return ids;
}

/** A `NOT` clause to merge into a public discovery query, or nothing. */
export function devFeedExclusion(): Pick<Prisma.ListingWhereInput, 'NOT'> {
  const ids = devHiddenListingIds();
  return ids.length ? { NOT: { id: { in: ids } } } : {};
}
