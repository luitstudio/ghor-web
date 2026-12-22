'use client';

// Branded 404 for any URL that matches no route (served with HTTP 404 by Next). Minimal by
// design: the logo, one icon, one sentence and two ways forward — no illustration.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, MapPinOff } from 'lucide-react';
import { Logo } from '@/components/logo';
import { StatusPage } from '@/components/app/states';
import { appButton } from '@/components/app/ui';

export default function NotFound() {
  const router = useRouter();
  return (
    <div className="ghor-app flex min-h-dvh flex-col bg-app-bg">
      <header className="px-5 py-5 sm:px-8">
        <Link href="/" aria-label="GHOR home" className="inline-flex rounded-md outline-none focus-visible:ring-2 focus-visible:ring-app-accent focus-visible:ring-offset-2">
          <Logo size="sm" />
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center">
        <StatusPage
          icon={MapPinOff}
          eyebrow="Error 404"
          title="We can’t find that page"
          description="The link may be broken, or the page may have moved. Let’s get you back to homes in Guwahati."
          actions={
            <>
              <Link href="/" className={appButton('primary')}>
                Browse homes
              </Link>
              <button type="button" onClick={() => router.back()} className={appButton('outline')}>
                <ArrowLeft size={16} aria-hidden /> Go back
              </button>
            </>
          }
        />
      </main>
    </div>
  );
}
