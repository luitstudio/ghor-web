import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  MAX_SAVED_LISTINGS,
  SavedListingsService,
} from './saved-listings.service';

const PUBLIC = { status: 'approved', pausedAt: null, deletedAt: null };

function setup(listing: Record<string, unknown> | null, count = 0) {
  const savedListing = {
    findMany: jest.fn(async () => [
      {
        listingId: 'l1',
        createdAt: new Date(0),
        listing: { id: 'l1', title: 'Secret title', ...listing },
      },
    ]),
    count: jest.fn(async () => count),
    createMany: jest.fn(async () => ({ count: 1 })),
    deleteMany: jest.fn(async () => ({ count: 1 })),
  };
  const prisma = {
    savedListing,
    listing: { findFirst: jest.fn(async () => listing) },
  };
  return {
    saved: new SavedListingsService(prisma as unknown as PrismaService),
    savedListing,
    prisma,
  };
}

describe('SavedListingsService', () => {
  it('returns a public listing without its visibility columns', async () => {
    const { saved, savedListing } = setup(PUBLIC);
    const { items } = await saved.list('u1');
    expect(items[0]?.listing).toMatchObject({ id: 'l1' });
    expect(items[0]?.listing).not.toHaveProperty('pausedAt');
    expect(items[0]?.listing).not.toHaveProperty('deletedAt');
    expect(savedListing.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u1' } }),
    );
  });

  it.each([
    ['rented', { ...PUBLIC, status: 'rented' }],
    ['pending', { ...PUBLIC, status: 'pending' }],
    ['rejected', { ...PUBLIC, status: 'rejected' }],
    ['draft', { ...PUBLIC, status: 'draft' }],
    ['paused', { ...PUBLIC, pausedAt: new Date() }],
    ['archived', { ...PUBLIC, deletedAt: new Date() }],
  ])('reveals nothing about a %s listing', async (_state, listing) => {
    const { items } = await setup(listing).saved.list('u1');
    expect(items).toEqual([
      { listingId: 'l1', savedAt: new Date(0), listing: null },
    ]);
  });

  it('refuses to save a listing that is not public', async () => {
    const { saved, savedListing, prisma } = setup(null);
    await expect(saved.save('u1', 'l1')).rejects.toThrow(NotFoundException);
    expect(prisma.listing.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'l1', ...PUBLIC } }),
    );
    expect(savedListing.createMany).not.toHaveBeenCalled();
  });

  it('stops at the limit', async () => {
    const { saved, savedListing } = setup(PUBLIC, MAX_SAVED_LISTINGS);
    await expect(saved.save('u1', 'l1')).rejects.toThrow(ConflictException);
    expect(savedListing.createMany).not.toHaveBeenCalled();
  });

  it('removes only the caller’s own row', async () => {
    const { saved, savedListing } = setup(PUBLIC);
    await saved.remove('u1', 'l1');
    expect(savedListing.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'u1', listingId: 'l1' },
    });
  });
});
