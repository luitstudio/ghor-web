'use client';

import { createContext, useContext, type MouseEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft, Bell, ChevronRight, Eye, FileText, LockKeyhole, SlidersHorizontal, UserRound, type LucideIcon } from 'lucide-react';
import type { Profile } from '@/features/auth/api';
import { useProfile } from '@/features/auth/hooks';
import { useNotifications } from '@/features/notifications/hooks';
import { ErrorState } from '@/components/app/states';
import { ProfileSkeleton } from '@/components/app/skeletons';
import { AppAvatar, CountBadge, cx } from '@/components/app/ui';

// Account settings (2026-12-29). Every section is its own URL under /profile:
//  - desktop: a settings navigation on the left, the section on the right. /profile itself
//    shows the first section;
//  - phones: /profile is the list of sections, and each one is a screen with a way back.
// Only what the API supports is here: no email, photo, notification preferences, phone
// change or session list, because none of those exist yet.

const SECTIONS: { href: string; label: string; description: string; icon: LucideIcon }[] = [
  { href: '/profile/personal-info', label: 'Personal information', description: 'Your name and mobile number', icon: UserRound },
  { href: '/profile/security', label: 'Login and security', description: 'How you log in, and signing out', icon: LockKeyhole },
  { href: '/profile/privacy', label: 'Privacy', description: 'Visibility and account deletion', icon: Eye },
  { href: '/profile/preferences', label: 'Account preferences', description: 'Renting or listing a property', icon: SlidersHorizontal },
];

const AccountContext = createContext<Profile | null>(null);

/** The loaded profile. Settings sections only render once there is one. */
export function useAccount(): Profile {
  const profile = useContext(AccountContext);
  if (!profile) throw new Error('useAccount must be used inside <AccountShell>');
  return profile;
}

export function roleLabel(role: Profile['role']) {
  return role === 'seeker' ? 'Renter' : role === 'owner' ? 'Property owner' : 'Admin';
}

export function AccountShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data: profile, isLoading, error, refetch, isFetching } = useProfile();
  const current = pathname === '/profile' ? SECTIONS[0]!.href : pathname;

  return (
    <div className="mx-auto max-w-[1120px] px-5 pb-20 pt-6 sm:px-8 lg:grid lg:grid-cols-[288px_minmax(0,1fr)] lg:gap-x-20 lg:pb-28 lg:pt-14">
      <nav aria-label="Account settings" className="hidden lg:block">
        <div className="sticky top-32">
          <p className="px-4 text-[26px] font-semibold leading-8 tracking-[-0.02em] text-app-ink">Account settings</p>
          <ul className="mt-7 space-y-1">
            {SECTIONS.map(({ href, label, icon: Icon }) => {
              const active = current === href;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={() => (openedFromList = false)}
                    aria-current={active ? 'page' : undefined}
                    className={cx(
                      'flex h-14 items-center gap-4 rounded-xl px-4 text-[15px] text-app-ink outline-none transition-colors focus-visible:ring-2 focus-visible:ring-app-accent',
                      active ? 'bg-app-subtle font-semibold' : 'font-medium hover:bg-app-subtle',
                    )}
                  >
                    <Icon size={20} strokeWidth={active ? 2 : 1.6} className={active ? 'text-app-accent' : undefined} aria-hidden />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      <div className="min-w-0 max-w-[640px] max-lg:mx-auto">
        {profile ? (
          <AccountContext.Provider value={profile}>{children}</AccountContext.Provider>
        ) : isLoading ? (
          <ProfileSkeleton />
        ) : (
          <ErrorState
            headingLevel={1}
            error={error}
            onRetry={() => refetch()}
            retrying={isFetching}
            title="We couldn’t load your account"
            className="min-h-[50dvh] justify-center"
          />
        )}
      </div>
    </div>
  );
}

// Opened from the phone's list: the arrow then really goes back, so the browser's own Back
// doesn't bounce between the two. Opened directly, it's a plain link to the list.
let openedFromList = false;

/** One settings section: title, a way out, and its rows. */
export function SettingsSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  const router = useRouter();
  const onIndex = usePathname() === '/profile';

  function goBack(e: MouseEvent) {
    if (!openedFromList) return;
    e.preventDefault();
    openedFromList = false;
    router.back();
  }

  return (
    <section>
      {!onIndex && (
        <Link
          href="/profile"
          onClick={goBack}
          aria-label="Back to account settings"
          className="-ml-3.5 mb-2 inline-flex size-11 items-center justify-center rounded-full text-app-ink outline-none transition-colors hover:bg-app-hover focus-visible:ring-2 focus-visible:ring-app-accent lg:hidden"
        >
          <ArrowLeft size={22} aria-hidden />
        </Link>
      )}
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h1 className="text-[28px] font-semibold leading-[1.2] !tracking-[-0.02em] text-app-ink">{title}</h1>
          {description && <p className="mt-2 text-[15px] leading-6 text-app-muted">{description}</p>}
        </div>
        <Link
          href="/"
          aria-label="Done, back to the marketplace"
          className="hidden h-10 shrink-0 items-center rounded-full bg-app-subtle px-5 text-sm font-semibold text-app-ink outline-none transition-colors hover:bg-[#EBEBEB] focus-visible:ring-2 focus-visible:ring-app-accent lg:inline-flex"
        >
          Done
        </Link>
      </div>
      <div className="mt-5 divide-y divide-app-border-soft lg:mt-7">{children}</div>
    </section>
  );
}

/** A label, its value, and (only when it does something) an action aligned to the right. */
export function SettingsRow({ label, value, action }: { label: ReactNode; value?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6 py-6">
      <div className="min-w-0">
        <p className="text-base font-medium leading-6 text-app-ink">{label}</p>
        {value && <div className="mt-1 break-words text-[15px] leading-6 text-app-muted">{value}</div>}
      </div>
      {action}
    </div>
  );
}

/** Inline row action. The negative margins give it a 44px target without adding height. */
export const ROW_ACTION =
  '-my-2.5 -mr-2 inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-[15px] font-semibold text-app-ink underline underline-offset-4 outline-none transition-colors hover:text-app-accent focus-visible:ring-2 focus-visible:ring-app-accent disabled:opacity-50';

export function GroupHeading({ children }: { children: ReactNode }) {
  return <h2 className="pb-1 pt-9 text-xl font-semibold leading-7 text-app-ink">{children}</h2>;
}

/** Phones: who you are, then the sections as large rows. */
export function AccountIndex() {
  const profile = useAccount();
  const { data: notifications } = useNotifications();
  const unread = notifications?.filter((n) => !n.readAt).length ?? 0;
  const since = new Date(profile.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  return (
    <div>
      <h1 className="text-[28px] font-semibold leading-[1.2] !tracking-[-0.02em] text-app-ink">Account settings</h1>
      <div className="mt-6 flex items-center gap-4 border-b border-app-border-soft pb-7">
        <AppAvatar name={profile.fullName} size="xl" className="!bg-app-ink !text-white !ring-0" />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold leading-6 text-app-ink">{profile.fullName ?? 'Your account'}</p>
          <p className="mt-0.5 text-sm text-app-muted">
            {roleLabel(profile.role)} · Joined {since}
          </p>
        </div>
      </div>
      <ul className="divide-y divide-app-border-soft">
        {SECTIONS.map((s) => (
          <IndexRow key={s.href} {...s} onClick={() => (openedFromList = true)} />
        ))}
      </ul>
      <h2 className="mt-9 text-xl font-semibold leading-7 text-app-ink">More</h2>
      <ul className="mt-1 divide-y divide-app-border-soft">
        <IndexRow href="/notifications" label="Notifications" icon={Bell} count={unread} />
        <IndexRow href="/privacy" label="Privacy Policy" icon={FileText} />
        <IndexRow href="/terms" label="Terms of Service" icon={FileText} />
      </ul>
    </div>
  );
}

function IndexRow({
  href,
  label,
  description,
  icon: Icon,
  count = 0,
  onClick,
}: {
  href: string;
  label: string;
  description?: string;
  icon: LucideIcon;
  count?: number;
  onClick?: () => void;
}) {
  return (
    <li>
      <Link
        href={href}
        onClick={onClick}
        className="-mx-3 flex min-h-[68px] items-center gap-4 rounded-xl px-3 py-3 outline-none transition-colors active:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-accent"
      >
        <Icon size={24} strokeWidth={1.5} className="shrink-0 text-app-ink" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-medium leading-6 text-app-ink">{label}</span>
          {description && <span className="block text-sm leading-5 text-app-muted">{description}</span>}
        </span>
        <CountBadge n={count} />
        {count > 0 && <span className="sr-only">, {count} unread</span>}
        <ChevronRight size={20} strokeWidth={1.75} className="shrink-0 text-app-ink" aria-hidden />
      </Link>
    </li>
  );
}
