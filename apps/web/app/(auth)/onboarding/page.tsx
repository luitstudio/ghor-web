'use client';

import { toAuthError } from '@/features/auth/errors';
import { LoadingSpinner } from '@/components/app/states';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { safeReturnPath } from '@/lib/returnPath';
import { Check, KeyRound, Search, type LucideIcon } from 'lucide-react';
import { completeOnboarding } from '@/features/auth/api';
import { AUTH_BUTTON, AUTH_LABEL, appError, appInput, cx } from '@/components/app/ui';

type Role = 'seeker' | 'owner';

// First sign-in only (web UI phase 1.1): name + role. Same rules as before — a name is
// required, the role defaults to renter, and the API decides what each role can do.
const ROLES: { value: Role; title: string; description: string; icon: LucideIcon }[] = [
  { value: 'seeker', title: 'I’m looking for a home', description: 'Browse rooms and flats in Guwahati and chat with owners directly.', icon: Search },
  { value: 'owner', title: 'I’m a property owner', description: 'List rooms or flats, then reply to renters from your inbox.', icon: KeyRound },
];

export default function OnboardingPage() {
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('seeker');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionEnded, setSessionEnded] = useState(false);

  async function handleComplete(e?: FormEvent) {
    e?.preventDefault();
    if (loading) return; // no duplicate submissions
    const fullName = name.trim();
    if (!fullName) {
      setError('Enter your name to continue.');
      return;
    }
    // Same limits as the profile name editor (apps/api allows up to 80 characters).
    if (fullName.length < 2) {
      setError('Enter your full name — at least 2 letters.');
      return;
    }
    if (fullName.length > 80) {
      setError('That name is too long. Use 80 characters or fewer.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await completeOnboarding({ fullName: name.trim(), role });
      // Full load (see verify-otp): the session/role just changed. Same-site paths only.
      const n = new URLSearchParams(window.location.search).get('next');
      window.location.replace(safeReturnPath(n));
    } catch (e: unknown) {
      const f = toAuthError(e, 'onboarding');
      setSessionEnded(f.code === 'session');
      setError(f.message);
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.015em] text-app-ink lg:text-[34px]">Set up your account</h1>
      <p className="mt-3 text-[15px] leading-6 text-app-muted">Tell us who you are. Owners and renters see your name when you chat.</p>

      <form onSubmit={handleComplete} noValidate className="mt-10 lg:mt-12">
        <label className={AUTH_LABEL} htmlFor="fullName">
          Full name
        </label>
        <input
          id="fullName"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          placeholder="e.g. Priya Das"
          autoComplete="name"
          autoFocus
          maxLength={80}
          aria-invalid={!!error && !name.trim()}
          aria-describedby={error ? 'onboarding-error' : undefined}
          className={cx(appInput, 'mt-2 h-[46px]')}
        />

        <fieldset className="mt-6">
          <legend className={AUTH_LABEL}>How will you use GHOR?</legend>
          <div className="mt-2 grid gap-2.5">
            {ROLES.map((r) => {
              const selected = role === r.value;
              return (
                <label
                  key={r.value}
                  className={cx(
                    'relative flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors',
                    'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-app-accent has-[:focus-visible]:ring-offset-2',
                    selected ? 'border-app-accent bg-app-accent-soft/60' : 'border-app-border bg-white hover:border-[#D3D8DE] hover:bg-[#FAFBFC]',
                  )}
                >
                  <input type="radio" name="role" value={r.value} checked={selected} onChange={() => setRole(r.value)} className="sr-only" />
                  <span
                    className={cx(
                      'inline-flex size-9 shrink-0 items-center justify-center rounded-lg',
                      selected ? 'bg-app-accent text-white' : 'bg-app-subtle text-app-muted',
                    )}
                    aria-hidden
                  >
                    <r.icon size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-app-ink">{r.title}</span>
                    <span className="mt-0.5 block text-[13px] leading-5 text-app-muted">{r.description}</span>
                  </span>
                  <span
                    aria-hidden
                    className={cx(
                      'mt-0.5 inline-flex size-[18px] shrink-0 items-center justify-center rounded-full border',
                      selected ? 'border-app-accent bg-app-accent text-white' : 'border-[#C9CFD6] bg-white',
                    )}
                  >
                    {selected && <Check size={12} strokeWidth={3} />}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {error && (
          <p id="onboarding-error" role="alert" className={cx(appError, 'mt-3')}>
            {error}
            {sessionEnded && (
              <>
                {' '}
                <a href="/sign-in?next=%2Fonboarding" className="font-medium text-app-ink underline underline-offset-[3px]">
                  Sign in again
                </a>
              </>
            )}
          </p>
        )}

        <button type="submit" disabled={loading} aria-busy={loading || undefined} className={cx(AUTH_BUTTON, 'mt-8')}>
          {loading ? (
            <>
              <LoadingSpinner size="sm" /> Creating account…
            </>
          ) : (
            'Get started'
          )}
        </button>
      </form>

      <p className="mt-8 text-center text-xs leading-5 text-app-muted">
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
