'use client';

import Link from 'next/link';
import { Check } from 'lucide-react';
import type { ListingStatus } from '../api';
import { appButton, cx } from '@/components/app/ui';

const STAGES = [
  { name: 'Draft', body: 'Only you can see it.' },
  { name: 'In review', body: 'GHOR checks the photos and details.' },
  { name: 'Published', body: 'Renters can find it in search.' },
];

/** After saving: where the listing really is now (the status GHOR returned), and what's next. */
export function ListingOutcome({ id, status, title, photosNeeded, onEdit, onAnother }: { id: string; status: ListingStatus; title: string; photosNeeded: number; onEdit: () => void; onAnother: () => void }) {
  const stage = status === 'draft' || status === 'rejected' ? 0 : status === 'pending' ? 1 : 2;
  const copy = [
    {
      title: 'Draft saved',
      body: photosNeeded
        ? `“${title}” is in My listings. Add ${photosNeeded} more ${photosNeeded === 1 ? 'photo' : 'photos'} to submit it for review.`
        : `“${title}” is in My listings. Submit it for review when you’re ready.`,
    },
    { title: 'Submitted for review', body: `“${title}” isn’t published yet. We’ll notify you when it’s approved, or if something needs changing.` },
    { title: 'Your listing is published', body: `Renters can now find “${title}”.` },
  ][stage]!;

  return (
    <div className="mx-auto w-full max-w-[520px] px-5 pb-24 pt-10 sm:pt-16">
      <h1 tabIndex={-1} ref={(el) => el?.focus({ preventScroll: true })} className="text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-app-ink outline-none">
        {copy.title}
      </h1>
      <p className="mt-3 text-base leading-6 text-app-muted">{copy.body}</p>

      <ol className="mt-9" aria-label="Listing progress">
        {STAGES.map((s, i) => {
          const done = i < stage;
          const now = i === stage;
          return (
            <li key={s.name} aria-current={now ? 'step' : undefined} className="relative flex gap-4 pb-7 last:pb-0">
              {i < STAGES.length - 1 && <span aria-hidden className={cx('absolute left-[13px] top-7 h-[calc(100%-28px)] w-0.5', done ? 'bg-app-ink' : 'bg-app-border')} />}
              <span
                aria-hidden
                className={cx(
                  'inline-flex size-7 shrink-0 items-center justify-center rounded-full',
                  done ? 'bg-app-ink text-white' : now ? 'border-2 border-app-accent bg-white' : 'border-2 border-app-border bg-white',
                )}
              >
                {done ? <Check size={15} strokeWidth={3} /> : now ? <span className="size-3 rounded-full bg-app-accent" /> : null}
              </span>
              <span>
                <span className={cx('block text-base', now ? 'font-semibold text-app-ink' : done ? 'text-app-ink' : 'text-app-muted')}>
                  {s.name}
                  {now && <span className="ml-2 text-sm font-normal text-app-muted">Now</span>}
                </span>
                <span className="block text-sm text-app-muted">{s.body}</span>
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        {stage === 0 ? (
          <button type="button" onClick={onEdit} className={cx(appButton('dark', 'lg'), '!h-12 !px-6')}>
            Continue editing
          </button>
        ) : (
          <Link href={`/listing/${id}`} className={cx(appButton('dark', 'lg'), '!h-12 !px-6')}>
            View listing
          </Link>
        )}
        <Link href="/my-listings" className={cx(appButton('outline', 'lg'), '!h-12 !px-6')}>
          Go to My listings
        </Link>
      </div>
      {stage > 0 && (
        <button type="button" onClick={onAnother} className="mt-6 text-[15px] font-semibold text-app-ink underline underline-offset-4">
          List another property
        </button>
      )}
    </div>
  );
}
