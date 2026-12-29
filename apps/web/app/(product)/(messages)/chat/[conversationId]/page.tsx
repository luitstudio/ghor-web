'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown } from 'lucide-react';
import { useProfile } from '@/features/auth/hooks';
import { notificationsKey } from '@/features/notifications/hooks';
import { chatKeys, useConversations, useMessages } from '@/features/chat/hooks';
import { markConversationRead, type Message } from '@/features/chat/api';
import { addMessage, setRead } from '@/features/chat/cache';
import { useChat } from '@/features/chat/ChatContext';
import { useChatDraft, useOutbox } from '@/features/chat/useOutbox';
import { sameDay } from '@/features/chat/time';
import { otherParty } from '@/features/chat/components/ConversationList';
import { ThreadHeader } from '@/features/chat/components/ThreadHeader';
import { ConnectionNotice } from '@/features/chat/components/ConnectionNotice';
import { Bubble, DaySeparator, OutgoingBubble } from '@/features/chat/components/Bubbles';
import { Composer, type ComposerHandle } from '@/features/chat/components/Composer';
import { QuickReplies } from '@/features/chat/components/QuickReplies';
import { ErrorState } from '@/components/app/states';
import { ChatThreadSkeleton, MessagesSkeleton } from '@/components/app/skeletons';
import { appButton, cx } from '@/components/app/ui';

const GROUP_GAP_MS = 5 * 60_000;
/** Within this of the end still counts as reading the latest. */
const NEAR_END = 80;

export default function ChatPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const { data: profile } = useProfile();
  if (!profile) return <ChatThreadSkeleton />;
  return <Thread key={conversationId} conversationId={conversationId} me={profile.id} />;
}

function Thread({ conversationId, me }: { conversationId: string; me: string }) {
  const qc = useQueryClient();
  const chat = useChat();
  const convQuery = useConversations();
  const conversation = convQuery.data?.find((c) => c.id === conversationId);
  const { data, isLoading, error, refetch, isFetching, dataUpdatedAt, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } = useMessages(conversationId);

  // The API sends newest first.
  const messages = useMemo(() => (data?.pages.flatMap((p) => p.items) ?? []).slice().reverse(), [data]);
  const onSent = useCallback((m: Message) => addMessage(qc, m), [qc]);
  const outbox = useOutbox(me, conversationId, chat, onSent);
  const [text, setText] = useChatDraft(me, conversationId);
  const composer = useRef<ComposerHandle>(null);

  // One that did arrive (its answer was lost, or it came back over the socket first).
  const arrived = useMemo(() => new Set(messages.map((m) => m.id)), [messages]);
  const unsent = outbox.items.filter((x) => !arrived.has(x.id));
  const { discard } = outbox;
  const settled = outbox.items.filter((x) => arrived.has(x.id)).map((x) => x.id).join();
  useEffect(() => {
    if (settled) discard(settled.split(','));
  }, [settled, discard]);

  // Opened from a notification or a new enquiry, the thread can be newer than the list.
  const { refetch: refetchList } = convQuery;
  const missing = !!data && !!convQuery.data && !conversation;
  useEffect(() => {
    if (missing) void refetchList();
  }, [missing, refetchList]);

  // ---------------------------------------------------------------- read state
  // Loading the thread marks it read on GHOR; what arrives while it's open and visible is
  // marked here. Then every count (list, menu, bell) is brought up to date.
  const newestUnread = messages.findLast((m) => m.senderId !== me && !m.readAt)?.id;
  useEffect(() => {
    if (!dataUpdatedAt) return;
    let stale = false;
    async function sync() {
      if (document.visibilityState !== 'visible') return;
      try {
        if (newestUnread) await markConversationRead(conversationId);
        if (stale) return;
        await qc.cancelQueries({ queryKey: chatKeys.conversations, exact: true });
        setRead(qc, conversationId, me);
        void qc.invalidateQueries({ queryKey: chatKeys.conversations, exact: true });
        void qc.invalidateQueries({ queryKey: notificationsKey });
      } catch {
        // It stays unread, and is tried again with the next message or visit.
      }
    }
    void sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      stale = true;
      document.removeEventListener('visibilitychange', sync);
    };
    // Not dataUpdatedAt itself: marking read edits the same cached data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, me, newestUnread, !!dataUpdatedAt, qc]);

  // ---------------------------------------------------------------- scrolling
  // The list is laid out from the end (flex-col-reverse: scrollTop 0 is the latest), so
  // earlier messages load above without moving anything. A new one is followed only when
  // it's yours or you're already at the end; otherwise the text you're reading stays put.
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  const [unseen, setUnseen] = useState(0);
  const newest = messages.at(-1);
  const before = useRef<{ id?: string; height: number; pending: number }>({ height: 0, pending: 0 });
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box || !content.current) return;
    const height = content.current.offsetHeight;
    const was = before.current;
    const added = !!was.id && newest?.id !== was.id;
    const sentNow = unsent.length > was.pending;
    if (sentNow) box.scrollTop = 0;
    else if (added && newest!.senderId !== me && box.scrollTop < -NEAR_END) {
      box.scrollTop -= height - was.height;
      setUnseen(messages.length - 1 - messages.findIndex((m) => m.id === was.id) + unseen);
    }
    before.current = { id: newest?.id, height, pending: unsent.length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, unsent.length]);

  function onScroll() {
    const box = scroller.current!;
    const isAway = box.scrollTop < -NEAR_END;
    setAway(isAway);
    if (!isAway) setUnseen(0);
    const fromTop = box.scrollHeight - box.clientHeight + box.scrollTop;
    if (fromTop < 240 && hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }
  function toLatest() {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroller.current?.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  }

  const party = conversation && otherParty(conversation, me);
  const failed = !data && !isLoading;
  const asked = useMemo(() => new Set(messages.filter((m) => m.senderId === me).map((m) => m.body)), [messages, me]);
  const suggest = party?.isSeeker && !!data && !text && (conversation!.listing.availability ?? 'available') === 'available';

  return (
    <>
      <ThreadHeader conversation={conversation} myId={me} failed={failed} />
      <ConnectionNotice status={chat.status} />

      <div className="relative min-h-0 flex-1">
        <div ref={scroller} onScroll={onScroll} tabIndex={0} role="log" aria-label="Messages" className="flex h-full flex-col-reverse overflow-y-auto overscroll-contain outline-none [scrollbar-width:thin] [overflow-anchor:none] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-ink">
          <div ref={content} className={cx('mx-auto flex w-full max-w-[760px] flex-col px-4 pb-2 pt-4 lg:px-6', failed && 'min-h-full justify-center')}>
            {isLoading ? (
              <MessagesSkeleton />
            ) : failed ? (
              <ErrorState
                error={error}
                onRetry={() => refetch()}
                retrying={isFetching}
                title="We couldn’t load this conversation"
                notFound={{ title: 'This conversation isn’t available', description: 'It may have been deleted, or the link may be wrong.' }}
                forbidden={{ title: 'This conversation isn’t yours', description: 'You can only open conversations you’re part of.' }}
                exit={{ href: '/chats', label: 'All messages' }}
              />
            ) : (
              <>
                {hasNextPage && (
                  <button type="button" onClick={() => fetchNextPage()} disabled={isFetchingNextPage} className={cx(appButton('outline'), 'self-center')}>
                    {isFetchingNextPage ? 'Loading…' : isFetchNextPageError ? 'Couldn’t load earlier messages. Try again' : 'Earlier messages'}
                  </button>
                )}
                {!messages.length && !unsent.length && (
                  <div className="py-12 text-center">
                    <p className="text-lg font-semibold text-app-ink">{party?.isSeeker ? 'Ask the owner anything' : 'No messages yet'}</p>
                    <p className="mx-auto mt-1 max-w-xs text-[15px] leading-6 text-app-muted">
                      {party?.isSeeker ? 'Write your own message, or start with a question below.' : 'This renter opened a conversation but hasn’t written anything.'}
                    </p>
                  </div>
                )}
                {messages.map((m, i) => {
                  const next = messages[i + 1];
                  const newDay = !i || !sameDay(messages[i - 1]!.createdAt, m.createdAt);
                  const last = !next || next.senderId !== m.senderId || !sameDay(next.createdAt, m.createdAt) || +new Date(next.createdAt) - +new Date(m.createdAt) > GROUP_GAP_MS;
                  return (
                    <div key={m.id} className="flex flex-col">
                      {newDay && <DaySeparator iso={m.createdAt} />}
                      <Bubble message={m} mine={m.senderId === me} last={last} who={party?.name ?? 'Them'} />
                    </div>
                  );
                })}
                {unsent.map((item) => (
                  <OutgoingBubble
                    key={item.id}
                    item={item}
                    onRetry={() => outbox.retry(item.id)}
                    onEdit={() => {
                      discard([item.id]);
                      setText((t) => (t ? `${item.body}\n${t}` : item.body));
                      composer.current?.focus();
                    }}
                  />
                ))}
              </>
            )}
          </div>
        </div>
        {away && !failed && (
          <button
            type="button"
            onClick={toLatest}
            className="absolute bottom-3 left-1/2 inline-flex h-11 -translate-x-1/2 items-center gap-2 rounded-full border border-app-border bg-white px-4 text-sm font-semibold text-app-ink shadow-pop outline-none hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-ink"
          >
            <ArrowDown size={17} className={unseen ? 'text-app-accent' : undefined} aria-hidden />
            {unseen ? `${unseen} new ${unseen === 1 ? 'message' : 'messages'}` : 'Latest'}
          </button>
        )}
      </div>

      {/* Without the thread a message could only be refused. */}
      {!failed && (
        <Composer
          ref={composer}
          text={text}
          onChange={setText}
          onSend={outbox.send}
          suggestions={
            suggest && (
              <QuickReplies
                asked={asked}
                onSelect={(q) => {
                  setText(q);
                  requestAnimationFrame(() => composer.current?.focus());
                }}
              />
            )
          }
        />
      )}
    </>
  );
}
