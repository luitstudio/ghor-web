import type { Metadata } from 'next';
import { AccountIndex } from '@/features/account/components/AccountShell';
import { PersonalInfo } from '@/features/account/components/PersonalInfo';

export const metadata: Metadata = { title: 'Account settings — GHOR' };

// Phones get the list of sections; desktop, where the navigation is always visible, opens
// on the first one.
export default function AccountPage() {
  return (
    <>
      <div className="lg:hidden">
        <AccountIndex />
      </div>
      <div className="hidden lg:block">
        <PersonalInfo />
      </div>
    </>
  );
}
