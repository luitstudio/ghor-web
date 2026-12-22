'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, BadgeCheck, ExternalLink, MapPin, MessageCircle, Pencil, RotateCcw, SendHorizontal, WifiOff } from 'lucide-react';
import { Avatar, Skeleton, formatRent } from '@/components/ui';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useConversations, useMessages, chatKeys } from '@/features/chat/hooks';
import { sendMessageRest, type Conversation, type Message } from '@/features/chat/api';
import { disconnectSocket } from '@/lib/socket';
import { useChatSocket } from '@/features/chat/useChatSocket';
import { friendlyError } from '@/lib/errors';
import { ErrorState, LoadingSpinner } from '@/components/app/states';
import { MessagesSkeleton } from '@/components/app/skeletons';
import { useAppToast } from '@/components/app/toast';
import { QuickReplies } from '@/features/chat/components/QuickReplies';
import { ConversationList } from '@/features/chat/components/ConversationList';
import { useProfile } from '@/features/auth/hooks';
import { SafeImage } from '@/components/app/states';

type MessagesPage = { items: Message[]; nextCursor: string | null };

// A message the user sent that the server hasn't confirmed yet. Failed ones stay in the
// thread with Retry/Edit, so the text is never lost and never sent twice by accident.
type Outgoing = { localId: string; body: string; status: 'sending' | 'failed'; error?: string; startedAt: number };

const SEND_ACK_TIMEOUT_MS = 10_000;
const draftKey = (id: string) => `ghor.chatDraft.${id}`;

function prependMessage(
  qc: ReturnType<typeof useQueryClient>,
  conversationId: string,
  message: Message,
) {
  qc.setQueryData<InfiniteData<MessagesPage>>(chatKeys.messages(conversationId), (old) => {
    if (!old) return old;
    const alreadyPresent = old.pages.some((page) => page.items.some((m) => m.id === message.id));
    if (alreadyPresent) return old;
    const [firstPage, ...rest] = old.pages;
    return {
      ...old,
      pages: [{ ...firstPage!, items: [message, ...firstPage!.items] }, ...rest],
    };
  });
}

export default function ChatPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const qc = useQueryClient();
  const router = useRouter();
  const toast = useAppToast();
  const { data: profile } = useProfile();
  const convQuery = useConversations();
  const conversations = convQuery.data;
  const { data, isLoading, error: loadError, refetch, isFetching, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useMessages(conversationId);

  const [text, setText] = useState('');
  const [outbox, setOutbox] = useState<Outgoing[]>([]);
  // A ref, not state: blocks a double Enter/click in the same tick before React re-renders.
  const inFlight = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const conversation = conversations?.find((c) => c.id === conversationId);
  const isSeeker = conversation?.seekerId === profile?.id;
  const other = conversation ? (isSeeker ? conversation.owner : conversation.seeker) : undefined;

  // API returns newest-first (cursor pagination, same convention as the listings feed);
  // reverse for natural oldest-at-top, newest-at-bottom chat rendering on web.
  const messages = [...(data?.pages.flatMap((page) => page.items) ?? [])].reverse();

  const onIncoming = useCallback((message: Message) => prependMessage(qc, conversationId, message), [qc, conversationId]);
  const onReconnected = useCallback(() => void refetch(), [refetch]);
  const { status: connection, socketRef } = useChatSocket(conversationId, onIncoming, onReconnected);

  useEffect(() => () => disconnectSocket(), []);

  // Unsent text survives a reload or leaving the thread (this tab only).
  useEffect(() => {
    try {
      setText(sessionStorage.getItem(draftKey(conversationId)) ?? '');
    } catch {
      // storage unavailable
    }
  }, [conversationId]);
  useEffect(() => {
    try {
      if (text) sessionStorage.setItem(draftKey(conversationId), text);
      else sessionStorage.removeItem(draftKey(conversationId));
    } catch {
      // storage unavailable
    }
  }, [text, conversationId]);

  // The first messages page is what marks this thread read server-side (apps/api
  // ChatService.getMessages). Mirror that in the cached conversation list straight away —
  // an unmount-time invalidate alone left a stale "1 unread" badge (found in QA,
  // 2026-09-27) because the list is cached fresh for 2 minutes.
  const firstPageLoaded = !!data;
  useEffect(() => {
    if (!firstPageLoaded) return;
    qc.setQueryData<Conversation[]>(chatKeys.conversations, (old) =>
      old?.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)),
    );
  }, [firstPageLoaded, conversationId, qc]);
  useEffect(() => () => void qc.invalidateQueries({ queryKey: chatKeys.conversations }), [qc]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, outbox.length]);

  // One attempt, over the live socket when it's joined, otherwise over REST. Never retried
  // automatically: a timed-out send may still have been saved.
  async function sendOnce(body: string): Promise<Message> {
    const socket = socketRef.current;
    if (socket?.connected && connection === 'live') {
      return new Promise<Message>((resolve, reject) => {
        socket.timeout(SEND_ACK_TIMEOUT_MS).emit('message:send', { conversationId, body }, (err: Error | null, ack?: Message & { error?: string }) => {
          if (!err && ack?.id) resolve(ack);
          else reject(err ?? new Error(ack?.error ?? 'Failed to send'));
        });
      });
    }
    return sendMessageRest(conversationId, body);
  }

  async function deliver(item: Outgoing) {
    inFlight.current = true;
    setOutbox((o) => o.map((x) => (x.localId === item.localId ? { ...x, status: 'sending', error: undefined } : x)));
    try {
      const message = await sendOnce(item.body);
      prependMessage(qc, conversationId, message);
      setOutbox((o) => o.filter((x) => x.localId !== item.localId));
    } catch (e) {
      const reason = friendlyError(e, 'It didn’t reach GHOR.');
      setOutbox((o) => o.map((x) => (x.localId === item.localId ? { ...x, status: 'failed', error: reason } : x)));
      toast.error('Message not sent', { id: `chat-send-${conversationId}`, description: 'Your message is still here. Tap Retry to send it again.' });
    } finally {
      inFlight.current = false;
    }
  }

  function handleSend() {
    const body = text.trim();
    if (!body || inFlight.current) return;
    const item: Outgoing = { localId: `local-${Date.now()}`, body, status: 'sending', startedAt: Date.now() };
    setOutbox((o) => [...o, item]);
    setText('');
    void deliver(item);
  }

  // Before re-sending, check whether the "failed" attempt actually reached the server (a
  // timeout can fail on the client after the server saved it) — so Retry never duplicates.
  async function retry(item: Outgoing) {
    if (inFlight.current) return;
    inFlight.current = true;
    setOutbox((o) => o.map((x) => (x.localId === item.localId ? { ...x, status: 'sending', error: undefined } : x)));
    const fresh = await refetch();
    const landed = fresh.data?.pages[0]?.items.some(
      (m) => m.senderId === profile?.id && m.body === item.body && new Date(m.createdAt).getTime() >= item.startedAt - 30_000,
    );
    if (landed) {
      inFlight.current = false;
      setOutbox((o) => o.filter((x) => x.localId !== item.localId));
      return;
    }
    await deliver(item);
  }

  function editFailed(item: Outgoing) {
    setOutbox((o) => o.filter((x) => x.localId !== item.localId));
    setText((t) => (t ? `${item.body}\n${t}` : item.body));
  }

  const sending = outbox.some((x) => x.status === 'sending');
  const threadFailed = !data && !isLoading;

  const cover = conversation?.listing.images?.[0]?.cloudinaryUrl;

  return (
    <div className="mx-auto max-w-7xl lg:px-8 lg:pb-6 lg:pt-6">
      <div className="grid grid-cols-1 h-[calc(100dvh-65px)] overflow-hidden bg-white md:h-[calc(100dvh-81px)] lg:h-[calc(100dvh-81px-3rem)] lg:grid-cols-[360px_minmax(0,1fr)] lg:rounded-2xl lg:ring-1 lg:ring-inset lg:ring-navy/[0.08]">
        {/* Desktop sidebar: all conversations */}
        <aside className="hidden min-h-0 flex-col border-r border-navy/[0.08] lg:flex">
          <div className="flex items-center justify-between px-5 pb-3 pt-5">
            <h1 className="font-display text-2xl font-bold tracking-tight text-navy">Chats</h1>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <ConversationList
              conversations={conversations}
              isLoading={convQuery.isLoading}
              error={convQuery.error}
              onRetry={() => convQuery.refetch()}
              retrying={convQuery.isFetching}
              myId={profile?.id}
              activeId={conversationId}
            />
          </div>
        </aside>

        <section className="flex min-h-0 flex-col">
          {/* Header: who you're talking to */}
          <div className="flex items-center gap-3 border-b border-navy/[0.08] bg-white px-3 py-3 sm:px-5">
            <button onClick={() => router.push('/chats')} aria-label="Back to chats" className="rounded-full p-2 text-navy hover:bg-cream lg:hidden">
              <ArrowLeft size={20} />
            </button>
            {other ? <Avatar name={other.fullName} size="md" /> : <Skeleton className="h-11 w-11 rounded-full" />}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate font-display text-[17px] font-bold text-navy">
                {other?.fullName ?? 'Chat'}
                {other?.phoneVerified && <BadgeCheck size={16} className="shrink-0 text-success-deep" aria-label="Phone verified" />}
              </p>
              {conversation && <p className="truncate text-xs text-muted">{isSeeker ? 'Owner' : 'Interested renter'}</p>}
            </div>
            {conversation && (
              <Link href={`/listing/${conversation.listing.id}`} className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-navy underline-offset-4 hover:underline sm:inline-flex">
                View listing <ExternalLink size={14} aria-hidden />
              </Link>
            )}
          </div>

          {/* Listing context — always visible, so the chat is about a specific home */}
          {conversation && (
            <Link href={`/listing/${conversation.listing.id}`} className="group flex items-center gap-3 border-b border-navy/[0.08] bg-cream px-4 py-3 sm:px-5">
              <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-cream-deep">
                {cover && <SafeImage fallbackSize="sm" src={cover} alt="" fill sizes="64px" className="object-cover" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink group-hover:underline">{conversation.listing.title}</span>
                <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
                  <MapPin size={12} className="text-primary" aria-hidden /> {conversation.listing.locality}
                </span>
              </span>
              <span className="shrink-0 font-display text-lg font-bold text-navy">
                {formatRent(conversation.listing.rent)}
                <span className="text-xs font-medium text-muted">/mo</span>
              </span>
            </Link>
          )}

          <ConnectionNotice status={connection} />

          {/* Thread */}
          <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto bg-[#FCFAF6] px-4 sm:px-6">
            <div ref={bottomRef} />
            <div className="mx-auto flex w-full max-w-3xl flex-col py-5">
              {isLoading ? (
                <MessagesSkeleton />
              ) : threadFailed ? (
                <ErrorState
                  error={loadError}
                  onRetry={() => refetch()}
                  retrying={isFetching}
                  title="We couldn’t load this conversation"
                  notFound={{ title: 'This conversation isn’t available', description: 'It may have been deleted, or the link may be wrong.' }}
                  forbidden={{ title: 'This conversation isn’t yours', description: 'You can only open chats you’re part of.' }}
                  exit={{ href: '/chats', label: 'All chats' }}
                />
              ) : messages.length === 0 && outbox.length === 0 ? (
                <div className="flex flex-col items-center py-14 text-center">
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-primary shadow-lift">
                    <MessageCircle size={26} aria-hidden />
                  </span>
                  <p className="mt-5 font-display text-xl font-bold text-navy">Start the conversation</p>
                  <p className="mt-1.5 max-w-xs text-sm text-muted">
                    Ask about availability, visiting times or the deposit. Tap a suggestion below to begin.
                  </p>
                </div>
              ) : (
                <>
                  {hasNextPage && (
                    <button onClick={() => fetchNextPage()} disabled={isFetchingNextPage} className="mb-3 self-center rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-muted ring-1 ring-inset ring-navy/10">
                      {isFetchingNextPage ? 'Loading…' : 'Load earlier messages'}
                    </button>
                  )}
                  {messages.map((message, i) => {
                    const prev = messages[i - 1];
                    const nextMsg = messages[i + 1];
                    const newDay = !prev || dayKey(prev.createdAt) !== dayKey(message.createdAt);
                    const lastInGroup =
                      !nextMsg || nextMsg.senderId !== message.senderId || dayKey(nextMsg.createdAt) !== dayKey(message.createdAt);
                    return (
                      <div key={message.id} className="flex flex-col">
                        {newDay && <DaySeparator iso={message.createdAt} />}
                        <MessageBubble message={message} isMine={message.senderId === profile?.id} lastInGroup={lastInGroup} />
                      </div>
                    );
                  })}
                  {outbox.map((item) => (
                    <OutgoingBubble key={item.localId} item={item} onRetry={() => retry(item)} onEdit={() => editFailed(item)} retryDisabled={sending} />
                  ))}
                </>
              )}
            </div>
          </div>

          {/* Composer — hidden when the thread can't be loaded, since a send would only be refused */}
          {!threadFailed && (
            <div className="border-t border-navy/[0.08] bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-5">
              <div className="mx-auto max-w-3xl">
                <QuickReplies onSelect={(t) => setText((prev) => (prev ? `${prev} ${t}` : t))} />
                <div className="mt-2 flex items-end gap-2 rounded-2xl bg-cream p-1.5 pl-4 ring-1 ring-inset ring-navy/10 focus-within:bg-white focus-within:ring-2 focus-within:ring-primary">
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Write a message…"
                    aria-label="Message"
                    rows={1}
                    maxLength={4000}
                    className="max-h-32 flex-1 resize-none bg-transparent py-2.5 text-[15px] text-ink outline-none placeholder:text-muted"
                  />
                  <button
                    onClick={handleSend}
                    disabled={!text.trim() || sending}
                    aria-label={sending ? 'Sending message' : 'Send message'}
                    aria-busy={sending || undefined}
                    className="press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white transition disabled:bg-primary-disabled"
                  >
                    {sending ? <LoadingSpinner size="md" /> : <SendHorizontal size={19} aria-hidden />}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function dayKey(iso: string) {
  return new Date(iso).toDateString();
}

function DaySeparator({ iso }: { iso: string }) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  const label =
    d.toDateString() === today.toDateString()
      ? 'Today'
      : d.toDateString() === yesterday.toDateString()
        ? 'Yesterday'
        : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <div className="my-5 flex justify-center">
      <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-muted ring-1 ring-inset ring-navy/[0.08]">{label}</span>
    </div>
  );
}

// DESIGN.md chat bubbles: flat fill, no shadow. Consecutive messages from one sender are
// grouped (tight spacing), and only the last in a group shows its time.
function MessageBubble({ message, isMine, lastInGroup }: { message: Message; isMine: boolean; lastInGroup: boolean }) {
  const time = new Date(message.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  return (
    <div className={`flex max-w-[80%] flex-col ${isMine ? 'items-end self-end' : 'items-start self-start'} ${lastInGroup ? 'mb-3' : 'mb-1'}`}>
      <div
        className={`whitespace-pre-wrap break-words rounded-[20px] px-4 py-2.5 text-[15px] leading-6 ${
          isMine
            ? `bg-chat-sent-bg text-chat-sent-text ${lastInGroup ? 'rounded-br-md' : ''}`
            : `bg-white text-ink ring-1 ring-inset ring-navy/[0.08] ${lastInGroup ? 'rounded-bl-md' : ''}`
        }`}
      >
        {message.body}
      </div>
      {lastInGroup && <span className="mt-1 px-1 text-[11px] text-muted">{time}</span>}
    </div>
  );
}

// Subtle, non-blocking: sending still works over REST while the live connection retries.
function ConnectionNotice({ status }: { status: 'connecting' | 'live' | 'reconnecting' | 'offline' }) {
  const [show, setShow] = useState(false);
  const visible = status === 'reconnecting' || status === 'offline';
  // Don't flash for blips shorter than a second.
  useEffect(() => {
    if (!visible) return setShow(false);
    const t = setTimeout(() => setShow(true), 1000);
    return () => clearTimeout(t);
  }, [visible]);
  return (
    <div role="status" aria-live="polite" className={show ? 'border-b border-app-border bg-[#F8F9FA] px-4 py-1.5 sm:px-5' : 'sr-only'}>
      {show && (
        <p className="mx-auto flex max-w-3xl items-center gap-2 text-[13px] text-app-muted">
          {status === 'offline' ? (
            <>
              <WifiOff size={14} aria-hidden /> You’re offline. Your messages will stay here until you reconnect.
            </>
          ) : (
            <>
              <LoadingSpinner size="xs" /> Reconnecting to live chat… You can still send messages.
            </>
          )}
        </p>
      )}
    </div>
  );
}

function OutgoingBubble({ item, onRetry, onEdit, retryDisabled }: { item: Outgoing; onRetry: () => void; onEdit: () => void; retryDisabled: boolean }) {
  const failed = item.status === 'failed';
  return (
    <div className="mb-3 flex max-w-[80%] flex-col items-end self-end">
      <div
        className={`whitespace-pre-wrap break-words rounded-[20px] rounded-br-md px-4 py-2.5 text-[15px] leading-6 ${
          failed ? 'bg-white text-ink ring-1 ring-inset ring-[#FDA29B]' : 'bg-chat-sent-bg text-chat-sent-text opacity-70'
        }`}
      >
        {item.body}
      </div>
      {failed ? (
        <div className="mt-1 flex flex-wrap items-center justify-end gap-x-2 gap-y-1 px-1 text-[12px]" role="alert">
          <span className="inline-flex items-center gap-1 font-medium text-[#B42318]">
            <AlertCircle size={13} aria-hidden /> Not sent
          </span>
          <button type="button" onClick={onRetry} disabled={retryDisabled} className="inline-flex items-center gap-1 rounded px-1 font-semibold text-app-accent hover:underline disabled:opacity-50">
            <RotateCcw size={12} aria-hidden /> Retry
          </button>
          <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 rounded px-1 font-semibold text-app-muted hover:text-app-ink hover:underline">
            <Pencil size={12} aria-hidden /> Edit
          </button>
        </div>
      ) : (
        <span className="mt-1 px-1 text-[11px] text-muted">Sending…</span>
      )}
    </div>
  );
}
