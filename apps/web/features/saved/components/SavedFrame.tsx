import type { ReactNode, Ref } from 'react';

// The saved page's heading and gutters, shared with its loading.tsx so nothing moves.
export function SavedFrame({ meta, headingRef, children }: { meta?: string; headingRef?: Ref<HTMLHeadingElement>; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[2520px] px-5 pb-28 pt-8 sm:px-6 md:px-10 md:pb-24 md:pt-12 xl:px-20">
      <h1 ref={headingRef} tabIndex={-1} className="text-[28px] font-semibold leading-[1.2] !tracking-[-0.02em] text-app-ink !outline-none md:text-[32px]">
        Saved properties
      </h1>
      {/* Always takes its line, so the grid doesn't shift when the count arrives. */}
      <p className="mt-1.5 min-h-6 text-[15px] leading-6 text-app-muted">{meta}</p>
      <div className="mt-7 md:mt-9">{children}</div>
    </div>
  );
}
