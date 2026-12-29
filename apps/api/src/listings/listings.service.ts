import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type ListingStatus, type PgSharing } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GeocodingService } from '../geocoding/geocoding.service';
import { Clock } from '../common/clock';
import { AuditService, type AuditActor, type AuditContext } from '../audit/audit.service';
import { AppSettingsService } from '../app-config/app-settings.service';
import { hasPermission, type Principal } from '../auth/principal';
import { isOwnerTransitionAllowed, submissionFields } from '../moderation/listing-state';
import { snapshotListing } from '../moderation/moderation.service';
import { EventsService } from '../events/events.service';
import { CreateListingDto } from './dto/create-listing.dto';
import { UpdateListingDto } from './dto/update-listing.dto';
import { BrowseListingsDto } from './dto/browse-listings.dto';
import {
  OWNER_LISTING_SELECT,
  PUBLIC_LISTING_SELECT,
  RENTER_LISTING_SELECT,
  presentListing,
} from './listing-shapes';
import { devFeedExclusion } from './dev-feed-exclusion';
import { knownLocality, localitySpellings, parseSearch } from './search-terms';

// Response shapes live in listing-shapes.ts (public / renter / owner / admin). Marketplace
// responses never use a bare `include`: that would return every moderation column.
export { ADMIN_LISTING_INCLUDE } from './listing-shapes';

const MAP_PIN_LIMIT = 500;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// A word in any of the places a renter would expect search to look. One- and two-letter
// words must start a word ("AC" is not in "each").
function matchWord(word: string): Prisma.ListingWhereInput[] {
  const tests: Prisma.StringFilter[] =
    word.length > 2
      ? [{ contains: word, mode: 'insensitive' }]
      : [
          { startsWith: word, mode: 'insensitive' },
          { contains: ` ${word}`, mode: 'insensitive' },
        ];
  return tests.flatMap((t) => [
    { title: t },
    { locality: t },
    { description: t },
    { institutions: { some: { institution: { name: t } } } },
  ]);
}

const inLocality = (name: string): Prisma.ListingWhereInput[] =>
  localitySpellings(name).map((s) => ({ locality: { contains: s, mode: 'insensitive' } }));

// Deterministic ~±150m offset per listing. Every listing in one locality geocodes to the
// same suburb centroid, so without this their pins would stack exactly on top of each
// other; it also keeps map positions honestly approximate (the privacy policy promises
// "approximate map coordinates"). Derived from the id, so a pin never jumps between loads.
function jitter(id: string, lat: number, lng: number) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const a = ((h >>> 0) % 10000) / 10000; // [0, 1)
  const b = ((Math.imul(h, 2654435761) >>> 0) % 10000) / 10000;
  const angle = a * 2 * Math.PI;
  const radiusDeg = 0.0005 + b * 0.0009; // ~55m–155m
  return {
    lat: lat + radiusDeg * Math.sin(angle),
    lng: lng + (radiusDeg * Math.cos(angle)) / Math.cos((lat * Math.PI) / 180),
  };
}

@Injectable()
export class ListingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly geocoding: GeocodingService,
    private readonly events: EventsService,
    private readonly clock: Clock,
    private readonly audit: AuditService,
    private readonly settings: AppSettingsService,
  ) {}

  // ---------------------------------------------------------------------------
  // Create (always starts as `draft` — root CLAUDE.md §6: "force to pending" only
  // fires on the owner's explicit publish action, never on insert.)
  // ---------------------------------------------------------------------------

  async create(ownerId: string, dto: CreateListingDto) {
    if (dto.institutionIds?.length) {
      await this.assertInstitutionsExist(dto.institutionIds);
    }

    const created = await this.prisma.listing.create({
      data: {
        ownerId,
        title: dto.title,
        description: dto.description,
        propertyType: dto.propertyType,
        rent: dto.rent,
        deposit: dto.deposit,
        locality: dto.locality,
        city: dto.city ?? 'Guwahati',
        availableFrom: dto.availableFrom ? new Date(dto.availableFrom) : undefined,
        amenities: (dto.amenities ?? {}) as Prisma.InputJsonValue,
        ...pgDetails(dto, dto.propertyType),
        status: 'draft',
        images: dto.images?.length
          ? {
              create: dto.images.map((img) => ({
                cloudinaryUrl: img.cloudinaryUrl,
                position: img.position,
              })),
            }
          : undefined,
        institutions: dto.institutionIds?.length
          ? { create: dto.institutionIds.map((institutionId) => ({ institutionId })) }
          : undefined,
      },
      select: OWNER_LISTING_SELECT,
    });
    this.geocodeInBackground(created.id, created.locality, created.city, created.state);
    this.events.record(ownerId, 'listing_created', { listingId: created.id });
    return presentListing(created);
  }

  // ---------------------------------------------------------------------------
  // Read
  // ---------------------------------------------------------------------------

  async findMine(ownerId: string) {
    const rows = await this.prisma.listing.findMany({
      // Archived (owner-deleted) listings are not shown to their owner any more.
      where: { ownerId, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
      select: { ...OWNER_LISTING_SELECT, pausedAt: true },
    });
    const notes = await this.ownerNotes(rows);
    return rows.map(({ pausedAt: _pausedAt, ...row }) => ({ ...presentListing(row), ...notes(row.id) }));
  }

  // What GHOR has already told the owner about their listing (the same facts notifyOwner()
  // sends): that it is paused, and the message a reviewer wrote *for the owner* when it was
  // turned down. Never the pause or hold reason, reason codes, internal note or reviewer.
  private async ownerNotes(rows: { id: string; status: ListingStatus; pausedAt: Date | null }[]) {
    const rejected = rows.filter((r) => r.status === 'rejected').map((r) => r.id);
    const decisions = rejected.length
      ? await this.prisma.moderationDecision.findMany({
          where: {
            listingId: { in: rejected },
            decision: { in: ['reject', 'request_changes', 'post_review_reject'] },
          },
          orderBy: { createdAt: 'desc' },
          distinct: ['listingId'],
          select: { listingId: true, ownerMessage: true, createdAt: true },
        })
      : [];
    return (id: string) => {
      const d = decisions.find((x) => x.listingId === id);
      return {
        paused: rows.some((r) => r.id === id && r.status === 'approved' && r.pausedAt !== null),
        feedback: d ? { message: d.ownerMessage?.trim() || null, at: d.createdAt } : null,
      };
    };
  }

  // `staff` = the caller may review listings (an active admin_users row with
  // listings.review) — read-only visibility of non-public listings, nothing more.
  // `userId` is null for a guest (public marketplace): approved listings only, and the
  // owner's phone is withheld — the Call action requires sign-in.
  async findOne(userId: string | null, staff: boolean, id: string) {
    // Visibility inputs (pausedAt/deletedAt) are selected for the check below and never
    // returned.
    const row = await this.prisma.listing.findUnique({
      where: { id },
      select: { ...RENTER_LISTING_SELECT, pausedAt: true, deletedAt: true },
    });
    // 404, not 403, for a listing that exists but isn't visible — doesn't confirm
    // existence of someone else's draft/pending/rejected listing to a random caller.
    if (!row) throw new NotFoundException('Listing not found');
    const { pausedAt, deletedAt, ...listing } = row;

    const isOwner = userId !== null && listing.ownerId === userId;
    // Archived listings: staff only (trust & safety evidence); gone for everyone else.
    const canView = deletedAt
      ? staff
      : (listing.status === 'approved' && !pausedAt) || isOwner || staff;
    if (!canView) throw new NotFoundException('Listing not found');

    if (isOwner) {
      // The owner's own detail uses the owner shape (no phone round-trip to themselves).
      const { owner, ...rest } = listing;
      const { phone: _phone, ...ownerCard } = owner;
      const notes = await this.ownerNotes([{ id, status: rest.status, pausedAt }]);
      return { ...presentListing({ ...rest, owner: ownerCard }), ...notes(id) };
    }
    // Fire-and-forget — trust signal ("X people viewed this today", root CLAUDE.md §2).
    // An owner viewing their own listing doesn't count as a view.
    this.events.record(userId, 'listing_view', { listingId: id });
    if (userId === null) {
      const { phone: _phone, ...publicOwner } = listing.owner;
      return presentListing({ ...listing, owner: publicOwner });
    }
    return presentListing(listing);
  }

  // ---------------------------------------------------------------------------
  // Browse feed — cursor-paginated, approved-only, root CLAUDE.md §14.3/§14.4.
  // ---------------------------------------------------------------------------

  async findApproved(query: BrowseListingsDto) {
    const limit = query.limit ?? 20;
    const where = this.buildBrowseWhere(query);

    const orderBy: Prisma.ListingOrderByWithRelationInput[] =
      query.sort === 'price_asc'
        ? [{ rent: 'asc' }, { id: 'asc' }]
        : query.sort === 'price_desc'
          ? [{ rent: 'desc' }, { id: 'asc' }]
          : [{ createdAt: 'desc' }, { id: 'desc' }];

    const [rows, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        orderBy,
        take: limit + 1,
        ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
        select: PUBLIC_LISTING_SELECT,
      }),
      // How many homes match in all. First page only: later pages belong to the same search.
      query.cursor ? undefined : this.prisma.listing.count({ where }),
    ]);

    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map(presentListing);
    return {
      items,
      nextCursor: hasMore ? items[items.length - 1]!.id : null,
      ...(total !== undefined ? { total } : {}),
    };
  }

  // Shared by the list feed and the map so both views always show the same filtered set.
  private buildBrowseWhere(query: BrowseListingsDto): Prisma.ListingWhereInput {
    const where: Prisma.ListingWhereInput = {
      status: 'approved',
      // Paused (admin moderation) and archived (owner-deleted) listings are hidden from
      // every public surface.
      pausedAt: null,
      deletedAt: null,
      city: query.city ?? 'Guwahati',
      ...devFeedExclusion(),
    };
    const and: Prisma.ListingWhereInput[] = [];
    if (query.propertyType) where.propertyType = query.propertyType;
    if (query.q) {
      const terms = parseSearch(query.q);
      // A type chosen as a filter wins over one named in the text.
      if (terms.types.length && !query.propertyType) where.propertyType = { in: terms.types };
      // A named locality means "homes there", so a passing mention in another home's
      // description ("easy buses to Jalukbari") doesn't count.
      if (terms.localities.length) {
        and.push({
          OR: terms.localities.flatMap((name) => [
            ...inLocality(name),
            ...localitySpellings(name).map((s) => ({
              title: { contains: s, mode: 'insensitive' as const },
            })),
          ]),
        });
      }
      for (const { any, amenity } of terms.words) {
        and.push({
          OR: [
            ...any.flatMap(matchWord),
            ...(amenity ? [{ amenities: { path: [amenity], equals: true } }] : []),
          ],
        });
      }
    }
    const locality = query.locality?.trim();
    if (locality) and.push({ OR: inLocality(locality) });
    if (query.availableBy) where.availableFrom = { lte: new Date(query.availableBy) };
    if (query.pgSharing || query.pgFood || query.pgBathroom || query.pgBeds) {
      and.push({
        propertyType: 'pg',
        ...(query.pgSharing
          ? { pgSharing: { in: query.pgSharing.split(',') as PgSharing[] } }
          : {}),
        ...(query.pgFood ? { pgFoodIncluded: true } : {}),
        ...(query.pgBathroom ? { pgBathroom: query.pgBathroom } : {}),
        ...(query.pgBeds ? { pgBedsAvailable: { gt: 0 } } : {}),
      });
    }
    if (query.rentMin !== undefined || query.rentMax !== undefined) {
      where.rent = {
        ...(query.rentMin !== undefined ? { gte: query.rentMin } : {}),
        ...(query.rentMax !== undefined ? { lte: query.rentMax } : {}),
      };
    }
    if (query.amenities) {
      const keys = query.amenities.split(',').map((k) => k.trim()).filter(Boolean);
      and.push(...keys.map((key) => ({ amenities: { path: [key], equals: true } })));
    }
    if (query.institutionIds) {
      const ids = query.institutionIds.split(',').map((id) => id.trim()).filter((id) => UUID.test(id));
      if (ids.length) {
        where.institutions = { some: { institutionId: { in: ids } } };
      }
    }
    if (and.length) where.AND = and;
    return where;
  }

  // ---------------------------------------------------------------------------
  // Popular areas — real counts of live listings per locality (case/whitespace-folded),
  // with the lowest rent in each. Powers the browse page's area chips; returns [] until
  // there are listings, so the UI never shows invented areas.
  // ---------------------------------------------------------------------------

  // Same lookup create/update runs (listings are Guwahati-only at launch, root CLAUDE.md
  // §2), so the owner's preview matches what renters will see. Never throws.
  async geocodePreview(locality: string) {
    if (locality.length < 2) return null;
    return this.geocoding.geocode(locality, 'Guwahati', 'Assam');
  }

  async popularLocalities(city = 'Guwahati', limit = 8) {
    const rows = await this.prisma.listing.findMany({
      where: { status: 'approved', pausedAt: null, deletedAt: null, city, ...devFeedExclusion() },
      select: { locality: true, rent: true },
      take: 2000,
    });
    const byArea = new Map<string, { locality: string; count: number; minRent: number }>();
    for (const r of rows) {
      // One entry per area, however owners spelled it.
      const name = knownLocality(r.locality) ?? r.locality.trim();
      const key = name.toLowerCase();
      const cur = byArea.get(key);
      if (cur) {
        cur.count++;
        cur.minRent = Math.min(cur.minRent, r.rent);
      } else {
        byArea.set(key, { locality: name, count: 1, minRent: r.rent });
      }
    }
    return [...byArea.values()].sort((a, b) => b.count - a.count || a.locality.localeCompare(b.locality)).slice(0, limit);
  }

  // ---------------------------------------------------------------------------
  // Map view — root CLAUDE.md §2 "Map view". Same filters as the feed, no pagination
  // (a map shows the whole filtered set at once), capped, and slim: just what a rent pin
  // and its preview card need. Listings without coordinates (geocoding failed or hasn't
  // run yet) are simply absent from the map — they still appear in list view.
  // ---------------------------------------------------------------------------

  async findMapPins(query: BrowseListingsDto) {
    const rows = await this.prisma.listing.findMany({
      where: {
        ...this.buildBrowseWhere(query),
        latitude: { not: null },
        longitude: { not: null },
      },
      orderBy: { createdAt: 'desc' },
      take: MAP_PIN_LIMIT,
      select: {
        id: true,
        ownerId: true,
        title: true,
        rent: true,
        propertyType: true,
        locality: true,
        latitude: true,
        longitude: true,
        avgRating: true,
        reviewCount: true,
        images: { orderBy: { position: 'asc' }, take: 1, select: { cloudinaryUrl: true } },
      },
    });

    return rows.map(({ images, latitude, longitude, ...rest }) => {
      const { lat, lng } = jitter(rest.id, latitude!, longitude!);
      return { ...rest, latitude: lat, longitude: lng, imageUrl: images[0]?.cloudinaryUrl ?? null };
    });
  }

  // ---------------------------------------------------------------------------
  // Geocoding — coordinates are derived server-side from locality/city/state, never
  // client-settable (root CLAUDE.md §6).
  // ---------------------------------------------------------------------------

  private geocodeInBackground(id: string, locality: string, city: string, state: string) {
    // Fire-and-forget: geocoding is rate-limited to 1 req/s and must never slow down or
    // fail a listing save. A miss writes null, which also clears stale coordinates when
    // an owner changes the locality to something that can't be resolved.
    this.geocoding
      .geocode(locality, city, state)
      .then((coords) =>
        this.prisma.listing.update({
          where: { id },
          data: { latitude: coords?.latitude ?? null, longitude: coords?.longitude ?? null },
        }),
      )
      .catch(() => {});
  }

  // Admin one-off for listings created before geocoding existed (or while it was down).
  // Queues up to `limit` un-geocoded, non-draft listings; the 1 req/s queue means this
  // finishes in the background roughly `limit` seconds later.
  async backfillGeocoding(actor: AuditActor, reason: string, ctx: AuditContext, limit = 100) {
    await this.audit.record(this.prisma, {
      category: 'admin_action',
      action: 'system.geocode_backfill',
      actor,
      reason,
      metadata: { limit },
      ctx,
    });
    const pending = await this.prisma.listing.findMany({
      where: { latitude: null, deletedAt: null, status: { in: ['approved', 'pending', 'rented'] } },
      select: { id: true, locality: true, city: true, state: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    pending.forEach((l) => this.geocodeInBackground(l.id, l.locality, l.city, l.state));
    return { queued: pending.length };
  }

  // ---------------------------------------------------------------------------
  // Similar listings — root CLAUDE.md §2 "Additional Airbnb-level polish". Query-only:
  // approved listings in the same city that share the locality, an institution tag, or
  // a ±25% rent band, ranked locality (3) > institution (2) > price band (1), newest
  // first within a score. Candidate set capped so this stays one cheap query.
  // ---------------------------------------------------------------------------

  async findSimilar(userId: string | null, staff: boolean, id: string, limit = 6) {
    // Same visibility rule as findOne() — reuses it for the 404 behaviour, but without
    // logging a listing_view event (this isn't the user viewing the listing).
    const base = await this.prisma.listing.findUnique({
      where: { id },
      include: { institutions: { select: { institutionId: true } } },
    });
    const canView =
      base &&
      (base.deletedAt
        ? staff
        : (base.status === 'approved' && !base.pausedAt) || base.ownerId === userId || staff);
    if (!canView) throw new NotFoundException('Listing not found');

    const baseLocality = base.locality.trim().toLowerCase();
    const institutionIds = base.institutions.map((i) => i.institutionId);
    const rentBand = { gte: Math.floor(base.rent * 0.75), lte: Math.ceil(base.rent * 1.25) };

    const candidates = await this.prisma.listing.findMany({
      where: {
        status: 'approved',
        pausedAt: null,
        deletedAt: null,
        city: base.city,
        id: { not: base.id },
        ...devFeedExclusion(),
        OR: [
          // `contains`, not `equals`: tolerates legacy untrimmed rows and "Jalukbari" vs
          // "Jalukbari Road"-style variants of the same area.
          { locality: { contains: baseLocality, mode: 'insensitive' } },
          ...(institutionIds.length
            ? [{ institutions: { some: { institutionId: { in: institutionIds } } } }]
            : []),
          { rent: rentBand },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
      select: PUBLIC_LISTING_SELECT,
    });

    const score = (l: (typeof candidates)[number]) =>
      (l.locality.toLowerCase().includes(baseLocality) ? 3 : 0) +
      (l.institutions.some((t) => institutionIds.includes(t.institution.id)) ? 2 : 0) +
      (l.rent >= rentBand.gte && l.rent <= rentBand.lte ? 1 : 0);

    // Array.sort is stable, so equal scores keep the newest-first DB order.
    return candidates
      .map((l) => ({ l, s: score(l) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, limit)
      .map(({ l }) => presentListing(l));
  }

  // ---------------------------------------------------------------------------
  // Owner insights — root CLAUDE.md §2 "Owner insights": per-listing views, inquiries,
  // response behaviour, over data already tracked (events, conversations, messages).
  // No new tables. Days are bucketed in IST, since owners read these as local dates.
  // ---------------------------------------------------------------------------

  async getInsights(userId: string, staff: boolean, id: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      select: { ownerId: true, createdAt: true, avgRating: true, reviewCount: true, deletedAt: true },
    });
    if (listing?.deletedAt && !staff) throw new NotFoundException('Listing not found');
    // 404 rather than 403 for someone else's listing — same no-existence-leak rule as
    // findOne().
    if (!listing || (listing.ownerId !== userId && !staff)) {
      throw new NotFoundException('Listing not found');
    }

    const DAYS = 30;
    const IST_MS = 330 * 60_000;
    const dayKey = (d: Date) => new Date(d.getTime() + IST_MS).toISOString().slice(0, 10);
    const since = new Date(Date.now() - DAYS * 86_400_000);
    const onListing = { path: ['listingId'], equals: id };

    const [totalViews, viewers, contactTaps, recentViews, threads] = await Promise.all([
      this.prisma.event.count({ where: { eventName: 'listing_view', properties: onListing } }),
      this.prisma.event.findMany({
        where: { eventName: 'listing_view', properties: onListing, userId: { not: null } },
        distinct: ['userId'],
        select: { userId: true },
      }),
      this.prisma.event.count({ where: { eventName: 'contact_tap', properties: onListing } }),
      this.prisma.event.findMany({
        where: { eventName: 'listing_view', properties: onListing, createdAt: { gte: since } },
        select: { createdAt: true },
      }),
      this.prisma.conversation.findMany({
        where: { listingId: id },
        select: {
          seekerId: true,
          messages: {
            orderBy: { createdAt: 'asc' },
            take: 30,
            select: { senderId: true, createdAt: true },
          },
        },
      }),
    ]);

    // Inquiry = a thread where the seeker actually said something; replied = the owner
    // answered after that first message.
    let inquiries = 0;
    let replied = 0;
    const inquiryDays: string[] = [];
    for (const t of threads) {
      const first = t.messages.find((m) => m.senderId === t.seekerId);
      if (!first) continue;
      inquiries++;
      if (first.createdAt >= since) inquiryDays.push(dayKey(first.createdAt));
      if (t.messages.some((m) => m.senderId === listing.ownerId && m.createdAt > first.createdAt)) {
        replied++;
      }
    }

    const daily: { date: string; views: number; inquiries: number }[] = [];
    const index = new Map<string, (typeof daily)[number]>();
    for (let i = DAYS - 1; i >= 0; i--) {
      const row = { date: dayKey(new Date(Date.now() - i * 86_400_000)), views: 0, inquiries: 0 };
      daily.push(row);
      index.set(row.date, row);
    }
    recentViews.forEach((v) => {
      const row = index.get(dayKey(v.createdAt));
      if (row) row.views++;
    });
    inquiryDays.forEach((d) => {
      const row = index.get(d);
      if (row) row.inquiries++;
    });

    return {
      totals: {
        views: totalViews,
        uniqueViewers: viewers.length,
        contactTaps,
        inquiries,
        replied,
        responseRate: inquiries ? Math.round((replied / inquiries) * 100) : null,
        avgRating: listing.avgRating,
        reviewCount: listing.reviewCount,
      },
      last30: {
        views: recentViews.length,
        inquiries: inquiryDays.length,
      },
      daily,
      // Views before 2026-09-25 exist; contact taps / inquiries-as-events don't (they
      // weren't recorded). Lets the client say "tracking since …" honestly.
      listedAt: listing.createdAt,
    };
  }

  // ---------------------------------------------------------------------------
  // Update — OWNER ONLY. Admin moderation never goes through this endpoint any more
  // (Phase 0, docs/GHOR-ADMIN-API-AUDIT.md §11/T-10): it lives in ModerationService,
  // with version checks, reasons, snapshots and audit rows.
  // ---------------------------------------------------------------------------

  async update(user: Principal, id: string, dto: UpdateListingDto) {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      include: {
        institutions: { select: { institutionId: true } },
        images: {
          orderBy: { position: 'asc' },
          select: { cloudinaryUrl: true },
        },
      },
    });
    if (!listing || listing.deletedAt) throw new NotFoundException('Listing not found');

    const userId = user.kind === 'user' ? user.userId : user.profileId;
    if (listing.ownerId !== userId) {
      if (hasPermission(user, 'listings.review')) {
        await this.audit.recordStandalone({
          category: 'security',
          action: 'listing.admin_edit_blocked',
          actor: AuditService.actor(user),
          target: { type: 'listing', id },
        });
      }
      throw new ForbiddenException('Not your listing');
    }

    if (dto.institutionIds !== undefined) {
      await this.assertInstitutionsExist(dto.institutionIds);
    }

    const data: Prisma.ListingUpdateManyMutationInput = {
      title: dto.title,
      description: dto.description,
      propertyType: dto.propertyType,
      rent: dto.rent,
      deposit: dto.deposit,
      locality: dto.locality,
      city: dto.city,
      // null clears the date; undefined leaves it alone.
      availableFrom: dto.availableFrom ? new Date(dto.availableFrom) : dto.availableFrom,
      amenities: dto.amenities !== undefined ? (dto.amenities as Prisma.InputJsonValue) : undefined,
      ...pgDetails(dto, dto.propertyType ?? listing.propertyType),
    };

    let nextStatus = listing.status;
    if (dto.status !== undefined) {
      if (!isOwnerTransitionAllowed(listing.status, dto.status)) {
        throw new ForbiddenException(`Cannot change status from ${listing.status} to ${dto.status}`);
      }
      nextStatus = dto.status;
      if (nextStatus === 'pending') {
        // Photos sent in this same request count (save-and-submit from Edit).
        await this.assertPublishReady(id, dto.images?.length);
      }
    }

    // Moderation can't be bypassed by editing after approval (code review 2026-09-26):
    // changing any content on a live (approved) or rented listing sends it back to review.
    const contentChanged = this.contentChanged(listing, dto);
    if ((listing.status === 'approved' || listing.status === 'rented') && contentChanged) {
      nextStatus = 'pending';
    }

    const now = this.clock.now();
    const entersReview = nextStatus === 'pending' && listing.status !== 'pending';
    if (entersReview || (contentChanged && listing.status === 'pending')) {
      // Entering review starts the 5-minute auto-approval clock (D-17). Editing a listing
      // that is already in review restarts it, so what gets approved is always content a
      // reviewer had the full window to see. An existing trust hold is always preserved.
      const window = await this.settings.get<number>('auto_approval_window_seconds');
      Object.assign(data, submissionFields(now, window, listing));
    }
    if (nextStatus !== listing.status) data.status = nextStatus;
    // Every moderation-relevant change bumps the version, so an admin decision taken on the
    // old content fails with 409 instead of approving something the reviewer never saw.
    const bump = contentChanged || nextStatus !== listing.status;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.images !== undefined) {
        const ordered = [...dto.images].sort((a, b) => a.position - b.position);
        await tx.listingImage.deleteMany({ where: { listingId: id } });
        if (ordered.length) {
          await tx.listingImage.createMany({
            data: ordered.map((img, position) => ({
              listingId: id,
              cloudinaryUrl: img.cloudinaryUrl,
              position,
            })),
          });
        }
      }
      if (dto.institutionIds !== undefined) {
        await tx.listingInstitution.deleteMany({ where: { listingId: id } });
        if (dto.institutionIds.length) {
          await tx.listingInstitution.createMany({
            data: dto.institutionIds.map((institutionId) => ({ listingId: id, institutionId })),
          });
        }
      }
      const res = await tx.listing.updateMany({
        where: { id, version: listing.version },
        data: { ...data, ...(bump ? { version: { increment: 1 } } : {}) },
      });
      if (res.count !== 1) {
        throw new ConflictException({
          message: 'This listing was just changed (for example by a GHOR reviewer) — reload and try again',
          code: 'LISTING_VERSION_CONFLICT',
        });
      }
      if (bump) await snapshotListing(tx, id, listing.version + 1);
      if (entersReview) {
        await this.audit.record(tx, {
          category: 'user_action',
          action: 'listing.submitted',
          actor: AuditService.actor(user),
          target: { type: 'listing', id },
          before: { status: listing.status, version: listing.version },
          after: { status: 'pending', version: listing.version + 1 },
        });
      }
      return tx.listing.findUniqueOrThrow({ where: { id }, select: OWNER_LISTING_SELECT });
    });

    if (updated.locality !== listing.locality || updated.city !== listing.city) {
      this.geocodeInBackground(updated.id, updated.locality, updated.city, updated.state);
    }
    return presentListing(updated);
  }

  private contentChanged(
    listing: Prisma.ListingGetPayload<{
      include: {
        institutions: { select: { institutionId: true } };
        images: { select: { cloudinaryUrl: true } };
      };
    }>,
    dto: UpdateListingDto,
  ): boolean {
    // New, removed or reordered photos are a content change too — otherwise an approved
    // listing's photos could be swapped without going back through review.
    if (dto.images !== undefined) {
      const next = [...dto.images]
        .sort((a, b) => a.position - b.position)
        .map((i) => i.cloudinaryUrl)
        .join('|');
      const current = listing.images.map((i) => i.cloudinaryUrl).join('|');
      if (next !== current) return true;
    }
    const differs = <T>(next: T | undefined, current: T) =>
      next !== undefined && next !== current;
    if (
      differs(dto.title, listing.title) ||
      differs(dto.description, listing.description) ||
      differs(dto.propertyType, listing.propertyType) ||
      differs(dto.rent, listing.rent) ||
      differs(dto.deposit, listing.deposit) ||
      differs(dto.locality, listing.locality) ||
      differs(dto.city, listing.city) ||
      differs(dto.pgSharing, listing.pgSharing) ||
      differs(dto.pgFoodIncluded, listing.pgFoodIncluded) ||
      differs(dto.pgBathroom, listing.pgBathroom) ||
      differs(dto.pgBedsAvailable, listing.pgBedsAvailable)
    ) {
      return true;
    }
    if (dto.availableFrom !== undefined) {
      const next = dto.availableFrom
        ? new Date(dto.availableFrom).toISOString().slice(0, 10)
        : undefined;
      const current = listing.availableFrom?.toISOString().slice(0, 10);
      if (next !== current) return true;
    }
    if (
      dto.amenities !== undefined &&
      JSON.stringify(Object.entries(dto.amenities).filter(([, v]) => v).sort()) !==
        JSON.stringify(
          Object.entries((listing.amenities ?? {}) as Record<string, boolean>)
            .filter(([, v]) => v)
            .sort(),
        )
    ) {
      return true;
    }
    if (dto.institutionIds !== undefined) {
      const next = [...dto.institutionIds].sort().join(',');
      const current = listing.institutions.map((i) => i.institutionId).sort().join(',');
      if (next !== current) return true;
    }
    return false;
  }

  private async assertPublishReady(
    listingId: string,
    incomingImageCount?: number,
  ): Promise<void> {
    const imageCount =
      incomingImageCount ??
      (await this.prisma.listingImage.count({ where: { listingId } }));
    if (imageCount < 3) {
      throw new BadRequestException('At least 3 photos are required to publish a listing');
    }
  }

  private async assertInstitutionsExist(institutionIds: string[]): Promise<void> {
    if (!institutionIds.length) return;
    const count = await this.prisma.institution.count({
      where: { id: { in: institutionIds } },
    });
    if (count !== institutionIds.length) {
      throw new BadRequestException('One or more institutionIds do not exist');
    }
  }

  // ---------------------------------------------------------------------------
  // Delete
  // ---------------------------------------------------------------------------

  // Owner-only. A listing under trust review (open reports or a hold) can't be deleted —
  // that would destroy the evidence. The final content is snapshotted and the deletion
  // audited before the row goes (snapshots/audit rows have no FK, so they survive).
  // P0-10: "delete" archives. The row, its photos, conversations, messages, reports,
  // reviews, snapshots and moderation history all stay; the listing just disappears from
  // every marketplace surface and from the owner's own list.
  async remove(user: Principal, id: string): Promise<void> {
    const listing = await this.prisma.listing.findUnique({ where: { id } });
    if (!listing || listing.deletedAt) throw new NotFoundException('Listing not found');
    const userId = user.kind === 'user' ? user.userId : user.profileId;
    if (listing.ownerId !== userId) {
      if (hasPermission(user, 'listings.review')) {
        await this.audit.recordStandalone({
          category: 'security',
          action: 'listing.admin_delete_blocked',
          actor: AuditService.actor(user),
          target: { type: 'listing', id },
        });
      }
      throw new ForbiddenException('Not your listing');
    }
    const openReports = await this.prisma.report.count({ where: { listingId: id, status: 'pending' } });
    if (openReports > 0 || listing.heldAt) {
      throw new ConflictException({
        message: 'This listing is being reviewed by GHOR and can’t be deleted right now',
        code: 'LISTING_UNDER_REVIEW',
      });
    }
    await this.prisma.$transaction(async (tx) => {
      await snapshotListing(tx, id, listing.version);
      await this.audit.record(tx, {
        category: 'user_action',
        action: 'listing.deleted_by_owner',
        actor: AuditService.actor(user),
        target: { type: 'listing', id },
        before: { status: listing.status, version: listing.version, title: listing.title },
        metadata: { mode: 'archived' },
      });
      const res = await tx.listing.updateMany({
        where: { id, version: listing.version, deletedAt: null },
        data: {
          deletedAt: new Date(),
          autoApproveAt: null,
          claimedById: null,
          claimedAt: null,
          claimExpiresAt: null,
          version: { increment: 1 },
        },
      });
      if (res.count !== 1) {
        throw new ConflictException({
          message: 'This listing was just changed — reload and try again',
          code: 'LISTING_VERSION_CONFLICT',
        });
      }
    });
  }
}

// PG details apply only to PG listings (2026-12-23). For a PG, each field passes through
// (undefined = leave as is, null = clear). For a room or flat they are always cleared, so a
// listing switched away from PG never keeps stale PG facts.
function pgDetails(
  dto: Pick<CreateListingDto, 'pgSharing' | 'pgFoodIncluded' | 'pgBathroom' | 'pgBedsAvailable'>,
  type: 'room' | 'flat' | 'pg',
) {
  if (type !== 'pg') {
    return { pgSharing: null, pgFoodIncluded: null, pgBathroom: null, pgBedsAvailable: null };
  }
  return {
    pgSharing: dto.pgSharing,
    pgFoodIncluded: dto.pgFoodIncluded,
    pgBathroom: dto.pgBathroom,
    pgBedsAvailable: dto.pgBedsAvailable,
  };
}
