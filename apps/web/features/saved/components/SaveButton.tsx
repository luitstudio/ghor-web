'use client';

import { Heart } from 'lucide-react';
import { useProfile } from '@/features/auth/hooks';
import { useSave } from '@/features/saved/hooks';
import { cx } from '@/components/app/ui';

const HEART = 'transition-[transform,fill] duration-200 group-active/save:scale-90 motion-reduce:transition-none motion-reduce:group-active/save:scale-100';

/**
 * The heart. `photo` lies over a photograph, `solid` is the round button on the phone
 * gallery, and `text` is the labelled one on the desktop detail page (styled by the page).
 * Place it beside a card's link, never inside it. Owners get no heart on their own homes
 * (one they saved before stays removable).
 */
export function SaveButton({
  listingId,
  ownerId,
  title,
  look = 'photo',
  className,
}: {
  listingId: string;
  ownerId: string;
  title: string;
  look?: 'photo' | 'solid' | 'text';
  className?: string;
}) {
  const { saved, toggle } = useSave(listingId);
  const { data: viewer, isLoading } = useProfile();
  // Wait to know who is looking, so an owner never sees one flash up.
  if (!saved && (isLoading || viewer?.id === ownerId)) return null;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={look === 'text' ? undefined : saved}
      aria-label={look === 'text' ? undefined : `Save ${title}`}
      className={cx(
        'group/save',
        look === 'photo' &&
          'inline-flex size-11 items-center justify-center rounded-full !outline-none focus-visible:shadow-[inset_0_0_0_2px_#fff,0_0_0_1px_rgba(0,0,0,0.45)]',
        look === 'solid' &&
          'inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-white/95 text-app-ink shadow-lift outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-app-ink',
        className,
      )}
    >
      {look === 'photo' ? (
        <Heart
          size={24}
          strokeWidth={2}
          aria-hidden
          className={cx(
            HEART,
            'text-white [filter:drop-shadow(0_0_1px_rgba(0,0,0,0.35))_drop-shadow(0_1px_2px_rgba(0,0,0,0.25))] group-hover/save:scale-[1.08] motion-reduce:group-hover/save:scale-100',
            saved ? 'fill-app-accent' : 'fill-black/30',
          )}
        />
      ) : (
        <Heart size={look === 'solid' ? 19 : 16} aria-hidden className={cx(HEART, saved && 'fill-app-accent text-app-accent')} />
      )}
      {look === 'text' && (saved ? 'Saved' : 'Save')}
    </button>
  );
}
