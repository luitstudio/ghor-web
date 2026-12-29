'use client';

import { useState } from 'react';
import { House, PhoneCall, UserRound, type LucideIcon } from 'lucide-react';
import { signOut, type Profile } from '@/features/auth/api';
import { toAuthError, type AuthError } from '@/features/auth/errors';
import { useBecomeOwner } from '@/features/auth/hooks';
import { KeysIllustration } from '@/features/listings/components/illustrations';
import { LoadingSpinner } from '@/components/app/states';
import { AUTH_BUTTON, appError, cx } from '@/components/app/ui';

// The confirmation before a renter's account becomes an owner's. Nothing changes until
// "Become an owner" is pressed. Used by the sign-in modal and by /listing/new, which bring
// their own heading (OWNER_ACTIVATION). Every line here describes what the API really does.
export const OWNER_ACTIVATION = {
  title: 'Become a property owner',
  body: 'Listing is free. You keep this account, with your chats and reviews.',
};

const CHANGES: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: House, title: 'You can list your homes', body: 'Listing tools appear in your menu. Each listing needs GHOR’s approval before it goes live.' },
  { icon: UserRound, title: 'You get an owner profile', body: 'Anyone can see your name, ratings and live listings.' },
  { icon: PhoneCall, title: 'Renters can reach you', body: 'Logged-in members can message you, or call your number from a live listing.' },
];

export function OwnerActivation({
  confirmLabel,
  onBusyChange,
  onActivated,
  onDismiss,
  onSessionEnded,
}: {
  confirmLabel: string;
  onBusyChange?: (busy: boolean) => void;
  onActivated: (profile: Profile) => void;
  onDismiss: () => void;
  /** Runs after the dead session has been cleared. */
  onSessionEnded: () => void;
}) {
  const upgrade = useBecomeOwner();
  const [error, setError] = useState<AuthError | null>(null);
  // Stays busy after success, until the parent moves on.
  const busy = upgrade.isPending || upgrade.isSuccess;

  async function confirm() {
    if (busy) return;
    setError(null);
    onBusyChange?.(true);
    try {
      onActivated(await upgrade.mutateAsync());
    } catch (e: unknown) {
      setError(toAuthError(e, 'activation'));
      onBusyChange?.(false);
    }
  }

  async function verifyAgain() {
    await signOut();
    onSessionEnded();
  }

  return (
    <>
      <KeysIllustration className="mx-auto mt-5 size-[104px]" />
      <ul className="mt-5 space-y-5">
        {CHANGES.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-4">
            <Icon size={24} strokeWidth={1.6} className="mt-0.5 shrink-0 text-app-ink" aria-hidden />
            <div className="min-w-0">
              <h3 className="text-base font-semibold leading-6 text-app-ink">{title}</h3>
              <p className="mt-0.5 text-sm leading-[22px] text-app-muted">{body}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-6 border-t border-app-border-soft pt-5 text-[13px] leading-5 text-app-muted">
        You can still browse, chat with and call other owners. You can’t switch back to a renter account yet.
      </p>
      {error && (
        <p role="alert" className={cx(appError, 'mt-4')}>
          {error.message}
        </p>
      )}
      {error?.code === 'session' ? (
        <button type="button" onClick={verifyAgain} className={cx(AUTH_BUTTON, 'mt-5 rounded-xl')}>
          Verify my number again
        </button>
      ) : (
        <button type="button" onClick={confirm} disabled={busy} aria-busy={busy || undefined} className={cx(AUTH_BUTTON, 'mt-5 rounded-xl')}>
          {busy ? (
            <>
              <LoadingSpinner size="sm" /> Updating your account…
            </>
          ) : (
            confirmLabel
          )}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        disabled={busy}
        className="mt-2 h-12 w-full rounded-xl text-[15px] font-semibold text-app-ink outline-none transition-colors hover:bg-app-hover focus-visible:ring-2 focus-visible:ring-app-ink disabled:opacity-40"
      >
        Not now
      </button>
    </>
  );
}
