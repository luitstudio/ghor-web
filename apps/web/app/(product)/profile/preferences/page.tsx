import type { Metadata } from 'next';
import { Preferences } from '@/features/account/components/Preferences';

export const metadata: Metadata = { title: 'Account preferences — GHOR' };

export default function PreferencesPage() {
  return <Preferences />;
}
