'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { Eye, Images, MessageCircle, Star, Trash2 } from 'lucide-react';
import type { Listing } from '../api';
import { useDeleteListing, useListingInsights, useUpdateListing } from '../hooks';
import { availability } from '../format';
import { kindLabel, pgFacts, rentUnit } from '../propertyTypes';
import { MIN_PHOTOS, ownerStatus, statusNote } from '../ownerStatus';
import { classifyError, friendlyError } from '@/lib/errors';
import { useAppToast } from '@/components/app/toast';
import { ConfirmationDialog, InlineAlert, LoadingButton, SafeImage } from '@/components/app/states';
import { appButton, cx } from '@/components/app/ui';
import { formatRent } from '@/components/ui';

const DELETE_COPY: Record<Listing['status'], string> = {
  draft: 'Renters have never seen it, so nobody else is affected.',
  pending: 'It will be taken out of review.',
  rejected: 'You won’t be able to edit it or submit it again.',
  approved: 'Renters will no longer find it. If it’s only taken for now, mark it as rented instead, so you can relist it later.',
  rented: 'You won’t be able to relist it.',
};

/** `continueHref` overrides where a draft opens, when newer work on it is kept on this device. */
export function OwnerListingRow({ listing, continueHref, onChanged, onDeleted }: { listing: Listing; continueHref?: string; onChanged: () => void; onDeleted: (id: string) => void }) {
  const update = useUpdateListing(listing.id);
  const remove = useDeleteListing();
  const toast = useAppToast();
  const busy = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { status, title } = listing;
  const s = ownerStatus(status);
  const cover = listing.images[0]?.cloudinaryUrl;
  const live = status === 'approved' && !listing.paused;
  const editHref = `/listing/${listing.id}/edit`;
  const readyDraft = status === 'draft' && listing.images.length >= MIN_PHOTOS && !continueHref;
  const facts = [
    availability(listing.availableFrom)?.replace(/^From /, 'Available from '),
    pgFacts(listing).find((f) => f.key === 'beds')?.label,
  ].filter(Boolean);

  async function setStatus(to: 'pending' | 'approved' | 'rented', undo = false) {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    try {
      const next = await update.mutateAsync({ status: to });
      onChanged();
      if (next.status === 'rented') {
        toast.success('Marked as rented', {
          description: 'Renters no longer see it in search.',
          action: { label: 'Undo', onClick: () => void setStatus('approved', true) },
        });
      } else if (next.status === 'approved') {
        toast.success(undo ? 'Published again' : 'Relisted', { description: listing.paused ? undefined : 'Renters can find it in search.' });
      } else toast.success('Submitted for review', { description: 'It isn’t published yet. We’ll notify you.' });
    } catch (e: unknown) {
      const kind = classifyError(e);
      // It's their own listing, so a refusal means its status changed somewhere else.
      const moved = kind === 'forbidden' || kind === 'notFound';
      const message = moved ? 'This listing changed somewhere else, so that wasn’t done. You’re now seeing its latest status.' : friendlyError(e, 'We couldn’t update this listing. Please try again.');
      // The row may have left the screen by the time Undo fails.
      if (undo) toast.error('We couldn’t undo that', { description: message });
      else setError(message);
      if (moved || kind === 'invalid') onChanged();
    } finally {
      busy.current = false;
    }
  }

  async function deleteListing() {
    if (busy.current) return;
    busy.current = true;
    setDeleteError(null);
    try {
      await remove.mutateAsync(listing.id);
      setConfirming(false);
      onDeleted(listing.id);
      toast.success(status === 'draft' ? 'Draft deleted' : 'Listing deleted');
    } catch (e: unknown) {
      setDeleteError(friendlyError(e, 'We couldn’t delete this listing. Please try again.'));
    } finally {
      busy.current = false;
    }
  }

  const strong = cx(appButton('dark'), '!h-11');
  const plain = cx(appButton('outline'), '!h-11');

  return (
    <article aria-label={title} className="py-7 sm:py-8">
      <div className="grid grid-cols-[104px_minmax(0,1fr)] gap-x-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-x-7">
        <Link
          href={`/listing/${listing.id}`}
          aria-hidden
          tabIndex={-1}
          className="relative block aspect-square overflow-hidden rounded-xl bg-app-subtle sm:row-span-2 sm:aspect-[4/3] sm:self-start"
        >
          {cover ? (
            <SafeImage src={cover} alt="" fill sizes="(min-width: 640px) 220px, 104px" className={cx('object-cover', !live && 'opacity-80', status === 'rented' && 'grayscale')} />
          ) : (
            <span className="flex h-full flex-col items-center justify-center gap-1.5 px-2 text-center text-xs text-app-muted">
              <Images size={22} strokeWidth={1.5} aria-hidden /> No photos yet
            </span>
          )}
        </Link>

        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-app-ink">
            <span aria-hidden className={cx('size-2 shrink-0 rounded-full', listing.paused ? 'bg-[#DC6803]' : s.dot)} />
            {listing.paused ? 'Temporarily hidden' : s.label}
          </p>
          <h2 className="mt-1.5 text-[17px] font-semibold leading-6 tracking-[-0.01em] text-app-ink sm:text-lg">
            <Link href={`/listing/${listing.id}`} className="line-clamp-2 rounded outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-app-ink">
              {title}
            </Link>
          </h2>
          <p className="mt-0.5 text-[15px] leading-6 text-app-muted">
            {kindLabel(listing.propertyType)} in {listing.locality}
          </p>
          <p className="text-[15px] leading-6 text-app-ink">
            <span className="font-semibold">{formatRent(listing.rent)}</span> {rentUnit(listing.propertyType)}
          </p>
          {facts.length > 0 && status !== 'rented' && <p className="text-[15px] leading-6 text-app-muted">{facts.join(' · ')}</p>}
        </div>

        <div className="col-span-2 mt-4 min-w-0 sm:col-span-1 sm:col-start-2 sm:mt-3">
          <p className="max-w-[60ch] text-[15px] leading-6 text-app-muted">{continueHref ? 'Only you can see it. You have newer changes on this device.' : statusNote(listing)}</p>
          {status === 'rejected' && listing.feedback?.message && (
            <div className="mt-3 max-w-[60ch] border-l-2 border-[#D92D20] pl-4">
              <p className="text-sm font-semibold text-app-ink">
                Message from GHOR <span className="font-normal text-app-muted">· {new Date(listing.feedback.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
              </p>
              <p className="mt-0.5 whitespace-pre-line break-words text-[15px] leading-6 text-app-ink">{listing.feedback.message}</p>
            </div>
          )}
          {status !== 'draft' && <Engagement listing={listing} />}

          {error && (
            <InlineAlert tone="error" className="mt-4" onDismiss={() => setError(null)}>
              {error}
            </InlineAlert>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {readyDraft && (
              <LoadingButton variant="dark" className="!h-11" loading={update.isPending} loadingText="Submitting…" onClick={() => setStatus('pending')}>
                Submit for review
              </LoadingButton>
            )}
            {status === 'draft' && (
              <Link href={continueHref ?? editHref} className={readyDraft ? plain : strong}>
                Continue draft
              </Link>
            )}
            {status === 'rejected' && (
              <Link href={editHref} className={strong}>
                Edit and resubmit
              </Link>
            )}
            {status === 'approved' && (
              <LoadingButton variant="dark" className="!h-11" loading={update.isPending} loadingText="Updating…" onClick={() => setStatus('rented')}>
                Mark as rented
              </LoadingButton>
            )}
            {status === 'rented' && (
              <LoadingButton variant="dark" className="!h-11" loading={update.isPending} loadingText="Relisting…" onClick={() => setStatus('approved')}>
                Relist
              </LoadingButton>
            )}
            {status !== 'draft' && status !== 'rejected' && (
              <Link href={editHref} className={plain}>
                Edit
              </Link>
            )}
            <Link href={`/listing/${listing.id}`} className={plain}>
              {live ? 'View' : 'Preview'}
            </Link>
            <button type="button" onClick={() => setConfirming(true)} aria-label={`Delete ${title}`} title="Delete" className={cx(appButton('ghost', 'icon'), '!size-11 !text-app-muted hover:!text-[#B42318] sm:ml-auto')}>
              <Trash2 size={18} aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <ConfirmationDialog
        open={confirming}
        onClose={() => {
          setConfirming(false);
          setDeleteError(null);
        }}
        onConfirm={deleteListing}
        tone="destructive"
        title={status === 'draft' ? 'Delete this draft?' : 'Delete this listing?'}
        description={`“${title}” will be removed from My listings. ${DELETE_COPY[status]} This can’t be undone.`}
        cancelLabel="Keep it"
        confirmLabel={status === 'draft' ? 'Delete draft' : 'Delete listing'}
        pendingLabel="Deleting…"
        pending={remove.isPending}
        error={deleteError}
      />
    </article>
  );
}

/** Counts GHOR actually recorded. Nothing is shown when they can't be loaded, or for a
 *  listing renters have never been able to open. */
function Engagement({ listing }: { listing: Listing }) {
  const { data } = useListingInsights(listing.id, true);
  const public_ = listing.status === 'approved' || listing.status === 'rented';
  if (!data) return public_ ? <div className="mt-3 h-6" /> : null;
  const { views, inquiries } = data.totals;
  if (!public_ && !views && !inquiries) return null;
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px] leading-6 text-app-ink">
      <span className="inline-flex items-center gap-1.5">
        <Eye size={17} strokeWidth={1.75} className="text-app-muted" aria-hidden /> {views.toLocaleString('en-IN')} {views === 1 ? 'view' : 'views'}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <MessageCircle size={17} strokeWidth={1.75} className="text-app-muted" aria-hidden /> {inquiries.toLocaleString('en-IN')} {inquiries === 1 ? 'enquiry' : 'enquiries'}
      </span>
      {listing.avgRating != null && (
        <span className="inline-flex items-center gap-1.5">
          <Star size={15} className="fill-app-ink" aria-hidden /> {listing.avgRating.toFixed(1)}
          <span className="text-app-muted">
            ({listing.reviewCount} {listing.reviewCount === 1 ? 'review' : 'reviews'})
          </span>
        </span>
      )}
      <Link href={`/listing/${listing.id}#insights`} aria-label={`Insights for ${listing.title}`} className="rounded font-semibold underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-app-ink">
        Insights
      </Link>
    </p>
  );
}
