'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { sendPhoneOtp } from '@/features/auth/api';
import { authError, toAuthError, type AuthError } from '@/features/auth/errors';
import { markCodeSent, secondsUntilResend } from '@/features/auth/otpChallenge';
import { LoadingSpinner } from '@/components/app/states';
import { AUTH_BUTTON, AUTH_LABEL, appError, cx } from '@/components/app/ui';

// Step 1 of phone sign-in, shared by the sign-in modal (AuthModal) and the /sign-in page.
// One flow for new and returning members: the API creates the account on first
// verification, and onboarding asks new members for their name and role. There is
// deliberately no password field and no social button.

/** Keeps the 10-digit national number, also when a full "+91 98765 43210" is pasted. */
function nationalDigits(raw: string) {
  let d = raw.replace(/\D/g, '');
  if (d.length > 10 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 10);
}

export function PhoneForm({
  initialPhone = '',
  autoFocus = false,
  large = false,
  formClassName,
  onCodeSent,
}: {
  /** E.164 (+91…), when coming back to change it. */
  initialPhone?: string;
  /** The page focuses natively; the modal's focus trap handles it there. */
  autoFocus?: boolean;
  /** Taller field, for the modal. */
  large?: boolean;
  formClassName?: string;
  onCodeSent: (phone: string) => void;
}) {
  const [phone, setPhone] = useState(() => nationalDigits(initialPhone));
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<AuthError | null>(null);
  // Blocks a second submit (double click, Enter + click) before React re-renders.
  const inFlight = useRef(false);
  // The modal can be closed while a code is being sent; then nothing should move on.
  const mounted = useRef(true);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function fail(f: AuthError) {
    setFailure(f);
    input.current?.focus();
  }

  async function handleContinue(e: FormEvent) {
    e.preventDefault();
    if (inFlight.current) return;
    if (phone.length < 10) return fail({ code: 'invalidPhone', message: 'Enter your 10-digit mobile number.' });
    if (!/^[6-9]/.test(phone)) return fail(authError('invalidPhone'));
    const formatted = `+91${phone}`;
    // A code sent moments ago is still good; the API would refuse another one.
    if (secondsUntilResend(formatted)) return onCodeSent(formatted);
    inFlight.current = true;
    setLoading(true);
    setFailure(null);
    try {
      await sendPhoneOtp(formatted);
      markCodeSent(formatted);
      if (mounted.current) onCodeSent(formatted);
    } catch (err: unknown) {
      if (!mounted.current) return;
      setLoading(false);
      inFlight.current = false;
      fail(toAuthError(err, 'send'));
    }
  }

  const error = failure?.message;

  return (
    <form onSubmit={handleContinue} noValidate className={formClassName}>
      <label className={AUTH_LABEL} htmlFor="phone">
        Mobile number
      </label>
      <div
        className={cx(
          'mt-2 flex items-stretch overflow-hidden border bg-white transition-[border-color,box-shadow]',
          large ? 'h-14 rounded-xl' : 'h-[46px] rounded-lg',
          'focus-within:border-app-accent focus-within:ring-[3px] focus-within:ring-app-accent/15',
          error ? 'border-[#DC2626]' : 'border-app-border hover:border-[#D3D8DE]',
        )}
      >
        <span
          className={cx(
            'flex items-center border-r border-app-border font-medium text-app-ink',
            large ? 'px-4 text-base' : 'bg-[#F8F9FA] px-3 text-sm',
          )}
          aria-hidden
        >
          +91
        </span>
        <input
          ref={input}
          id="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          autoFocus={autoFocus}
          data-autofocus
          readOnly={loading}
          value={phone}
          onChange={(e) => {
            setPhone(nationalDigits(e.target.value));
            if (failure) setFailure(null);
          }}
          placeholder="98765 43210"
          aria-invalid={!!error}
          aria-describedby={error ? 'phone-error' : 'phone-hint'}
          className={cx(
            'min-w-0 flex-1 bg-transparent text-base tracking-[0.01em] text-app-ink outline-none placeholder:text-[#6B7280]',
            large ? 'px-4' : 'px-3 sm:text-[15px]',
          )}
        />
      </div>
      {error ? (
        <p id="phone-error" role="alert" className={cx(appError, large ? 'mt-2' : 'mt-1.5')}>
          {error}
          {failure?.code === 'cooldown' && (
            <>
              {' '}
              <button type="button" onClick={() => onCodeSent(`+91${phone}`)} className="font-medium text-app-ink underline underline-offset-[3px]">
                Enter the code we sent
              </button>
            </>
          )}
        </p>
      ) : (
        <p id="phone-hint" className="mt-2 text-[13px] leading-5 text-app-muted">
          {large
            ? 'We’ll text you a 6-digit code. New to GHOR? The same code creates your account.'
            : 'We’ll send a 6-digit verification code to this number by SMS. New to GHOR? The same code creates your account.'}
        </p>
      )}

      <button type="submit" disabled={loading} aria-busy={loading || undefined} className={cx(AUTH_BUTTON, large ? 'mt-6 rounded-xl' : 'mt-8')}>
        {loading ? (
          <>
            <LoadingSpinner size="sm" /> Sending code…
          </>
        ) : (
          'Continue'
        )}
      </button>
    </form>
  );
}
