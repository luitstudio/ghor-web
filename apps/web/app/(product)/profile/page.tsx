'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  BadgeCheck,
  Bell,
  ChevronRight,
  FileText,
  LayoutList,
  LogOut,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { useAppToast } from '@/components/app/toast';
import { ErrorState, LoadingButton } from '@/components/app/states';
import { ProfileSkeleton } from '@/components/app/skeletons';
import { AppAvatar, AppBadge, CountBadge, appButton, appCard, appError, appInput, cx } from '@/components/app/ui';
import { useProfile, useUpdateProfile } from '@/features/auth/hooks';
import { deleteAccount, signOut } from '@/features/auth/api';
import { DeleteAccountDialog } from '@/features/auth/components/DeleteAccountDialog';
import { useNotifications } from '@/features/notifications/hooks';
import { useConversations } from '@/features/chat/hooks';
import { useMyListings } from '@/features/listings/hooks';
import { friendlyError } from '@/lib/errors';

// Profile & settings (web UI phase 1.1, 2026-12-22). A page heading, a compact identity
// card (who you are on GHOR, what's verified, owner totals), then settings-style
// sections: a label column on desktop, grouped rows on phones. Same scope as before —
// name editing, activity shortcuts, legal, sign out and account deletion (Play Store
// requirement, root CLAUDE.md §15.4). Phone editing needs its own OTP re-verification
// flow and isn't built, so the phone row is read-only. Nothing here is decorative data:
// every value comes from the profile, listings, conversations or notifications APIs.
export default function ProfilePage() {
  const qc = useQueryClient();
  const toast = useAppToast();
  const { data: profile, isLoading, error: profileError, refetch: refetchProfile, isFetching: profileFetching } = useProfile();
  const { data: notifications } = useNotifications();
  const { data: conversations } = useConversations();
  const isOwner = profile?.role === 'owner';
  const { data: myListings } = useMyListings();
  const updateProfile = useUpdateProfile();
  const unreadNotifications = notifications?.filter((n) => !n.readAt).length ?? 0;
  const unreadChats = conversations?.reduce((n, c) => n + (c.unreadCount ?? 0), 0) ?? 0;

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    qc.clear();
    // Full load so no signed-in prefetch or cached page survives the sign-out.
    window.location.replace('/sign-in');
  }

  async function handleDeleteAccount() {
    await deleteAccount();
    qc.clear();
    window.location.replace('/sign-in');
  }

  function startEditName() {
    setNameDraft(profile?.fullName ?? '');
    setNameError(null);
    setEditingName(true);
  }

  async function saveName() {
    const fullName = nameDraft.trim();
    if (updateProfile.isPending) return;
    if (fullName.length < 2) {
      setNameError('Enter your name as renters and owners should see it (at least 2 letters).');
      return;
    }
    try {
      await updateProfile.mutateAsync({ fullName });
      setEditingName(false);
      toast.success('Name updated');
    } catch (e: unknown) {
      setNameError(friendlyError(e, 'We couldn’t save your name. Please try again.'));
    }
  }

  if (isLoading) return <ProfileSkeleton />;
  if (!profile) {
    return (
      <div className="mx-auto max-w-[960px] px-4 sm:px-6">
        <ErrorState
          headingLevel={1}
          error={profileError}
          onRetry={() => refetchProfile()}
          retrying={profileFetching}
          title="We couldn’t load your profile"
          className="min-h-[60dvh] justify-center"
        />
      </div>
    );
  }

  const roleLabel = profile.role === 'seeker' ? 'Renter' : profile.role === 'owner' ? 'Property owner' : 'Admin';
  const memberSince = new Date(profile.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const live = myListings?.filter((l) => l.status === 'approved').length ?? 0;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const stats: [number, string][] | null =
    isOwner && myListings
      ? [
          [myListings.length, myListings.length === 1 ? 'Listing' : 'Listings'],
          [live, 'Live now'],
          [conversations?.length ?? 0, (conversations?.length ?? 0) === 1 ? 'Conversation' : 'Conversations'],
        ]
      : null;

  return (
    <div className="mx-auto max-w-[960px] px-4 pb-16 pt-6 sm:px-6 md:pt-10">
      <header>
        <h1 className="text-2xl font-semibold text-app-ink sm:text-[26px]">Profile</h1>
        <p className="mt-1 text-sm text-app-muted">Your details on GHOR and how people reach you.</p>
      </header>

      {/* ------------------------------------------------ Identity */}
      <section aria-label="Your account" className={cx(appCard, 'mt-6')}>
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <AppAvatar name={profile.fullName} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold leading-6 text-app-ink">{profile.fullName ?? 'Add your name'}</p>
              <p className="mt-0.5 text-[13px] text-app-muted">
                {roleLabel} · Member since {memberSince}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {profile.phoneVerified ? (
                  <AppBadge tone="success">
                    <BadgeCheck size={13} aria-hidden /> Phone verified
                  </AppBadge>
                ) : (
                  <AppBadge>Phone not verified</AppBadge>
                )}
                {profile.idVerificationStatus === 'verified' && (
                  <AppBadge tone="success">
                    <ShieldCheck size={13} aria-hidden /> ID verified
                  </AppBadge>
                )}
              </div>
            </div>
          </div>
          {isOwner && (
            <Link href={`/owner/${profile.id}`} className={cx(appButton('outline', 'md'), 'w-full sm:w-auto')}>
              View public profile <ArrowUpRight size={16} aria-hidden />
            </Link>
          )}
        </div>
        {stats && (
          <dl className="grid grid-cols-3 divide-x divide-app-border border-t border-app-border">
            {stats.map(([n, label]) => (
              <div key={label} className="flex flex-col-reverse px-4 py-3 sm:px-5">
                <dt className="text-xs text-app-muted">{label}</dt>
                <dd className="text-lg font-semibold tabular-nums text-app-ink">{n}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {/* ------------------------------------------------ Personal information */}
      <Section title="Personal information" description="Shown to the people you chat with.">
        <div className="px-4 py-3.5 sm:px-5">
          {editingName ? (
            <div>
              <label htmlFor="full-name" className="text-[13px] text-app-muted">
                Full name
              </label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <input
                  id="full-name"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveName();
                    if (e.key === 'Escape') setEditingName(false);
                  }}
                  maxLength={80}
                  autoFocus
                  autoComplete="name"
                  aria-invalid={!!nameError}
                  aria-describedby={nameError ? 'name-error' : undefined}
                  className={cx(appInput, 'sm:max-w-sm')}
                />
                <div className="flex gap-2">
                  <LoadingButton onClick={saveName} loading={updateProfile.isPending} loadingText="Saving…" className="flex-1 sm:flex-none">
                    Save
                  </LoadingButton>
                  <button onClick={() => setEditingName(false)} className={cx(appButton('outline'), 'flex-1 sm:flex-none')}>
                    Cancel
                  </button>
                </div>
              </div>
              {nameError && (
                <p id="name-error" className={cx(appError, 'mt-1.5')}>
                  {nameError}
                </p>
              )}
            </div>
          ) : (
            <Field label="Full name" value={profile.fullName ?? 'Not set'}>
              <button onClick={startEditName} className={appButton('outline', 'sm')} aria-label="Edit name">
                Edit
              </button>
            </Field>
          )}
        </div>
        <div className="px-4 py-3.5 sm:px-5">
          <Field
            label="Mobile number"
            value={profile.phone ? formatPhone(profile.phone) : 'Not set'}
            hint={isOwner ? 'Used to sign in, and shown on your listings so renters can call you.' : 'Used to sign in.'}
          />
        </div>
        <div className="px-4 py-3.5 sm:px-5">
          <Field label="Account type" value={roleLabel} />
        </div>
      </Section>

      {/* ------------------------------------------------ Activity */}
      <Section title="Activity" description={isOwner ? 'Your conversations and listings.' : 'Your conversations and search.'}>
        <Row
          href="/chats"
          icon={MessageCircle}
          label="Chats"
          meta={unreadChats ? plural(unreadChats, 'unread message', 'unread messages') : isOwner ? 'Conversations with renters' : 'Conversations with owners'}
          badge={unreadChats}
        />
        <Row href="/notifications" icon={Bell} label="Notifications" meta={unreadNotifications ? `${unreadNotifications} unread` : 'Messages, reviews and listing updates'} badge={unreadNotifications} />
        {isOwner ? (
          <>
            <Row href="/my-listings" icon={LayoutList} label="My listings" meta={myListings ? `${plural(myListings.length, 'listing', 'listings')} · ${live} live` : 'Manage your rooms and flats'} />
            <Row href="/listing/new" icon={Plus} label="List a property" meta="Add a room or flat in about three minutes" />
          </>
        ) : (
          <Row href="/" icon={Search} label="Find a home" meta="Rooms and flats across Guwahati" />
        )}
      </Section>

      {/* ------------------------------------------------ Legal */}
      <Section title="Legal">
        <Row href="/privacy" icon={FileText} label="Privacy Policy" />
        <Row href="/terms" icon={FileText} label="Terms of Service" />
      </Section>

      {/* ------------------------------------------------ Session & deletion */}
      <Section title="Account">
        <div className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-app-ink">Sign out</p>
            <p className="text-[13px] text-app-muted">Sign out of GHOR on this device.</p>
          </div>
          <button onClick={handleSignOut} disabled={signingOut} className={appButton('outline', 'sm')}>
            <LogOut size={15} aria-hidden /> {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
        <div className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-app-ink">Delete account</p>
            <p className="text-[13px] text-app-muted">Permanently remove your profile, listings and conversations.</p>
          </div>
          <button onClick={() => setDeleteOpen(true)} className={appButton('destructive-ghost', 'sm')}>
            Delete account
          </button>
        </div>
      </Section>

      <DeleteAccountDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={handleDeleteAccount} />
    </div>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="mt-8 grid gap-3 md:mt-10 md:grid-cols-[220px_minmax(0,1fr)] md:gap-8">
      <div className="md:pt-3">
        <h2 className="text-base font-semibold text-app-ink">{title}</h2>
        {description && <p className="mt-0.5 hidden text-[13px] leading-5 text-app-muted md:block">{description}</p>}
      </div>
      <div className={cx(appCard, 'divide-y divide-app-border overflow-hidden')}>{children}</div>
    </section>
  );
}

function Field({ label, value, hint, children }: { label: string; value: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-4">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-app-muted">{label}</p>
        <p className="mt-0.5 truncate text-sm font-medium text-app-ink">{value}</p>
        {hint && <p className="mt-1 text-xs leading-5 text-app-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Row({ href, icon: Icon, label, meta, badge = 0 }: { href: string; icon: LucideIcon; label: string; meta?: string; badge?: number }) {
  return (
    <Link
      href={href}
      className="group flex min-h-[56px] items-center gap-3.5 px-4 py-3 outline-none transition-colors hover:bg-[#F8F9FA] focus-visible:bg-[#F8F9FA] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent sm:px-5"
    >
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-app-subtle text-app-muted">
        <Icon size={18} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-app-ink">{label}</span>
        {meta && <span className="block truncate text-[13px] text-app-muted">{meta}</span>}
      </span>
      <CountBadge n={badge} />
      {badge > 0 && <span className="sr-only">, {badge} unread</span>}
      <ChevronRight size={16} className="shrink-0 text-[#9AA3AF] transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

// +919876543210 -> +91 98765 43210 (how Indian numbers are written); anything else as-is.
function formatPhone(phone: string) {
  const m = /^\+91(\d{5})(\d{5})$/.exec(phone);
  return m ? `+91 ${m[1]} ${m[2]}` : phone;
}
