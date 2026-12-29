'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCreateConversation } from '@/features/chat/hooks';
import { useRequireAuth } from '@/features/auth/session';
import { trackEvent } from '@/lib/analytics';
import { friendlyError } from '@/lib/errors';
import type { Listing } from './api';

// Chat / call the owner of a listing, with exactly the behaviour of the listing detail
// page: the contact_tap event is counted on tap (before the request, so a failed request
// still shows as intent), chat opens or reuses the conversation through the API, and call
// only dials a number the API returned for this viewer (GET /listings/:id) — nothing is
// unlocked on the client.
export function useContactOwner(listing: Listing | undefined) {
  const router = useRouter();
  const createConversation = useCreateConversation();
  const { requireAuth } = useRequireAuth();
  const [error, setError] = useState<string | null>(null);

  // Guests sign in first, then land on the listing with the chat opening (see the
  // listing page's ?intent= handling).
  async function chat() {
    if (!listing) return;
    if (!requireAuth({ reason: 'chat', next: `/listing/${listing.id}?intent=chat` })) return;
    trackEvent({ eventName: 'contact_tap', listingId: listing.id, channel: 'chat' });
    setError(null);
    try {
      const conversation = await createConversation.mutateAsync(listing.id);
      router.push(`/chat/${conversation.id}`);
    } catch (e: unknown) {
      setError(friendlyError(e, 'We couldn’t open a chat with this owner. Please try again.'));
    }
  }

  function call() {
    if (!listing) return;
    if (!requireAuth({ reason: 'call', next: `/listing/${listing.id}?intent=call` })) return;
    trackEvent({ eventName: 'contact_tap', listingId: listing.id, channel: 'call' });
    const phone = listing.owner.phone;
    if (!phone) {
      setError("This owner hasn't added a phone number yet. Send them a message instead.");
      return;
    }
    window.location.href = `tel:${phone}`;
  }

  return { chat, call, error, clearError: () => setError(null), chatPending: createConversation.isPending };
}
