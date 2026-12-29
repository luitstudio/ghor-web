// apps/api's saved-listings module, through the /api/gateway proxy. Always the signed-in
// member's own list: no call takes a user id.
import { apiRequest } from '@/lib/apiClient';
import type { Listing } from '@/features/listings/api';

export type SavedItem = {
  listingId: string;
  savedAt: string;
  /** null once the home is no longer public (rented, removed, back in review). */
  listing: Listing | null;
};

export async function getSaved(): Promise<SavedItem[]> {
  return (await apiRequest<{ items: SavedItem[] }>('/saved-listings')).items;
}

export async function getSavedIds(): Promise<string[]> {
  return (await apiRequest<{ ids: string[] }>('/saved-listings/ids')).ids;
}

/** Both are safe to repeat. */
export async function saveListing(id: string): Promise<void> {
  await apiRequest(`/saved-listings/${id}`, { method: 'POST' });
}

export async function unsaveListing(id: string): Promise<void> {
  await apiRequest<void>(`/saved-listings/${id}`, { method: 'DELETE' });
}
