'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { deleteAccount } from '@/features/auth/api';
import { DeleteAccountDialog } from '@/features/auth/components/DeleteAccountDialog';
import { useMyListings } from '@/features/listings/hooks';
import { cx } from '@/components/app/ui';
import { GroupHeading, ROW_ACTION, SettingsRow, SettingsSection, useAccount } from './AccountShell';

// What others can see. This describes the API's response shapes, so change it with them:
// listings/listing-shapes.ts (owner card, phone for logged-in renters), owners.service.ts
// (public owner profile), chat.service.ts PARTY_SELECT and reviews.service.ts.
export function Privacy() {
  const profile = useAccount();
  const qc = useQueryClient();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { data: listings } = useMyListings();
  // The API lets any member list a home, so a renter with a live listing is public too.
  const isPublic = profile.role === 'owner' || !!listings?.some((l) => l.status === 'approved');

  async function handleDelete() {
    await deleteAccount();
    qc.clear();
    window.location.replace('/sign-in');
  }

  return (
    <SettingsSection title="Privacy" description="What other people on GHOR can see about you.">
      <SettingsRow label="People you chat with" value="Your name, and that your number is verified." />
      <SettingsRow label="Reviews you write" value="Your name appears next to your review, and anyone can read it." />
      {isPublic ? (
        <>
          <SettingsRow
            label="Your owner profile"
            value="Anyone can see your name, when you joined, when you were last active, how quickly you reply, your verification status, ratings and live listings."
            action={
              <Link href={`/owner/${profile.id}`} className={ROW_ACTION} aria-label="View your public owner profile">
                View
              </Link>
            }
          />
          <SettingsRow label="Your mobile number" value="Logged-in members can call it from your live listings. It isn’t on your public profile." />
        </>
      ) : (
        <SettingsRow label="Your mobile number" value="Not shown to other members, unless you list a property." />
      )}

      <div>
        <GroupHeading>Your data</GroupHeading>
        <div className="divide-y divide-app-border-soft">
          <SettingsRow
            label="Privacy Policy"
            value="How GHOR collects, uses and protects your information."
            action={
              <Link href="/privacy" className={ROW_ACTION} aria-label="Read the Privacy Policy">
                Read
              </Link>
            }
          />
          <SettingsRow
            label="Delete account"
            value="Permanently remove your personal details and take down your listings."
            action={
              <button type="button" onClick={() => setDeleteOpen(true)} aria-label="Delete account" className={cx(ROW_ACTION, '!text-[#B42318] hover:!text-[#912018]')}>
                Delete
              </button>
            }
          />
        </div>
      </div>

      <DeleteAccountDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={handleDelete} />
    </SettingsSection>
  );
}
