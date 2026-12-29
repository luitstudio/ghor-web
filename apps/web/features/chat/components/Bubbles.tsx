'use client';

import { AlertCircle } from 'lucide-react';
import type { Message } from '../api';
import type { Outgoing } from '../useOutbox';
import { clock, dayLabel } from '../time';
import { cx } from '@/components/app/ui';

const BUBBLE = 'whitespace-pre-wrap rounded-[20px] px-4 py-2.5 text-base leading-6 [overflow-wrap:anywhere]';

export function DaySeparator({ iso }: { iso: string }) {
  return (
    <p className="pb-4 pt-6 text-center text-[13px] font-semibold text-app-muted">
      <time dateTime={iso}>{dayLabel(iso)}</time>
    </p>
  );
}

/** A run of messages from one person shares one time, under the last. */
export function Bubble({ message, mine, last, who }: { message: Message; mine: boolean; last: boolean; who: string }) {
  return (
    <div className={cx('flex max-w-[82%] flex-col sm:max-w-[72%]', mine ? 'items-end self-end' : 'items-start self-start', last ? 'mb-4' : 'mb-1')}>
      <div className={cx(BUBBLE, mine ? 'bg-app-accent text-white' : 'bg-app-hover text-app-ink', last && (mine ? 'rounded-br-md' : 'rounded-bl-md'))}>
        <span className="sr-only">{mine ? 'You' : who}: </span>
        {message.body}
      </div>
      {last && (
        <time dateTime={message.createdAt} className="mt-1 px-1 text-xs text-app-muted">
          {clock(message.createdAt)}
        </time>
      )}
    </div>
  );
}

export function OutgoingBubble({ item, onRetry, onEdit }: { item: Outgoing; onRetry: () => void; onEdit: () => void }) {
  const failed = item.status === 'failed';
  const action = 'min-h-8 rounded font-semibold text-app-ink underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-app-ink';
  return (
    <div className="mb-4 flex max-w-[82%] flex-col items-end self-end sm:max-w-[72%]">
      <div className={cx(BUBBLE, 'rounded-br-md', failed ? 'border border-[#D92D20] bg-white text-app-ink' : 'bg-app-accent text-white opacity-60')}>{item.body}</div>
      {failed ? (
        <div role="alert" className="mt-1.5 flex flex-wrap items-center justify-end gap-x-4 px-1 text-[13px]">
          <span className="inline-flex items-center gap-1.5 text-[#B42318]">
            <AlertCircle size={14} className="shrink-0" aria-hidden /> Not sent. {item.error}
          </span>
          <span className="flex gap-4">
            <button type="button" onClick={onRetry} className={action}>
              Retry
            </button>
            <button type="button" onClick={onEdit} className={action}>
              Edit
            </button>
          </span>
        </div>
      ) : (
        <span className="mt-1 px-1 text-xs text-app-muted">Sending…</span>
      )}
    </div>
  );
}
