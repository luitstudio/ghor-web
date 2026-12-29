import { useQuery } from '@tanstack/react-query';
import { searchInstitutions } from './api';

export function useInstitutions(search: string, enabled = true) {
  return useQuery({
    queryKey: ['institutions', search],
    queryFn: () => searchInstitutions(search),
    enabled,
    // A curated list that rarely changes.
    staleTime: 10 * 60 * 1000,
  });
}
