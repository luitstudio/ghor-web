'use client';

import { useState } from 'react';
import Link from 'next/link';
import { House, MessageCircle, Search, X } from 'lucide-react';
import type { Conversation } from '../api';
import { useConversations } from '../hooks';
import { listTime } from '../time';
import { EmptyState, ErrorState, SafeImage } from '@/components/app/states';
import { ConversationListSkeleton } from '@/components/app/skeletons';
import { appButton, cx } from '@/components/app/ui';

export function otherParty(c: Conversation, myId?: string) {
  const isSeeker = c.seekerId === myId;
  const person = isSeeker ? c.owner : c.seeker;
  return { isSeeker, person, name: person.fullName ?? (isSeeker ? 'Owner' : 'Renter') };
}

const activity = (c: Conversation) => c.lastMessage?.createdAt ?? c.createdAt;

function matches(c: Conversation, words: string[], myId?: string) {
  const text = [otherParty(c, myId).name, c.listing.title, c.listing.locality, c.lastMessage?.body].join(' ').toLowerCase();
  return words.every((w) => text.includes(w));
}

/** Heading, search and every conversation. Stays mounted beside an open thread on desktop. */
export function ConversationList({ myId, activeId, isOwner }: { myId?: string; activeId?: string; isOwner: boolean }) {
  const { data: conversations, isLoading, error, refetch, isFetching } = useConversations();
  const [query, setQuery] = useState('');
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  // Latest activity first; one with no messages counts from when it was opened.
  const shown = (conversations?.filter((c) => matches(c, words, myId)) ?? []).sort((a, b) => activity(b).localeCompare(activity(a)));

  return (
    <>
      <div className="shrink-0 px-5 pb-3 pt-7 lg:px-6">
        <h1 className="text-[28px] font-semibold leading-[1.2] !tracking-[-0.02em] text-app-ink">Messages</h1>
        {!!conversations?.length && (
          <div className="relative mt-5">
            <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-app-muted" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
              placeholder="Search conversations"
              aria-label="Search conversations by name, property or latest message"
              autoComplete="off"
              className="h-11 w-full rounded-full border border-transparent bg-app-subtle pl-11 pr-11 text-base text-app-ink outline-none transition-colors placeholder:text-app-muted hover:border-app-border focus:border-app-ink focus:bg-white sm:text-[15px] [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-1 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-app-muted outline-none hover:text-app-ink focus-visible:ring-2 focus-visible:ring-app-ink">
                <X size={17} aria-hidden />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:thin]">
        {isLoading ? (
          <ConversationListSkeleton />
        ) : !conversations ? (
          // A failed background refresh keeps the last good list instead.
          <ErrorState compact error={error} onRetry={() => refetch()} retrying={isFetching} title="We couldn’t load your messages" exit={null} />
        ) : !conversations.length ? (
          <EmptyState
            icon={MessageCircle}
            title="No messages yet"
            description={isOwner ? 'When a renter asks about one of your properties, the conversation starts here.' : 'Found a place you like? Choose “Chat with owner” on its page and the conversation appears here.'}
            action={
              <Link href={isOwner ? '/my-listings' : '/'} className={appButton('primary', 'lg')}>
                {isOwner ? 'Go to My listings' : 'Explore properties'}
              </Link>
            }
          />
        ) : !shown.length ? (
          <EmptyState
            compact
            title="No conversations found"
            description={`Nothing matches “${query.trim()}”. Search looks at names, properties and the latest message.`}
            action={<button type="button" onClick={() => setQuery('')} className={appButton('outline')}>Clear search</button>}
          />
        ) : (
          <ul className="pb-4">
            {shown.map((c) => (
              <Row key={c.id} conversation={c} myId={myId} active={c.id === activeId} />
            ))}
          </ul>
        )}
        <p role="status" className="sr-only">
          {words.length && conversations ? `${shown.length} ${shown.length === 1 ? 'conversation' : 'conversations'} found` : ''}
        </p>
      </div>
    </>
  );
}

function Row({ conversation: c, myId, active }: { conversation: Conversation; myId?: string; active: boolean }) {
  const { name } = otherParty(c, myId);
  const cover = c.listing.images?.[0]?.cloudinaryUrl;
  // Being read right now.
  const unread = active ? 0 : (c.unreadCount ?? 0);
  const last = c.lastMessage;
  const at = activity(c);

  return (
    <li className="lg:px-3">
      <Link
        href={`/chat/${c.id}`}
        aria-current={active ? 'page' : undefined}
        className={cx(
          'flex items-center gap-4 px-5 py-3.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-ink lg:rounded-xl lg:px-3',
          active ? 'bg-app-hover' : 'hover:bg-app-subtle',
        )}
      >
        <span className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-app-hover text-app-muted">
          {cover ? (
            <SafeImage fallbackSize="sm" src={cover} alt="" fill sizes="64px" className={cx('object-cover', c.listing.availability === 'rented' && 'grayscale')} />
          ) : (
            <House size={24} strokeWidth={1.4} aria-hidden />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className={cx('truncate text-base text-app-ink', unread ? 'font-bold' : 'font-semibold')}>{name}</span>
            <time dateTime={at} className={cx('shrink-0 text-[13px]', unread ? 'font-semibold text-app-accent' : 'text-app-muted')}>
              {listTime(at)}
            </time>
          </span>
          <span className="block truncate text-sm leading-5 text-app-muted">
            {c.listing.availability === 'rented' && 'Rented · '}
            {c.listing.title}
          </span>
          <span className="mt-0.5 flex items-center justify-between gap-3">
            <span className={cx('truncate text-[15px] leading-6', unread ? 'font-semibold text-app-ink' : 'text-app-muted')}>
              {last ? `${last.senderId === myId ? 'You: ' : ''}${last.body}` : 'No messages yet'}
            </span>
            {unread > 0 && (
              <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-app-accent px-1.5 text-xs font-semibold tabular-nums text-white">
                {unread > 99 ? '99+' : unread}
                <span className="sr-only"> unread</span>
              </span>
            )}
          </span>
        </span>
      </Link>
    </li>
  );
}
