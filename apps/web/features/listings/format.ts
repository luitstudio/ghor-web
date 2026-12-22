import type { Listing } from './api';
import { amenityLabel } from './amenities';

// Display helpers shared by every listing card (browse PropertyCard, the legacy
// ListingCard on listing detail / owner pages, the preview panel). Unknown values are
// returned as null and left out of the UI — never guessed.

/** "Available now", "From 5 Jan", or null when the owner didn't say. */
export function availability(iso: string | null): string | null {
  if (!iso) return null; // unknown — never claim "available now" without data
  const d = new Date(iso);
  if (d.getTime() <= Date.now()) return 'Available now';
  return `From ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
}

/** Labels of the amenities the listing actually has, in stored order. */
export function amenityLabels(listing: Pick<Listing, 'amenities'>): string[] {
  return Object.entries(listing.amenities ?? {})
    .filter(([, on]) => on)
    .map(([key]) => amenityLabel(key));
}
