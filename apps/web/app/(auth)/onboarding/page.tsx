'use client';

import type { FormEvent } from 'react';
import Link from 'next/link';
import { safeReturnPath } from '@/lib/returnPath';
import { NameField, RoleCards } from '@/features/auth/components/OnboardingFields';
import { useOnboarding } from '@/features/auth/useOnboarding';
import { LoadingSpinner } from '@/components/app/states';
import { AUTH_BUTTON, AUTH_LABEL, appError, cx } from '@/components/app/ui';

// The full-page fallback for onboarding: direct links and sign-ins that went through the
// /sign-in page. On the marketplace new members finish inside the sign-in modal
// (features/auth/components/AuthModal.tsx), with the same fields and logic.
export default function OnboardingPage() {
  const { name, setName, role, setRole, saving, error, submit } = useOnboarding();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!(await submit())) return;
    // Full load (see verify-otp): the session/role just changed. Same-site paths only.
    window.location.replace(safeReturnPath(new URLSearchParams(window.location.search).get('next')));
  }

  return (
    <div className="py-6">
      <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.015em] text-app-ink lg:text-[34px]">Welcome to GHOR</h1>
      <p className="mt-3 text-[15px] leading-6 text-app-muted">Two quick things and your account is ready.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-9">
        <NameField value={name} onChange={setName} error={error} autoFocus />

        <p className={cx(AUTH_LABEL, 'mb-2.5 mt-7')} aria-hidden>
          What brings you here?
        </p>
        <RoleCards value={role} onChange={setRole} />

        {error?.field === 'form' && (
          <p role="alert" className={cx(appError, 'mt-3')}>
            {error.message}
            {error.sessionEnded && (
              <>
                {' '}
                <a href="/sign-in?next=%2Fonboarding" className="font-medium text-app-ink underline underline-offset-[3px]">
                  Sign in again
                </a>
              </>
            )}
          </p>
        )}

        <button type="submit" disabled={saving} aria-busy={saving || undefined} className={cx(AUTH_BUTTON, 'mt-7 rounded-xl')}>
          {saving ? (
            <>
              <LoadingSpinner size="sm" /> Setting up your account…
            </>
          ) : (
            'Get started'
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-xs leading-5 text-app-muted">
        By continuing, you agree to GHOR’s{' '}
        <Link href="/terms" target="_blank" className="font-medium text-app-ink underline decoration-app-border underline-offset-[3px] hover:decoration-app-ink">
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link href="/privacy" target="_blank" className="font-medium text-app-ink underline decoration-app-border underline-offset-[3px] hover:decoration-app-ink">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
