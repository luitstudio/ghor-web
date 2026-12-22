'use client';

import { Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { safeReturnPath } from '@/lib/returnPath';
import { verifyPhoneOtp, sendPhoneOtp, getProfile } from '@/features/auth/api';
import { toAuthError } from '@/features/auth/errors';
import { LoadingSpinner } from '@/components/app/states';
import { AUTH_BUTTON, appError, cx } from '@/components/app/ui';

const OTP_LENGTH = 6;
// Matches apps/api's OTP_RESEND_COOLDOWN_MS (60s). It was 45s here, so a resend between
// 45s and 60s was refused by the API.
const RESEND_SECONDS = 60;

/** +919876543210 -> "+91 ••••• •3210": enough to recognise the number, not to read it out. */
function maskPhone(phone: string) {
  const m = /^\+91(\d{10})$/.exec(phone);
  if (!m) return phone;
  return `+91 ••••• •${m[1]!.slice(6)}`;
}

function VerifyOtpForm() {
  const searchParams = useSearchParams();
  const phone = searchParams.get('phone') ?? '';
  // Only same-site paths — never an open redirect to another origin.
  const nextParam = searchParams.get('next');
  const next = safeReturnPath(nextParam);
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; expired: boolean } | null>(null);
  const [resending, setResending] = useState(false);
  // Set once the code is accepted: the session exists, only loading the profile is left.
  const [verified, setVerified] = useState(false);
  // Blocks a second verify (auto-submit at 6 digits + Enter) before React re-renders.
  const inFlight = useRef(false);
  const verifiedRef = useRef(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(RESEND_SECONDS);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const timer = setInterval(() => setCountdown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, []);

  // Crossing a session boundary is a full page load, not a client-side route change: the
  // Next router may hold prefetches made while signed out (e.g. / prefetched from the
  // landing page = a cached redirect to /sign-in), and the query cache holds the old
  // session's data. Found in QA 2026-09-27: new owners were bounced to sign-in after
  // onboarding because router.replace('/') replayed the stale prefetched redirect.
  async function finish() {
    // Returning users (fullName already set) skip onboarding; first-time users don't —
    // same check as apps/mobile's verify-otp.tsx.
    const profile = await getProfile();
    window.location.replace(profile.fullName ? next : `/onboarding${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`);
  }

  // The code is consumed server-side once accepted, so a failure after that point (loading
  // the account) retries only that step — it never re-submits the code.
  async function handleVerify(code = otp) {
    if (inFlight.current) return;
    if (!verifiedRef.current && code.length < OTP_LENGTH) return;
    inFlight.current = true;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      if (!verifiedRef.current) {
        await verifyPhoneOtp(phone, code);
        verifiedRef.current = true;
        setVerified(true);
      }
      await finish();
    } catch (e: unknown) {
      if (verifiedRef.current) {
        setError({ message: 'You’re signed in, but we couldn’t load your account. Check your connection and continue.', expired: false });
      } else {
        const f = toAuthError(e, 'verify');
        setError({ message: f.message, expired: !!f.needsNewCode });
        setOtp('');
        inputRef.current?.focus();
      }
      setLoading(false);
      inFlight.current = false;
    }
  }

  async function handleResend() {
    if (countdown > 0 || resending) return;
    setResending(true);
    setError(null);
    setNotice(null);
    try {
      await sendPhoneOtp(phone);
      setCountdown(RESEND_SECONDS);
      setOtp('');
      setNotice('We sent a new code.');
      inputRef.current?.focus();
    } catch (e: unknown) {
      const f = toAuthError(e, 'send');
      // The server's cooldown is authoritative: restart the visible timer to match it.
      if (f.code === 'cooldown') setCountdown(RESEND_SECONDS);
      setError({ message: f.message, expired: false });
    } finally {
      setResending(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    handleVerify();
  }

  const changeHref = `/sign-in${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ''}`;

  if (!phone) {
    return (
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.015em] text-app-ink lg:text-[34px]">Verify your mobile number</h1>
        <p className="mt-3 text-[15px] leading-6 text-app-muted">We don’t know which number to verify. Start again from sign-in.</p>
        <Link href="/sign-in" className={cx(AUTH_BUTTON, 'mt-8')}>
          Go to sign in
        </Link>
      </div>
    );
  }

  const digits = otp.padEnd(OTP_LENGTH, ' ').split('');
  const activeIndex = Math.min(otp.length, OTP_LENGTH - 1);
  const mm = Math.floor(countdown / 60);
  const ss = String(countdown % 60).padStart(2, '0');

  return (
    <div>
      <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.015em] text-app-ink lg:text-[34px]">Verify your mobile number</h1>
      <p className="mt-3 text-[15px] leading-6 text-app-muted">
        Enter the {OTP_LENGTH}-digit code sent to <span className="whitespace-nowrap font-medium text-app-ink">{maskPhone(phone)}</span>.{' '}
        <Link href={changeHref} className="whitespace-nowrap font-medium text-app-accent underline-offset-[3px] hover:underline">
          Change number
        </Link>
      </p>

      <form onSubmit={onSubmit} className="mt-10 lg:mt-12">
        <div className="relative">
          <div className="grid grid-cols-6 gap-2" aria-hidden>
            {digits.map((d, i) => {
              const active = focused && i === activeIndex && !loading;
              return (
                <div
                  key={i}
                  className={cx(
                    'relative flex h-12 items-center justify-center rounded-lg border bg-white text-xl font-semibold tabular-nums text-app-ink transition-[border-color,box-shadow] sm:h-[52px]',
                    error ? 'border-[#DC2626]' : active ? 'border-app-accent ring-[3px] ring-app-accent/15' : d.trim() ? 'border-[#C9CFD6]' : 'border-app-border',
                  )}
                >
                  {d.trim()}
                  {active && !d.trim() && <span className="h-5 w-px animate-pulse bg-app-ink motion-reduce:animate-none" />}
                </div>
              );
            })}
          </div>
          <input
            ref={inputRef}
            value={otp}
            onChange={(e) => {
              const clean = e.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH);
              setOtp(clean);
              if (error) setError(null);
              if (clean.length === OTP_LENGTH) handleVerify(clean);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            name="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={OTP_LENGTH}
            aria-label="Verification code"
            aria-invalid={!!error}
            aria-describedby={error ? 'otp-error' : undefined}
            className="absolute inset-0 h-full w-full cursor-text bg-transparent text-transparent caret-transparent opacity-0 outline-none [font-size:16px]"
          />
        </div>

        <div aria-live="polite" className="min-h-0">
          {error && (
            <p id="otp-error" role="alert" className={cx(appError, 'mt-2')}>
              {error.message}
            </p>
          )}
          {notice && !error && <p className="mt-2 text-[13px] text-[#067647]">{notice}</p>}
        </div>

        {verified ? (
          <button type="button" onClick={() => handleVerify()} disabled={loading} aria-busy={loading || undefined} className={cx(AUTH_BUTTON, 'mt-8')}>
            {loading ? (
              <>
                <LoadingSpinner size="sm" /> Signing you in…
              </>
            ) : (
              'Continue'
            )}
          </button>
        ) : (
          <button type="submit" disabled={loading || otp.length < OTP_LENGTH} aria-busy={loading || undefined} className={cx(AUTH_BUTTON, 'mt-8')}>
            {loading ? (
              <>
                <LoadingSpinner size="sm" /> Verifying…
              </>
            ) : (
              'Verify'
            )}
          </button>
        )}
      </form>

      <div className="mt-5 text-center text-[13px] text-app-muted">
        {countdown > 0 ? (
          <p>
            Didn’t get a code? You can resend in{' '}
            <span className="font-medium tabular-nums text-app-ink">
              {mm}:{ss}
            </span>
          </p>
        ) : (
          <p>
            Didn’t get a code?{' '}
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              aria-busy={resending || undefined}
              className="inline-flex items-center gap-1.5 rounded font-medium text-app-accent underline-offset-[3px] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-app-accent disabled:no-underline disabled:opacity-70"
            >
              {resending ? (
                <>
                  <LoadingSpinner size="xs" /> Resending code…
                </>
              ) : error?.expired ? (
                'Send a new code'
              ) : (
                'Resend code'
              )}
            </button>
          </p>
        )}
      </div>
    </div>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={null}>
      <VerifyOtpForm />
    </Suspense>
  );
}
