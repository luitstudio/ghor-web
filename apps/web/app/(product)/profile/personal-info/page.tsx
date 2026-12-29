import type { Metadata } from 'next';
import { PersonalInfo } from '@/features/account/components/PersonalInfo';

export const metadata: Metadata = { title: 'Personal information — GHOR' };

export default function PersonalInfoPage() {
  return <PersonalInfo />;
}
