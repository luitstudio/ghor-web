import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { becomeOwner, getProfile, profileKey, updateProfile } from './api';
import { useSignedIn } from './session';

// Guests on the public marketplace have no profile: the query never runs for them.
export function useProfile() {
  const signedIn = useSignedIn();
  return useQuery({ queryKey: profileKey, queryFn: getProfile, retry: false, enabled: signedIn });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: (profile) => qc.setQueryData(profileKey, profile),
  });
}

/** Renter → owner, on the same account. Only call it once the member has confirmed. */
export function useBecomeOwner() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => becomeOwner(),
    onSuccess: (profile) => qc.setQueryData(profileKey, profile),
  });
}
