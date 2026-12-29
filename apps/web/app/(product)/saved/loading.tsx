import { SavedGridSkeleton } from '@/components/app/skeletons';
import { SavedFrame } from '@/features/saved/components/SavedFrame';

export default function Loading() {
  return (
    <SavedFrame>
      <SavedGridSkeleton />
    </SavedFrame>
  );
}
