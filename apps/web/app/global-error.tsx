'use client';

// Last-resort fallback when the root layout itself fails. It replaces the whole document,
// so it carries its own <html>/<body> and plain styles (no providers are available here).
import './globals.css';
import { fontVariables } from '@/lib/fonts';

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="ghor-app flex min-h-dvh items-center justify-center bg-[#F5F6F8] px-6 font-sans text-[#111827]">
        <main className="max-w-md text-center">
          <p className="text-[13px] font-medium text-[#475569]">GHOR</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.02em]">Something went wrong</h1>
          <p className="mt-2 text-[15px] leading-6 text-[#475569]">GHOR couldn’t load. Please try again in a moment.</p>
          <div className="mt-7 flex justify-center gap-2">
            <button type="button" onClick={() => reset()} className="h-10 rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8]">
              Try again
            </button>
            {/* A full reload on purpose: this boundary replaced the root layout. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="inline-flex h-10 items-center rounded-lg border border-[#E2E5E9] bg-white px-4 text-sm font-medium">
              Browse homes
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
