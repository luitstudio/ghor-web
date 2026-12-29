import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import type { Conversation, Message } from './api';
import { chatKeys } from './hooks';

// Small edits to what's already on screen, so a message shows at once. The API stays the
// authority: the list is fetched again right after.

export type MessagesPage = { items: Message[]; nextCursor: string | null };

export function addMessage(qc: QueryClient, m: Message) {
  qc.setQueryData<InfiniteData<MessagesPage>>(chatKeys.messages(m.conversationId), (old) => {
    if (!old || old.pages.some((page) => page.items.some((x) => x.id === m.id))) return old;
    const [first, ...rest] = old.pages;
    return { ...old, pages: [{ ...first!, items: [m, ...first!.items] }, ...rest] };
  });
  // The thread moves to the top of the list with its latest line.
  qc.setQueryData<Conversation[]>(chatKeys.conversations, (old) => {
    const c = old?.find((x) => x.id === m.conversationId);
    if (!old || !c || (c.lastMessage && c.lastMessage.createdAt > m.createdAt)) return old;
    return [{ ...c, lastMessage: m, lastMessageAt: m.createdAt }, ...old.filter((x) => x !== c)];
  });
}

export function setRead(qc: QueryClient, conversationId: string, myId: string) {
  const readAt = new Date().toISOString();
  qc.setQueryData<InfiniteData<MessagesPage>>(chatKeys.messages(conversationId), (old) =>
    old && {
      ...old,
      pages: old.pages.map((p) => ({ ...p, items: p.items.map((m) => (m.senderId !== myId && !m.readAt ? { ...m, readAt } : m)) })),
    },
  );
  qc.setQueryData<Conversation[]>(chatKeys.conversations, (old) => old?.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)));
}
