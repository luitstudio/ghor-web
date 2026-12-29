'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { sendMessageRest, type Message } from './api';
import type { ChatSocket } from './useChatSocket';
import { friendlyError } from '@/lib/errors';

// Messages this person sent that GHOR hasn't confirmed.
//
// Each has its id from the start, and every attempt reuses it: the API stores a message
// once however often it's sent. So a lost answer can fall back to HTTP straight away, and
// Retry is always safe. Unconfirmed messages are kept for this tab, per person and thread,
// so leaving the chat or reloading doesn't lose them. They're never re-sent on their own.

export type Outgoing = { id: string; body: string; status: 'sending' | 'failed'; error?: string };

const ACK_TIMEOUT_MS = 6000;
const outboxKey = (me: string, thread: string) => `ghor.chatOutbox.${me}.${thread}`;
const draftKey = (me: string, thread: string) => `ghor.chatDraft.${me}.${thread}`;

function load<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(sessionStorage.getItem(key) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}
function store(key: string, value: unknown, empty: boolean) {
  try {
    if (empty) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable: it still works while the page is open
  }
}

function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // Plain-HTTP pages (a phone on the local network) have no randomUUID.
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function overSocket(socket: NonNullable<ChatSocket['socketRef']['current']>, conversationId: string, item: Outgoing) {
  return new Promise<Message>((resolve, reject) => {
    // A dropped connection never answers, so don't wait out the timeout.
    const dropped = () => reject(new Error('disconnected'));
    socket.once('disconnect', dropped);
    socket.timeout(ACK_TIMEOUT_MS).emit('message:send', { conversationId, id: item.id, body: item.body }, (err: Error | null, ack?: Message) => {
      socket.off('disconnect', dropped);
      if (!err && ack?.id) resolve(ack);
      else reject(err ?? new Error('not acknowledged'));
    });
  });
}

export function useOutbox(me: string, conversationId: string, chat: ChatSocket, onSent: (m: Message) => void) {
  const [items, setItems] = useState<Outgoing[]>(() =>
    load<Outgoing[]>(outboxKey(me, conversationId), []).map((x) => (x.status === 'sending' ? { ...x, status: 'failed', error: 'We couldn’t confirm this was sent.' } : x)),
  );
  // Written synchronously, not in an effect: leaving the page mid-send must not lose it.
  const latest = useRef(items);
  const update = useCallback(
    (fn: (prev: Outgoing[]) => Outgoing[]) => {
      latest.current = fn(latest.current);
      store(outboxKey(me, conversationId), latest.current, !latest.current.length);
      setItems(latest.current);
    },
    [me, conversationId],
  );
  // One at a time, so messages arrive in the order they were written.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const { socketRef } = chat;

  const deliver = useCallback(
    (item: Outgoing) => {
      queue.current = queue.current.then(async () => {
        try {
          const socket = socketRef.current;
          const message = socket?.connected
            ? await overSocket(socket, conversationId, item).catch(() => sendMessageRest(conversationId, item.id, item.body))
            : await sendMessageRest(conversationId, item.id, item.body);
          onSent(message);
          update((o) => o.filter((x) => x.id !== item.id));
        } catch (e) {
          update((o) => o.map((x) => (x.id === item.id ? { ...x, status: 'failed', error: friendlyError(e, 'It didn’t reach GHOR.') } : x)));
        }
      });
    },
    [conversationId, onSent, socketRef, update],
  );

  return {
    items,
    send(body: string) {
      const item: Outgoing = { id: newId(), body, status: 'sending' };
      update((o) => [...o, item]);
      deliver(item);
    },
    retry(id: string) {
      const item = latest.current.find((x) => x.id === id && x.status === 'failed');
      if (!item) return;
      update((o) => o.map((x) => (x.id === id ? { ...x, status: 'sending', error: undefined } : x)));
      deliver(item);
    },
    discard: useCallback((ids: string[]) => update((o) => o.filter((x) => !ids.includes(x.id))), [update]),
  };
}

/** The message being written, kept for this tab. */
export function useChatDraft(me: string, conversationId: string) {
  const key = draftKey(me, conversationId);
  const [text, setText] = useState(() => load(key, ''));
  useEffect(() => store(key, text, !text), [key, text]);
  return [text, setText] as const;
}
