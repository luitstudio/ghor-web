'use client';

// Unexpected-error fallback for routes outside the marketplace and auth groups.
import { startTransition, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Logo } from '@/components/logo';
import { StatusPage } from '@/components/app/states';
import { appButton } from '@/components/app/ui';

export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="ghor-app flex min-h-dvh flex-col bg-app-bg">
      <header className="px-5 py-5 sm:px-8">
        <Logo size="sm" />
      </header>
      <main className="flex flex-1 items-center justify-center">
        <StatusPage
          icon={AlertTriangle}
          title="Something went wrong"
          description="This page ran into an unexpected problem. Please try again."
          actions={
            <>
              <button type="button" onClick={() => startTransition(() => { router.refresh(); reset(); })} className={appButton('primary')}>
                <RotateCcw size={16} aria-hidden /> Try again
              </button>
              <Link href="/" className={appButton('outline')}>
                Browse homes
              </Link>
            </>
          }
        />
      </main>
    </div>
  );
}
