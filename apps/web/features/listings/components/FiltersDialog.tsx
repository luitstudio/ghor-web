'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { FlatIllustration, HomesIllustration, PgIllustration, RoomIllustration } from './illustrations';
import { useFocusTrap, useOverlayBehaviour } from '@/components/ui/overlay';
import { cx } from '@/components/app/ui';
import { AMENITIES, amenityIcon, amenityLabel } from '../amenities';
import type { PopularLocality, PropertyType } from '../api';
import { RentPicker } from './MarketplaceHeader';
import { useInstitutions } from '@/features/institutions/hooks';

export type ExtraFilters = {
  rentMin?: number;
  rentMax?: number;
  amenities: string[];
  institutionIds: string[];
};

export const EMPTY_FILTERS: ExtraFilters = { amenities: [], institutionIds: [] };

/** Everything the Filters dialog edits. Property type and locality are shared with the search pill. */
export type FiltersValue = { propertyType?: PropertyType; locality?: string; extra: ExtraFilters };

export function countActiveFilters(f: ExtraFilters): number {
  return (f.rentMin != null || f.rentMax != null ? 1 : 0) + f.amenities.length + f.institutionIds.length;
}

export { RENT_PRESETS } from '../searchOptions';

// Filters, consumer pass (2026-12-22): a full-height sheet on phones and a centred dialog
// on larger screens, covering everything the API can filter by — property type, locality,
// monthly rent, amenities (Furnished included) and nearby colleges — and nothing it can't.
// It edits a draft: nothing refetches until "Show homes"; closing discards the edits.
export function FiltersDialog({
  open,
  value,
  localities,
  onApply,
  onClose,
}: {
  open: boolean;
  value: FiltersValue;
  localities: PopularLocality[] | undefined;
  onApply: (next: FiltersValue) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<FiltersValue>(value);
  const { data: institutions } = useInstitutions('');
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useOverlayBehaviour(open, onClose);
  useFocusTrap(panel, open);

  // Re-sync the draft each time the dialog opens, so closing really discards edits.
  useEffect(() => {
    if (open) setDraft(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const extra = draft.extra;
  const setExtra = (fn: (e: ExtraFilters) => ExtraFilters) => setDraft((d) => ({ ...d, extra: fn(d.extra) }));
  const toggle = (list: 'amenities' | 'institutionIds', key: string) =>
    setExtra((e) => ({ ...e, [list]: e[list].includes(key) ? e[list].filter((k) => k !== key) : [...e[list], key] }));

  const rentInvalid = extra.rentMin != null && extra.rentMax != null && extra.rentMin > extra.rentMax;
  const dirtyCount = countActiveFilters(extra) + (draft.propertyType ? 1 : 0) + (draft.locality ? 1 : 0);

  const areas = [...(localities ?? [])];
  if (draft.locality && !areas.some((a) => a.locality === draft.locality)) areas.unshift({ locality: draft.locality, count: 0, minRent: 0 });

  const chip = (on: boolean) =>
    cx(
      'inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[15px] text-app-ink outline-none transition-[border-color,box-shadow,background-color] focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-1',
      on ? 'border-app-ink bg-app-subtle shadow-[inset_0_0_0_1px_#222]' : 'border-app-border hover:border-app-ink',
    );

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 animate-[ghor-fade_160ms_ease-out] motion-reduce:animate-none sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex h-[94dvh] w-full flex-col overflow-hidden rounded-t-[24px] bg-white shadow-pop outline-none animate-[ghor-sheet-in_280ms_cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:animate-none sm:h-auto sm:max-h-[min(860px,calc(100dvh-48px))] sm:max-w-[780px] sm:rounded-[24px] sm:animate-[ghor-pop-in_200ms_cubic-bezier(0.2,0,0,1)]"
      >
        <div className="relative flex h-16 shrink-0 items-center justify-center border-b border-app-border-soft px-6">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="absolute left-4 inline-flex size-9 items-center justify-center rounded-full text-app-ink outline-none hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-ink"
          >
            <X size={18} strokeWidth={2.25} aria-hidden />
          </button>
          <h2 id={titleId} className="text-base font-bold text-app-ink">
            Filters
          </h2>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 sm:px-8">
          <Section title="Property type">
            <div role="radiogroup" aria-label="Property type" className="grid grid-cols-2 overflow-hidden rounded-2xl border border-app-border min-[480px]:grid-cols-4">
              {([[undefined, 'Any type', HomesIllustration], ['room', 'Room', RoomIllustration], ['flat', 'Flat', FlatIllustration], ['pg', 'PG', PgIllustration]] as const).map(([v, label, Art], i) => {
                const on = draft.propertyType === v;
                return (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setDraft((d) => ({ ...d, propertyType: v }))}
                    className={cx(
                      'flex h-[84px] flex-col items-center justify-center gap-0.5 text-[15px] outline-none transition-colors focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-ink',
                      i % 2 === 1 && 'border-l border-app-border',
                      i >= 2 && 'max-[479px]:border-t max-[479px]:border-app-border min-[480px]:border-l',
                      on ? 'bg-app-subtle font-semibold text-app-ink shadow-[inset_0_0_0_2px_#222]' : 'text-app-ink hover:bg-app-subtle',
                    )}
                  >
                    <Art className="size-10" />
                    {label}
                  </button>
                );
              })}
            </div>
          </Section>

          {areas.length > 0 && (
            <Section title="Locality" hint="Areas with homes on GHOR right now.">
              <div className="flex flex-wrap gap-2.5">
                <button type="button" aria-pressed={!draft.locality} onClick={() => setDraft((d) => ({ ...d, locality: undefined }))} className={chip(!draft.locality)}>
                  Anywhere in Guwahati
                </button>
                {areas.map((a) => {
                  const on = draft.locality === a.locality;
                  return (
                    <button key={a.locality} type="button" aria-pressed={on} onClick={() => setDraft((d) => ({ ...d, locality: on ? undefined : a.locality }))} className={chip(on)}>
                      {a.locality}
                      {a.count > 0 && <span className="text-[13px] text-app-muted">{a.count}</span>}
                    </button>
                  );
                })}
              </div>
            </Section>
          )}

          <Section>
            <RentPicker large min={extra.rentMin} max={extra.rentMax} onChange={(rentMin, rentMax) => setExtra((e) => ({ ...e, rentMin, rentMax }))} />
          </Section>

          <Section title="Amenities" hint="Show homes that have all of these.">
            <div className="flex flex-wrap gap-2.5">
              {AMENITIES.map((key) => {
                const Icon = amenityIcon(key);
                const on = extra.amenities.includes(key);
                return (
                  <button key={key} type="button" aria-pressed={on} onClick={() => toggle('amenities', key)} className={chip(on)}>
                    <Icon size={18} strokeWidth={1.75} aria-hidden /> {amenityLabel(key)}
                  </button>
                );
              })}
            </div>
          </Section>

          {/* Hidden until the curated institutions list is seeded (root CLAUDE.md §2) — an
              empty section would just look broken. */}
          {!!institutions?.length && (
            <Section title="Near a college or school" hint="Show homes near any of these.">
              <div className="flex flex-wrap gap-2.5">
                {institutions.map((inst) => {
                  const on = extra.institutionIds.includes(inst.id);
                  return (
                    <button key={inst.id} type="button" aria-pressed={on} onClick={() => toggle('institutionIds', inst.id)} className={chip(on)}>
                      {inst.name}
                    </button>
                  );
                })}
              </div>
            </Section>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-4 border-t border-app-border-soft px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
          <button
            type="button"
            onClick={() => setDraft({ extra: EMPTY_FILTERS })}
            disabled={!dirtyCount}
            className="-mx-2 h-12 rounded-lg px-2 text-[15px] font-semibold text-app-ink underline underline-offset-4 outline-none hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-ink disabled:text-[#B0B0B0] disabled:no-underline disabled:hover:bg-transparent"
          >
            Clear all
          </button>
          <button
            type="button"
            disabled={rentInvalid}
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            className="inline-flex h-12 items-center rounded-xl bg-app-ink px-6 text-base font-semibold text-white outline-none transition-colors hover:bg-black focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2 disabled:opacity-40"
          >
            Show homes
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({ title, hint, children }: { title?: string; hint?: string; children: ReactNode }) {
  return (
    <section className="border-b border-app-border-soft py-8 last:border-b-0">
      {title && <h3 className="text-[22px] font-semibold tracking-[-0.01em] text-app-ink">{title}</h3>}
      {hint && <p className="mt-1 text-sm text-app-muted">{hint}</p>}
      <div className={cx(title && 'mt-5')}>{children}</div>
    </section>
  );
}
