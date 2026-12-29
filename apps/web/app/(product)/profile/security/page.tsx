import type { Metadata } from 'next';
import { Security } from '@/features/account/components/Security';

export const metadata: Metadata = { title: 'Login and security — GHOR' };

export default function SecurityPage() {
  return <Security />;
}
