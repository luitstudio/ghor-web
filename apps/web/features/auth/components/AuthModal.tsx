'use client';

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { signOut, type Profile } from '@/features/auth/api';
import { useOnboarding } from '@/features/auth/useOnboarding';
import { useStepHistory } from '@/features/auth/useStepHistory';
import { LoadingSpinner } from '@/components/app/states';
import { AUTH_BUTTON, appError, cx } from '@/components/app/ui';
import { useFocusTrap } from '@/components/ui/overlay';
import { CommunityCommitment } from './CommunityCommitment';
import { NameField, RoleCards, VerifiedPhone } from './OnboardingFields';
import { OTP_LENGTH, OtpForm, maskPhone } from './OtpForm';
import { OWNER_ACTIVATION, OwnerActivation } from './OwnerActivation';
import { PhoneForm } from './PhoneForm';

// Contextual sign-in (2026-12-29): opens over whatever the guest was looking at, so the
// property, filters, URL and scroll position never go away. Full screen on phones, a
// centred card from sm up. Steps: number → code, then for a new member name → role.
// A renter who came to list also confirms the switch to an owner account ('owner'). The
// forms are the same ones the /sign-in, /verify-otp and /onboarding pages use; what
// happens afterwards is decided by features/auth/session.tsx.

/** `list`: on to the listing form. `owner`: only the switch to an owner account. */
export type AuthReason = 'login' | 'chat' | 'call' | 'save' | 'list' | 'owner' | 'report';

type Step = 'phone' | 'code' | 'name' | 'role' | 'community' | 'owner';

/** A renter's account has to become an owner's before this can go ahead. */
export function needsActivation(reason: AuthReason, profile: Profile) {
  return (reason === 'list' || reason === 'owner') && profile.role === 'seeker';
}

/** `finish`: the last onboarding button says what comes next. */
const COPY: Record<AuthReason, { title: string; body: string; finish: string }> = {
  login: { title: 'Log in or sign up', body: 'Enter your mobile number to continue.', finish: 'Start exploring' },
  chat: { title: 'Log in to chat with the owner', body: 'Message them directly. It’s free, with no brokerage.', finish: 'Continue to chat' },
  call: { title: 'Log in to call the owner', body: 'Speak to them directly. It’s free, with no brokerage.', finish: 'Continue to call' },
  save: { title: 'Log in to save this home', body: 'Keep the homes you like together, so they’re easy to find again.', finish: 'Save this home' },
  list: { title: 'Log in to list your property', body: 'Listing on GHOR is free, and renters contact you directly.', finish: 'Continue to your listing' },
  owner: { title: 'Log in to become an owner', body: 'Enter your mobile number to continue.', finish: 'Continue' },
  report: { title: 'Log in to report this home', body: 'Then tell us what’s wrong and we’ll look into it.', finish: 'Continue to report' },
};

const ICON_BUTTON =
  'inline-flex size-10 items-center justify-center rounded-full text-app-ink outline-none transition-colors hover:bg-app-hover focus-visible:ring-2 focus-visible:ring-app-accent disabled:opacity-40';
const LEGAL_LINK = 'font-medium text-app-ink underline decoration-app-border underline-offset-[3px] hover:decoration-app-ink';

// Locks the page behind without moving it. The lock goes on <html>: body has overflow-x:
// clip on phones, and making body a scroll container would unstick the header. Where
// scrollbars take up width, the gutter stays reserved (so nothing shifts, fixed header
// included) and is painted like white under the backdrop.
function useScrollLock() {
  useEffect(() => {
    const root = document.documentElement;
    const { overflow, scrollbarGutter, backgroundColor } = root.style;
    if (window.innerWidth > root.clientWidth) {
      root.style.scrollbarGutter = 'stable';
      root.style.backgroundColor = '#8c8c8c';
    }
    root.style.overflow = 'hidden';
    return () => {
      Object.assign(root.style, { overflow, scrollbarGutter, backgroundColor });
    };
  }, []);
}

// The card's height follows its content, so steps and error messages ease in instead of
// making it jump. (Phones are full screen and ignore it.)
function useContentHeight() {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setHeight(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, height };
}

/** Mounted only while open. */
export function AuthModal({
  reason,
  member: initial,
  onAccepted,
  onExpired,
  onClose,
  onDone,
}: {
  reason: AuthReason;
  /** Signed in already: start at the name step, or at the owner confirmation. */
  member: Profile | null;
  /** The code went through: this visitor now has a session, whatever happens next. */
  onAccepted: () => void;
  /** The session ended during onboarding; the visitor starts again from their number. */
  onExpired: () => void;
  /** Closed without finishing. `member`: signed in, with or without a name so far. */
  onClose: (member: Profile | null) => void;
  onDone: (profile: Profile) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const [phone, setPhone] = useState(initial?.phone ?? '');
  // Who's signed in, once their code is accepted.
  const [member, setMember] = useState<Profile | null>(initial);
  const [accepted, setAccepted] = useState(false);
  // While a code is being checked the outcome is unknown, so the modal stays put.
  const [verifying, setVerifying] = useState(false);
  const onboarding = useOnboarding(reason === 'list' || reason === 'owner' ? 'owner' : 'seeker');
  const [activating, setActivating] = useState(false);
  const [settingUp, setSettingUp] = useState(!initial?.fullName);
  const busy = verifying || activating || (settingUp && onboarding.saving);
  const { step, direction, push, restart, back, exit, unwind } = useStepHistory<Step>({
    first: !initial ? 'phone' : initial.fullName ? 'owner' : 'name',
    locked: busy,
    onExit: () => onClose(member),
  });

  useScrollLock();
  const content = useContentHeight();
  useFocusTrap(panel, true);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exit();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [exit]);

  // The focus trap focuses the first field on open; this follows the steps after that.
  const shown = useRef(step);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    scroller.current?.scrollTo({ top: 0, behavior: 'instant' });
    panel.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
  }, [step]);

  async function finish(profile: Profile) {
    await unwind();
    onDone(profile);
  }

  // Set up. Either that's everything, or a renter still has to confirm becoming an owner.
  function proceed(profile: Profile) {
    if (!needsActivation(reason, profile)) return finish(profile);
    setMember(profile);
    setVerifying(false);
    setSettingUp(false);
    // What came before is saved, so Back from here leaves rather than returning to it.
    restart('owner');
  }

  function handleSignedIn(profile: Profile) {
    if (profile.fullName) return proceed(profile);
    setMember(profile);
    setVerifying(false);
    setSettingUp(true);
    // The code is used up, so Back from here leaves rather than returning to it.
    restart('name');
  }

  function handleName(e: FormEvent) {
    e.preventDefault();
    if (onboarding.checkName()) push('role');
    else panel.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }

  async function handleRole(e: FormEvent) {
    e.preventDefault();
    if (!onboarding.saving && !onboarding.checkName()) return back();
    const profile = await onboarding.submit();
    if (profile) proceed(profile);
  }

  // What they typed is kept; only the number has to be verified again.
  async function verifyAgain() {
    await signOut();
    startAgain();
  }

  function startAgain() {
    onExpired();
    setMember(null);
    setAccepted(false);
    onboarding.setError(null);
    restart('phone');
  }

  const copy = COPY[reason];
  const HEADINGS: Record<Step, { title: string; body: ReactNode }> = {
    phone: copy,
    code: {
      title: 'Enter your code',
      body: (
        <>
          We sent {OTP_LENGTH} digits to <span className="whitespace-nowrap font-medium text-app-ink">{maskPhone(phone)}</span>
        </>
      ),
    },
    name: { title: 'Welcome to GHOR', body: 'You’re in. What should we call you?' },
    role: { title: 'What brings you here?', body: 'Pick the one that fits you best.' },
    community: { title: 'Our community commitment', body: 'Renting works better when everyone looks out for each other.' },
    owner: OWNER_ACTIVATION,
  };
  const { title, body } = HEADINGS[step];
  const canGoBack = (step === 'code' && !accepted) || step === 'role' || step === 'community';
  const setupStep = step === 'name' ? 1 : step === 'role' ? 2 : 0;

  return (
    <div
      className="fixed inset-0 z-[80] flex bg-black/45 animate-[ghor-fade_180ms_ease-out] motion-reduce:animate-none sm:items-center sm:justify-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target !== e.currentTarget) return;
        // Keep focus in the field. A stray click shouldn't abandon a half-finished account;
        // Close, Escape and Back still leave.
        e.preventDefault();
        if (!member || member.fullName) exit();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        className={cx(
          'ghor-app flex h-dvh w-full flex-col overflow-hidden outline-none animate-[ghor-sheet-in_280ms_cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:animate-none',
          'sm:h-auto sm:max-h-full sm:max-w-[480px] sm:rounded-3xl sm:shadow-[0_24px_64px_-12px_rgba(0,0,0,0.30)] sm:animate-[ghor-pop-in_200ms_ease-out]',
        )}
      >
        <div className="grid shrink-0 grid-cols-[40px_1fr_40px] items-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:pt-5">
          {canGoBack ? (
            <button type="button" onClick={back} disabled={busy} aria-label={step === 'code' ? 'Back to mobile number' : 'Back'} className={ICON_BUTTON}>
              <ArrowLeft size={20} aria-hidden />
            </button>
          ) : (
            <span />
          )}
          {setupStep ? (
            <div className="flex justify-center gap-1.5">
              <span className="sr-only">Step {setupStep} of 2</span>
              {[1, 2].map((n) => (
                <span key={n} aria-hidden className={cx('h-1 w-7 rounded-full transition-colors duration-300', n <= setupStep ? 'bg-app-accent' : 'bg-app-border-soft')} />
              ))}
            </div>
          ) : (
            <span />
          )}
          <button type="button" onClick={exit} disabled={busy} aria-label="Close" className={ICON_BUTTON}>
            <X size={20} aria-hidden />
          </button>
        </div>

        <div
          ref={scroller}
          style={{ height: content.height }}
          className="min-h-0 overflow-y-auto overflow-x-hidden transition-[height] duration-[240ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none max-sm:!h-auto max-sm:flex-1"
        >
          <div ref={content.ref} className="px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4 sm:px-10 sm:pb-9 sm:pt-2">
            <div
              key={step}
              className={cx(
                'motion-reduce:animate-none',
                direction === 'forward' && 'animate-[ghor-step-forward_240ms_cubic-bezier(0.2,0.8,0.2,1)]',
                direction === 'back' && 'animate-[ghor-step-back_240ms_cubic-bezier(0.2,0.8,0.2,1)]',
              )}
            >
              <h2
                id={titleId}
                // Steps without a text field announce themselves instead.
                {...(step === 'role' || step === 'community' || step === 'owner' ? { tabIndex: -1, 'data-autofocus': true } : {})}
                className="text-[26px] font-semibold leading-[1.2] !tracking-[-0.02em] text-app-ink !outline-none"
              >
                {title}
              </h2>
              <p id={descId} className="mt-2 text-[15px] leading-6 text-app-muted">
                {body}
              </p>

              {step === 'phone' && (
                <>
                  <PhoneForm
                    large
                    initialPhone={phone}
                    formClassName="mt-7"
                    onCodeSent={(p) => {
                      setPhone(p);
                      push('code');
                    }}
                  />
                  <p className="mt-6 text-center text-xs leading-5 text-app-muted">
                    By continuing, you agree to GHOR’s{' '}
                    <a href="/terms" target="_blank" rel="noopener" className={LEGAL_LINK}>
                      Terms
                    </a>{' '}
                    and{' '}
                    <a href="/privacy" target="_blank" rel="noopener" className={LEGAL_LINK}>
                      Privacy Policy
                    </a>
                    .
                  </p>
                </>
              )}

              {step === 'code' && (
                <OtpForm
                  large
                  phone={phone}
                  formClassName="mt-7"
                  onAccepted={() => {
                    setAccepted(true);
                    onAccepted();
                  }}
                  onBusyChange={setVerifying}
                  onSignedIn={handleSignedIn}
                />
              )}

              {step === 'name' && (
                <form onSubmit={handleName} noValidate className="mt-7">
                  <NameField value={onboarding.name} onChange={onboarding.setName} error={onboarding.error} />
                  {member?.phone && (
                    <div className="mt-5">
                      <VerifiedPhone phone={member.phone} />
                    </div>
                  )}
                  <button type="submit" className={cx(AUTH_BUTTON, 'mt-7 rounded-xl')}>
                    Continue
                  </button>
                </form>
              )}

              {step === 'role' && (
                <form onSubmit={handleRole} noValidate className="mt-7">
                  <RoleCards value={onboarding.role} onChange={onboarding.setRole} />
                  {onboarding.error?.field === 'form' && (
                    <p role="alert" className={cx(appError, 'mt-3')}>
                      {onboarding.error.message}
                    </p>
                  )}
                  {onboarding.error?.sessionEnded ? (
                    <button type="button" onClick={verifyAgain} className={cx(AUTH_BUTTON, 'mt-6 rounded-xl')}>
                      Verify my number again
                    </button>
                  ) : (
                    <button type="submit" disabled={onboarding.saving} aria-busy={onboarding.saving || undefined} className={cx(AUTH_BUTTON, 'mt-6 rounded-xl')}>
                      {onboarding.saving ? (
                        <>
                          <LoadingSpinner size="sm" /> Setting up your account…
                        </>
                      ) : (
                        reason === 'list' && onboarding.role === 'seeker' ? 'Continue' : copy.finish
                      )}
                    </button>
                  )}
                  <p className="mt-5 text-center text-[13px] leading-5 text-app-muted">
                    New here?{' '}
                    <button type="button" onClick={() => push('community')} disabled={onboarding.saving} className={cx(LEGAL_LINK, 'rounded')}>
                      Read our community commitment
                    </button>
                  </p>
                </form>
              )}

              {step === 'owner' && (
                <OwnerActivation
                  confirmLabel={reason === 'list' ? 'Become an owner and continue' : 'Become an owner'}
                  onBusyChange={setActivating}
                  onActivated={finish}
                  onDismiss={exit}
                  onSessionEnded={startAgain}
                />
              )}

              {step === 'community' && (
                <>
                  <CommunityCommitment />
                  <button type="button" onClick={back} className={cx(AUTH_BUTTON, 'mt-6 rounded-xl')}>
                    Back to setup
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
