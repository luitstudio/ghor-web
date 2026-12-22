'use client';

// Unexpected-error fallback for the marketplace. Renders inside the app shell (the layout
// survives), never shows the error message or stack, and offers a real retry: re-render
// the segment and refetch server data. The digest is an opaque id Next attaches to
// server-side errors — safe to show, and useful when someone reports the problem.
import { startTransition, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { StatusPage } from '@/components/app/states';
import { appButton } from '@/components/app/ui';

export default function ProductError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <StatusPage
      icon={AlertTriangle}
      title="Something went wrong"
      description={
        <>
          This page ran into an unexpected problem. Nothing you’ve saved is affected.
          {error.digest && <span className="mt-2 block text-[13px] text-app-muted">Reference: {error.digest}</span>}
        </>
      }
      actions={
        <>
          <button
            type="button"
            onClick={() =>
              startTransition(() => {
                router.refresh();
                reset();
              })
            }
            className={appButton('primary')}
          >
            <RotateCcw size={16} aria-hidden /> Try again
          </button>
          <Link href="/" className={appButton('outline')}>
            Browse homes
          </Link>
        </>
      }
    />
  );
}
