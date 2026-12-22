'use client';

import { useState, type ReactNode } from 'react';
import { Bath, BadgeCheck, BedDouble, BedSingle, Building2, CalendarDays, IndianRupee, ShieldCheck, Users, UtensilsCrossed, Wallet, Zap, type LucideIcon } from 'lucide-react';
import type { PropertyType } from '../api';
import { kindDescription, kindLabel, pgFacts, rentUnit } from '../propertyTypes';
import type { ApprovalInfo } from '../approval';
import { amenityIcon, amenityLabel } from '../amenities';
import { cx, formatRent } from '@/components/ui';

// The building blocks of a listing page, shared by Listing Detail and the create-listing
// Preview step so an owner previews exactly what renters will see — same components, not a
// lookalike. Consumer pass (2026-12-22): white canvas, #222 ink, hairline dividers, no
// boxed panels.

export function formatAvailable(iso: string | null | undefined) {
  if (!iso) return null;
  const d = new Date(iso);
  return d.getTime() <= Date.now() ? 'Available now' : `From ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

export function DetailSection({ title, id, children, className }: { title: string; id?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={cx('scroll-mt-28 border-t border-app-border-soft py-10', className)}>
      <h2 className="text-[22px] font-semibold tracking-[-0.01em] text-app-ink">{title}</h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

/**
 * "Flat in Beltola, Guwahati" plus the trust signals the data really backs. The listing's
 * own title is shown too unless the page already shows it as its h1 (`showTitle={false}`).
 */
export function ListingHeadline({
  title,
  propertyType,
  locality,
  city,
  approval,
  propertyVerified,
  rating,
  showTitle = true,
}: {
  title: string;
  propertyType: PropertyType;
  locality: string;
  city: string;
  approval?: ApprovalInfo | null;
  propertyVerified?: boolean;
  rating?: ReactNode;
  showTitle?: boolean;
}) {
  const badges = approval || propertyVerified || rating;
  return (
    <div>
      {showTitle && <h1 className="mb-3 text-[26px] font-semibold leading-[1.2] tracking-[-0.015em] text-app-ink">{title}</h1>}
      <h2 className="text-[22px] font-semibold leading-7 tracking-[-0.01em] text-app-ink">
        {kindLabel(propertyType)} in {locality}, {city}
      </h2>
      {badges && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[15px] text-app-ink">
          {rating}
          {approval && (
            <span className="inline-flex items-center gap-1.5" title={approval.description}>
              {approval.automatic ? <Zap size={15} aria-hidden /> : <ShieldCheck size={15} aria-hidden />} {approval.label}
            </span>
          )}
          {propertyVerified && (
            <span className="inline-flex items-center gap-1.5">
              <BadgeCheck size={15} aria-hidden /> Property verified
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function KeyFacts({
  propertyType,
  rent,
  deposit,
  availableFrom,
  columns = 4,
}: {
  propertyType: PropertyType;
  rent: number;
  deposit: number | null | undefined;
  availableFrom: string | null | undefined;
  /** 2 in narrow containers (the create-listing preview). */
  columns?: 2 | 4;
}) {
  const facts = [
    { icon: propertyType === 'room' ? BedDouble : propertyType === 'pg' ? Users : Building2, label: 'Type', value: kindDescription(propertyType) },
    { icon: IndianRupee, label: 'Rent', value: `${formatRent(rent)} ${rentUnit(propertyType)}` },
    { icon: Wallet, label: 'Deposit', value: deposit != null ? formatRent(deposit) : 'Ask the owner' },
    { icon: CalendarDays, label: 'Move-in', value: formatAvailable(availableFrom) ?? 'Ask the owner' },
  ];
  return (
    <dl className={cx('mt-8 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-app-border-soft pt-8', columns === 4 && 'sm:grid-cols-4')}>
      {facts.map((f) => (
        <div key={f.label} className="flex items-start gap-3.5">
          <f.icon size={24} strokeWidth={1.5} className="mt-0.5 shrink-0 text-app-ink" aria-hidden />
          <div className="min-w-0">
            <dt className="text-sm text-app-muted">{f.label}</dt>
            <dd className="text-base font-semibold text-app-ink">{f.value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

export function AboutText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 420;
  return (
    <div>
      <p className={cx('whitespace-pre-line text-base leading-7 text-app-ink', long && !open && 'line-clamp-6')}>{text}</p>
      {long && (
        <button onClick={() => setOpen((o) => !o)} className="mt-4 text-base font-semibold text-app-ink underline underline-offset-4">
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  );
}

export function AmenityList({ amenities }: { amenities: string[] }) {
  return (
    <ul className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
      {amenities.map((key) => {
        const Icon = amenityIcon(key);
        return (
          <li key={key} className="flex items-center gap-4">
            <Icon size={24} strokeWidth={1.5} className="shrink-0 text-app-ink" aria-hidden />
            <span className="text-base text-app-ink">{amenityLabel(key)}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function PriceHeading({ rent, deposit, propertyType = 'flat' }: { rent: number; deposit: number | null | undefined; propertyType?: PropertyType }) {
  return (
    <div>
      <p className="leading-none text-app-ink">
        <span className="text-[22px] font-semibold tracking-[-0.01em]">{formatRent(rent)}</span>
        <span className="ml-1 text-base"> {rentUnit(propertyType)}</span>
      </p>
      <p className="mt-2 text-sm text-app-muted">{deposit != null ? `Security deposit ${formatRent(deposit)}` : 'Deposit: ask the owner'}</p>
    </div>
  );
}

const PG_ICON: Record<string, LucideIcon> = { sharing: Users, food: UtensilsCrossed, bathroom: Bath, beds: BedSingle };

/**
 * "The PG" — only the PG facts the owner stated (sharing, food, bathroom, beds free). Renders
 * nothing for rooms and flats, or for a PG with none of them filled in.
 */
export function PgDetailsList({ listing }: { listing: Parameters<typeof pgFacts>[0] }) {
  const facts = pgFacts(listing);
  if (!facts.length) return null;
  return (
    <ul className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
      {facts.map((f) => {
        const Icon = PG_ICON[f.key] ?? Users;
        return (
          <li key={f.key} className="flex items-center gap-4">
            <Icon size={24} strokeWidth={1.5} className="shrink-0 text-app-ink" aria-hidden />
            <span className="text-base text-app-ink">{f.label}</span>
          </li>
        );
      })}
    </ul>
  );
}
