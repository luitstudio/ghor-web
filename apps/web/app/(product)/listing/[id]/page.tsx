'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Clock,
  Flag,
  GraduationCap,
  IndianRupee,
  MessageCircle,
  Pencil,
  Phone,
  Share2,
  ShieldCheck,
  Zap,
  XCircle,
} from 'lucide-react';
import type { Listing } from '@/features/listings/api';
import { useListing, useUpdateListing } from '@/features/listings/hooks';
import { useCreateConversation } from '@/features/chat/hooks';
import { useProfile } from '@/features/auth/hooks';
import { useRequireAuth } from '@/features/auth/session';
import { ReportDialog } from '@/features/reports/components/ReportDialog';
import { RatingDisplay } from '@/features/reviews/components/RatingDisplay';
import { ReviewsSection } from '@/features/reviews/components/ReviewsSection';
import { SaveButton } from '@/features/saved/components/SaveButton';
import { SimilarListings } from '@/features/listings/components/SimilarListings';
import { ListingInsights } from '@/features/listings/components/ListingInsights';
import { PhotoGallery } from '@/features/listings/components/PhotoGallery';
import {
  AboutText,
  AmenityList,
  DetailSection,
  ListingHeadline,
  PgDetailsList,
  PriceHeading,
  formatAvailable,
} from '@/features/listings/components/ListingDetailView';
import { kindDescription, kindLabel, pgFacts, pgSummary, rentUnit } from '@/features/listings/propertyTypes';
import { approvalInfo } from '@/features/listings/approval';
import { availability } from '@/features/listings/format';
import { SampleListingNotice, isSampleListing } from '@/features/listings/sample';
import { useOwner } from '@/features/owners/hooks';
import { describeLastActive, describeResponseTime } from '@/features/owners/api';
import { trackEvent } from '@/lib/analytics';
import { friendlyError } from '@/lib/errors';
import { useAppToast } from '@/components/app/toast';
import { ErrorState } from '@/components/app/states';
import { ListingDetailSkeleton } from '@/components/app/skeletons';
import { IconButton, StatusBadge, cx, formatRent } from '@/components/ui';
import { AppAvatar as Avatar } from '@/components/app/ui';

const STATUS_DONE: Record<string, string> = {
  pending: 'Submitted for review — we’ll notify you when it’s live.',
  rented: 'Marked as rented. It’s hidden from search.',
  approved: 'Listed again. Renters can find it now.',
};

const LocationMap = dynamic(() => import('@/features/listings/components/LocationMap'), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full rounded-none" />,
});

export default function ListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: listing, isLoading, error: loadError, refetch, isFetching } = useListing(id);
  const { data: profile } = useProfile();
  const updateListing = useUpdateListing(id);
  const createConversation = useCreateConversation();
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [shared, setShared] = useState(false);
  // Hooks must run before the early returns below, so this keys off listing?.ownerId.
  const { data: owner } = useOwner(listing?.ownerId);
  const toast = useAppToast();
  const { signedIn, requireAuth } = useRequireAuth();

  function dial({ id: listingId, owner: { phone } }: Listing) {
    trackEvent({ eventName: 'contact_tap', listingId, channel: 'call' });
    if (!phone) {
      setError("This owner hasn't added a phone number yet. Send them a message instead.");
      return;
    }
    window.location.href = `tel:${phone}`;
  }

  // A guest who tapped Chat, Call or Report has signed in, and this page now has
  // ?intent=…: finish that action once (never for the owner's own listing), then drop the
  // parameter.
  const intent = useSearchParams().get('intent');
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current || !intent || !signedIn || !listing || !profile) return;
    resumed.current = true;
    router.replace(`/listing/${listing.id}`, { scroll: false });
    if (profile.id === listing.ownerId) {
      toast.info('This is your own listing');
      return;
    }
    if (intent === 'report') setReportOpen(true);
    if (intent === 'call') {
      // The copy on screen may still be the guest's, without the owner's number.
      refetch().then(({ data }) => {
        if (data?.owner.phone) toast.success('You’re logged in', { description: 'Opening your phone app. If nothing happens, tap Call owner.' });
        if (data) dial(data);
      });
    }
    if (intent === 'chat') {
      trackEvent({ eventName: 'contact_tap', listingId: listing.id, channel: 'chat' });
      createConversation
        .mutateAsync(listing.id)
        .then((conversation) => router.push(`/chat/${conversation.id}`))
        .catch((e: unknown) => setError(friendlyError(e, 'We couldn’t open a chat with this owner. Please try again.')));
    }
  }, [intent, signedIn, listing, profile, router, createConversation, refetch, toast]);

  if (isLoading) return <ListingDetailSkeleton />;
  if (!listing) {
    // 404 = property unavailable; 403 = someone else's draft; anything else is transient
    // (offline, timeout, 5xx) and gets a real retry instead of a false "unavailable".
    return (
      <div className="mx-auto max-w-7xl px-5 sm:px-6">
        <ErrorState
          headingLevel={1}
          error={loadError}
          onRetry={() => refetch()}
          retrying={isFetching}
          title="We couldn’t load this home"
          notFound={{ title: 'This home isn’t available', description: 'It may have been rented or removed, or it’s still being reviewed by GHOR.' }}
          forbidden={{ title: 'This listing is private', description: 'Only its owner can see it while it’s a draft or in review.' }}
          className="min-h-[60dvh] justify-center"
        />
      </div>
    );
  }

  const isOwner = profile?.id === listing.ownerId;
  const amenities = Object.entries(listing.amenities ?? {})
    .filter(([, on]) => on)
    .map(([key]) => key);
  // A PG that states its bathroom already says so under "About the PG"; don't repeat it.
  const shownAmenities = listing.propertyType === 'pg' && listing.pgBathroom ? amenities.filter((a) => a !== 'attached_bath') : amenities;
  const responseTime = describeResponseTime(owner?.responseTimeMinutes ?? null);
  const lastActive = describeLastActive(listing.owner.lastActiveAt);
  // "Available now" / "Available from 5 Jan 2027"
  const available = formatAvailable(listing.availableFrom)?.replace(/^From /, 'Available from ') ?? null;
  const ownerName = listing.owner.fullName ?? 'Owner';

  async function handleStatusChange(status: 'pending' | 'approved' | 'rented') {
    setError(null);
    try {
      await updateListing.mutateAsync({ status });
      toast.success(STATUS_DONE[status] ?? 'Listing updated');
    } catch (e: unknown) {
      setError(friendlyError(e, 'We couldn’t update this listing. Please try again.'));
    }
  }

  function openReport() {
    if (requireAuth({ reason: 'report', next: `/listing/${listing!.id}?intent=report` })) setReportOpen(true);
  }

  async function handleChat() {
    // Guests sign in first and come back to this listing with the chat opening.
    if (!requireAuth({ reason: 'chat', next: `/listing/${listing!.id}?intent=chat` })) return;
    // The core conversion event (root CLAUDE.md §4) — counted on tap, before the
    // conversation request, so a failed request still shows up as intent.
    trackEvent({ eventName: 'contact_tap', listingId: listing!.id, channel: 'chat' });
    setError(null);
    try {
      const conversation = await createConversation.mutateAsync(listing!.id);
      router.push(`/chat/${conversation.id}`);
    } catch (e: unknown) {
      setError(friendlyError(e, 'We couldn’t open a chat with this owner. Please try again.'));
    }
  }

  function handleCall() {
    // The owner's number is only shared with signed-in renters (apps/api withholds it).
    // Non-null: only ever runs after the `!listing` guard above.
    if (requireAuth({ reason: 'call', next: `/listing/${listing!.id}?intent=call` })) dial(listing!);
  }

  // Share listing (root CLAUDE.md §2): native share sheet where available, else copy link.
  async function handleShare() {
    const url = window.location.href;
    const text = `${listing!.title} — ${formatRent(listing!.rent)} ${rentUnit(listing!.propertyType)} in ${listing!.locality}, on GHOR`;
    trackEvent({ eventName: 'listing_shared', listingId: listing!.id });
    try {
      if (navigator.share) await navigator.share({ title: listing!.title, text, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        toast.success('Link copied — paste it anywhere to share');
        setTimeout(() => setShared(false), 2000);
      }
    } catch {
      // user dismissed the share sheet
    }
  }

  const statusAction =
    listing.status === 'draft' ? { label: 'Submit for review', to: 'pending' as const, variant: 'primary' as const } :
    listing.status === 'rejected' ? { label: 'Resubmit for review', to: 'pending' as const, variant: 'primary' as const } :
    listing.status === 'approved' ? { label: 'Mark as rented', to: 'rented' as const, variant: 'navy' as const } :
    listing.status === 'rented' ? { label: 'Mark as available again', to: 'approved' as const, variant: 'primary' as const } :
    null;

  const ownerBanner: Record<string, { tone: string; icon: typeof Clock; title: string; body: string } | undefined> = {
    draft: { tone: 'bg-white ring-1 ring-inset ring-navy/10 text-body', icon: Pencil, title: 'Draft — only you can see this', body: 'Add at least 3 photos, then submit it for review.' },
    pending: { tone: 'bg-warning-pale text-warning-deep', icon: Clock, title: 'In review', body: 'We check every listing before it goes live. You’ll get a notification when it’s approved.' },
    rejected: { tone: 'bg-destructive-pale text-destructive-pressed', icon: XCircle, title: 'Needs changes', body: listing.feedback?.message ? `Message from GHOR: ${listing.feedback.message}` : 'This listing wasn’t approved. Edit the details, then resubmit it for review.' },
    rented: { tone: 'bg-navy text-white', icon: Check, title: 'Marked as rented', body: 'It’s hidden from search. Mark it available again when the room frees up.' },
  };
  const hidden = { tone: 'bg-warning-pale text-warning-deep', icon: Clock, title: 'Temporarily hidden', body: 'GHOR has hidden this from renters while we check it. We’ll notify you when that changes.' };
  const banner = !isOwner ? undefined : listing.paused ? hidden : ownerBanner[listing.status];

  const kind = kindLabel(listing.propertyType);
  const approval = listing.status === 'approved' ? approvalInfo(listing) : null;
  const ghost =
    'inline-flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm font-semibold text-app-ink underline underline-offset-4 outline-none transition-colors hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-ink';

  return (
    <div className="pb-32 lg:pb-24">
      <div className="mx-auto max-w-[1180px] px-5 sm:px-6 md:px-10">
        {/* Title row (desktop) and gallery. On phones the photo comes first. */}
        <div className="flex flex-col">
          <div className="order-2 pt-6 sm:order-1 sm:flex sm:items-end sm:justify-between sm:gap-6 sm:pb-6">
            <h1 className="text-[26px] font-semibold leading-[1.2] tracking-[-0.015em] text-app-ink">{listing.title}</h1>
            <div className="hidden shrink-0 items-center gap-1 sm:flex">
              <button onClick={handleShare} className={ghost}>
                {shared ? <Check size={16} aria-hidden /> : <Share2 size={16} aria-hidden />} {shared ? 'Link copied' : 'Share'}
              </button>
              {!isOwner && <SaveButton look="text" listingId={listing.id} ownerId={listing.ownerId} title={listing.title} className={ghost} />}
              {!isOwner && (
                <button onClick={openReport} className={ghost}>
                  <Flag size={15} aria-hidden /> Report
                </button>
              )}
            </div>
          </div>
          <div className="order-1 sm:order-2">
            <PhotoGallery
              images={listing.images}
              title={listing.title}
              mobileActions={
                <>
                  <IconButton icon={ArrowLeft} label="Back" tone="solid" onClick={() => router.back()} />
                  <div className="flex gap-2.5">
                    <IconButton icon={shared ? Check : Share2} label={shared ? 'Link copied' : 'Share listing'} tone="solid" onClick={handleShare} />
                    {!isOwner && <SaveButton look="solid" listingId={listing.id} ownerId={listing.ownerId} title={listing.title} />}
                  </div>
                </>
              }
            />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-x-20 sm:mt-10 lg:grid-cols-[minmax(0,1fr)_372px]">
          {/* ---------------------------------------------------- Main column */}
          <div className="min-w-0">
            {banner && (
              <div className={cx('mb-8 flex items-start gap-3 rounded-xl p-4', banner.tone)}>
                <banner.icon size={20} className="mt-0.5 shrink-0" aria-hidden />
                <div>
                  <p className="font-semibold">{banner.title}</p>
                  <p className="text-sm opacity-90">{banner.body}</p>
                </div>
              </div>
            )}

            <ListingHeadline
              showTitle={false}
              title={listing.title}
              propertyType={listing.propertyType}
              locality={listing.locality}
              city={listing.city}
              approval={approval}
              propertyVerified={listing.propertyVerified}
              rating={
                listing.avgRating != null && listing.reviewCount > 0 ? (
                  <a href="#reviews" className="font-semibold underline-offset-4 hover:underline">
                    <RatingDisplay avgRating={listing.avgRating} reviewCount={listing.reviewCount} />
                  </a>
                ) : null
              }
            />
            <p className="mt-1 text-base text-app-ink">
              {[kindDescription(listing.propertyType), ...pgSummary(listing), available, listing.deposit != null ? `Deposit ${formatRent(listing.deposit)}` : null]
                .filter(Boolean)
                .join(' · ')}
            </p>

            {isSampleListing(listing.id) && <SampleListingNotice listingId={listing.id} className="mt-6" />}

            {/* Owner strip — the person, right under the facts */}
            <Link href={`/owner/${listing.ownerId}`} className="group mt-8 flex items-center gap-4 border-t border-app-border-soft py-6 outline-none focus-visible:ring-2 focus-visible:ring-app-ink">
              <Avatar name={listing.owner.fullName} size="md" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-app-ink group-hover:underline">Listed by {ownerName}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-app-muted">
                  {listing.owner.phoneVerified && <span>Phone verified</span>}
                  {responseTime && <span>{responseTime}</span>}
                  {!responseTime && lastActive && <span>{lastActive}</span>}
                  {!listing.owner.phoneVerified && !responseTime && !lastActive && <span>Property owner</span>}
                </p>
              </div>
            </Link>

            {/* Highlights: only what the data backs. */}
            <ul className="space-y-6 border-t border-app-border-soft py-8">
              <li className="flex gap-5">
                <IndianRupee size={24} strokeWidth={1.5} className="mt-0.5 shrink-0 text-app-ink" aria-hidden />
                <div>
                  <p className="font-semibold text-app-ink">No brokerage, no viewing fee</p>
                  <p className="text-sm text-app-muted">You deal directly with the owner. GHOR never charges renters.</p>
                </div>
              </li>
              {listing.owner.phoneVerified && (
                <li className="flex gap-5">
                  <BadgeCheck size={24} strokeWidth={1.5} className="mt-0.5 shrink-0 text-app-ink" aria-hidden />
                  <div>
                    <p className="font-semibold text-app-ink">Owner’s phone is verified</p>
                    <p className="text-sm text-app-muted">{ownerName.split(' ')[0]} signed in with a one-time code sent to their number.</p>
                  </div>
                </li>
              )}
              {approval && (
                <li className="flex gap-5">
                  {approval.automatic ? <Zap size={24} strokeWidth={1.5} className="mt-0.5 shrink-0 text-app-ink" aria-hidden /> : <ShieldCheck size={24} strokeWidth={1.5} className="mt-0.5 shrink-0 text-app-ink" aria-hidden />}
                  <div>
                    <p className="font-semibold text-app-ink">{approval.label}</p>
                    <p className="text-sm text-app-muted">{approval.description}</p>
                  </div>
                </li>
              )}
            </ul>


            {listing.description && (
              <DetailSection title="About this place">
                <AboutText text={listing.description} />
              </DetailSection>
            )}

            {pgFacts(listing).length > 0 && (
              <DetailSection title="About the PG">
                <PgDetailsList listing={listing} />
              </DetailSection>
            )}

            {shownAmenities.length > 0 && (
              <DetailSection title="What this place offers">
                <AmenityList amenities={shownAmenities} />
              </DetailSection>
            )}

            {listing.institutions.length > 0 && (
              <DetailSection title="Nearby">
                <ul className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
                  {listing.institutions.map((tag) => (
                    <li key={tag.institution.id} className="flex items-center gap-4 text-base text-app-ink">
                      <GraduationCap size={24} strokeWidth={1.5} className="shrink-0" aria-hidden /> {tag.institution.name}
                    </li>
                  ))}
                </ul>
              </DetailSection>
            )}

            {listing.latitude != null && listing.longitude != null && (
              <DetailSection title="Where you’ll be" id="location">
                <p className="-mt-2 mb-5 text-base text-app-ink">
                  {listing.locality}, {listing.city}
                  <span className="block text-sm text-app-muted">Approximate area. The owner shares the exact address when you arrange a visit.</span>
                </p>
                <div className="relative isolate h-72 overflow-hidden rounded-xl sm:h-[400px]">
                  <LocationMap lat={listing.latitude} lng={listing.longitude} />
                </div>
              </DetailSection>
            )}

            <ReviewsSection listingId={listing.id} avgRating={listing.avgRating} reviewCount={listing.reviewCount} />

            {/* Meet the owner — a person, not a card */}
            <DetailSection title="Meet the owner">
              <div className="flex items-center gap-5">
                <Avatar name={listing.owner.fullName} size="xl" />
                <div className="min-w-0 flex-1">
                  <p className="text-[22px] font-semibold tracking-[-0.01em] text-app-ink">{ownerName}</p>
                  <p className="text-sm text-app-muted">
                    Property owner{owner ? ` · on GHOR since ${new Date(owner.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}` : ''}
                  </p>
                </div>
              </div>
              {(listing.owner.phoneVerified || listing.owner.idVerificationStatus === 'verified' || responseTime || owner?.responseRate != null || lastActive || (owner && owner.reviewCount > 0)) && (
                <ul className="mt-6 grid grid-cols-1 gap-x-8 gap-y-3 text-[15px] text-app-ink sm:grid-cols-2">
                  {listing.owner.phoneVerified && <li className="flex items-center gap-2.5"><BadgeCheck size={18} strokeWidth={1.75} className="shrink-0" aria-hidden /> Phone verified</li>}
                  {listing.owner.idVerificationStatus === 'verified' && <li className="flex items-center gap-2.5"><ShieldCheck size={18} strokeWidth={1.75} className="shrink-0" aria-hidden /> ID verified by GHOR</li>}
                  {responseTime && <li className="flex items-center gap-2.5"><MessageCircle size={18} strokeWidth={1.75} className="shrink-0" aria-hidden /> {responseTime}</li>}
                  {owner?.responseRate != null && <li className="flex items-center gap-2.5"><Check size={18} strokeWidth={1.75} className="shrink-0" aria-hidden /> Replies to {owner.responseRate}% of enquiries</li>}
                  {lastActive && <li className="flex items-center gap-2.5"><Clock size={18} strokeWidth={1.75} className="shrink-0" aria-hidden /> {lastActive}</li>}
                  {owner && owner.reviewCount > 0 && (
                    <li className="flex items-center gap-2.5"><RatingDisplay avgRating={owner.avgRating} reviewCount={owner.reviewCount} size="sm" /> across their listings</li>
                  )}
                </ul>
              )}
              <Link
                href={`/owner/${listing.ownerId}`}
                className="mt-7 inline-flex h-12 items-center rounded-lg border border-app-ink px-5 text-[15px] font-semibold text-app-ink outline-none transition-colors hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2"
              >
                View {ownerName.split(' ')[0]}’s profile
              </Link>
            </DetailSection>

            {!isOwner && (
              <DetailSection title="Before you visit">
                <ul className="space-y-5 text-[15px] leading-6 text-app-ink">
                  <li>
                    <strong className="font-semibold">See the place before paying anything.</strong>{' '}
                    <span className="text-app-muted">GHOR never charges renters, and owners here shouldn’t ask for a fee to show a room.</span>
                  </li>
                  <li>
                    <strong className="font-semibold">Get the exact address in chat.</strong>{' '}
                    <span className="text-app-muted">Visit in daylight, and take someone with you if you can.</span>
                  </li>
                  <li>
                    <strong className="font-semibold">Agree the details in writing.</strong>{' '}
                    <span className="text-app-muted">Rent, deposit, and what’s included — electricity, water, Wi-Fi — before you move in.</span>
                  </li>
                </ul>
                <button onClick={openReport} className="mt-7 inline-flex items-center gap-2 text-[15px] font-semibold text-app-ink underline underline-offset-4">
                  <Flag size={15} aria-hidden /> Report this listing
                </button>
              </DetailSection>
            )}

            {/* Owner-only: their listing's stats. */}
            {isOwner && <ListingInsights listingId={listing.id} />}
          </div>

          {/* ---------------------------------------------------- Contact card */}
          <aside className="hidden lg:block">
            <div className="sticky top-28 mb-10 rounded-xl border border-app-border p-6 shadow-panel">
              <PriceHeading rent={listing.rent} deposit={listing.deposit} propertyType={listing.propertyType} />
              <dl className="mt-6 grid grid-cols-2 overflow-hidden rounded-lg border border-[#B0B0B0] text-app-ink">
                <div className="px-3 py-2.5">
                  <dt className="text-[10px] font-bold uppercase tracking-wider">Type</dt>
                  <dd className="text-sm">{kindDescription(listing.propertyType)}</dd>
                </div>
                <div className="border-l border-[#B0B0B0] px-3 py-2.5">
                  <dt className="text-[10px] font-bold uppercase tracking-wider">Move-in</dt>
                  <dd className="text-sm">{available?.replace(/^Available from /, '') ?? 'Ask the owner'}</dd>
                </div>
              </dl>
              {error && <p role="alert" className="mt-4 rounded-lg bg-[#FFF8F6] px-3 py-2 text-sm text-[#C13515]">{error}</p>}
              <div className="mt-4 space-y-3">
                {isOwner ? (
                  <>
                    <div className="flex items-center justify-between rounded-lg bg-app-subtle px-4 py-3">
                      <span className="text-sm font-semibold text-app-muted">Status</span>
                      <StatusBadge status={listing.status} />
                    </div>
                    <Link href={`/listing/${listing.id}/edit`} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-app-ink text-[15px] font-semibold text-app-ink transition-colors hover:bg-app-subtle">
                      <Pencil size={17} aria-hidden /> Edit details
                    </Link>
                    {statusAction && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(statusAction.to)}
                        disabled={updateListing.isPending}
                        className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-app-ink text-[15px] font-semibold text-white transition-colors hover:bg-black disabled:opacity-60"
                      >
                        {updateListing.isPending ? 'Updating…' : statusAction.label}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleChat}
                      disabled={createConversation.isPending}
                      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-app-accent text-base font-semibold text-white outline-none transition-colors hover:bg-app-accent-hover focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2 disabled:opacity-60"
                    >
                      <MessageCircle size={18} aria-hidden /> {createConversation.isPending ? 'Opening chat…' : 'Chat with owner'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCall}
                      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-app-ink text-base font-semibold text-app-ink outline-none transition-colors hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2"
                    >
                      <Phone size={17} aria-hidden /> Call owner
                    </button>
                  </>
                )}
              </div>
              {!isOwner && (
                <p className="mt-4 text-center text-sm text-app-muted">
                  {signedIn ? 'Free to contact · no brokerage' : 'Sign in to contact the owner · it’s free'}
                </p>
              )}
            </div>
          </aside>
        </div>

        {!isOwner && <SimilarListings listingId={listing.id} />}
      </div>

      {/* ---------------------------------------------------- Mobile sticky bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-app-border-soft bg-white px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:hidden">
        {error && <p role="alert" className="mb-2 text-sm text-[#C13515]">{error}</p>}
        {isOwner ? (
          <div className="flex items-center gap-3">
            <StatusBadge status={listing.status} />
            <Link href={`/listing/${listing.id}/edit`} className="ml-auto inline-flex h-12 items-center gap-2 rounded-lg border border-app-ink px-4 text-[15px] font-semibold text-app-ink">
              <Pencil size={16} aria-hidden /> Edit
            </Link>
            {statusAction && (
              <button type="button" onClick={() => handleStatusChange(statusAction.to)} disabled={updateListing.isPending} className="inline-flex h-12 items-center rounded-lg bg-app-ink px-4 text-[15px] font-semibold text-white disabled:opacity-60">
                {statusAction.to === 'pending' ? 'Submit' : statusAction.to === 'rented' ? 'Mark rented' : 'Relist'}
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="min-w-0">
              <p className="leading-tight text-app-ink">
                <span className="text-base font-semibold">{formatRent(listing.rent)}</span>
                <span className="text-sm"> {rentUnit(listing.propertyType)}</span>
              </p>
              <p className="mt-0.5 truncate text-[13px] text-app-muted underline-offset-2">
                {kind} · {availability(listing.availableFrom)?.replace(/^From /, 'Available from ') ?? (listing.deposit != null ? `Deposit ${formatRent(listing.deposit)}` : 'No brokerage')}
              </p>
            </div>
            <button onClick={handleCall} aria-label="Call owner" className="ml-auto inline-flex size-12 shrink-0 items-center justify-center rounded-lg border border-app-ink text-app-ink active:bg-app-subtle">
              <Phone size={18} aria-hidden />
            </button>
            <button
              type="button"
              onClick={handleChat}
              disabled={createConversation.isPending}
              className="inline-flex h-12 shrink-0 items-center gap-2 rounded-lg bg-app-accent px-5 text-base font-semibold text-white active:bg-app-accent-hover disabled:opacity-60"
            >
              <MessageCircle size={18} aria-hidden /> {createConversation.isPending ? 'Opening…' : 'Chat'}
            </button>
          </div>
        )}
      </div>

      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} listingId={listing.id} />
    </div>
  );
}
