'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { FlatIllustration, HomesIllustration, PgIllustration, RoomIllustration } from './illustrations';
import { useFocusTrap, useOverlayBehaviour } from '@/components/ui/overlay';
import { cx } from '@/components/app/ui';
import { AMENITIES, amenityIcon, amenityLabel } from '../amenities';
import type { PopularLocality } from '../api';
import { NO_CRITERIA, NO_PG, SHARING, countFilters, toApiFilters, today, type Criteria } from '../browseState';
import { useListingCount } from '../hooks';
import { SHARING_LABEL } from '../propertyTypes';
import { RentPicker } from './MarketplaceHeader';
import { useInstitutions } from '@/features/institutions/hooks';

const AREAS_SHOWN = 12;
const COUNT_DELAY_MS = 250;

// Filters: a full-height sheet on phones and a centred dialog on larger screens, covering
// everything the API can filter by and nothing it can't. It edits a draft: the results
// behind it don't change until "Show homes"; closing discards the edits. The button counts
// the homes the draft would show.
export function FiltersDialog({
  open,
  value,
  localities,
  onApply,
  onClose,
}: {
  open: boolean;
  value: Criteria;
  localities: PopularLocality[] | undefined;
  onApply: (next: Criteria) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Criteria>(value);
  const [allAreas, setAllAreas] = useState(false);
  const { data: institutions } = useInstitutions('', open);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useOverlayBehaviour(open, onClose);
  useFocusTrap(panel, open);

  // Re-sync the draft each time the dialog opens, so closing really discards edits.
  useEffect(() => {
    if (open) {
      setDraft(value);
      setAllAreas(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const rentInvalid = draft.rentMin != null && draft.rentMax != null && draft.rentMin > draft.rentMax;
  // Counted once the choices settle, not on every tap or keystroke.
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setSettled(draft), COUNT_DELAY_MS);
    return () => clearTimeout(t);
  }, [open, draft]);
  const count = useListingCount(toApiFilters(settled), open && settled === draft && !rentInvalid);
  const n = settled === draft ? count.data : undefined;

  if (!open) return null;

  const patch = (p: Partial<Criteria>) => setDraft((d) => ({ ...d, ...p }));
  const patchPg = (p: Partial<Criteria['pg']>) => setDraft((d) => ({ ...d, pg: { ...d.pg, ...p } }));
  const flip = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  // Choosing another area replaces whatever was typed in the search bar.
  const pickArea = (locality: string | undefined) => patch({ locality, q: '' });

  const dirty = !!draft.q || countFilters(draft) > 0;
  const furnished = draft.amenities.includes('furnished');

  const areas = [...(localities ?? [])];
  if (draft.locality && !areas.some((a) => a.locality === draft.locality)) areas.unshift({ locality: draft.locality, count: 0, minRent: 0 });
  const shownAreas = allAreas ? areas : areas.filter((a, i) => i < AREAS_SHOWN || a.locality === draft.locality);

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
                    onClick={() => patch({ propertyType: v, pg: v === 'pg' ? draft.pg : NO_PG })}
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

          {draft.propertyType === 'pg' && (
            <Section title="PG details" hint="Shows PGs whose owner has stated these.">
              <Group label="Sharing">
                {SHARING.map((v) => (
                  <Chip key={v} on={draft.pg.sharing.includes(v)} onClick={() => patchPg({ sharing: flip(draft.pg.sharing, v) })}>
                    {SHARING_LABEL[v]}
                  </Chip>
                ))}
              </Group>
              <Group label="Bathroom">
                {([[undefined, 'Any'], ['attached', 'Attached'], ['shared', 'Shared']] as const).map(([v, label]) => (
                  <Chip key={label} on={draft.pg.bathroom === v} onClick={() => patchPg({ bathroom: v })}>
                    {label}
                  </Chip>
                ))}
              </Group>
              <Group label="Food and beds">
                <Chip on={draft.pg.meals} onClick={() => patchPg({ meals: !draft.pg.meals })}>
                  Food included
                </Chip>
                <Chip on={draft.pg.bedFree} onClick={() => patchPg({ bedFree: !draft.pg.bedFree })}>
                  Beds available
                </Chip>
              </Group>
            </Section>
          )}

          {areas.length > 0 && (
            <Section title="Locality" hint="Areas with homes on GHOR right now.">
              <div className="flex flex-wrap gap-2.5">
                <Chip on={!draft.locality && !draft.q} onClick={() => pickArea(undefined)}>
                  Anywhere in Guwahati
                </Chip>
                {shownAreas.map((a) => {
                  const on = draft.locality === a.locality;
                  return (
                    <Chip key={a.locality} on={on} onClick={() => pickArea(on ? undefined : a.locality)}>
                      {a.locality}
                      {a.count > 0 && <span className="text-[13px] text-app-muted">{a.count}</span>}
                    </Chip>
                  );
                })}
              </div>
              {shownAreas.length < areas.length && (
                <button type="button" onClick={() => setAllAreas(true)} className="mt-4 rounded text-[15px] font-semibold text-app-ink underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-app-ink">
                  Show all {areas.length} areas
                </button>
              )}
            </Section>
          )}

          <Section>
            <RentPicker large min={draft.rentMin} max={draft.rentMax} onChange={(rentMin, rentMax) => patch({ rentMin, rentMax })} propertyType={draft.propertyType} />
          </Section>

          <Section title="Availability" hint="Homes whose owner has given a move-in date.">
            <div className="flex flex-wrap items-center gap-2.5">
              <Chip on={!draft.available} onClick={() => patch({ available: undefined })}>
                Any time
              </Chip>
              <Chip on={draft.available === 'now'} onClick={() => patch({ available: 'now' })}>
                Available now
              </Chip>
              <label
                className={cx(
                  'inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[15px] text-app-ink transition-[border-color,box-shadow] focus-within:border-app-ink',
                  draft.available && draft.available !== 'now' ? 'border-app-ink bg-app-subtle shadow-[inset_0_0_0_1px_#222]' : 'border-app-border hover:border-app-ink',
                )}
              >
                Free by
                <input
                  type="date"
                  min={today()}
                  value={draft.available && draft.available !== 'now' ? draft.available : ''}
                  onChange={(e) => patch({ available: e.target.value || undefined })}
                  className="bg-transparent outline-none"
                />
              </label>
            </div>
          </Section>

          <Section title="Furnishing" hint="As marked by the owner.">
            <div className="flex flex-wrap gap-2.5">
              <Chip on={!furnished} onClick={() => patch({ amenities: draft.amenities.filter((a) => a !== 'furnished') })}>
                Any
              </Chip>
              <Chip on={furnished} onClick={() => patch({ amenities: furnished ? draft.amenities : [...draft.amenities, 'furnished'] })}>
                Furnished
              </Chip>
            </div>
          </Section>

          <Section title="Amenities" hint="Show homes that have all of these.">
            <div className="flex flex-wrap gap-2.5">
              {AMENITIES.filter((key) => key !== 'furnished').map((key) => {
                const Icon = amenityIcon(key);
                return (
                  <Chip key={key} on={draft.amenities.includes(key)} onClick={() => patch({ amenities: flip(draft.amenities, key) })}>
                    <Icon size={18} strokeWidth={1.75} aria-hidden /> {amenityLabel(key)}
                  </Chip>
                );
              })}
            </div>
          </Section>

          {/* Hidden until the curated institutions list is seeded (root CLAUDE.md §2) — an
              empty section would just look broken. */}
          {!!institutions?.length && (
            <Section title="Near a college or school" hint="Show homes near any of these.">
              <div className="flex flex-wrap gap-2.5">
                {institutions.map((inst) => (
                  <Chip key={inst.id} on={draft.institutionIds.includes(inst.id)} onClick={() => patch({ institutionIds: flip(draft.institutionIds, inst.id) })}>
                    {inst.name}
                  </Chip>
                ))}
              </div>
            </Section>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-4 border-t border-app-border-soft px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
          <button
            type="button"
            onClick={() => setDraft(NO_CRITERIA)}
            disabled={!dirty}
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
            aria-live="polite"
            className="inline-flex h-12 min-w-[168px] items-center justify-center rounded-xl bg-app-ink px-6 text-base font-semibold text-white outline-none transition-colors hover:bg-black focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2 disabled:opacity-40"
          >
            {n == null ? 'Show homes' : n === 0 ? 'No exact matches' : `Show ${n} ${n === 1 ? 'home' : 'homes'}`}
          </button>
        </div>
      </div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx(
        'inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[15px] text-app-ink outline-none transition-[border-color,box-shadow,background-color] focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-1',
        on ? 'border-app-ink bg-app-subtle shadow-[inset_0_0_0_1px_#222]' : 'border-app-border hover:border-app-ink',
      )}
    >
      {children}
    </button>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="mt-6 first:mt-0">
      <p className="mb-3 text-[15px] font-semibold text-app-ink">{label}</p>
      <div className="flex flex-wrap gap-2.5">{children}</div>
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
