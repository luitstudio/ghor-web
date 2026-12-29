import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ChatService, presentConversation } from './chat.service';

const listing = { id: 'l', title: 'Room in Beltola', rent: 7000, city: 'Guwahati', locality: 'Beltola', propertyType: 'room', status: 'approved', pausedAt: null as Date | null, deletedAt: null as Date | null, images: [{ cloudinaryUrl: 'x' }] };
type Row = Parameters<typeof presentConversation>[0];
const row = (over: object = {}) => ({ id: 'c', seekerId: 'seeker', ownerId: 'owner', listing: { ...listing, ...over } }) as unknown as Row;

describe('what a conversation shows of its listing', () => {
  it('shows a published or rented home in full, and links only the published one', () => {
    expect(presentConversation(row(), 'seeker').listing).toMatchObject({ title: listing.title, availability: 'available', viewable: true });
    expect(presentConversation(row({ status: 'rented' }), 'seeker').listing).toMatchObject({ title: listing.title, rent: 7000, availability: 'rented', viewable: false });
  });

  it.each([{ status: 'pending' }, { status: 'rejected' }, { status: 'draft' }, { pausedAt: new Date() }, { deletedAt: new Date() }, { status: 'rented', deletedAt: new Date() }])(
    'gives the renter no details, and no reason, for %p',
    (over) => {
      const seen = presentConversation(row(over), 'seeker').listing;
      expect(seen).toMatchObject({ availability: 'unavailable', viewable: false, rent: 0, locality: '', images: [] });
      expect(JSON.stringify(seen)).not.toContain('Beltola');
      for (const key of ['status', 'pausedAt', 'deletedAt']) expect(seen).not.toHaveProperty(key);
    },
  );

  it('keeps the owner’s own details, linked until deleted', () => {
    expect(presentConversation(row({ status: 'pending' }), 'owner').listing).toMatchObject({ title: listing.title, availability: 'unavailable', viewable: true });
    expect(presentConversation(row({ deletedAt: new Date() }), 'owner').listing).toMatchObject({ title: listing.title, viewable: false });
  });
});

describe('sending and reading', () => {
  const make = (stored: object | null = null) => {
    const prisma = {
      conversation: { findUnique: jest.fn().mockResolvedValue({ id: 'c', seekerId: 'seeker', ownerId: 'owner', listingId: 'l' }), update: jest.fn() },
      message: { findUnique: jest.fn().mockResolvedValue(stored), create: jest.fn(), updateMany: jest.fn(), findFirst: jest.fn() },
      notification: { updateMany: jest.fn(), create: jest.fn() },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    return { prisma, service: new ChatService(prisma as never, {} as never, {} as never) };
  };

  it('returns the stored message for a repeated id, without storing or notifying again', async () => {
    const stored = { id: 'm', senderId: 'seeker', conversationId: 'c', body: 'ok' };
    const { prisma, service } = make(stored);
    expect(await service.sendMessage('seeker', 'c', 'ok', 'm')).toEqual({ message: stored, participants: ['seeker', 'owner'], duplicate: true });
    expect(prisma.message.create).not.toHaveBeenCalled();
    expect(prisma.notification.create).not.toHaveBeenCalled();
  });

  it('never returns someone else’s message for a reused id', async () => {
    const { service } = make({ id: 'm', senderId: 'owner', conversationId: 'c', body: 'private' });
    await expect(service.sendMessage('seeker', 'c', 'ok', 'm')).rejects.toBeInstanceOf(ConflictException);
  });

  it('reads only the caller’s side, with the matching bell notifications', async () => {
    const { prisma, service } = make();
    await service.markRead('seeker', 'c');
    expect(prisma.message.updateMany.mock.calls[0][0].where).toEqual({ conversationId: 'c', senderId: { not: 'seeker' }, readAt: null });
    expect(prisma.notification.updateMany.mock.calls[0][0].where).toMatchObject({ userId: 'seeker', type: 'new_message', payload: { path: ['conversationId'], equals: 'c' } });
    await expect(service.markRead('stranger', 'c')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
