'use client';

import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Clock, GraduationCap, House, MapPin, Search, TrendingUp, X } from 'lucide-react';
import { FlatIllustration, HomesIllustration, PgIllustration, RoomIllustration } from './illustrations';
import type { PopularLocality, PropertyType } from '../api';
import {
  RENT_PRESETS,
  TYPE_OPTIONS,
  applyWhere,
  readRecent,
  rememberSearch,
  rentLabel,
  resolveSearch,
  typeLabel,
  whereHeading,
  whereSuggestions,
  type SearchValue,
  type WhereOption,
  type WhereSuggestions,
} from '../searchOptions';
import { useInstitutions } from '@/features/institutions/hooks';
import { HeaderActions, HeaderLogo, OPEN_SEARCH_EVENT, PAGE_MAX } from '@/components/AppShell';
import { useFocusTrap, useOverlayBehaviour } from '@/components/ui/overlay';
import { cx } from '@/components/app/ui';

// The marketplace header with GHOR's signature search (consumer pass, 2026-12-22).
//
// Desktop (md+): a fixed header with three states —
//  - expanded: at the top of the page the large pill sits centred under the top row;
//  - active: a segment (Where / Property type / Monthly rent) is highlighted with its
//    popover anchored below it, and the search button grows a label;
//  - collapsed: once the page scrolls, the header condenses to one row and the pill
//    becomes a compact summary of the applied values; clicking it re-expands the header
//    over the page with that segment active.
// The two pills cross-fade and scale between positions (transform/opacity only, so nothing
// reflows); prefers-reduced-motion turns the motion off. Phones get a compact search
// button that opens a full-screen search sheet instead.
//
// Edits are a draft: nothing is fetched until Search (or Enter). Closing without searching
// puts the applied values back, so the pill never shows a search that isn't running.

export const HEADER_EXPANDED = 196;
export const HEADER_COLLAPSED = 80;
const SCROLL_THRESHOLD = 24;

type Segment = 'where' | 'type' | 'rent';

/** The three property categories shown as illustrated tabs in the header. */
export const CATEGORIES: { value: PropertyType | undefined; label: string; Art: (p: { className?: string }) => React.JSX.Element }[] = [
  { value: undefined, label: 'All homes', Art: HomesIllustration },
  { value: 'room', label: 'Rooms', Art: RoomIllustration },
  { value: 'flat', label: 'Flats', Art: FlatIllustration },
  { value: 'pg', label: 'PG', Art: PgIllustration },
];

export function useScrolled(threshold = SCROLL_THRESHOLD) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      setScrolled(window.scrollY > threshold);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [threshold]);
  return scrolled;
}

const EASE = 'duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none';

export function MarketplaceHeader({
  value,
  onSearch,
  popular,
  category,
  onCategory,
  onHome,
}: {
  value: SearchValue;
  onSearch: (next: SearchValue) => void;
  popular: PopularLocality[] | undefined;
  category: PropertyType | undefined;
  onCategory: (next: PropertyType | undefined) => void;
  /** The wordmark on the marketplace returns to the discovery homepage. */
  onHome: () => void;
}) {
  const scrolled = useScrolled();
  const [forced, setForced] = useState(false);
  const [active, setActive] = useState<Segment | null>(null);
  const [draft, setDraft] = useState<SearchValue>(value);
  const [mobileOpen, setMobileOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const whereInput = useRef<HTMLInputElement>(null);

  const expanded = !scrolled || forced;
  // Suggested alongside localities; asked for once, the first time search opens.
  const { data: institutions } = useInstitutions('', active === 'where' || mobileOpen);

  // Keep the draft in step with the applied search while nothing is being edited.
  useEffect(() => {
    if (!active && !forced) setDraft(value);
  }, [value, active, forced]);

  const close = useCallback(() => {
    setActive(null);
    setForced(false);
    setDraft(value);
  }, [value]);

  const open = useCallback(
    (seg: Segment) => {
      if (scrolled) setForced(true);
      setActive(seg);
      if (seg === 'where') requestAnimationFrame(() => whereInput.current?.focus({ preventScroll: true }));
    },
    [scrolled],
  );

  // "Search" in the tab bar / other pages: /#search, or an in-page event.
  useEffect(() => {
    const go = () => {
      if (window.matchMedia('(min-width: 768px)').matches) {
        setForced(window.scrollY > SCROLL_THRESHOLD);
        setActive('where');
        requestAnimationFrame(() => whereInput.current?.focus({ preventScroll: true }));
      } else setMobileOpen(true);
    };
    if (window.location.hash === '#search') go();
    window.addEventListener(OPEN_SEARCH_EVENT, go);
    return () => window.removeEventListener(OPEN_SEARCH_EVENT, go);
  }, []);

  // Outside click / Escape close the pill; scrolling closes a re-expanded header.
  useEffect(() => {
    if (!active && !forced) return;
    const onDown = (e: MouseEvent) => {
      if (!header.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      close();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [active, forced, close]);
  useEffect(() => {
    if (!forced) return;
    const startY = window.scrollY;
    const onScroll = () => {
      if (Math.abs(window.scrollY - startY) > 64) close();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [forced, close]);

  function run(next: SearchValue) {
    rememberSearch(next.where);
    onSearch(resolveSearch(next, popular));
  }

  function submit(next: SearchValue = draft) {
    if (next.rentMin != null && next.rentMax != null && next.rentMin > next.rentMax) {
      // The rent popover says what's wrong.
      open('rent');
      return;
    }
    run(next);
    setActive(null);
    setForced(false);
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  const goHome = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    close();
    onHome();
  };

  return (
    <>
      {/* ------------------------------------------------------------ desktop */}
      <div aria-hidden className="hidden md:block" style={{ height: HEADER_EXPANDED }} />
      <header
        ref={header}
        className={cx('fixed inset-x-0 top-0 z-50 hidden border-b border-app-border-soft bg-white transition-[height]', EASE, 'md:block')}
        style={{ height: expanded ? HEADER_EXPANDED : HEADER_COLLAPSED }}
      >
        {/* A whisper of a white-to-neutral wash behind the expanded header. */}
        <div
          aria-hidden
          className={cx('pointer-events-none absolute inset-0 bg-gradient-to-b from-white via-white to-[#F8F8F8] transition-opacity', EASE, expanded ? 'opacity-100' : 'opacity-0')}
        />
        <div
          className={cx(PAGE_MAX, 'relative flex items-center justify-between gap-4 px-10 transition-[height] xl:px-12', EASE)}
          style={{ height: expanded ? 88 : HEADER_COLLAPSED }}
        >
          <div className="flex flex-1 basis-0 items-center">
            <HeaderLogo size="lg" onClick={goHome} />
          </div>
          <CategoryTabs value={category} onChange={onCategory} visible={expanded} />
          <CompactPill value={value} visible={!expanded} onOpen={open} />
          <div className="flex flex-1 basis-0 justify-end">
            <HeaderActions />
          </div>
        </div>
        <div className={cx(PAGE_MAX, 'pointer-events-none absolute inset-x-0 top-[88px] flex justify-center px-10 xl:px-12')}>
          <div
            className={cx(
              'w-full max-w-[880px] origin-top transition-[transform,opacity]',
              EASE,
              expanded ? 'pointer-events-auto translate-y-0 scale-100 opacity-100' : 'pointer-events-none -translate-y-[68px] scale-x-[0.5] scale-y-[0.7] opacity-0',
            )}
            inert={!expanded}
          >
            <ExpandedPill
              draft={draft}
              setDraft={setDraft}
              active={active}
              setActive={(s) => (s ? open(s) : setActive(null))}
              popular={popular}
              institutions={institutions}
              onSubmit={submit}
              whereInput={whereInput}
            />
          </div>
        </div>
      </header>
      {/* Dims the page while the header is re-expanded over it. */}
      {forced && (
        <div
          aria-hidden
          className="fixed inset-0 z-40 hidden bg-black/25 animate-[ghor-fade_200ms_ease-out] motion-reduce:animate-none md:block"
          onMouseDown={close}
        />
      )}

      {/* ------------------------------------------------------------ phones */}
      <MobileSearchButton value={value} onOpen={() => setMobileOpen(true)} />
      <MobileCategoryTabs value={category} onChange={onCategory} />
      <MobileSearchSheet
        open={mobileOpen}
        value={value}
        popular={popular}
        institutions={institutions}
        onClose={() => setMobileOpen(false)}
        onSearch={(next) => {
          run(next);
          setMobileOpen(false);
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------------------------
// Category tabs
// ---------------------------------------------------------------------------------

function CategoryTabs({ value, onChange, visible }: { value: PropertyType | undefined; onChange: (v: PropertyType | undefined) => void; visible: boolean }) {
  return (
    <nav
      aria-label="Property category"
      inert={!visible}
      className={cx(
        'absolute left-1/2 top-0 flex h-full -translate-x-1/2 items-stretch gap-0.5 transition-[transform,opacity] lg:gap-1 xl:gap-3',
        EASE,
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-3 opacity-0',
      )}
    >
      {CATEGORIES.map(({ value: v, label, Art }) => {
        const on = value === v;
        return (
          <button
            key={label}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(v)}
            className="group relative flex items-center gap-1.5 px-2 outline-none xl:gap-2 xl:px-3 focus-visible:after:absolute focus-visible:after:inset-x-1 focus-visible:after:inset-y-4 focus-visible:after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-app-ink"
          >
            <Art
              className={cx(
                'size-9 shrink-0 transition-transform lg:size-11 xl:size-[52px] duration-300 ease-[cubic-bezier(0.2,0,0,1)] group-hover:scale-[1.08] motion-reduce:transition-none motion-reduce:group-hover:scale-100',
                on && 'scale-[1.04]',
              )}
            />
            <span className={cx('whitespace-nowrap text-[15px] transition-colors xl:text-base', on ? 'font-semibold text-app-ink' : 'font-medium text-app-muted group-hover:text-app-ink')}>
              {label}
            </span>
            <span
              aria-hidden
              className={cx(
                'absolute inset-x-2 bottom-[14px] h-[3px] xl:inset-x-3 origin-center rounded-full bg-app-ink transition-transform duration-300 motion-reduce:transition-none',
                on ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-[0.35] group-hover:bg-[#DDDDDD]',
              )}
            />
          </button>
        );
      })}
    </nav>
  );
}

function MobileCategoryTabs({ value, onChange }: { value: PropertyType | undefined; onChange: (v: PropertyType | undefined) => void }) {
  return (
    <nav aria-label="Property category" className="flex justify-center gap-1 border-b border-app-border-soft bg-white px-3 md:hidden">
      {CATEGORIES.map(({ value: v, label, Art }) => {
        const on = value === v;
        return (
          <button
            key={label}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(v)}
            className="relative flex min-w-0 max-w-[96px] flex-1 flex-col items-center gap-0.5 pb-3 pt-1 outline-none focus-visible:rounded-xl focus-visible:ring-2 focus-visible:ring-app-ink"
          >
            <Art className="size-11" />
            <span className={cx('whitespace-nowrap text-[13px]', on ? 'font-semibold text-app-ink' : 'font-medium text-app-muted')}>{label}</span>
            <span aria-hidden className={cx('absolute inset-x-5 bottom-0 h-[2px] rounded-full bg-app-ink transition-opacity', on ? 'opacity-100' : 'opacity-0')} />
          </button>
        );
      })}
    </nav>
  );
}

// ---------------------------------------------------------------------------------
// Collapsed pill
// ---------------------------------------------------------------------------------

function CompactPill({ value, visible, onOpen }: { value: SearchValue; visible: boolean; onOpen: (s: Segment) => void }) {
  const part = 'h-full min-w-0 truncate px-4 text-sm font-semibold text-app-ink outline-none focus-visible:underline';
  return (
    <div
      inert={!visible}
      className={cx(
        'absolute left-1/2 top-4 flex h-12 -translate-x-1/2 items-center rounded-full border border-app-border bg-white shadow-pill transition-[transform,opacity,box-shadow] hover:shadow-pill-hover',
        EASE,
        visible ? 'translate-y-0 scale-100 opacity-100' : 'pointer-events-none translate-y-[84px] scale-x-[1.8] scale-y-[1.4] opacity-0',
      )}
    >
      <button type="button" onClick={() => onOpen('where')} className={cx(part, 'flex max-w-[240px] items-center gap-2.5 pl-2')}>
        <HomesIllustration className="size-9 shrink-0" />
        <span className="truncate">{value.where || 'Anywhere in Guwahati'}</span>
      </button>
      <span aria-hidden className="h-6 w-px bg-app-border" />
      <button type="button" onClick={() => onOpen('type')} className={part}>
        {typeLabel(value.propertyType)}
      </button>
      <span aria-hidden className="h-6 w-px bg-app-border" />
      <button
        type="button"
        onClick={() => onOpen('rent')}
        className={cx(part, 'flex items-center gap-3 pr-2', value.rentMin == null && value.rentMax == null && 'font-normal text-app-muted')}
      >
        {rentLabel(value.rentMin, value.rentMax)}
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-app-accent text-white">
          <Search size={14} strokeWidth={3} aria-hidden />
        </span>
        <span className="sr-only">Edit search</span>
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------------
// Expanded pill + popovers
// ---------------------------------------------------------------------------------

function ExpandedPill({
  draft,
  setDraft,
  active,
  setActive,
  popular,
  institutions,
  onSubmit,
  whereInput,
}: {
  draft: SearchValue;
  setDraft: (fn: (d: SearchValue) => SearchValue) => void;
  active: Segment | null;
  setActive: (s: Segment | null) => void;
  popular: PopularLocality[] | undefined;
  institutions: { name: string }[] | undefined;
  onSubmit: (next?: SearchValue) => void;
  whereInput: React.RefObject<HTMLInputElement | null>;
}) {
  const [hover, setHover] = useState<Segment | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [cursor, setCursor] = useState(-1);
  const listId = useId();
  const typeId = useId();
  const rentId = useId();
  const suggestions = useMemo(() => whereSuggestions(draft.where, recent, popular, institutions), [draft.where, recent, popular, institutions]);
  const { options } = suggestions;

  useEffect(() => {
    if (active === 'where') setRecent(readRecent());
    setCursor(-1);
  }, [active]);
  // Arrow keys can move past the visible part of the list.
  useEffect(() => {
    if (cursor >= 0) document.getElementById(`${listId}-${cursor}`)?.scrollIntoView({ block: 'nearest' });
  }, [cursor, listId]);

  function pick(o: WhereOption) {
    setDraft((d) => applyWhere(d, o));
    setCursor(-1);
    // A whole search runs at once; a place moves on to the next question still unanswered.
    if (o.kind === 'text' || o.kind === 'recent' || o.kind === 'institution') onSubmit(applyWhere(draft, o));
    else setActive('propertyType' in o && o.propertyType ? 'rent' : 'type');
  }

  // Divider between two segments disappears next to a highlighted one (as on the reference).
  const quiet = (a: Segment, b: Segment) => [active, hover].some((s) => s === a || s === b);

  const seg = (s: Segment) =>
    cx(
      'relative flex h-full min-w-0 cursor-pointer rounded-full text-left outline-none transition-colors duration-150',
      active === s ? 'bg-white shadow-pop' : active ? 'hover:bg-[#DDDDDD]' : 'hover:bg-app-hover',
    );
  const label = 'block text-[13px] font-semibold leading-5 text-app-ink';
  const val = (empty: boolean) => cx('block truncate text-[15px] leading-6', empty ? 'text-app-muted' : 'font-medium text-app-ink');

  return (
    <div className="relative">
      <div
        role="search"
        aria-label="Search homes"
        className={cx(
          'flex h-[70px] items-stretch rounded-full border border-app-border-soft shadow-[0_3px_12px_0_rgba(0,0,0,0.1)] transition-[background-color,box-shadow] duration-200 hover:shadow-[0_4px_18px_0_rgba(0,0,0,0.13)]',
          active ? 'bg-[#EBEBEB]' : 'bg-white',
        )}
      >
        {/* Where */}
        <div
          className={cx(seg('where'), 'flex-[1.4] flex-col justify-center pl-9 pr-5')}
          onMouseEnter={() => setHover('where')}
          onMouseLeave={() => setHover(null)}
          onMouseDown={(e) => {
            if (e.target !== whereInput.current) e.preventDefault();
            setActive('where');
            whereInput.current?.focus();
          }}
        >
          <label htmlFor="ghor-where" className={label}>Where</label>
          <div className="flex items-center">
            <input
              id="ghor-where"
              ref={whereInput}
              value={draft.where}
              autoComplete="off"
              spellCheck={false}
              maxLength={80}
              onFocus={() => active !== 'where' && setActive('where')}
              onChange={(e) => {
                const where = e.target.value;
                setDraft((d) => ({ ...d, where, locality: undefined }));
                setCursor(-1);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && options.length) {
                  e.preventDefault();
                  setCursor((i) => (i + 1) % options.length);
                } else if (e.key === 'ArrowUp' && options.length) {
                  e.preventDefault();
                  setCursor((i) => (i <= 0 ? options.length - 1 : i - 1));
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  if (cursor >= 0 && options[cursor]) pick(options[cursor]!);
                  else onSubmit();
                }
              }}
              placeholder="Locality, landmark or college"
              role="combobox"
              aria-expanded={active === 'where' && options.length > 0}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={cursor >= 0 ? `${listId}-${cursor}` : undefined}
              className="w-full min-w-0 bg-transparent text-[15px] font-medium leading-6 text-app-ink outline-none placeholder:font-normal placeholder:text-app-muted"
            />
            {draft.where && active === 'where' && (
              <button
                type="button"
                aria-label="Clear location"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setDraft((d) => ({ ...d, where: '', locality: undefined }));
                  whereInput.current?.focus();
                }}
                className="ml-1 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[#EBEBEB] text-app-ink hover:bg-[#DDDDDD]"
              >
                <X size={12} strokeWidth={3} aria-hidden />
              </button>
            )}
          </div>
        </div>

        <Divider hidden={quiet('where', 'type')} />

        {/* Property type */}
        <button
          type="button"
          className={cx(seg('type'), 'flex-1 flex-col justify-center pl-7 pr-5')}
          aria-expanded={active === 'type'}
          aria-controls={typeId}
          onMouseEnter={() => setHover('type')}
          onMouseLeave={() => setHover(null)}
          onClick={() => setActive(active === 'type' ? null : 'type')}
        >
          <span className={label}>Property type</span>
          <span className={val(!draft.propertyType)}>{typeLabel(draft.propertyType)}</span>
        </button>

        <Divider hidden={quiet('type', 'rent')} />

        {/* Monthly rent + search */}
        <div
          className={cx(seg('rent'), 'flex-[1.2] items-center justify-between pl-7 pr-[9px]')}
          onMouseEnter={() => setHover('rent')}
          onMouseLeave={() => setHover(null)}
        >
          <button
            type="button"
            className="flex h-full min-w-0 flex-1 flex-col justify-center text-left outline-none focus-visible:underline"
            aria-expanded={active === 'rent'}
            aria-controls={rentId}
            onClick={() => setActive(active === 'rent' ? null : 'rent')}
          >
            <span className={label}>Monthly rent</span>
            <span className={val(draft.rentMin == null && draft.rentMax == null)}>{rentLabel(draft.rentMin, draft.rentMax)}</span>
          </button>
          <button
            type="button"
            onClick={() => onSubmit()}
            className={cx(
              'inline-flex h-[52px] shrink-0 items-center justify-center gap-2 rounded-full bg-app-accent text-white outline-none transition-[width,background-color] duration-300 ease-[cubic-bezier(0.2,0,0,1)] hover:bg-app-accent-hover focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2 motion-reduce:transition-none',
              active ? 'w-[120px]' : 'w-[52px]',
            )}
          >
            <Search size={19} strokeWidth={2.75} aria-hidden />
            <span className={cx('overflow-hidden whitespace-nowrap text-[15px] font-semibold transition-[max-width,opacity] duration-300 motion-reduce:transition-none', active ? 'max-w-[60px] opacity-100' : 'max-w-0 opacity-0')}>
              Search
            </span>
            {!active && <span className="sr-only">Search</span>}
          </button>
        </div>
      </div>

      {/* Popovers */}
      {active === 'where' && options.length > 0 && (
        <Popover className="left-0 w-[min(440px,100%)]">
          <ul id={listId} role="listbox" aria-label="Locations" className="max-h-[min(60vh,480px)] overflow-y-auto py-3">
            <SuggestionNotice suggestions={suggestions} typed={draft.where} className="px-8" />
            {options.map((o, i) => {
              const heading = whereHeading(o);
              const showHeading = heading && (i === 0 || whereHeading(options[i - 1]!) !== heading);
              return (
                <Fragment key={`${o.kind}-${o.label}`}>
                  {showHeading && (
                    <li role="presentation" className="px-8 pb-1 pt-3 text-xs font-semibold text-app-muted first:pt-1">
                      {heading}
                    </li>
                  )}
                  <li role="presentation">
                    <WhereRow id={`${listId}-${i}`} option={o} selected={cursor === i} onHover={() => setCursor(i)} onPick={() => pick(o)} />
                  </li>
                </Fragment>
              );
            })}
          </ul>
        </Popover>
      )}
      {active === 'type' && (
        <Popover className="left-[30%] w-[380px]">
          <div id={typeId} role="radiogroup" aria-label="Property type" className="p-3">
            {TYPE_OPTIONS.map((t) => (
              <TypeRow
                key={t.label}
                option={t}
                checked={draft.propertyType === t.value}
                onPick={() => {
                  setDraft((d) => ({ ...d, propertyType: t.value }));
                  setActive('rent');
                }}
              />
            ))}
          </div>
        </Popover>
      )}
      {active === 'rent' && (
        <Popover className="right-0 w-[420px]">
          <div id={rentId} className="p-7">
            <RentPicker
              min={draft.rentMin}
              max={draft.rentMax}
              onChange={(rentMin, rentMax) => setDraft((d) => ({ ...d, rentMin, rentMax }))}
              onEnter={() => onSubmit()}
              propertyType={draft.propertyType}
            />
          </div>
        </Popover>
      )}
    </div>
  );
}

function Divider({ hidden }: { hidden: boolean }) {
  return <span aria-hidden className={cx('my-auto h-8 w-px shrink-0 bg-app-border transition-opacity', hidden && 'opacity-0')} />;
}

function Popover({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cx(
        'absolute top-[calc(100%+12px)] z-10 overflow-hidden rounded-[32px] bg-white shadow-pop ring-1 ring-black/[0.04] animate-[ghor-pop-in_180ms_cubic-bezier(0.2,0,0,1)] motion-reduce:animate-none',
        className,
      )}
    >
      {children}
    </div>
  );
}

const WHERE_ICON = { recent: Clock, popular: TrendingUp, text: Search, locality: MapPin, institution: GraduationCap, type: House } as const;
const WHERE_HINT = {
  text: 'In titles, localities and descriptions',
  recent: 'Recent search',
  institution: 'Homes nearby, or that mention it',
  type: 'All areas',
} as const;

/** Says when nothing matches, and tells screen readers how many suggestions there are. */
function SuggestionNotice({ suggestions: { options, notice }, typed, className }: { suggestions: WhereSuggestions; typed: string; className?: string }) {
  return (
    <li role="presentation" className={cx(notice && 'pb-2 pt-1', className)}>
      {notice && <p className="text-sm text-app-muted">{notice}. Search for it anyway, or pick an area.</p>}
      <span role="status" className="sr-only">
        {typed.trim() ? notice ?? `${options.length} ${options.length === 1 ? 'suggestion' : 'suggestions'}` : ''}
      </span>
    </li>
  );
}

function WhereRow({ id, option, selected, onHover, onPick, size = 'md' }: { id?: string; option: WhereOption; selected: boolean; onHover?: () => void; onPick: () => void; size?: 'md' | 'sm' }) {
  const Icon = WHERE_ICON[option.kind];
  return (
    <button
      id={id}
      type="button"
      role="option"
      aria-selected={selected}
      onMouseEnter={onHover}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPick}
      className={cx('flex w-full items-center gap-4 text-left outline-none transition-colors', size === 'md' ? 'px-8 py-2.5' : 'px-1 py-2', selected ? 'bg-app-subtle' : 'hover:bg-app-subtle')}
    >
      <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#EBEBEB] text-app-ink">
        <Icon size={20} strokeWidth={1.75} aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[15px] text-app-ink">
          {option.kind === 'text' ? <>Search “<strong className="font-semibold">{option.label}</strong>”</> : option.label}
        </span>
        <span className="block truncate text-[13px] text-app-muted">
          {'meta' in option ? option.meta : WHERE_HINT[option.kind]}
        </span>
      </span>
    </button>
  );
}

const TYPE_ICON = { any: HomesIllustration, room: RoomIllustration, flat: FlatIllustration, pg: PgIllustration } as const;

function TypeRow({ option, checked, onPick }: { option: (typeof TYPE_OPTIONS)[number]; checked: boolean; onPick: () => void }) {
  const Icon = TYPE_ICON[option.value ?? 'any'];
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onPick}
      className={cx(
        'flex w-full items-center gap-4 rounded-2xl px-4 py-3.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-app-ink',
        checked ? 'bg-app-subtle' : 'hover:bg-app-subtle',
      )}
    >
      <Icon className="size-11 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-app-ink">{option.label}</span>
        <span className="block text-[13px] text-app-muted">{option.hint}</span>
      </span>
      <span aria-hidden className={cx('inline-flex size-5 shrink-0 items-center justify-center rounded-full border-2', checked ? 'border-app-ink' : 'border-[#B0B0B0]')}>
        {checked && <span className="size-2.5 rounded-full bg-app-ink" />}
      </span>
    </button>
  );
}

/** Shown wherever PG rents sit beside room and flat rents. */
export const RENT_NOTE = 'PG rent is per person. Room and flat rent is for the whole room or flat.';

function toInt(v: string): number | undefined {
  const n = parseInt(v.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export function RentPicker({
  min,
  max,
  onChange,
  onEnter,
  propertyType,
  large = false,
}: {
  min?: number;
  max?: number;
  onChange: (min: number | undefined, max: number | undefined) => void;
  onEnter?: () => void;
  /** Decides what "rent" means: a PG's is per person. */
  propertyType?: PropertyType;
  /** Section-sized heading (the Filters dialog). */
  large?: boolean;
}) {
  const invalid = min != null && max != null && min > max;
  const chip = (on: boolean) =>
    cx(
      'h-10 rounded-full border px-4 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-1',
      on ? 'border-app-ink bg-app-subtle font-semibold text-app-ink shadow-[inset_0_0_0_1px_#222]' : 'border-app-border text-app-ink hover:border-app-ink',
    );
  return (
    <div>
      {large ? (
        <h3 className="text-[22px] font-semibold tracking-[-0.01em] text-app-ink">Monthly rent</h3>
      ) : (
        <p className="text-[15px] font-semibold text-app-ink">Monthly rent</p>
      )}
      {propertyType !== 'room' && propertyType !== 'flat' && (
        <p className="mt-1 text-sm text-app-muted">{propertyType === 'pg' ? 'PG rent is per person.' : RENT_NOTE}</p>
      )}
      <div className={cx('flex flex-wrap gap-2', large ? 'mt-5' : 'mt-3')}>
        <button type="button" aria-pressed={min == null && max == null} onClick={() => onChange(undefined, undefined)} className={chip(min == null && max == null)}>
          Any budget
        </button>
        {RENT_PRESETS.map((p) => {
          const on = min === p.min && max === p.max;
          return (
            <button key={p.label} type="button" aria-pressed={on} onClick={() => onChange(on ? undefined : p.min, on ? undefined : p.max)} className={chip(on)}>
              {p.label}
            </button>
          );
        })}
      </div>
      <div className="mt-5 flex items-center gap-3">
        {(['min', 'max'] as const).map((k, i) => (
          <Fragment key={k}>
            {i === 1 && <span aria-hidden className="h-px w-3 bg-app-muted" />}
            <label className="block flex-1 rounded-xl border border-app-border px-3.5 py-2 transition-colors focus-within:border-app-ink focus-within:shadow-[inset_0_0_0_1px_#222]">
              <span className="block text-xs text-app-muted">{k === 'min' ? 'Minimum' : 'Maximum'}</span>
              <span className="flex items-center gap-1 text-[15px] text-app-ink">
                ₹
                <input
                  inputMode="numeric"
                  placeholder={k === 'min' ? 'No min' : 'No max'}
                  value={(k === 'min' ? min : max)?.toLocaleString('en-IN') ?? ''}
                  onChange={(e) => (k === 'min' ? onChange(toInt(e.target.value), max) : onChange(min, toInt(e.target.value)))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && onEnter && !invalid) {
                      e.preventDefault();
                      onEnter();
                    }
                  }}
                  aria-label={k === 'min' ? 'Minimum monthly rent in rupees' : 'Maximum monthly rent in rupees'}
                  className="w-full min-w-0 bg-transparent outline-none placeholder:text-[#B0B0B0]"
                />
              </span>
            </label>
          </Fragment>
        ))}
      </div>
      {invalid && <p className="mt-2 text-[13px] text-[#C13515]">Minimum is higher than maximum.</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------------
// Phones
// ---------------------------------------------------------------------------------

function MobileSearchButton({ value, onOpen }: { value: SearchValue; onOpen: () => void }) {
  const summary = [value.propertyType ? typeLabel(value.propertyType) : 'Any type', rentLabel(value.rentMin, value.rentMax)].join(' · ');
  return (
    <div className="sticky top-0 z-30 h-[76px] bg-white px-5 pb-2 pt-3 md:hidden">
      <button
        type="button"
        onClick={onOpen}
        className="flex h-14 w-full items-center gap-3.5 rounded-full border border-app-border-soft bg-white pl-5 pr-3 text-left shadow-pill outline-none active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-app-ink motion-reduce:active:scale-100"
      >
        <Search size={20} strokeWidth={2.25} className="shrink-0 text-app-ink" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold leading-5 text-app-ink">{value.where || 'Where to?'}</span>
          <span className="block truncate text-xs leading-4 text-app-muted">{summary}</span>
        </span>
      </button>
    </div>
  );
}

function MobileSearchSheet({
  open,
  value,
  popular,
  institutions,
  onClose,
  onSearch,
}: {
  open: boolean;
  value: SearchValue;
  popular: PopularLocality[] | undefined;
  institutions: { name: string }[] | undefined;
  onClose: () => void;
  onSearch: (next: SearchValue) => void;
}) {
  const [draft, setDraft] = useState<SearchValue>(value);
  const [step, setStep] = useState<Segment>('where');
  const [recent, setRecent] = useState<string[]>([]);
  const panel = useRef<HTMLDivElement>(null);
  useOverlayBehaviour(open, onClose);
  useFocusTrap(panel, open);
  useEffect(() => {
    if (!open) return;
    setDraft(value);
    setStep('where');
    setRecent(readRecent());
  }, [open, value]);
  const suggestions = useMemo(() => whereSuggestions(draft.where, recent, popular, institutions), [draft.where, recent, popular, institutions]);
  const { options } = suggestions;
  if (!open) return null;

  const card = 'rounded-[24px] bg-white shadow-[0_4px_16px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.04]';
  const row = (s: Segment, label: string, valueText: string) => (
    <button type="button" onClick={() => setStep(s)} className={cx(card, 'flex w-full items-center justify-between px-5 py-4 text-left')}>
      <span className="text-sm text-app-muted">{label}</span>
      <span className="ml-4 truncate text-sm font-semibold text-app-ink">{valueText}</span>
    </button>
  );

  return (
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-label="Search homes"
      className="fixed inset-0 z-[80] flex flex-col bg-app-subtle animate-[ghor-sheet-in_280ms_cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:animate-none md:hidden"
    >
      <div className="flex items-center px-5 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} aria-label="Close search" className="inline-flex size-10 items-center justify-center rounded-full border border-app-border bg-white text-app-ink">
          <X size={18} strokeWidth={2.25} aria-hidden />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-4">
        {step === 'where' ? (
          <section className={cx(card, 'p-5')}>
            <h2 className="text-[22px] font-bold tracking-[-0.01em] text-app-ink">Where?</h2>
            <label className="mt-4 flex h-14 items-center gap-3 rounded-xl border border-app-border px-4 focus-within:border-app-ink focus-within:shadow-[inset_0_0_0_1px_#222]">
              <Search size={18} strokeWidth={2.25} className="shrink-0 text-app-ink" aria-hidden />
              <input
                data-autofocus
                value={draft.where}
                onChange={(e) => setDraft((d) => ({ ...d, where: e.target.value, locality: undefined }))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    setStep('type');
                  }
                }}
                placeholder="Locality, landmark or college"
                aria-label="Where"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                maxLength={80}
                className="w-full min-w-0 bg-transparent text-base font-medium text-app-ink outline-none placeholder:font-normal placeholder:text-app-muted"
              />
              {draft.where && (
                <button type="button" aria-label="Clear location" onClick={() => setDraft((d) => ({ ...d, where: '', locality: undefined }))} className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[#EBEBEB]">
                  <X size={12} strokeWidth={3} aria-hidden />
                </button>
              )}
            </label>
            {options.length > 0 && (
              <ul className="mt-3" aria-label="Suggestions">
                <SuggestionNotice suggestions={suggestions} typed={draft.where} className="px-1" />
                {options.map((o, i) => {
                  const heading = whereHeading(o);
                  const showHeading = heading && (i === 0 || whereHeading(options[i - 1]!) !== heading);
                  return (
                    <li key={`${o.kind}-${o.label}`}>
                      {showHeading && <p className="px-1 pb-1 pt-3 text-xs font-semibold text-app-muted">{heading}</p>}
                      <WhereRow
                        size="sm"
                        option={o}
                        selected={false}
                        onPick={() => {
                          setDraft((d) => applyWhere(d, o));
                          setStep('propertyType' in o && o.propertyType ? 'rent' : 'type');
                        }}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ) : (
          row('where', 'Where', draft.where || 'Anywhere in Guwahati')
        )}

        {step === 'type' ? (
          <section className={cx(card, 'p-5')}>
            <h2 className="text-[22px] font-bold tracking-[-0.01em] text-app-ink">What kind of place?</h2>
            <div role="radiogroup" aria-label="Property type" className="-mx-2 mt-3">
              {TYPE_OPTIONS.map((t) => (
                <TypeRow
                  key={t.label}
                  option={t}
                  checked={draft.propertyType === t.value}
                  onPick={() => {
                    setDraft((d) => ({ ...d, propertyType: t.value }));
                    setStep('rent');
                  }}
                />
              ))}
            </div>
          </section>
        ) : (
          row('type', 'Property type', typeLabel(draft.propertyType))
        )}

        {step === 'rent' ? (
          <section className={cx(card, 'p-5')}>
            <RentPicker min={draft.rentMin} max={draft.rentMax} onChange={(rentMin, rentMax) => setDraft((d) => ({ ...d, rentMin, rentMax }))} propertyType={draft.propertyType} />
          </section>
        ) : (
          row('rent', 'Monthly rent', rentLabel(draft.rentMin, draft.rentMax))
        )}
      </div>
      <div className="flex items-center justify-between border-t border-app-border-soft bg-white px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <button type="button" onClick={() => setDraft({ where: '' })} className="h-12 px-1 text-[15px] font-semibold text-app-ink underline underline-offset-4">
          Clear all
        </button>
        <button
          type="button"
          disabled={draft.rentMin != null && draft.rentMax != null && draft.rentMin > draft.rentMax}
          onClick={() => onSearch(draft)}
          className="inline-flex h-12 items-center gap-2 rounded-xl bg-app-accent px-6 text-[15px] font-semibold text-white active:bg-app-accent-hover disabled:opacity-50"
        >
          <Search size={17} strokeWidth={2.75} aria-hidden /> Search
        </button>
      </div>
    </div>
  );
}
