import type { Listing, ListingStatus } from './api';

// How a listing's status is named and explained to its owner. The keys are the API's
// statuses; the slugs are what the My listings address uses (?status=in-review).

export const OWNER_STATUSES: { status: ListingStatus; slug: string; label: string; plural: string; dot: string }[] = [
  { status: 'approved', slug: 'published', label: 'Published', plural: 'Published', dot: 'bg-[#079455]' },
  { status: 'pending', slug: 'in-review', label: 'In review', plural: 'In review', dot: 'bg-[#DC6803]' },
  { status: 'rejected', slug: 'needs-changes', label: 'Needs changes', plural: 'Needs changes', dot: 'bg-[#D92D20]' },
  { status: 'draft', slug: 'drafts', label: 'Draft', plural: 'Drafts', dot: 'bg-[#98A2B3]' },
  { status: 'rented', slug: 'rented', label: 'Rented', plural: 'Rented', dot: 'bg-app-ink' },
];

export const ownerStatus = (status: ListingStatus) => OWNER_STATUSES.find((s) => s.status === status)!;

export const MIN_PHOTOS = 3;

/** One plain sentence: who can see it now, and what happens next. */
export function statusNote(l: Pick<Listing, 'status' | 'paused' | 'images'>): string {
  const missing = MIN_PHOTOS - l.images.length;
  switch (l.status) {
    case 'approved':
      return l.paused ? 'GHOR has hidden this from renters while we check it. We’ll notify you when that changes.' : 'Renters can find it in search.';
    case 'pending':
      return 'GHOR is checking it. We’ll notify you when it’s approved, or if something needs changing.';
    case 'rejected':
      return 'It wasn’t approved, so renters can’t see it. Update it, then submit it again.';
    case 'draft':
      return missing > 0 ? `Only you can see it. Add ${missing} more ${missing === 1 ? 'photo' : 'photos'} to submit it.` : 'Only you can see it. It’s ready to submit.';
    case 'rented':
      return 'Hidden from search. Relist it when it’s free again.';
  }
}
