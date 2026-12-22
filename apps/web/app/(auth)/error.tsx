'use client';

// Unexpected-error fallback for sign-in, verification and onboarding. Inside the auth
// split layout; no error detail is shown. "Start again" returns to the first step.
import { startTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { StatusPage } from '@/components/app/states';
import { appButton } from '@/components/app/ui';

export default function AuthError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <StatusPage
      className="min-h-0 px-0 py-6"
      icon={AlertTriangle}
      title="Something went wrong"
      description="We couldn’t show this step. Try again, or start over with your mobile number."
      actions={
        <>
          <button type="button" onClick={() => startTransition(() => { router.refresh(); reset(); })} className={appButton('primary')}>
            <RotateCcw size={16} aria-hidden /> Try again
          </button>
          <a href="/sign-in" className={appButton('outline')}>
            Start again
          </a>
        </>
      }
    />
  );
}
