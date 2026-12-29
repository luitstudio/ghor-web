'use client';

import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from 'react';
import { getProfile, sendPhoneOtp, verifyPhoneOtp, type Profile } from '@/features/auth/api';
import { toAuthError } from '@/features/auth/errors';
import { RESEND_SECONDS, clearCodeSent, markCodeSent, secondsUntilResend } from '@/features/auth/otpChallenge';
import { LoadingSpinner } from '@/components/app/states';
import { AUTH_BUTTON, appError, cx } from '@/components/app/ui';

// Step 2 of phone sign-in, shared by the sign-in modal (AuthModal) and /verify-otp. The
// six boxes are drawn over one real input, so paste, SMS autofill and screen readers all
// work on a single field.

export const OTP_LENGTH = 6;

/** +919876543210 -> "+91 ••••• •3210": enough to recognise the number, not to read it out. */
export function maskPhone(phone: string) {
  const m = /^\+91(\d{10})$/.exec(phone);
  if (!m) return phone;
  return `+91 ••••• •${m[1]!.slice(6)}`;
}

export function OtpForm({
  phone,
  large = false,
  formClassName,
  onAccepted,
  onSignedIn,
  onBusyChange,
}: {
  phone: string;
  /** Taller boxes, for the modal. */
  large?: boolean;
  formClassName?: string;
  /** The code was accepted: the session cookies exist, the profile isn't loaded yet. */
  onAccepted?: () => void;
  onSignedIn: (profile: Profile) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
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
  // Counts to a deadline rather than by ticks, so a backgrounded tab (reading the SMS)
  // comes back to the right time.
  const [countdown, setCountdown] = useState(RESEND_SECONDS);
  const deadline = useRef(0);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function startCountdown(seconds: number) {
    deadline.current = Date.now() + seconds * 1000;
    setCountdown(seconds);
  }

  useEffect(() => {
    inputRef.current?.focus();
    startCountdown(secondsUntilResend(phone) ?? RESEND_SECONDS);
    const timer = setInterval(() => setCountdown(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))), 500);
    return () => clearInterval(timer);
  }, [phone]);

  function setBusy(busy: boolean) {
    inFlight.current = busy;
    setLoading(busy);
    onBusyChange?.(busy);
  }

  // The code is consumed server-side once accepted, so a failure after that point (loading
  // the account) retries only that step — it never re-submits the code.
  async function handleVerify(code = otp) {
    if (inFlight.current) return;
    if (!verifiedRef.current && code.length < OTP_LENGTH) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (!verifiedRef.current) {
        await verifyPhoneOtp(phone, code);
        verifiedRef.current = true;
        clearCodeSent();
        setVerified(true);
        onAccepted?.();
      }
      // Stays busy on success: the caller navigates or closes.
      onSignedIn(await getProfile());
    } catch (e: unknown) {
      if (verifiedRef.current) {
        setError({ message: 'You’re signed in, but we couldn’t load your account. Check your connection and continue.', expired: false });
      } else {
        const f = toAuthError(e, 'verify');
        setError({ message: f.message, expired: !!f.needsNewCode });
        setOtp('');
        inputRef.current?.focus();
      }
      setBusy(false);
    }
  }

  function enter(raw: string) {
    if (inFlight.current || verifiedRef.current) return;
    const clean = raw.replace(/\D/g, '').slice(0, OTP_LENGTH);
    setOtp(clean);
    if (error) setError(null);
    if (clean.length === OTP_LENGTH) handleVerify(clean);
  }

  // maxLength would cut "123 456", or a whole pasted SMS, before the digits are picked out.
  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData('text');
    if (!/\d/.test(text)) return;
    e.preventDefault();
    enter(/(?<!\d)\d{6}(?!\d)/.exec(text)?.[0] ?? text);
  }

  async function handleResend() {
    if (countdown > 0 || resending || inFlight.current) return;
    setResending(true);
    setError(null);
    setNotice(null);
    try {
      await sendPhoneOtp(phone);
      markCodeSent(phone);
      startCountdown(RESEND_SECONDS);
      setOtp('');
      setNotice('We sent a new code.');
      inputRef.current?.focus();
    } catch (e: unknown) {
      const f = toAuthError(e, 'send');
      // The server's cooldown is authoritative: restart the visible timer to match it.
      if (f.code === 'cooldown') startCountdown(RESEND_SECONDS);
      setError({ message: f.message, expired: false });
    } finally {
      setResending(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    handleVerify();
  }

  const digits = otp.padEnd(OTP_LENGTH, ' ').split('');
  const activeIndex = Math.min(otp.length, OTP_LENGTH - 1);
  const mm = Math.floor(countdown / 60);
  const ss = String(countdown % 60).padStart(2, '0');
  const button = cx(AUTH_BUTTON, large ? 'mt-6 rounded-xl' : 'mt-8');

  return (
    <>
      <form onSubmit={onSubmit} className={formClassName}>
        <div className="relative">
          <div className="grid grid-cols-6 gap-2" aria-hidden>
            {digits.map((d, i) => {
              const active = focused && i === activeIndex && !loading;
              return (
                <div
                  key={i}
                  className={cx(
                    'relative flex items-center justify-center border bg-white text-xl font-semibold tabular-nums text-app-ink transition-[border-color,box-shadow]',
                    large ? 'h-14 rounded-xl' : 'h-12 rounded-lg sm:h-[52px]',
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
            onChange={(e) => enter(e.target.value)}
            onPaste={handlePaste}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            data-autofocus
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
          <button type="button" onClick={() => handleVerify()} disabled={loading} aria-busy={loading || undefined} className={button}>
            {loading ? (
              <>
                <LoadingSpinner size="sm" /> Signing you in…
              </>
            ) : (
              'Continue'
            )}
          </button>
        ) : (
          <button type="submit" disabled={loading || otp.length < OTP_LENGTH} aria-busy={loading || undefined} className={button}>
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

      {!verified && (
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
      )}
    </>
  );
}
