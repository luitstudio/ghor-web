import { useQuery } from '@tanstack/react-query';
import { getOwner } from './api';

export const ownersKeys = {
  detail: (id: string) => ['owners', id] as const,
};

export function useOwner(id: string | undefined) {
  return useQuery({
    queryKey: ownersKeys.detail(id ?? ''),
    queryFn: () => getOwner(id!),
    enabled: !!id,
    // Response stats and ratings move slowly; don't refetch on every listing-detail visit.
    staleTime: 5 * 60 * 1000,
    // Retries follow lib/queryClient.ts: a 404 (banned owner, or a seeker with no live
    // listings) or a 403 is never retried; timeouts and 5xx are, twice.
  });
}
