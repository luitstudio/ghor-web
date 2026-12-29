'use client';

import { useRef, useState, type FormEvent } from 'react';
import { BadgeCheck } from 'lucide-react';
import { useUpdateProfile } from '@/features/auth/hooks';
import { useAppToast } from '@/components/app/toast';
import { LoadingButton } from '@/components/app/states';
import { appError, appInput, cx } from '@/components/app/ui';
import { friendlyError } from '@/lib/errors';
import { formatPhone } from '../format';
import { ROW_ACTION, SettingsRow, SettingsSection, useAccount } from './AccountShell';

// Name is the only field the API lets members edit. The number is the login itself:
// changing it needs its own verification flow, which doesn't exist yet.
export function PersonalInfo() {
  const profile = useAccount();
  return (
    <SettingsSection title="Personal information">
      <NameRow />
      <SettingsRow
        label="Mobile number"
        value={
          <>
            <span className="tabular-nums">{profile.phone ? formatPhone(profile.phone) : 'Not provided'}</span>
            <span className="block text-sm">
              {profile.role === 'owner' ? 'You log in with it, and logged-in renters can call it from your live listings.' : 'You log in with it. Other members can’t see it unless you list a property.'}
            </span>
          </>
        }
        action={
          profile.phoneVerified && (
            <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium leading-6 text-[#067647]">
              <BadgeCheck size={17} aria-hidden /> Verified
            </span>
          )
        }
      />
    </SettingsSection>
  );
}

function NameRow() {
  const { fullName } = useAccount();
  const toast = useAppToast();
  const update = useUpdateProfile();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const edit = useRef<HTMLButtonElement>(null);

  function close() {
    setEditing(false);
    setError(null);
    // The button only exists again after this render.
    requestAnimationFrame(() => edit.current?.focus());
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (update.isPending) return;
    const name = draft.trim();
    if (name.length < 2) return setError('Enter your full name — at least 2 letters.');
    if (name === fullName) return close();
    try {
      await update.mutateAsync({ fullName: name });
      toast.success('Name updated');
      close();
    } catch (err: unknown) {
      setError(friendlyError(err, 'We couldn’t save your name. Please try again.'));
    }
  }

  if (!editing) {
    return (
      <SettingsRow
        label="Full name"
        value={fullName ?? 'Not provided'}
        action={
          <button
            ref={edit}
            type="button"
            aria-label={fullName ? 'Edit full name' : 'Add full name'}
            onClick={() => {
              setDraft(fullName ?? '');
              setEditing(true);
            }}
            className={ROW_ACTION}
          >
            {fullName ? 'Edit' : 'Add'}
          </button>
        }
      />
    );
  }

  return (
    <form onSubmit={save} noValidate className="py-6" onKeyDown={(e) => e.key === 'Escape' && !update.isPending && close()}>
      <div className="flex items-start justify-between gap-6">
        <label htmlFor="full-name" className="text-base font-medium leading-6 text-app-ink">
          Full name
        </label>
        <button type="button" onClick={close} disabled={update.isPending} className={ROW_ACTION}>
          Cancel
        </button>
      </div>
      <p id="full-name-hint" className="mt-1 text-[15px] leading-6 text-app-muted">
        This is the name people see when you chat, review or list a home.
      </p>
      <input
        id="full-name"
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setError(null);
        }}
        maxLength={80}
        autoFocus
        autoComplete="name"
        aria-invalid={!!error}
        aria-describedby={error ? 'full-name-error' : 'full-name-hint'}
        className={cx(appInput, 'mt-4 !h-14 !rounded-xl !px-4 !text-base')}
      />
      {error && (
        <p id="full-name-error" role="alert" className={cx(appError, 'mt-2')}>
          {error}
        </p>
      )}
      <LoadingButton type="submit" loading={update.isPending} loadingText="Saving…" className="mt-4 !h-12 !rounded-xl !px-6 max-sm:w-full">
        Save
      </LoadingButton>
    </form>
  );
}
