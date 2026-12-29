'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { PhoneForm } from '@/features/auth/components/PhoneForm';

// The full-page fallback for phone sign-in: direct links, protected URLs opened by a guest
// (middleware.ts) and expired sessions (lib/queryClient.ts). On the marketplace itself,
// guests sign in through the contextual modal (features/auth/components/AuthModal.tsx),
// which uses the same form.
export default function SignInPage() {
  const router = useRouter();

  function toVerify(phone: string) {
    // Carry ?next= (set by middleware / an expired session) through to verify-otp.
    const next = new URLSearchParams(window.location.search).get('next');
    router.push(`/verify-otp?phone=${encodeURIComponent(phone)}${next ? `&next=${encodeURIComponent(next)}` : ''}`);
  }

  return (
    <div>
      <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.015em] text-app-ink lg:text-[34px]">Welcome to GHOR</h1>
      <p className="mt-3 text-[15px] leading-6 text-app-muted">Enter your mobile number to get started.</p>

      <PhoneForm autoFocus formClassName="mt-10 lg:mt-12" onCodeSent={toVerify} />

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
