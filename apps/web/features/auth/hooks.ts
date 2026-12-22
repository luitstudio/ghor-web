import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getProfile, updateProfile } from './api';
import { useSignedIn } from './session';

export const profileKey = ['profile'];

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
