import { ListingsService } from './listings.service';

// What an owner is told about their own listing, and what must never be included.
describe('owner listing notes', () => {
  const row = (id: string, status: string, pausedAt: Date | null = null) => ({ id, status, pausedAt, postReviewStatus: null, ownerId: 'o1', owner: { id: 'o1', phone: '+91' } });
  const at = new Date('2026-12-28T10:00:00Z');
  const make = (rows: unknown[], decisions: unknown[] = []) => {
    const prisma = {
      listing: { findMany: jest.fn().mockResolvedValue(rows), findUnique: jest.fn().mockResolvedValue({ ...(rows[0] as object), deletedAt: null }) },
      moderationDecision: { findMany: jest.fn().mockResolvedValue(decisions) },
    };
    const events = { record: jest.fn() };
    const service = new (ListingsService as unknown as new (...a: unknown[]) => ListingsService)(prisma, {}, events, {}, {}, {});
    return { prisma, service };
  };

  it('passes on the reviewer’s message for a rejected listing only, and asks for nothing internal', async () => {
    const { prisma, service } = make([row('a', 'rejected'), row('b', 'approved')], [{ listingId: 'a', ownerMessage: ' Add a bathroom photo ', createdAt: at }]);
    const [a, b] = await service.findMine('o1');
    expect(a!.feedback).toEqual({ message: 'Add a bathroom photo', at });
    expect(b!.feedback).toBeNull();
    const query = prisma.moderationDecision.findMany.mock.calls[0][0];
    expect(query.where.listingId).toEqual({ in: ['a'] });
    expect(Object.keys(query.select).sort()).toEqual(['createdAt', 'listingId', 'ownerMessage']);
  });

  it('says a live listing is paused without the date, and skips the lookup when nothing was rejected', async () => {
    const { prisma, service } = make([row('a', 'approved', at), row('b', 'rented', at)]);
    const [a, b] = await service.findMine('o1');
    expect(a!.paused).toBe(true);
    expect(b!.paused).toBe(false);
    expect(a).not.toHaveProperty('pausedAt');
    expect(prisma.moderationDecision.findMany).not.toHaveBeenCalled();
  });

  it('gives the notes to the owner and not to a renter', async () => {
    const { service } = make([row('a', 'approved')]);
    expect(await service.findOne('o1', false, 'a')).toHaveProperty('feedback', null);
    const renter = await service.findOne('u2', false, 'a');
    expect(renter).not.toHaveProperty('feedback');
    expect(renter).not.toHaveProperty('paused');
  });
});
