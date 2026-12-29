import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';
import { EventsService } from '../events/events.service';
import { ListMessagesDto } from './dto/list-messages.dto';

const PARTY_SELECT = {
  id: true,
  fullName: true,
  phoneVerified: true,
} satisfies Prisma.ProfileSelect;

const CONVERSATION_INCLUDE = {
  // Cover photo included (2026-09-26) so chat screens can show which listing a thread is
  // about — the single most important piece of context in a rental conversation.
  listing: {
    select: {
      id: true,
      title: true,
      rent: true,
      city: true,
      locality: true,
      propertyType: true,
      status: true,
      pausedAt: true,
      deletedAt: true,
      images: { orderBy: { position: 'asc' }, take: 1, select: { cloudinaryUrl: true } },
    },
  },
  seeker: { select: PARTY_SELECT },
  owner: { select: PARTY_SELECT },
} satisfies Prisma.ConversationInclude;

type ConversationRow = Prisma.ConversationGetPayload<{ include: typeof CONVERSATION_INCLUDE }>;

// What each side may see of the home a thread is about. The thread outlives the listing's
// public life, but the renter was only ever shown what was published:
//   available    public now
//   rented       marked rented; an edit would have sent it back to review, so its details
//                are still the published ones
//   unavailable  in review again, turned down, paused or deleted: its current details may
//                never have been public (or were hidden for a reason), so the renter gets none
// `viewable` = GET /listings/:id works for this caller. The raw status, and pause and
// deletion dates, never leave the service.
export function presentConversation<T extends ConversationRow>(row: T, userId: string) {
  const { status, pausedAt, deletedAt, ...listing } = row.listing;
  const isOwner = row.ownerId === userId;
  const intact = !pausedAt && !deletedAt;
  const availability =
    intact && status === 'approved' ? 'available' : intact && status === 'rented' ? 'rented' : 'unavailable';
  return {
    ...row,
    listing: {
      ...(isOwner || availability !== 'unavailable'
        ? listing
        : { ...listing, title: 'Property no longer available', rent: 0, city: '', locality: '', images: [] }),
      availability,
      viewable: isOwner ? !deletedAt : availability === 'available',
    },
  };
}

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly events: EventsService,
  ) {}

  // ---------------------------------------------------------------------------
  // Get-or-create — root CLAUDE.md §6: unique on (listingId, seekerId), so
  // re-contacting the same listing always reuses the same thread.
  // ---------------------------------------------------------------------------

  async getOrCreateConversation(seekerId: string, listingId: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true, ownerId: true, status: true, pausedAt: true, deletedAt: true },
    });
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.ownerId === seekerId) {
      throw new BadRequestException('You cannot start a conversation on your own listing');
    }

    const existing = await this.prisma.conversation.findUnique({
      where: { listingId_seekerId: { listingId, seekerId } },
      include: CONVERSATION_INCLUDE,
    });
    // An existing thread stays reachable whatever the listing's status now (a seeker can
    // still talk to the owner after it's marked rented) ...
    if (existing) return presentConversation(existing, seekerId);

    // ... but a NEW conversation needs a live listing (code review 2026-09-26): before,
    // anyone holding a draft/pending/rejected listing's id could open a thread — which
    // returns the listing's details — and message its owner. 404, not 403, like findOne().
    if (listing.status !== 'approved' || listing.pausedAt || listing.deletedAt) {
      throw new NotFoundException('Listing not found');
    }

    const created = await this.prisma.conversation.create({
      data: { listingId, seekerId, ownerId: listing.ownerId },
      include: CONVERSATION_INCLUDE,
    });
    return presentConversation(created, seekerId);
  }

  // ---------------------------------------------------------------------------
  // List — every conversation the caller participates in, either side.
  // ---------------------------------------------------------------------------

  async listConversations(userId: string) {
    const conversations = await this.prisma.conversation.findMany({
      where: { OR: [{ seekerId: userId }, { ownerId: userId }] },
      orderBy: [{ lastMessageAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
      include: {
        ...CONVERSATION_INCLUDE,
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        // Unread = messages from the OTHER participant not yet read (readAt is set when
        // the recipient opens the thread — see getMessages()).
        _count: { select: { messages: { where: { readAt: null, senderId: { not: userId } } } } },
      },
    });
    return conversations.map(({ messages, _count, ...rest }) => ({
      ...presentConversation(rest, userId),
      lastMessage: messages[0] ?? null,
      unreadCount: _count.messages,
    }));
  }

  // ---------------------------------------------------------------------------
  // Messages — cursor-paginated, newest-first (client reverses for display), same
  // pattern as ListingsService.findApproved (root CLAUDE.md §14.3/§14.4).
  // ---------------------------------------------------------------------------

  async getMessages(userId: string, conversationId: string, query: ListMessagesDto) {
    await this.assertParticipant(userId, conversationId);
    const limit = query.limit ?? 30;

    // Opening the thread (first page) marks the other side's messages as read — the
    // minimal read state behind the unread badges. Not read *receipts* (root CLAUDE.md §3
    // defers those); nothing is shown to the sender.
    if (!query.cursor) await this.setRead(userId, conversationId);

    const rows = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });

    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    return { items, nextCursor: hasMore ? items[items.length - 1]!.id : null };
  }

  // For a message that arrives while the thread is already open. Opening it is covered by
  // getMessages().
  async markRead(userId: string, conversationId: string): Promise<void> {
    await this.assertParticipant(userId, conversationId);
    await this.setRead(userId, conversationId);
  }

  // Reading a thread also reads the bell notifications about it, so the two counts agree.
  private async setRead(userId: string, conversationId: string): Promise<void> {
    const readAt = new Date();
    await this.prisma.$transaction([
      this.prisma.message.updateMany({
        where: { conversationId, senderId: { not: userId }, readAt: null },
        data: { readAt },
      }),
      this.prisma.notification.updateMany({
        where: { userId, type: 'new_message', readAt: null, payload: { path: ['conversationId'], equals: conversationId } },
        data: { readAt },
      }),
    ]);
  }

  // ---------------------------------------------------------------------------
  // Send — persists the message, bumps lastMessageAt, and writes a Notification
  // for the recipient. Called from both the REST controller (fallback/initial
  // send) and ChatGateway's 'message:send' handler, so this is the one place the
  // side effects live — root CLAUDE.md §14.5: "server-side, in the same request
  // that persists the message," not a client-triggered notify.
  // ---------------------------------------------------------------------------

  // `id` makes a retry safe: a second send with the same id returns the stored message, and
  // notifies nobody again. `duplicate` tells the gateway there is nothing new to announce.
  async sendMessage(userId: string, conversationId: string, body: string, id?: string) {
    const conversation = await this.assertParticipant(userId, conversationId);
    const participants = [conversation.seekerId, conversation.ownerId];
    const stored = id ? await this.alreadySent(userId, conversationId, id) : null;
    if (stored) return { message: stored, participants, duplicate: true };
    const recipientId =
      conversation.seekerId === userId ? conversation.ownerId : conversation.seekerId;

    // chat_started = the seeker's first message in this thread (a conversation row alone
    // is created on the "Chat with Owner" tap, before anything is said).
    const isFirstSeekerMessage =
      userId === conversation.seekerId &&
      !(await this.prisma.message.findFirst({
        where: { conversationId, senderId: userId },
        select: { id: true },
      }));

    let message;
    try {
      [message] = await this.prisma.$transaction([
        this.prisma.message.create({
          data: { ...(id ? { id } : {}), conversationId, senderId: userId, body },
        }),
        this.prisma.conversation.update({
          where: { id: conversationId },
          data: { lastMessageAt: new Date() },
        }),
      ]);
    } catch (e) {
      // Two attempts at once: the other one stored it first.
      const raced =
        id && e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002'
          ? await this.alreadySent(userId, conversationId, id)
          : null;
      if (!raced) throw e;
      return { message: raced, participants, duplicate: true };
    }
    const messageId = message.id;

    // Fire-and-forget, same pattern as the listing-view event — must never block or
    // fail the send it's riding along on. This is the durable in-app record root
    // CLAUDE.md's notifications table describes.
    // The payload names the sender and the home so the notification centre can say who
    // wrote about what (RC QA 2026-09-28) — payload is JSON, so no schema change.
    Promise.all([
      this.prisma.profile.findUnique({
        where: { id: userId },
        select: { fullName: true },
      }),
      this.prisma.listing.findUnique({
        where: { id: conversation.listingId },
        select: { title: true },
      }),
    ])
      .then(async ([sender, listing]) => {
        const notification = await this.prisma.notification.create({
          data: {
            userId: recipientId,
            type: 'new_message',
            payload: {
              conversationId,
              listingId: conversation.listingId,
              senderName: sender?.fullName ?? null,
              listingTitle: listing?.title ?? null,
            },
          },
        });
        // Someone with the thread open can read the message before this row exists.
        const { readAt } = await this.prisma.message.findUniqueOrThrow({
          where: { id: messageId },
          select: { readAt: true },
        });
        if (readAt) await this.prisma.notification.update({ where: { id: notification.id }, data: { readAt } });
      })
      .catch(() => {});

    // Root CLAUDE.md §7.7: "reliable Expo push on every message... critical now that
    // WhatsApp is gone" — the actual delivery half, on top of the in-app record above.
    // No-ops silently if the recipient has no registered device (still true for almost
    // everyone until apps/mobile actually calls POST /push-tokens).
    this.push
      .sendToUser(recipientId, {
        title: 'New message',
        body: body.length > 120 ? `${body.slice(0, 117)}...` : body,
        data: { type: 'new_message', conversationId },
      })
      .catch(() => {});

    if (isFirstSeekerMessage) {
      this.events.record(userId, 'chat_started', {
        listingId: conversation.listingId,
        conversationId,
      });
    }

    return { message, participants, duplicate: false };
  }

  private async alreadySent(userId: string, conversationId: string, id: string) {
    const message = await this.prisma.message.findUnique({ where: { id } });
    if (message && (message.senderId !== userId || message.conversationId !== conversationId)) {
      throw new ConflictException('This message could not be sent. Please write it again.');
    }
    return message;
  }

  async assertParticipant(userId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');
    if (conversation.seekerId !== userId && conversation.ownerId !== userId) {
      throw new ForbiddenException('Not a participant in this conversation');
    }
    return conversation;
  }
}
