'use client';

import { useRequireAuth } from '@/features/auth/session';
import { KeysIllustration } from '@/features/listings/components/illustrations';
import { appButton, cx } from '@/components/app/ui';
import { SettingsRow, SettingsSection, roleLabel, useAccount } from './AccountShell';

const ROLE_TEXT = {
  seeker: 'You browse homes and contact owners.',
  owner: 'You list homes and hear from renters. You can still browse and contact other owners.',
  admin: 'This account belongs to the GHOR team.',
} as const;

export function Preferences() {
  const profile = useAccount();
  return (
    <SettingsSection title="Account preferences">
      <SettingsRow
        label="Account type"
        value={
          <>
            <span className="text-app-ink">{roleLabel(profile.role)}</span>
            <span className="block">{ROLE_TEXT[profile.role]}</span>
          </>
        }
      />
      {profile.role === 'seeker' && <BecomeOwner />}
    </SettingsSection>
  );
}

// Renter → owner on the same account, confirmed in the same modal as "List your property".
// One way on purpose: going back would hide an owner's tools while their listings stay live.
function BecomeOwner() {
  const { requireAuth } = useRequireAuth();
  return (
    <div className="py-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
        <KeysIllustration className="size-[88px] shrink-0 max-sm:-ml-1" />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold leading-7 text-app-ink">Have a place to rent?</h2>
          <p className="mt-1 text-[15px] leading-6 text-app-muted">Become a property owner with this account. Your chats, reviews and login stay as they are.</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => requireAuth({ reason: 'owner' })}
        className={cx(appButton('primary', 'lg'), 'mt-6 !h-12 !rounded-xl !px-6 max-sm:w-full')}
      >
        Become an owner
      </button>
    </div>
  );
}
