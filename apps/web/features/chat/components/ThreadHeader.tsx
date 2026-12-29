'use client';

import Link from 'next/link';
import { ArrowLeft, ChevronRight, House } from 'lucide-react';
import type { Conversation } from '../api';
import { otherParty } from './ConversationList';
import { rentUnit } from '@/features/listings/propertyTypes';
import { SafeImage } from '@/components/app/states';
import { AppAvatar, AppSkeleton, cx } from '@/components/app/ui';
import { formatRent } from '@/components/ui';

/** Who this is with, and which home it's about. One row on desktop, two on phones. */
export function ThreadHeader({ conversation, myId, failed }: { conversation?: Conversation; myId?: string; failed: boolean }) {
  const party = conversation && otherParty(conversation, myId);
  return (
    <header className="shrink-0 border-b border-app-border-soft lg:flex lg:h-[84px] lg:items-center lg:justify-between lg:gap-6 lg:px-6">
      <div className="flex h-16 min-w-0 items-center gap-3 px-3 lg:h-auto lg:px-0">
        <Link href="/chats" aria-label="Back to messages" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-app-ink outline-none hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-ink lg:hidden">
          <ArrowLeft size={21} aria-hidden />
        </Link>
        {party ? (
          <>
            <AppAvatar name={party.person.fullName} size="md" />
            <div className="min-w-0">
              <h2 className="truncate text-[17px] font-semibold leading-6 text-app-ink">{party.name}</h2>
              <p className="truncate text-sm leading-5 text-app-muted">
                {party.isSeeker ? 'Owner' : 'Renter'}
                {party.person.phoneVerified && ' · Phone verified'}
              </p>
            </div>
          </>
        ) : failed ? (
          <h2 className="text-[17px] font-semibold text-app-ink">Conversation</h2>
        ) : (
          <>
            <AppSkeleton className="size-10 !rounded-full" />
            <AppSkeleton className="h-5 w-36" />
          </>
        )}
      </div>
      {conversation && <PropertyStrip listing={conversation.listing} isSeeker={party!.isSeeker} />}
    </header>
  );
}

function PropertyStrip({ listing, isSeeker }: { listing: Conversation['listing']; isSeeker: boolean }) {
  const { availability = 'available', viewable = true } = listing;
  const hidden = isSeeker && availability === 'unavailable';
  const cover = listing.images?.[0]?.cloudinaryUrl;
  const state = availability === 'rented' ? 'Rented' : availability === 'unavailable' && !isSeeker ? (viewable ? 'Not published' : 'Deleted') : null;
  const frame = 'flex min-w-0 items-center gap-3 border-t border-app-border-soft px-5 py-2.5 lg:max-w-[380px] lg:rounded-xl lg:border lg:border-app-border lg:py-2 lg:pl-2 lg:pr-3';
  const body = (
    <>
      <span className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-app-hover text-app-muted">
        {cover ? <SafeImage fallbackSize="sm" src={cover} alt="" fill sizes="48px" className={cx('object-cover', state && 'grayscale')} /> : <House size={20} strokeWidth={1.5} aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold leading-5 text-app-ink">{listing.title}</span>
        <span className="block truncate text-sm leading-5 text-app-muted">
          {hidden ? (
            'You can still read and send messages'
          ) : (
            <>
              {state && <span className="font-semibold text-app-ink">{state} · </span>}
              {formatRent(listing.rent)} {rentUnit(listing.propertyType ?? 'room')}
            </>
          )}
        </span>
      </span>
      {viewable && <ChevronRight size={18} className="shrink-0 text-app-muted" aria-hidden />}
    </>
  );
  return viewable ? (
    <Link href={`/listing/${listing.id}`} aria-label={`View listing: ${listing.title}`} className={cx(frame, 'outline-none transition-colors hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-ink')}>
      {body}
    </Link>
  ) : (
    <div className={frame}>{body}</div>
  );
}
