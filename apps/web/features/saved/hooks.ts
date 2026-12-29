'use client';

import { useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRequireAuth, useSignedIn } from '@/features/auth/session';
import { useAppToast } from '@/components/app/toast';
import { ApiError } from '@/lib/apiClient';
import { friendlyError } from '@/lib/errors';
import { getSaved, getSavedIds, saveListing, unsaveListing } from './api';

// Hearts everywhere read one list of saved ids. A tap changes that list at once and is
// undone if the request fails; /saved filters its cards by the same ids, so it follows.
export const savedKeys = {
  all: ['saved'] as const,
  ids: ['saved', 'ids'] as const,
  list: ['saved', 'list'] as const,
};

// Taps whose request hasn't finished: listing id → wanted state. One request per listing at
// a time, whichever of its hearts was tapped, and an ids response that was already on its
// way (e.g. right after signing in) can't undo what the member just did.
const pending = new Map<string, boolean>();

function apply(ids: string[], id: string, saved: boolean) {
  const rest = ids.filter((x) => x !== id);
  return saved ? [id, ...rest] : rest;
}

function useSavedIds() {
  const signedIn = useSignedIn();
  return useQuery({
    queryKey: savedKeys.ids,
    queryFn: async () => {
      let ids = await getSavedIds();
      pending.forEach((saved, id) => (ids = apply(ids, id, saved)));
      return ids;
    },
    enabled: signedIn,
  });
}

/** `ids` is undefined until known; guests have none. */
export function useSaved() {
  const ids = useSavedIds().data;
  const query = useQuery({ queryKey: savedKeys.list, queryFn: getSaved });
  return { ...query, items: query.data?.filter((i) => !ids || ids.includes(i.listingId)) };
}

export function useSave(listingId: string) {
  const { signedIn, requireAuth } = useRequireAuth();
  const ids = useSavedIds().data;
  const saved = signedIn && !!ids?.includes(listingId);
  const qc = useQueryClient();
  const toast = useAppToast();
  const router = useRouter();
  const onSavedPage = usePathname() === '/saved';

  const setSaved = useCallback(
    (value: boolean) => qc.setQueryData<string[]>(savedKeys.ids, (ids) => apply(ids ?? [], listingId, value)),
    [qc, listingId],
  );

  const { mutate } = useMutation({
    // The callbacks sit here, not on mutate(), so they still run if the card has gone.
    mutationFn: ({ value }: { value: boolean; onDone?: () => void }) => (value ? saveListing(listingId) : unsaveListing(listingId)),
    onSuccess: (_data, { onDone }) => onDone?.(),
    onMutate: async ({ value }) => {
      await qc.cancelQueries({ queryKey: savedKeys.all });
      setSaved(value);
    },
    onError: (e, { value }) => {
      setSaved(!value);
      const gone = e instanceof ApiError && e.status === 404;
      const full = e instanceof ApiError && e.status === 409;
      toast.error(value ? 'We couldn’t save this home' : 'We couldn’t remove this home', {
        id: `save-${listingId}`,
        description: gone
          ? 'It isn’t available any more.'
          : full
            ? 'Your list is full. Remove a home you no longer need, then try again.'
            : friendlyError(e, 'Please try again.'),
      });
    },
    onSettled: () => {
      pending.delete(listingId);
      // Once the last tap is through, catch up with the server (other tabs and devices too).
      if (!pending.size) qc.invalidateQueries({ queryKey: savedKeys.all });
    },
  });

  const set = useCallback(
    (value: boolean, onDone?: () => void) => {
      if (pending.has(listingId)) return;
      pending.set(listingId, value);
      mutate({ value, onDone });
    },
    [listingId, mutate],
  );

  const toggle = useCallback(() => {
    const id = `save-${listingId}`;
    // Guests log in over this page, then the save they asked for goes through.
    const resume = () => set(true, () => toast.success('Saved to your properties', { id, action: { label: 'View saved', onClick: () => router.push('/saved') } }));
    if (!requireAuth({ reason: 'save', onReady: resume })) return;
    // Taking a home off the list makes its card disappear, so that can be undone.
    const removed = () => toast.info('Removed from saved', { id, action: { label: 'Undo', onClick: () => set(true) } });
    set(!saved, saved && onSavedPage ? removed : undefined);
  }, [listingId, onSavedPage, requireAuth, router, saved, set, toast]);

  return { saved, toggle, set };
}
