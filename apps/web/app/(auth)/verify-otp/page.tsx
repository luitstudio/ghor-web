'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { onboardingHref, safeReturnPath } from '@/lib/returnPath';
import { OTP_LENGTH, OtpForm, maskPhone } from '@/features/auth/components/OtpForm';
import { AUTH_BUTTON, cx } from '@/components/app/ui';

function VerifyOtp() {
  const searchParams = useSearchParams();
  const phone = searchParams.get('phone') ?? '';
  // Only same-site paths — never an open redirect to another origin.
  const nextParam = searchParams.get('next');
  const next = safeReturnPath(nextParam);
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

  return (
    <div>
      <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.015em] text-app-ink lg:text-[34px]">Verify your mobile number</h1>
      <p className="mt-3 text-[15px] leading-6 text-app-muted">
        Enter the {OTP_LENGTH}-digit code sent to <span className="whitespace-nowrap font-medium text-app-ink">{maskPhone(phone)}</span>.{' '}
        <Link href={changeHref} className="whitespace-nowrap font-medium text-app-accent underline-offset-[3px] hover:underline">
          Change number
        </Link>
      </p>

      <OtpForm
        phone={phone}
        formClassName="mt-10 lg:mt-12"
        // Crossing a session boundary from this page is a full page load, not a client-side
        // route change: the Next router may hold prefetches made while signed out, and the
        // query cache holds the old session's data. Found in QA 2026-09-27: new owners were
        // bounced to sign-in because router.replace('/') replayed a stale redirect.
        // Returning users (fullName set) skip onboarding, as in apps/mobile's verify-otp.
        onSignedIn={(profile) => window.location.replace(profile.fullName ? next : onboardingHref(next))}
      />
    </div>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={null}>
      <VerifyOtp />
    </Suspense>
  );
}
