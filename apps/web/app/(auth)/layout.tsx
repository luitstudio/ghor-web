import Image from 'next/image';
import { BadgeCheck, Home, MapPin, MessageCircle, type LucideIcon } from 'lucide-react';
import { Logo } from '@/components/logo';

// Sign-in / OTP / onboarding shell (auth visual refinement v2, 2026-12-22), measured
// against the approved split-screen reference:
//  - two equal columns; left #F8F9FA, right white, no divider;
//  - left: wordmark top-left; below it a photo (~76% of the panel, a little wider than
//    square, 14px corners, no overlay) whose left edge lines up with the wordmark; a
//    white card inside the photo's bottom-right corner; the headline ~70–80px below;
//  - right: the form centred, ~420px wide.
// Being a layout, the left panel stays mounted while the form steps change.
// Phones and tablets: the wordmark above the form on white, no photo.
//
// The photo is licensed illustrative stock (public/landing/photos/README.md), not a
// GHOR listing, so the card is labelled "Example listing": it shows how a GHOR listing
// reads — plain text, no price, no fields or buttons, nothing to click.
const CARD_ROWS: { icon: LucideIcon; label: string; value: string }[] = [
  { icon: Home, label: 'Property', value: 'Furnished 1BHK flat' },
  { icon: MapPin, label: 'Location', value: 'Guwahati, Assam' },
  { icon: MessageCircle, label: 'Contact', value: 'Chat with the owner directly' },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="ghor-app min-h-dvh !bg-white lg:grid lg:grid-cols-2">
      <aside aria-label="About GHOR" className="hidden min-h-dvh flex-col bg-[#F8F9FA] pb-12 pl-[7vw] pr-[5vw] pt-9 lg:flex">
        <Logo size="md" />

        <div className="flex flex-1 flex-col justify-center pt-8">
          {/* ~76% of the panel; also bounded by the viewport height so the photo and the
              headline always fit without scrolling. */}
          <div className="w-[min(100%,calc((100dvh-380px)*1.05))] min-w-[320px]">
            <div className="relative aspect-[1.05] overflow-hidden rounded-[14px] bg-app-subtle">
              <Image
                src="/landing/photos/flat-living-plants.jpg"
                alt="A bright living room with a sofa, a dining table and house plants"
                fill
                priority
                sizes="(min-width: 1024px) 38vw, 1px"
                className="object-cover"
              />

              <div className="absolute bottom-[5%] right-[4%] w-[66%] rounded-xl bg-white p-2.5 xl:w-[60%] shadow-[0_16px_40px_-20px_rgba(17,24,39,0.45)] xl:p-3.5">
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-app-muted">Example listing</p>
                <ul className="mt-2 grid gap-1.5 xl:mt-2.5 xl:gap-2">
                  {CARD_ROWS.map((r) => (
                    <li key={r.label} className="flex items-center gap-2.5">
                      <span className="inline-flex size-7 shrink-0 xl:size-8 items-center justify-center rounded-lg border border-app-border text-app-ink">
                        <r.icon size={15} aria-hidden />
                      </span>
                      <span className="min-w-0 truncate text-xs text-app-ink xl:text-[13px]">
                        <span className="sr-only">{r.label}: </span>
                        {r.value}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2.5 flex items-center gap-1.5 truncate border-t border-app-border pt-2 text-xs font-medium text-app-accent-hover xl:mt-3 xl:pt-2.5 xl:text-[13px]">
                  <BadgeCheck size={15} className="shrink-0" aria-hidden />
                  <span className="truncate">
                    Reviewed<span className="hidden xl:inline"> by GHOR</span> before going live
                  </span>
                </p>
              </div>
            </div>

            <p className="mt-[clamp(40px,8vh,76px)] text-balance text-[36px] font-semibold leading-[1.1] tracking-[-0.02em] text-app-ink xl:text-[44px]">
              Find a place to call home.
            </p>
            <p className="mt-4 max-w-[30ch] text-[17px] leading-7 text-[#374151]">Discover rooms and flats across Guwahati, all in one place.</p>
          </div>
        </div>
      </aside>

      <main className="flex min-h-dvh flex-col bg-white px-5 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-8">
        <div className="flex h-16 shrink-0 items-center sm:h-20 lg:hidden">
          <Logo size="sm" />
        </div>
        <div className="flex flex-1 items-start justify-center pt-6 sm:items-center sm:pt-0">
          <div className="w-full max-w-[420px]">{children}</div>
        </div>
      </main>
    </div>
  );
}
