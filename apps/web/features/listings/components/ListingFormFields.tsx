'use client';

import type { ReactNode } from 'react';
import { AlertCircle, Building2, Check, GraduationCap, Home, Users } from 'lucide-react';
import type { BathroomType, Listing, PgSharing, PropertyType } from '../api';
import { AMENITIES, amenityIcon, amenityLabel } from '../amenities';
import type { Institution } from '@/features/institutions/api';

// Shared form pieces for Create (wizard) and Edit (single page) — one implementation of
// each so the two flows can't drift apart visually.

export const inputClass =
  'w-full rounded-xl bg-white px-4 py-3.5 text-[16px] text-ink ring-1 ring-inset ring-hairline outline-none transition placeholder:text-muted-soft hover:ring-ink/25 focus:ring-2 focus:ring-primary';

// Pass `error` to show a field-level message; give the control
// aria-describedby={errorId(htmlFor)} so screen readers read it with the field.
export const errorId = (id?: string) => (id ? `${id}-error` : undefined);

export function Field({
  label,
  hint,
  htmlFor,
  optional = false,
  error,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  optional?: boolean;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 flex items-baseline gap-2 font-semibold text-navy">
        {label}
        {optional && <span className="text-sm font-normal text-muted">Optional</span>}
      </label>
      {children}
      {error && (
        <p id={errorId(htmlFor)} className="mt-2 flex items-start gap-1.5 text-sm font-medium text-destructive-pressed">
          <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden /> {error}
        </p>
      )}
      {hint && !error && <p className="mt-2 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function RupeeInput({
  id,
  value,
  onChange,
  placeholder,
  invalid = false,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  invalid?: boolean;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-lg font-bold text-navy">₹</span>
      <input
        id={id}
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ''))}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId(id) : undefined}
        className={`${inputClass} pl-10 font-display text-lg font-bold ${invalid ? '!ring-2 !ring-destructive' : ''}`}
      />
    </div>
  );
}

export function TypePicker({
  value,
  onChange,
}: {
  value: PropertyType;
  onChange: (v: PropertyType) => void;
}) {
  const options = [
    { v: 'room' as const, label: 'A room', body: 'A private room in a house or flat. Kitchen and other spaces may be shared.', icon: Home },
    { v: 'flat' as const, label: 'A whole flat', body: 'A complete apartment the renter has to themselves — 1RK, 1BHK or larger.', icon: Building2 },
    { v: 'pg' as const, label: 'A PG', body: 'Paying-guest beds — single, double or triple sharing, often with meals.', icon: Users },
  ];
  return (
    <div role="radiogroup" aria-label="Property type" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {options.map((o) => {
        const active = value === o.v;
        return (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.v)}
            className={`press relative flex gap-4 rounded-2xl p-5 text-left ring-inset transition sm:flex-col ${
              active ? 'bg-primary-light ring-2 ring-primary' : 'bg-white ring-1 ring-hairline hover:ring-ink/30'
            }`}
          >
            <span className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-primary text-white' : 'bg-cream-deep text-navy'}`}>
              <o.icon size={24} aria-hidden />
            </span>
            <span className="pr-6 sm:pr-0">
              <span className="block font-display text-lg font-bold text-navy">{o.label}</span>
              <span className="mt-1 block text-sm leading-5 text-muted">{o.body}</span>
            </span>
            <span
              className={`absolute right-4 top-4 inline-flex h-6 w-6 items-center justify-center rounded-full ring-inset ${active ? 'bg-primary text-white' : 'ring-2 ring-hairline'}`}
              aria-hidden
            >
              {active && <Check size={14} strokeWidth={3} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function AmenityPicker({
  value,
  onToggle,
}: {
  value: string[];
  onToggle: (key: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {AMENITIES.map((key) => {
        const Icon = amenityIcon(key);
        const active = value.includes(key);
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(key)}
            className={`press relative flex flex-col items-start gap-4 rounded-2xl p-4 text-left ring-inset transition ${
              active ? 'bg-primary-light ring-2 ring-primary' : 'bg-white ring-1 ring-hairline hover:ring-ink/30'
            }`}
          >
            <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${active ? 'bg-primary text-white' : 'bg-cream-deep text-navy'}`}>
              <Icon size={21} aria-hidden />
            </span>
            <span className="font-semibold text-navy">{amenityLabel(key)}</span>
            {active && (
              <span className="absolute right-3 top-3 inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white" aria-hidden>
                <Check size={14} strokeWidth={3} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// Curated list only (root CLAUDE.md §2) — renders nothing until institutions are seeded.
export function InstitutionPicker({
  institutions,
  value,
  onToggle,
}: {
  institutions: Institution[] | undefined;
  value: string[];
  onToggle: (id: string) => void;
}) {
  if (!institutions?.length) return null;
  return (
    <Field label="Nearby colleges and schools" hint="Renters can filter by these. Only tag places that are genuinely close.">
      <div className="flex flex-wrap gap-2">
        {institutions.map((inst) => {
          const active = value.includes(inst.id);
          return (
            <button
              key={inst.id}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(inst.id)}
              className={`press inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1 ring-inset ${
                active ? 'bg-navy text-white ring-navy' : 'bg-white text-ink ring-hairline hover:ring-ink/30'
              }`}
            >
              <GraduationCap size={15} aria-hidden /> {inst.name}
            </button>
          );
        })}
      </div>
    </Field>
  );
}

// ---------------------------------------------------------------------------------
// PG details (2026-12-23) — every field optional; an unanswered one is simply not shown
// to renters. Tapping a selected choice again clears it.
// ---------------------------------------------------------------------------------

export type PgDraft = { sharing: PgSharing | null; food: boolean | null; bathroom: BathroomType | null; beds: string };
export const EMPTY_PG: PgDraft = { sharing: null, food: null, bathroom: null, beds: '' };

export function pgDraftFrom(l: Partial<Pick<Listing, 'pgSharing' | 'pgFoodIncluded' | 'pgBathroom' | 'pgBedsAvailable'>> | null | undefined): PgDraft {
  return {
    sharing: l?.pgSharing ?? null,
    food: l?.pgFoodIncluded ?? null,
    bathroom: l?.pgBathroom ?? null,
    beds: l?.pgBedsAvailable != null ? String(l.pgBedsAvailable) : '',
  };
}

export function pgPayload(d: PgDraft) {
  const beds = parseInt(d.beds, 10);
  return {
    pgSharing: d.sharing,
    pgFoodIncluded: d.food,
    pgBathroom: d.bathroom,
    pgBedsAvailable: Number.isFinite(beds) && beds >= 0 ? Math.min(beds, 200) : null,
  };
}

function ChoiceRow<T extends string | boolean>({ label, options, value, onChange }: { label: string; options: { v: T; label: string }[]; value: T | null; onChange: (v: T | null) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 flex items-baseline gap-2 font-semibold text-navy">
        {label}
        <span className="text-sm font-normal text-muted">Optional</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value === o.v;
          return (
            <button
              key={String(o.v)}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? null : o.v)}
              className={`press inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold ring-inset transition ${
                on ? 'bg-primary-light text-navy ring-2 ring-primary' : 'bg-white text-navy ring-1 ring-hairline hover:ring-ink/30'
              }`}
            >
              {on && <Check size={14} strokeWidth={3} className="text-primary" aria-hidden />}
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function PgDetailsFields({ value, onChange }: { value: PgDraft; onChange: (next: PgDraft) => void }) {
  const set = <K extends keyof PgDraft>(k: K) => (v: PgDraft[K]) => onChange({ ...value, [k]: v });
  return (
    <div className="space-y-6 rounded-2xl bg-cream-deep/60 p-5 sm:p-6">
      <div>
        <p className="font-display text-lg font-bold text-navy">PG details</p>
        <p className="mt-1 text-sm text-muted">All optional — add only what you’re sure of. Renters see exactly what you fill in.</p>
      </div>
      <ChoiceRow<PgSharing>
        label="Sharing"
        value={value.sharing}
        onChange={set('sharing')}
        options={[
          { v: 'single', label: 'Single' },
          { v: 'double', label: 'Double sharing' },
          { v: 'triple', label: 'Triple sharing' },
        ]}
      />
      <ChoiceRow<boolean>
        label="Food"
        value={value.food}
        onChange={set('food')}
        options={[
          { v: true, label: 'Food included' },
          { v: false, label: 'Food not included' },
        ]}
      />
      <ChoiceRow<BathroomType>
        label="Bathroom"
        value={value.bathroom}
        onChange={set('bathroom')}
        options={[
          { v: 'attached', label: 'Attached' },
          { v: 'shared', label: 'Shared' },
        ]}
      />
      <Field label="Beds available now" htmlFor="pg-beds" optional hint="How many beds of this sharing type are free.">
        <input
          id="pg-beds"
          inputMode="numeric"
          value={value.beds}
          onChange={(e) => onChange({ ...value, beds: e.target.value.replace(/[^\d]/g, '').slice(0, 3) })}
          placeholder="e.g. 2"
          className={`${inputClass} sm:max-w-[160px]`}
        />
      </Field>
    </div>
  );
}
