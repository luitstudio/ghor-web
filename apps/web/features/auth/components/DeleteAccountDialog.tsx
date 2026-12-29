'use client';

import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { AppDialog, appButton, appError, appInput, appLabel, cx } from '@/components/app/ui';
import { friendlyError } from '@/lib/errors';

const CONFIRM_WORD = 'DELETE';

// Typed confirmation, not a one-tap "Are you sure?" — this is irreversible. The wording
// follows apps/api's AuthService.deleteAccount(): personal details are erased and listings
// archived, while chats, reviews and reports stay for the other people involved.
export function DeleteAccountDialog({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [typed, setTyped] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    setError(null);
    setPending(true);
    try {
      await onConfirm();
    } catch (e: unknown) {
      setError(friendlyError(e, 'We couldn’t delete your account. Nothing was removed — please try again.'));
      setPending(false);
    }
  }

  function handleClose() {
    setTyped('');
    setError(null);
    onClose();
  }

  return (
    <AppDialog
      open={open}
      onClose={handleClose}
      dismissible={!pending}
      title="Delete your account?"
      description="This can’t be undone."
      footer={
        <>
          <button type="button" onClick={handleClose} disabled={pending} className={appButton('outline')}>
            Keep my account
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={typed.trim() !== CONFIRM_WORD || pending}
            className={appButton('destructive')}
          >
            {pending ? 'Deleting…' : 'Delete permanently'}
          </button>
        </>
      }
    >
      <ul className="list-disc space-y-1 pl-5 text-sm leading-6 text-app-ink marker:text-app-muted">
        <li>Your name, mobile number, notifications and saved properties are erased, and you’re signed out everywhere.</li>
        <li>Your listings are taken down.</li>
        <li>Messages and reviews you wrote stay for the people involved, under “Deleted user”.</li>
        <li>Signing up again with this number starts a new account.</li>
      </ul>

      {error && (
        <p role="alert" className={cx(appError, 'mt-4 flex items-start gap-2 rounded-lg bg-[#FEF3F2] px-3 py-2.5')}>
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden /> {error}
        </p>
      )}

      <label htmlFor="confirm-delete" className={cx(appLabel, 'mt-5')}>
        Type {CONFIRM_WORD} to confirm
      </label>
      <input
        id="confirm-delete"
        data-autofocus
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        className={cx(appInput, 'mt-1.5')}
      />
    </AppDialog>
  );
}
