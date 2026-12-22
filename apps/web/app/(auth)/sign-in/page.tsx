'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { sendPhoneOtp } from '@/features/auth/api';
import { authError, toAuthError, type AuthError } from '@/features/auth/errors';
import { LoadingSpinner } from '@/components/app/states';
import { AUTH_BUTTON, AUTH_LABEL, appError, cx } from '@/components/app/ui';

// Phone sign-in (web UI phase 1.1). One flow for new and returning members: the API
// creates the account on first verification, and onboarding asks new members for their
// name and role. There is deliberately no password field and no social button.

/** Keeps the 10-digit national number, also when a full "+91 98765 43210" is pasted. */
function nationalDigits(raw: string) {
  let d = raw.replace(/\D/g, '');
  if (d.length > 10 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 10);
}

export default function SignInPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<AuthError | null>(null);
  const error = failure?.message ?? null;
  const setError = (message: string | null) => setFailure(message ? { code: 'invalidPhone', message } : null);
  // Blocks a second submit (double click, Enter + click) before React re-renders.
  const inFlight = useRef(false);

  const verifyUrl = (formatted: string) => {
    // Carry ?next= (set by middleware / an expired session) through to verify-otp.
    const next = new URLSearchParams(window.location.search).get('next');
    return `/verify-otp?phone=${encodeURIComponent(formatted)}${next ? `&next=${encodeURIComponent(next)}` : ''}`;
  };

  async function handleContinue(e?: FormEvent) {
    e?.preventDefault();
    if (inFlight.current) return;
    const cleaned = phone.replace(/\s/g, '');
    if (cleaned.length < 10) {
      setError('Enter your 10-digit mobile number.');
      return;
    }
    if (!/^[6-9]/.test(cleaned)) {
      setFailure(authError('invalidPhone'));
      return;
    }
    const formatted = `+91${cleaned}`;
    inFlight.current = true;
    setLoading(true);
    setFailure(null);
    try {
      await sendPhoneOtp(formatted);
      router.push(verifyUrl(formatted));
    } catch (e: unknown) {
      setFailure(toAuthError(e, 'send'));
      setLoading(false);
      inFlight.current = false;
    }
  }

  return (
    <div>
      <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.015em] text-app-ink lg:text-[34px]">Welcome to GHOR</h1>
      <p className="mt-3 text-[15px] leading-6 text-app-muted">Enter your mobile number to get started.</p>

      <form onSubmit={handleContinue} noValidate className="mt-10 lg:mt-12">
        <label className={AUTH_LABEL} htmlFor="phone">
          Mobile number
        </label>
        <div
          className={cx(
            'mt-2 flex h-[46px] items-stretch overflow-hidden rounded-lg border bg-white transition-[border-color,box-shadow]',
            'focus-within:border-app-accent focus-within:ring-[3px] focus-within:ring-app-accent/15',
            error ? 'border-[#DC2626]' : 'border-app-border hover:border-[#D3D8DE]',
          )}
        >
          <span className="flex items-center gap-1.5 border-r border-app-border bg-[#F8F9FA] px-3 text-sm font-medium text-app-ink" aria-hidden>
            +91
          </span>
          <input
            id="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            autoFocus
            value={phone}
            onChange={(e) => {
              setPhone(nationalDigits(e.target.value));
              if (error) setError(null);
            }}
            placeholder="98765 43210"
            aria-invalid={!!error}
            aria-describedby={error ? 'phone-error' : 'phone-hint'}
            className="min-w-0 flex-1 bg-transparent px-3 text-base tracking-[0.01em] text-app-ink outline-none placeholder:text-[#6B7280] sm:text-[15px]"
          />
        </div>
        {error ? (
          <p id="phone-error" role="alert" className={cx(appError, 'mt-1.5')}>
            {error}
            {failure?.code === 'cooldown' && (
              <>
                {' '}
                <Link href={verifyUrl(`+91${phone}`)} className="font-medium text-app-ink underline underline-offset-[3px]">
                  Enter the code we sent
                </Link>
              </>
            )}
          </p>
        ) : (
          <p id="phone-hint" className="mt-2 text-[13px] leading-5 text-app-muted">
            We’ll send a 6-digit verification code to this number by SMS. New to GHOR? The same code creates your account.
          </p>
        )}

        <button type="submit" disabled={loading} aria-busy={loading || undefined} className={cx(AUTH_BUTTON, 'mt-8')}>
          {loading ? (
            <>
              <LoadingSpinner size="sm" /> Sending code…
            </>
          ) : (
            'Continue'
          )}
        </button>
      </form>

      <p className="mt-10 text-center text-xs leading-5 text-app-muted">
        By continuing, you agree to GHOR’s{' '}
        <Link href="/terms" className="font-medium text-app-ink underline decoration-app-border underline-offset-[3px] hover:decoration-app-ink">
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link href="/privacy" className="font-medium text-app-ink underline decoration-app-border underline-offset-[3px] hover:decoration-app-ink">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
