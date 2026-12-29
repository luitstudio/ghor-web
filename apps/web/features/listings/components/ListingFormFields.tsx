'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { AlertCircle, Check, GraduationCap } from 'lucide-react';
import { FlatIllustration, PgIllustration, RoomIllustration } from './illustrations';
import type { BathroomType, Listing, PgSharing, PropertyType } from '../api';
import { AMENITIES, amenityIcon, amenityLabel } from '../amenities';
import type { Institution } from '@/features/institutions/api';

// Shared form pieces for Create (wizard) and Edit (single page) — one implementation of
// each so the two flows can't drift apart visually.

export const inputClass =
  'w-full min-w-0 rounded-xl border border-app-border bg-white px-4 py-3.5 text-base text-app-ink !outline-none transition-[border-color,box-shadow] placeholder:text-[#767676] hover:border-[#B0B0B0] ' +
  'focus:border-app-ink focus:shadow-[inset_0_0_0_1px_#222] aria-[invalid=true]:border-[#C13515] aria-[invalid=true]:shadow-[inset_0_0_0_1px_#C13515]';

// Pass `error` to show a field-level message; give the control
// aria-describedby={describedBy(htmlFor)} so screen readers read it (and the hint) with
// the field.
export const errorId = (id?: string) => (id ? `${id}-error` : undefined);
export const describedBy = (id: string) => `${id}-hint ${id}-error`;

export function Field({
  label,
  hint,
  htmlFor,
  optional = false,
  error,
  children,
}: {
  label: string;
  hint?: ReactNode;
  htmlFor?: string;
  optional?: boolean;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="flex items-baseline gap-2 text-base font-semibold text-app-ink">
        {label}
        {optional && <span className="text-sm font-normal text-app-muted">Optional</span>}
      </label>
      {hint && <p id={htmlFor && `${htmlFor}-hint`} className="mt-1 text-sm leading-5 text-app-muted">{hint}</p>}
      <div className="mt-3">{children}</div>
      {error && (
        <p id={errorId(htmlFor)} className="mt-2 flex items-start gap-1.5 text-sm text-[#C13515]">
          <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden /> {error}
        </p>
      )}
    </div>
  );
}

/** Rupees. Shows Indian grouping ("12,000") except while it is being typed. */
export function RupeeInput({
  id,
  value,
  onChange,
  onBlur,
  placeholder,
  invalid = false,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  invalid?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  // Digits to the left of the cursor after an edit, so regrouping (5,500 → 55,000) can't move it.
  const caret = useRef<number | null>(null);
  const shown = value && Number(value).toLocaleString('en-IN');
  useLayoutEffect(() => {
    if (caret.current == null || !ref.current) return;
    let at = 0;
    for (let digits = 0; digits < caret.current && at < shown.length; at++) if (/\d/.test(shown[at]!)) digits++;
    ref.current.setSelectionRange(at, at);
    caret.current = null;
  });
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-app-ink" aria-hidden>₹</span>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        ref={ref}
        value={shown}
        onBlur={onBlur}
        onChange={(e) => {
          const left = e.target.value.slice(0, e.target.selectionStart ?? undefined);
          caret.current = left.replace(/\D/g, '').length;
          onChange(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 7));
        }}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy(id)}
        className={`${inputClass} pl-9 text-lg font-semibold placeholder:font-normal`}
      />
    </div>
  );
}

const TYPES = [
  { v: 'room' as const, label: 'A room', body: 'One private room in a house or flat. The kitchen or bathroom may be shared.', Art: RoomIllustration },
  { v: 'flat' as const, label: 'A whole flat', body: 'A complete home for the renter: 1RK, 1BHK or larger.', Art: FlatIllustration },
  { v: 'pg' as const, label: 'A PG', body: 'Beds for paying guests, single or shared. Rent is per person.', Art: PgIllustration },
];

export function TypePicker({ value, onChange, invalid = false }: { value: PropertyType | null; onChange: (v: PropertyType) => void; invalid?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Property type" aria-invalid={invalid || undefined} aria-describedby={errorId('type')} className="grid grid-cols-1 gap-3">
      {TYPES.map(({ v, label, body, Art }, i) => (
        <label
          key={v}
          className={`flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition-[border-color,box-shadow,background-color] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-app-ink has-[:focus-visible]:ring-offset-2 sm:gap-5 sm:p-5 ${
            value === v ? 'border-app-ink bg-app-subtle shadow-[inset_0_0_0_1px_#222]' : 'border-app-border hover:border-app-ink'
          }`}
        >
          <input id={i === 0 ? 'type' : undefined} type="radio" name="property-type" value={v} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-semibold text-app-ink">{label}</span>
            <span className="mt-0.5 block text-[15px] leading-[22px] text-app-muted">{body}</span>
          </span>
          <Art className="size-14 shrink-0 sm:size-16" />
        </label>
      ))}
    </div>
  );
}

export const choiceClass = (on: boolean) =>
  `inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[15px] text-app-ink outline-none transition-[border-color,box-shadow,background-color] focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-1 ${
    on ? 'border-app-ink bg-app-subtle font-semibold shadow-[inset_0_0_0_1px_#222]' : 'border-app-border bg-white hover:border-app-ink'
  }`;

export function AmenityPicker({
  value,
  onToggle,
  hidden = [],
}: {
  value: string[];
  /** Amenities already answered elsewhere on the form. */
  hidden?: string[];
  onToggle: (key: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {AMENITIES.filter((key) => !hidden.includes(key)).map((key) => {
        const Icon = amenityIcon(key);
        const active = value.includes(key);
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(key)}
            className={`relative flex min-h-[104px] flex-col items-start justify-between gap-4 rounded-2xl border p-4 text-left outline-none transition-[border-color,box-shadow,background-color] focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2 ${
              active ? 'border-app-ink bg-app-subtle shadow-[inset_0_0_0_1px_#222]' : 'border-app-border bg-white hover:border-app-ink'
            }`}
          >
            <Icon size={26} strokeWidth={1.5} className="text-app-ink" aria-hidden />
            <span className="text-[15px] font-semibold text-app-ink">{amenityLabel(key)}</span>
            {active && (
              <span className="absolute right-3 top-3 inline-flex size-5 items-center justify-center rounded-full bg-app-ink text-white" aria-hidden>
                <Check size={12} strokeWidth={3} />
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
    <Field label="Nearby colleges and schools" optional hint="Renters can filter by these. Choose only places that are really close.">
      <div className="flex flex-wrap gap-2">
        {institutions.map((inst) => {
          const active = value.includes(inst.id);
          return (
            <button
              key={inst.id}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(inst.id)}
              className={choiceClass(active)}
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
    pgBedsAvailable: Number.isFinite(beds) && beds >= 0 ? Math.min(beds, MAX_BEDS) : null,
  };
}

function ChoiceRow<T extends string | boolean>({ label, options, value, onChange }: { label: string; options: { v: T; label: string }[]; value: T | null; onChange: (v: T | null) => void }) {
  return (
    <fieldset>
      <legend className="mb-3 flex items-baseline gap-2 text-base font-semibold text-app-ink">
        {label}
        <span className="text-sm font-normal text-app-muted">Optional</span>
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
              className={choiceClass(on)}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export const MAX_BEDS = 200;

export function PgDetailsFields({ value, onChange, bedsError }: { value: PgDraft; onChange: (next: PgDraft) => void; bedsError?: string | null }) {
  const set = <K extends keyof PgDraft>(k: K) => (v: PgDraft[K]) => onChange({ ...value, [k]: v });
  return (
    <div className="space-y-7">
      <div>
        <p className="text-lg font-semibold text-app-ink">About the PG</p>
        <p className="mt-1 text-sm text-app-muted">Renters compare PGs by these, so answer what you can. Tap again to clear an answer.</p>
      </div>
      <ChoiceRow<PgSharing>
        label="Sharing"
        value={value.sharing}
        onChange={set('sharing')}
        options={[
          { v: 'single', label: 'Single occupancy' },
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
      <Field label="Beds available now" htmlFor="pg-beds" optional hint="How many beds are free. Enter 0 if it’s full." error={bedsError}>
        <input
          id="pg-beds"
          inputMode="numeric"
          autoComplete="off"
          value={value.beds}
          onChange={(e) => onChange({ ...value, beds: e.target.value.replace(/[^\d]/g, '').slice(0, 3) })}
          placeholder="e.g. 2"
          aria-invalid={!!bedsError || undefined}
          aria-describedby={describedBy('pg-beds')}
          className={`${inputClass} sm:max-w-[160px]`}
        />
      </Field>
    </div>
  );
}
