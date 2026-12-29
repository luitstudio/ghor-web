// Read-only sample mode for the protected design-review deployment on Vercel, which has no
// apps/api or database behind it. The /api/gateway route calls this instead of apps/api only
// when SAMPLE_PREVIEW is exactly "true" AND API_URL is unset, so it can never stand in for a
// real backend. It serves the fictional listings from apps/api/prisma/dev-sample and mirrors
// the guest behaviour of apps/api's public reads (listings.service.ts, owners.service.ts).
// Nothing can be created or changed; account routes answer 401, as they do for any guest.
import { LOCALITY_CENTRES, SAMPLE_LISTINGS, SAMPLE_NOTICE, SAMPLE_OWNERS } from '../../api/prisma/dev-sample/listings';
import manifest from '../../api/prisma/dev-sample/photos.json';
import type { Listing, MapPin, PopularLocality } from '@/features/listings/api';
import type { OwnerProfile } from '@/features/owners/api';
import { SAMPLE_ID_PREFIX } from '@/features/listings/sampleId';

export function samplePreviewEnabled() {
  return process.env.SAMPLE_PREVIEW === 'true' && !process.env.API_URL;
}

// Same ids as prisma/dev-sample/seed.ts, so the existing "Sample" labels and credits apply.
const pad = (n: number) => String(n).padStart(12, '0');
const ownerId = (n: number) => `${SAMPLE_ID_PREFIX}8001-${pad(n)}`;
const listingId = (n: number) => `${SAMPLE_ID_PREFIX}8000-${pad(n)}`;

// Fixed, so every server instance returns the same order and dates.
const BASE_TIME = Date.parse('2026-12-23T12:00:00Z');
const HOUR = 3_600_000;

// Newest first, like the feed's default order (the seed staggers createdAt the same way).
const LISTINGS: Listing[] = [...SAMPLE_LISTINGS]
  .sort((a, b) => a.n - b.n)
  .map((l) => {
    const owner = SAMPLE_OWNERS.find((o) => o.n === l.owner)!;
    const [latitude, longitude] = LOCALITY_CENTRES[l.locality];
    const createdAt = new Date(BASE_TIME - l.n * 17 * HOUR).toISOString();
    return {
      id: listingId(l.n),
      ownerId: ownerId(l.owner),
      title: l.title,
      description: `${SAMPLE_NOTICE}\n\n${l.details}`,
      propertyType: l.propertyType,
      rent: l.rent,
      deposit: l.deposit,
      locality: l.locality,
      city: 'Guwahati',
      state: 'Assam',
      availableFrom: `${l.availableFrom}T00:00:00.000Z`,
      amenities: Object.fromEntries(l.amenities.map((a) => [a, true])),
      pgSharing: l.pg?.sharing ?? null,
      pgFoodIncluded: l.pg?.food ?? null,
      pgBathroom: l.pg?.bathroom ?? null,
      pgBedsAvailable: l.pg?.beds ?? null,
      status: 'approved',
      propertyVerified: false,
      latitude,
      longitude,
      avgRating: null,
      reviewCount: 0,
      createdAt,
      updatedAt: createdAt,
      approvalSource: null,
      postReviewStatus: null,
      images: manifest.photos
        .filter((p) => p.listing === l.n)
        .sort((a, b) => a.position - b.position)
        .map((p) => ({ id: `${listingId(l.n)}-${p.position}`, cloudinaryUrl: p.file, position: p.position })),
      institutions: [],
      owner: {
        id: ownerId(l.owner),
        fullName: owner.fullName,
        phoneVerified: false,
        lastActiveAt: null,
        idVerificationStatus: 'none',
      },
    };
  });

const has = (text: string | null, part: string) => (text ?? '').toLowerCase().includes(part.toLowerCase());

function filterListings(query: URLSearchParams): Listing[] {
  const text = (key: string) => query.get(key)?.trim() ?? '';
  const city = query.get('city') ?? 'Guwahati';
  const q = text('q');
  const locality = text('locality');
  const type = text('propertyType');
  const min = text('rentMin');
  const max = text('rentMax');
  const amenities = text('amenities').split(',').map((k) => k.trim()).filter(Boolean);
  const institutions = text('institutionIds').split(',').map((k) => k.trim()).filter(Boolean);
  return LISTINGS.filter(
    (l) =>
      l.city === city &&
      (!type || l.propertyType === type) &&
      (!q || has(l.title, q) || has(l.locality, q) || has(l.description, q)) &&
      (!locality || has(l.locality, locality)) &&
      (!min || l.rent >= Number(min)) &&
      (!max || l.rent <= Number(max)) &&
      amenities.every((k) => l.amenities[k] === true) &&
      (!institutions.length || l.institutions.some((t) => institutions.includes(t.institution.id))),
  );
}

function browse(query: URLSearchParams) {
  const rows = filterListings(query);
  const sort = query.get('sort');
  // Array.sort is stable and ids ascend with n, so equal rents fall back to id order.
  if (sort === 'price_asc') rows.sort((a, b) => a.rent - b.rent);
  if (sort === 'price_desc') rows.sort((a, b) => b.rent - a.rent);
  const limit = Math.min(Math.max(Math.trunc(Number(query.get('limit'))) || 20, 1), 50);
  const cursor = query.get('cursor');
  const at = cursor ? rows.findIndex((l) => l.id === cursor) : -1;
  if (cursor && at < 0) return { items: [], nextCursor: null };
  const items = rows.slice(at + 1, at + 1 + limit);
  // Like the API, the total comes with the first page only.
  return { items, nextCursor: at + 1 + limit < rows.length ? items[items.length - 1].id : null, ...(cursor ? {} : { total: rows.length }) };
}

// Same approximate, per-listing pin offset as listings.service.ts, so pins don't stack.
function mapPin(l: Listing): MapPin {
  let h = 2166136261;
  for (let i = 0; i < l.id.length; i++) h = Math.imul(h ^ l.id.charCodeAt(i), 16777619);
  const angle = (((h >>> 0) % 10000) / 10000) * 2 * Math.PI;
  const radius = 0.0005 + (((Math.imul(h, 2654435761) >>> 0) % 10000) / 10000) * 0.0009;
  const lat = l.latitude!;
  return {
    id: l.id,
    ownerId: l.ownerId,
    title: l.title,
    rent: l.rent,
    propertyType: l.propertyType,
    locality: l.locality,
    latitude: lat + radius * Math.sin(angle),
    longitude: l.longitude! + (radius * Math.cos(angle)) / Math.cos((lat * Math.PI) / 180),
    avgRating: l.avgRating,
    reviewCount: l.reviewCount,
    imageUrl: l.images[0]?.cloudinaryUrl ?? null,
  };
}

function popularLocalities(city: string): PopularLocality[] {
  const areas = new Map<string, PopularLocality>();
  for (const l of LISTINGS.filter((x) => x.city === city)) {
    const area = areas.get(l.locality) ?? { locality: l.locality, count: 0, minRent: l.rent };
    areas.set(l.locality, { ...area, count: area.count + 1, minRent: Math.min(area.minRent, l.rent) });
  }
  return [...areas.values()].sort((a, b) => b.count - a.count || a.locality.localeCompare(b.locality)).slice(0, 8);
}

function similar(base: Listing): Listing[] {
  const min = Math.floor(base.rent * 0.75);
  const max = Math.ceil(base.rent * 1.25);
  const score = (l: Listing) => (has(l.locality, base.locality) ? 3 : 0) + (l.rent >= min && l.rent <= max ? 1 : 0);
  return LISTINGS.filter((l) => l.id !== base.id && score(l) > 0)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 6);
}

function ownerProfile(id: string): OwnerProfile | null {
  const owner = SAMPLE_OWNERS.find((o) => ownerId(o.n) === id);
  if (!owner) return null;
  return {
    id,
    fullName: owner.fullName,
    createdAt: new Date(BASE_TIME).toISOString(),
    phoneVerified: false,
    lastActiveAt: null,
    idVerificationStatus: 'none',
    avgRating: null,
    reviewCount: 0,
    responseRate: null,
    responseTimeMinutes: null,
    listings: LISTINGS.filter((l) => l.ownerId === id),
  };
}

const json = (body: unknown, status = 200) => Response.json(body, { status });
const notFound = (what: string) => json({ message: `${what} not found` }, 404);

export function samplePreviewResponse(method: string, path: string[], query: URLSearchParams): Response {
  if (method !== 'GET') return json({ message: 'This design preview is read-only', code: 'PREVIEW_READ_ONLY' }, 503);
  const [root, id, sub] = path;

  if (root === 'institutions' && path.length === 1) return json([]);
  if (root === 'owners' && path.length === 2) {
    const owner = ownerProfile(id);
    return owner ? json(owner) : notFound('Owner');
  }
  if (root === 'listings' && path.length <= 3) {
    if (!id) return json(browse(query));
    if (path.length === 2 && id === 'map') return json(filterListings(query).map(mapPin));
    if (path.length === 2 && id === 'localities') return json(popularLocalities(query.get('city') || 'Guwahati'));
    if (id !== 'mine' && id !== 'geocode-preview' && sub !== 'insights') {
      const listing = LISTINGS.find((l) => l.id === id);
      if (!listing) return notFound('Listing');
      if (!sub) return json(listing);
      if (sub === 'similar') return json(similar(listing));
      if (sub === 'reviews') return json({ items: [], nextCursor: null, viewer: { canReview: false, hasReviewed: false } });
      return notFound('Route');
    }
  }
  // Everything else needs an account, which this preview doesn't have.
  return json({ message: 'Unauthorized' }, 401);
}
