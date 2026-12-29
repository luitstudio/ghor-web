'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Compass,
  Heart,
  LayoutList,
  LogIn,
  Menu,
  MessageCircle,
  Plus,
  Search,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useProfile } from '@/features/auth/hooks';
import { useNotifications } from '@/features/notifications/hooks';
import { useConversations } from '@/features/chat/hooks';
import { signOut } from '@/features/auth/api';
import { useRequireAuth, useSignedIn } from '@/features/auth/session';
import { signInHref } from '@/lib/returnPath';
import { Logo } from '@/components/logo';
import { AppAvatar as Avatar, CountBadge, cx } from '@/components/app/ui';

// Consumer marketplace shell (2026-12-22), replacing the left navigation rail.
//  - A horizontal header on every product page: wordmark, (on the marketplace) the search
//    pill, "List your property" and an account menu. The marketplace (/) renders its own
//    header because the search state lives there (BrowseScreen); every other page gets
//    <SiteHeader /> from here.
//  - Phones: the bottom tab bar. Pages with their own fixed action bar hide it.
// Navigation stays role-aware: owners also get "My listings" and "List a property";
// renters get "List your property", which confirms the switch to an owner account first.
const HIDE_TABBAR = [/^\/listing\/new/, /^\/listing\/[^/]+(\/edit)?$/, /^\/chat\//];
// Listing detail draws its own back/share buttons over the photos on phones.
const HIDE_MOBILE_HEADER = [/^\/listing\/(?!new$)[^/]+$/];

/** Header heights, shared with pages that size themselves to the viewport (chat). */
export const HEADER_H = { mobile: 64, desktop: 80 } as const;
/** Page gutters shared by the header and the marketplace grid. */
export const GUTTER = 'px-5 sm:px-6 md:px-10 xl:px-20';
export const PAGE_MAX = 'mx-auto w-full max-w-[2520px]';
/** Fired to open the marketplace search (the pill on desktop, the full-screen sheet on phones). */
export const OPEN_SEARCH_EVENT = 'ghor:open-search';

function useNavData() {
  const signedIn = useSignedIn();
  const { data: profile } = useProfile();
  const { data: notifications } = useNotifications();
  const { data: conversations } = useConversations();
  const pathname = usePathname();
  return {
    signedIn,
    profile,
    pathname,
    isOwner: profile?.role === 'owner',
    isRenter: profile?.role === 'seeker',
    unreadNotifications: notifications?.filter((n) => !n.readAt).length ?? 0,
    unreadChats: conversations?.reduce((n, c) => n + (c.unreadCount ?? 0), 0) ?? 0,
  };
}

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  if (href === '/chats') return pathname === '/chats' || pathname.startsWith('/chat/');
  if (href === '/my-listings') return pathname === '/my-listings';
  if (href === '/listing/new') return pathname === '/listing/new';
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Guest entry points open the sign-in modal over the current page (features/auth/session);
// for a signed-in renter, `list` opens the owner confirmation there.
// The hrefs are what a new tab gets: the /sign-in page, or /listing/new, which middleware
// sends there.
function useGuestLinks() {
  const pathname = usePathname();
  const { guardLink } = useRequireAuth();
  return {
    signIn: { href: signInHref(pathname), onClick: guardLink({ reason: 'login' }) },
    list: { href: '/listing/new', onClick: guardLink({ reason: 'list', next: '/listing/new' }) },
  };
}

// Search: on the marketplace, open the search in place; elsewhere go to /#search, which
// opens it on arrival.
export function useOpenSearch() {
  const pathname = usePathname();
  return (e: React.MouseEvent) => {
    if (pathname !== '/') return;
    e.preventDefault();
    window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));
  };
}

// ---------------------------------------------------------------------------------
// Header (right side): "List your property" + the account menu
// ---------------------------------------------------------------------------------

const MENU_ITEM =
  'flex h-11 w-full items-center gap-3 px-4 text-left text-[15px] text-app-ink outline-none transition-colors hover:bg-app-subtle focus-visible:bg-app-subtle';

function AccountMenu() {
  const { signedIn, profile, isOwner, isRenter, unreadNotifications, unreadChats, pathname } = useNavData();
  const guest = useGuestLinks();
  const { requireAuth } = useRequireAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    // Capture + preventDefault: Escape closes this menu only, not a dialog underneath.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  // Close the menu first: focus returns to its button when the sign-in modal closes.
  function fromMenu(open: (e: React.MouseEvent) => void) {
    return (e: React.MouseEvent) => {
      setOpen(false);
      button.current?.focus();
      open(e);
    };
  }

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    qc.clear();
    // A full load so no signed-in cache survives.
    window.location.replace('/sign-in');
  }

  const unread = unreadChats + unreadNotifications;
  const name = profile?.fullName ?? 'Your account';

  return (
    <div ref={wrap} className="relative flex items-center gap-2">
      {signedIn && (
        <Link
          href="/profile"
          aria-label="Profile"
          className="hidden rounded-full outline-none transition-transform hover:scale-[1.04] focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2 motion-reduce:hover:scale-100 md:inline-flex"
        >
          <Avatar name={profile?.fullName} size="sm" className="!size-10 !bg-app-ink !text-[15px] !text-white !ring-0" />
        </Link>
      )}
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="menu"
        aria-label={signedIn ? `Account menu${unread ? `, ${unread} unread` : ''}` : 'Menu'}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          'relative inline-flex size-11 items-center justify-center rounded-full bg-[#F2F2F2] text-app-ink outline-none transition-colors',
          'hover:bg-[#EBEBEB] focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2',
          open && 'bg-[#EBEBEB]',
        )}
      >
        <Menu size={18} strokeWidth={2.25} aria-hidden />
        {unread > 0 && <span aria-hidden className="absolute right-0.5 top-0.5 size-2.5 rounded-full bg-app-accent ring-2 ring-white" />}
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-[60] w-64 overflow-hidden rounded-xl bg-white py-2 shadow-pop ring-1 ring-black/5 animate-[ghor-pop-in_140ms_ease-out] motion-reduce:animate-none"
        >
          {signedIn ? (
            <>
              <div className="px-4 pb-2 pt-1.5">
                <p className="truncate text-[15px] font-semibold text-app-ink">{name}</p>
                {profile?.role && profile.role !== 'admin' && (
                  <p className="text-[13px] text-app-muted">{profile.role === 'owner' ? 'Property owner' : 'Renter'}</p>
                )}
              </div>
              <div className="my-1 h-px bg-app-border-soft" />
              {profile && !profile.fullName && (
                // Onboarding was interrupted: pick it up where they are.
                <button
                  role="menuitem"
                  type="button"
                  onClick={fromMenu(() => requireAuth({ reason: 'login' }))}
                  className={cx(MENU_ITEM, 'font-semibold')}
                >
                  Finish setting up
                </button>
              )}
              <Link role="menuitem" href="/chats" className={cx(MENU_ITEM, 'font-semibold')}>
                Messages <CountBadge n={unreadChats} className="ml-auto" />
                {unreadChats > 0 && <span className="sr-only">, {unreadChats} unread</span>}
              </Link>
              <Link role="menuitem" href="/notifications" className={cx(MENU_ITEM, 'font-semibold')}>
                Notifications <CountBadge n={unreadNotifications} className="ml-auto" />
                {unreadNotifications > 0 && <span className="sr-only">, {unreadNotifications} unread</span>}
              </Link>
              <Link role="menuitem" href="/saved" className={cx(MENU_ITEM, 'font-semibold')}>
                Saved properties
              </Link>
              {isOwner && (
                <Link role="menuitem" href="/my-listings" className={cx(MENU_ITEM, 'font-semibold')}>
                  My listings
                </Link>
              )}
              <div className="my-1 h-px bg-app-border-soft" />
              {isOwner && (
                <Link role="menuitem" href="/listing/new" className={MENU_ITEM}>
                  List a property
                </Link>
              )}
              {isRenter && (
                <Link role="menuitem" href={guest.list.href} prefetch={false} onClick={fromMenu(guest.list.onClick)} className={MENU_ITEM}>
                  List your property
                </Link>
              )}
              <Link role="menuitem" href="/profile" className={MENU_ITEM}>
                Profile &amp; settings
              </Link>
              <button role="menuitem" type="button" onClick={handleSignOut} disabled={signingOut} className={cx(MENU_ITEM, 'disabled:opacity-60')}>
                {signingOut ? 'Signing out…' : 'Sign out'}
              </button>
            </>
          ) : (
            <>
              <Link role="menuitem" href={guest.signIn.href} prefetch={false} onClick={fromMenu(guest.signIn.onClick)} className={cx(MENU_ITEM, 'font-semibold')}>
                Log in or sign up
              </Link>
              <div className="my-1 h-px bg-app-border-soft" />
              <Link role="menuitem" href={guest.list.href} prefetch={false} onClick={fromMenu(guest.list.onClick)} className={MENU_ITEM}>
                List your property
                <span className="ml-auto text-[13px] text-app-muted">Free</span>
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Right side of every header. */
export function HeaderActions() {
  const { signedIn, isOwner, isRenter } = useNavData();
  const showList = !signedIn || isOwner || isRenter;
  const { list } = useGuestLinks();
  return (
    <div className="flex shrink-0 items-center justify-end gap-1">
      {showList && (
        <Link
          href={list.href}
          onClick={list.onClick}
          prefetch={isOwner ? undefined : false}
          className="hidden h-11 items-center whitespace-nowrap rounded-full px-4 text-[15px] font-semibold text-app-ink outline-none transition-colors hover:bg-app-hover focus-visible:ring-2 focus-visible:ring-app-ink lg:inline-flex"
        >
          {isOwner ? 'List a property' : 'List your property'}
        </Link>
      )}
      <AccountMenu />
    </div>
  );
}

export function HeaderLogo({ size = 'sm', onClick }: { size?: 'sm' | 'lg'; onClick?: (e: React.MouseEvent) => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      aria-label="GHOR — home"
      className="inline-flex h-11 shrink-0 items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2"
    >
      <Logo size={size} />
    </Link>
  );
}

/** The header for every product page except the marketplace, which renders its own. */
function SiteHeader({ hideOnMobile }: { hideOnMobile: boolean }) {
  return (
    <header className={cx('sticky top-0 z-40 border-b border-app-border-soft bg-white', hideOnMobile && 'max-md:hidden')}>
      <div className={cx(PAGE_MAX, GUTTER, 'flex h-16 items-center justify-between gap-4 md:h-20')}>
        <HeaderLogo />
        {/* A compact way back into search from any page. */}
        <Link
          href="/#search"
          className="hidden h-12 min-w-0 items-center gap-3 rounded-full border border-app-border bg-white pl-6 pr-2 text-sm font-semibold text-app-ink shadow-pill outline-none transition-shadow hover:shadow-pill-hover focus-visible:ring-2 focus-visible:ring-app-ink lg:inline-flex"
        >
          Search rooms, flats and PGs
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-app-accent text-white">
            <Search size={15} strokeWidth={2.5} aria-hidden />
          </span>
        </Link>
        <HeaderActions />
      </div>
    </header>
  );
}

// ---------------------------------------------------------------------------------
// Phones: bottom tab bar
// ---------------------------------------------------------------------------------

type NavItem = { href: string; label: string; icon: LucideIcon; count: number; prefetch?: false };

function MobileTabBar() {
  const { signedIn, pathname, isOwner, unreadChats, unreadNotifications } = useNavData();
  const onSearch = useOpenSearch();
  const guest = useGuestLinks();
  if (HIDE_TABBAR.some((r) => r.test(pathname))) return null;

  const tabs: (NavItem & { onClick?: (e: React.MouseEvent) => void })[] = !signedIn
    ? [
        { href: '/', label: 'Explore', icon: Compass, count: 0 },
        { href: '/#search', label: 'Search', icon: Search, count: 0, onClick: onSearch },
        { ...guest.list, label: 'List', icon: Plus, count: 0, prefetch: false },
        { ...guest.signIn, label: 'Log in', icon: LogIn, count: 0, prefetch: false },
      ]
    : [
        // Five at most. The marketplace has no account menu on phones, so Saved is here for
        // everyone; owners list a property from the top of My listings.
        { href: '/', label: 'Explore', icon: Compass, count: 0 },
        { href: '/saved', label: 'Saved', icon: Heart, count: 0 },
        { href: '/chats', label: 'Messages', icon: MessageCircle, count: unreadChats },
        ...(isOwner
          ? [{ href: '/my-listings', label: 'Listings', icon: LayoutList, count: 0 }]
          : [{ href: '/notifications', label: 'Alerts', icon: Bell, count: unreadNotifications }]),
        { href: '/profile', label: 'Profile', icon: UserRound, count: 0 },
      ];

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-app-border-soft bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto flex h-16 max-w-md items-stretch justify-around px-2">
        {tabs.map((t) => (
          <Tab key={t.label} item={t} active={!t.href.includes('#') && isActive(pathname, t.href)} onClick={t.onClick} />
        ))}
      </div>
    </nav>
  );
}

function Tab({ item, active, onClick }: { item: NavItem; active: boolean; onClick?: (e: React.MouseEvent) => void }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      prefetch={item.prefetch}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-ink',
        active ? 'text-app-accent' : 'text-app-muted',
      )}
    >
      <span className="relative inline-flex">
        <Icon size={23} strokeWidth={active ? 2.2 : 1.7} aria-hidden />
        <CountBadge n={item.count} className="absolute -right-2.5 -top-1.5 ring-2 ring-white" />
      </span>
      {item.label}
      {item.count > 0 && <span className="sr-only">, {item.count} unread</span>}
    </Link>
  );
}

// ---------------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------------

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const home = pathname === '/';
  const tabbar = !HIDE_TABBAR.some((r) => r.test(pathname));
  return (
    <div className="ghor-app min-h-screen bg-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-pop"
      >
        Skip to content
      </a>
      {!home && <SiteHeader hideOnMobile={HIDE_MOBILE_HEADER.some((r) => r.test(pathname))} />}
      <main id="main" className={cx('min-w-0', tabbar && 'pb-tabbar')}>
        {children}
      </main>
      <MobileTabBar />
    </div>
  );
}
