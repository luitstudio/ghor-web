import type { Metadata } from 'next';
import { Privacy } from '@/features/account/components/Privacy';

export const metadata: Metadata = { title: 'Privacy — GHOR' };

export default function PrivacyPage() {
  return <Privacy />;
}
