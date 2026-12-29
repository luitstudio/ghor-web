import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  PUBLIC_LISTING_SELECT,
  presentListing,
} from '../listings/listing-shapes';

// Keeps the list and ids responses bounded, so neither needs paging.
export const MAX_SAVED_LISTINGS = 200;

@Injectable()
export class SavedListingsService {
  constructor(private readonly prisma: PrismaService) {}

  // Newest first. A saved listing that is no longer public (rented, back in review,
  // paused, archived) comes back as `listing: null` with no reason, which is as much as
  // GET /listings/:id tells the same person: a 404.
  async list(userId: string) {
    const rows = await this.prisma.savedListing.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { listingId: 'asc' }],
      select: {
        listingId: true,
        createdAt: true,
        listing: {
          // pausedAt/deletedAt are only for the check below and never returned.
          select: { ...PUBLIC_LISTING_SELECT, pausedAt: true, deletedAt: true },
        },
      },
    });
    return {
      items: rows.map(({ listingId, createdAt, listing: row }) => {
        const { pausedAt, deletedAt, ...listing } = row;
        const isPublic =
          listing.status === 'approved' && !pausedAt && !deletedAt;
        return {
          listingId,
          savedAt: createdAt,
          listing: isPublic ? presentListing(listing) : null,
        };
      }),
    };
  }

  async ids(userId: string) {
    const rows = await this.prisma.savedListing.findMany({
      where: { userId },
      select: { listingId: true },
    });
    return { ids: rows.map((r) => r.listingId) };
  }

  async save(userId: string, listingId: string) {
    // Only what the marketplace shows can be saved. The same 404 for "doesn't exist" and
    // "isn't public", so saving can't be used to probe for unpublished listings.
    const listing = await this.prisma.listing.findFirst({
      where: {
        id: listingId,
        status: 'approved',
        pausedAt: null,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!listing) throw new NotFoundException('Listing not found');

    const others = await this.prisma.savedListing.count({
      where: { userId, listingId: { not: listingId } },
    });
    if (others >= MAX_SAVED_LISTINGS) {
      throw new ConflictException({
        message: `You can save up to ${MAX_SAVED_LISTINGS} properties`,
        code: 'SAVED_LIMIT_REACHED',
      });
    }
    // ON CONFLICT DO NOTHING: repeats and simultaneous requests keep the one row.
    await this.prisma.savedListing.createMany({
      data: [{ userId, listingId }],
      skipDuplicates: true,
    });
    return { listingId, saved: true };
  }

  // Works for any listing on the list, including one that is no longer public.
  async remove(userId: string, listingId: string): Promise<void> {
    await this.prisma.savedListing.deleteMany({ where: { userId, listingId } });
  }
}
