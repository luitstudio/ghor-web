// Identical query logic to apps/mobile/src/features/listings/hooks.ts — TanStack Query
// usage doesn't differ across React Native/web, only the underlying api.ts transport does.
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from './api';
import type { BrowseFilters, CreateListingInput, UpdateListingInput } from './api';

export const listingsKeys = {
  browse: (filters: BrowseFilters) => ['listings', 'browse', filters] as const,
  mine: ['listings', 'mine'] as const,
  detail: (id: string) => ['listings', 'detail', id] as const,
  similar: (id: string) => ['listings', 'similar', id] as const,
  insights: (id: string) => ['listings', 'insights', id] as const,
  map: (filters: BrowseFilters) => ['listings', 'map', filters] as const,
  count: (filters: BrowseFilters) => ['listings', 'browse', 'count', filters] as const,
  localities: ['listings', 'localities'] as const,
};

export function useBrowseListings(filters: BrowseFilters, enabled = true) {
  return useInfiniteQuery({
    queryKey: listingsKeys.browse(filters),
    enabled,
    // `signal` cancels a search that a newer one has replaced.
    queryFn: ({ pageParam, signal }) => api.browseListings({ ...filters, cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    // Changing a filter keeps the current results on screen (dimmed, aria-busy) until the
    // new ones arrive, instead of flashing back to a skeleton grid.
    placeholderData: keepPreviousData,
  });
}

export function useMyListings() {
  return useQuery({ queryKey: listingsKeys.mine, queryFn: api.getMyListings });
}

export function useListing(id: string) {
  return useQuery({
    queryKey: listingsKeys.detail(id),
    queryFn: () => api.getListing(id),
    enabled: !!id,
  });
}

export function usePopularLocalities() {
  return useQuery({
    queryKey: listingsKeys.localities,
    queryFn: api.getPopularLocalities,
    staleTime: 5 * 60 * 1000,
  });
}

/** The live "Show 12 homes" count. */
export function useListingCount(filters: BrowseFilters, enabled: boolean) {
  return useQuery({
    queryKey: listingsKeys.count(filters),
    queryFn: ({ signal }) => api.countListings(filters, signal),
    enabled,
    retry: false,
  });
}

export function useMapPins(filters: BrowseFilters, enabled: boolean) {
  return useQuery({
    queryKey: listingsKeys.map(filters),
    queryFn: ({ signal }) => api.getMapPins(filters, signal),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useListingInsights(id: string, enabled: boolean) {
  return useQuery({
    queryKey: listingsKeys.insights(id),
    queryFn: () => api.getListingInsights(id),
    enabled: enabled && !!id,
  });
}

export function useSimilarListings(id: string) {
  return useQuery({
    queryKey: listingsKeys.similar(id),
    queryFn: () => api.getSimilarListings(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
}

function useInvalidateListing(id?: string) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: listingsKeys.mine });
    qc.invalidateQueries({ queryKey: ['listings', 'browse'] });
    if (id) qc.invalidateQueries({ queryKey: listingsKeys.detail(id) });
  };
}

export function useCreateListing() {
  const invalidate = useInvalidateListing();
  return useMutation({
    mutationFn: (input: CreateListingInput) => api.createListing(input),
    onSuccess: invalidate,
  });
}

export function useUpdateListing(id: string) {
  const invalidate = useInvalidateListing(id);
  return useMutation({
    mutationFn: (input: UpdateListingInput) => api.updateListing(id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteListing() {
  const invalidate = useInvalidateListing();
  return useMutation({
    mutationFn: (id: string) => api.deleteListing(id),
    onSuccess: invalidate,
  });
}

export function useGeocodePreview(locality: string) {
  return useQuery({
    queryKey: ['listings', 'geocode-preview', locality.trim().toLowerCase()],
    queryFn: () => api.geocodePreview(locality.trim()),
    enabled: locality.trim().length >= 3,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
}

// Pre-flight for the photo step: asks for a signature (uploads nothing) so a missing
// server configuration is reported before the owner picks any photos.
export function useUploadsAvailable() {
  const q = useQuery({
    queryKey: ['uploads', 'available'],
    queryFn: async () => {
      try {
        await api.getUploadSignature();
        return true;
      } catch (e) {
        if (e instanceof Error && e.name === 'UploadError' && (e as { kind?: string }).kind === 'config') return false;
        throw e;
      }
    },
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  return { unavailable: q.data === false, checking: q.isFetching, recheck: () => q.refetch().then((r) => r.data === true) };
}
