'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Grid2x2, Images, X } from 'lucide-react';
import { cx } from '@/components/ui';
import { useFocusTrap } from '@/components/ui/overlay';
import { SafeImage } from '@/components/app/states';

export type GalleryImage = { id: string; cloudinaryUrl: string };

// Blob URLs (the create-listing preview, before upload) can't go through the image
// optimizer; Cloudinary URLs always do.
const isLocal = (url: string) => url.startsWith('blob:') || url.startsWith('data:');

// Listing photos, consumer pass (2026-12-22).
//  - Desktop: a 1 + 4 mosaic with rounded outer corners and "Show all photos".
//  - Phones: an edge-to-edge swipe strip with a counter and back/share over the photo.
//  - "Show all photos" (or tapping a phone photo) opens the full gallery: every photo in a
//    white, scrolling layout. Tapping one there opens the full-screen viewer (arrows,
//    Escape, keyboard, swipe, counter).
export function PhotoGallery({
  images,
  title,
  overlay,
  mobileActions,
}: {
  images: GalleryImage[];
  title: string;
  /** Badges laid over the first photo. */
  overlay?: ReactNode;
  /** Round buttons over the top of the photo on phones (back / share). */
  mobileActions?: ReactNode;
}) {
  const [tour, setTour] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [mobileIndex, setMobileIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const viewer = useRef<HTMLDivElement>(null);
  const tourRef = useRef<HTMLDivElement>(null);
  useFocusTrap(viewer, open != null);
  useFocusTrap(tourRef, tour && open == null);
  const count = images.length;

  const step = useCallback((d: number) => setOpen((i) => (i == null ? i : (i + d + count) % count)), [count]);

  useEffect(() => {
    if (open == null && !tour) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (open != null) setOpen(null);
        else setTour(false);
      }
      if (open != null && e.key === 'ArrowRight') step(1);
      if (open != null && e.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, tour, step]);

  if (!count) {
    return (
      <div className="relative -mx-5 flex aspect-[4/3] flex-col items-center justify-center gap-2 bg-app-subtle text-app-muted sm:mx-0 sm:aspect-[21/9] sm:rounded-xl">
        <Images size={28} strokeWidth={1.5} aria-hidden />
        <span className="font-semibold">No photos yet</span>
        {mobileActions && <div className="absolute inset-x-4 top-4 flex justify-between sm:hidden">{mobileActions}</div>}
      </div>
    );
  }

  const tiles = images.slice(1, 5);
  // 'priority' preloads (desktop hero only); 'eager' loads early without a <link preload>,
  // for the phone strip's first slide.
  const img = (url: string, alt: string, sizes: string, className: string, load: 'priority' | 'eager' | 'lazy' = 'lazy') => (
    <SafeImage src={url} alt={alt} fill priority={load === 'priority'} loading={load === 'eager' ? 'eager' : undefined} sizes={sizes} unoptimized={isLocal(url)} className={className} />
  );
  const openTour = () => setTour(true);

  return (
    <>
      {/* Phones: edge-to-edge swipe strip */}
      <div className="relative -mx-5 sm:hidden">
        <div
          className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
          onScroll={(e) => {
            const el = e.currentTarget;
            setMobileIndex(Math.round(el.scrollLeft / el.clientWidth));
          }}
        >
          {images.map((image, i) => (
            <button key={image.id} onClick={openTour} className="relative aspect-[4/3] w-full shrink-0 snap-center" aria-label={`Show all ${count} photos`}>
              {/* Hidden from `sm` up, but an eager image still downloads; a tiny size above
                  the breakpoint keeps phones eager and desktop near-free. */}
              {img(image.cloudinaryUrl, i === 0 ? title : '', '(min-width: 640px) 16px, 100vw', 'object-cover', i === 0 ? 'eager' : 'lazy')}
            </button>
          ))}
        </div>
        {mobileActions && <div className="absolute inset-x-4 top-[max(1rem,env(safe-area-inset-top))] flex justify-between">{mobileActions}</div>}
        {overlay && <div className="pointer-events-none absolute bottom-4 left-4">{overlay}</div>}
        <span className="pointer-events-none absolute bottom-4 right-4 rounded-md bg-black/60 px-2.5 py-1 text-xs font-semibold tabular-nums text-white">
          {mobileIndex + 1} / {count}
        </span>
      </div>

      {/* Desktop: mosaic */}
      <div
        className={cx(
          'relative hidden gap-2 overflow-hidden rounded-xl sm:grid',
          tiles.length ? 'grid-cols-4 grid-rows-2' : 'grid-cols-1',
          'h-[min(60vh,440px)] lg:h-[min(62vh,480px)]',
        )}
      >
        <button onClick={() => setOpen(0)} className={cx('group relative overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-ink', tiles.length > 0 && 'col-span-2 row-span-2')} aria-label={`Open photo 1 of ${count}`}>
          {img(images[0]!.cloudinaryUrl, title, '(min-width: 1280px) 560px, (min-width: 640px) 50vw, 100vw', 'object-cover', 'priority')}
          <span aria-hidden className="absolute inset-0 bg-black/0 transition-colors duration-200 group-hover:bg-black/10" />
        </button>
        {tiles.map((image, i) => (
          <button
            key={image.id}
            onClick={() => setOpen(i + 1)}
            className={cx(
              'group relative overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-ink',
              tiles.length === 1 && 'col-span-2 row-span-2',
              tiles.length === 2 && 'col-span-2',
              tiles.length === 3 && i === 2 && 'col-span-2',
            )}
            aria-label={`Open photo ${i + 2} of ${count}`}
          >
            {img(
              image.cloudinaryUrl,
              '',
              tiles.length === 1 || tiles.length === 2 || (tiles.length === 3 && i === 2) ? '(min-width: 1280px) 560px, 50vw' : '(min-width: 1280px) 280px, 25vw',
              'object-cover',
            )}
            <span aria-hidden className="absolute inset-0 bg-black/0 transition-colors duration-200 group-hover:bg-black/10" />
          </button>
        ))}
        {overlay && <div className="pointer-events-none absolute left-4 top-4">{overlay}</div>}
        <button
          onClick={openTour}
          className="absolute bottom-5 right-5 inline-flex h-9 items-center gap-2 rounded-lg border border-app-ink bg-white px-4 text-sm font-semibold text-app-ink outline-none transition-colors hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2"
        >
          <Grid2x2 size={15} strokeWidth={2} aria-hidden /> Show all photos
        </button>
      </div>

      {/* Full gallery: every photo, white and scrolling */}
      {tour && (
        <div ref={tourRef} role="dialog" aria-modal="true" aria-label={`All photos of ${title}`} className="fixed inset-0 z-[60] overflow-y-auto bg-white animate-[ghor-sheet-in_320ms_cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:animate-none">
          <div className="sticky top-0 z-10 flex h-16 items-center justify-between bg-white px-4 sm:px-6">
            <button onClick={() => setTour(false)} aria-label="Close photos" className="inline-flex size-10 items-center justify-center rounded-full text-app-ink outline-none hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-ink">
              <ChevronLeft size={22} strokeWidth={2} aria-hidden />
            </button>
            <span className="text-sm font-semibold text-app-ink">{count} photos</span>
            <span className="size-10" aria-hidden />
          </div>
          <div className="mx-auto max-w-3xl px-4 pb-16 pt-2 sm:px-6">
            <h2 className="sr-only">{title}</h2>
            <div className="grid grid-cols-2 gap-2">
              {images.map((image, i) => (
                // Rhythm: one wide photo, then a pair.
                <button
                  key={image.id}
                  onClick={() => setOpen(i)}
                  aria-label={`Open photo ${i + 1} of ${count}`}
                  className={cx('group relative overflow-hidden bg-app-subtle outline-none focus-visible:ring-2 focus-visible:ring-app-ink', i % 3 === 0 ? 'col-span-2 aspect-[3/2]' : 'aspect-square')}
                >
                  {img(image.cloudinaryUrl, '', i % 3 === 0 ? '(min-width: 768px) 720px, 100vw' : '(min-width: 768px) 360px, 50vw', 'object-cover')}
                  <span aria-hidden className="absolute inset-0 bg-black/0 transition-colors duration-200 group-hover:bg-black/10" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Full-screen viewer */}
      {open != null && (
        <div ref={viewer} role="dialog" aria-modal="true" aria-label="Photo viewer" className="fixed inset-0 z-[70] flex flex-col bg-black animate-[ghor-fade_200ms_ease-out] motion-reduce:animate-none">
          <div className="flex h-16 items-center justify-between px-4 text-white sm:px-6">
            <button onClick={() => setOpen(null)} aria-label="Close photo" className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white">
              <X size={18} aria-hidden /> Close
            </button>
            <span className="text-sm font-semibold tabular-nums">
              {open + 1} / {count}
            </span>
            <span className="w-[84px]" aria-hidden />
          </div>
          <div
            className="relative flex-1"
            onTouchStart={(e) => (touchX.current = e.touches[0]!.clientX)}
            onTouchEnd={(e) => {
              if (touchX.current == null) return;
              const dx = e.changedTouches[0]!.clientX - touchX.current;
              if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
              touchX.current = null;
            }}
          >
            <div key={open} className="absolute inset-x-0 inset-y-4 animate-[ghor-fade_220ms_ease-out] motion-reduce:animate-none sm:inset-x-24 sm:inset-y-10">
              {img(images[open]!.cloudinaryUrl, `${title}, photo ${open + 1}`, '100vw', 'object-contain')}
            </div>
            {count > 1 && (
              <>
                <button onClick={() => step(-1)} aria-label="Previous photo" className="absolute left-5 top-1/2 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 text-white outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white sm:flex">
                  <ChevronLeft size={22} aria-hidden />
                </button>
                <button onClick={() => step(1)} aria-label="Next photo" className="absolute right-5 top-1/2 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 text-white outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white sm:flex">
                  <ChevronRight size={22} aria-hidden />
                </button>
              </>
            )}
          </div>
          <p className="truncate px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 text-center text-sm text-white/70">{title}</p>
        </div>
      )}
    </>
  );
}
