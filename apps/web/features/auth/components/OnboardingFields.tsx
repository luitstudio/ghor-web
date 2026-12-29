'use client';

import { BadgeCheck, Check } from 'lucide-react';
import { HomesIllustration, KeysIllustration } from '@/features/listings/components/illustrations';
import type { OnboardingError, OnboardingRole } from '@/features/auth/useOnboarding';
import { AUTH_LABEL, appError, appInput, cx } from '@/components/app/ui';

// The onboarding fields, shared by the sign-in modal and the /onboarding page.

export function NameField({
  value,
  onChange,
  error,
  autoFocus = false,
}: {
  value: string;
  onChange: (value: string) => void;
  error: OnboardingError | null;
  autoFocus?: boolean;
}) {
  const invalid = error?.field === 'name';
  return (
    <div>
      <label className={AUTH_LABEL} htmlFor="fullName">
        Full name
      </label>
      <input
        id="fullName"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="e.g. Priya Das"
        autoComplete="name"
        autoCapitalize="words"
        autoFocus={autoFocus}
        data-autofocus
        maxLength={80}
        aria-invalid={invalid}
        aria-describedby={invalid ? 'name-error' : 'name-hint'}
        className={cx(appInput, 'mt-2 !h-14 !rounded-xl !px-4 !text-base')}
      />
      {invalid ? (
        <p id="name-error" role="alert" className={cx(appError, 'mt-2')}>
          {error.message}
        </p>
      ) : (
        <p id="name-hint" className="mt-2 text-[13px] leading-5 text-app-muted">
          This is the name people see when you chat.
        </p>
      )}
    </div>
  );
}

/** +919876543210 -> "+91 98765 43210" */
function formatPhone(phone: string) {
  return phone.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2');
}

/** Read-only: the number is the account's sign-in and has just been verified by code. */
export function VerifiedPhone({ phone }: { phone: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-app-subtle px-4 py-3.5">
      <div className="min-w-0">
        <p className="text-[13px] leading-5 text-app-muted">Mobile number</p>
        <p className="text-[15px] font-medium tabular-nums leading-6 text-app-ink">{formatPhone(phone)}</p>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-medium text-[#067647]">
        <BadgeCheck size={16} aria-hidden /> Verified
      </span>
    </div>
  );
}

const ROLES: { value: OnboardingRole; title: string; description: string; Art: typeof HomesIllustration }[] = [
  { value: 'seeker', title: 'I’m looking for a home', description: 'Browse rooms, flats and PGs, then chat with or call owners directly.', Art: HomesIllustration },
  { value: 'owner', title: 'I have a place to rent', description: 'List it for free. Renters who are logged in can message you or call your number.', Art: KeysIllustration },
];

export function RoleCards({ value, onChange }: { value: OnboardingRole; onChange: (role: OnboardingRole) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">How will you use GHOR?</legend>
      <div className="grid gap-3">
        {ROLES.map(({ value: role, title, description, Art }) => {
          const selected = value === role;
          return (
            <label
              key={role}
              className={cx(
                'relative flex cursor-pointer items-center gap-4 rounded-2xl py-4 pl-3 pr-4 transition-[box-shadow,background-color] duration-150',
                'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-[3px] has-[:focus-visible]:outline-app-accent',
                // Inset rings, not borders: selecting a card doesn't nudge its content.
                selected ? 'bg-app-accent-soft/50 ring-2 ring-inset ring-app-accent' : 'bg-white ring-1 ring-inset ring-app-border hover:ring-app-ink',
              )}
            >
              <input
                type="radio"
                name="role"
                value={role}
                checked={selected}
                onChange={() => onChange(role)}
                className="sr-only"
              />
              <Art className="size-[72px] shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold leading-6 text-app-ink">{title}</span>
                <span className="mt-0.5 block text-[13px] leading-5 text-app-muted">{description}</span>
              </span>
              <span
                aria-hidden
                className={cx(
                  'inline-flex size-[22px] shrink-0 items-center justify-center self-start rounded-full transition-colors',
                  selected ? 'bg-app-accent text-white' : 'ring-1 ring-inset ring-[#B0B0B0]',
                )}
              >
                {selected && <Check size={14} strokeWidth={3} />}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
