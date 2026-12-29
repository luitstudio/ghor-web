'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { signOut } from '@/features/auth/api';
import { formatPhone } from '../format';
import { ROW_ACTION, SettingsRow, SettingsSection, useAccount } from './AccountShell';

// Login is phone + one-time code only. The API can end this device's session; it has no
// list of sessions and no "sign out everywhere", so neither is offered.
export function Security() {
  const profile = useAccount();
  const qc = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    qc.clear();
    // Full load so no signed-in prefetch or cached page survives the sign-out.
    window.location.replace('/sign-in');
  }

  return (
    <SettingsSection title="Login and security">
      <SettingsRow
        label="One-time code"
        value={
          <>
            There’s no password to remember. Each time you log in, we text a 6-digit code
            {profile.phone ? (
              <>
                {' '}
                to <span className="whitespace-nowrap tabular-nums text-app-ink">{formatPhone(profile.phone)}</span>
              </>
            ) : (
              ' to your number'
            )}
            . Never share it with anyone, including people who say they’re from GHOR.
          </>
        }
      />
      <SettingsRow
        label="This device"
        value="You’re logged in here. Signing out doesn’t affect your other devices."
        action={
          <button type="button" onClick={handleSignOut} disabled={signingOut} className={ROW_ACTION}>
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        }
      />
    </SettingsSection>
  );
}
