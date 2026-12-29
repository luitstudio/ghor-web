import type { PopularLocality, PropertyType } from './api';
import { GUWAHATI_LOCALITIES } from './localities';
import { kindPlural } from './propertyTypes';
import { knownLocality, normaliseText, parseSearch, placeRank, splitTyped } from './searchTerms';
import { formatRent } from '@/components/ui';

// Shared by the desktop search pill and the phone search sheet. Everything offered is
// true: this device's recent searches, areas with live listings (GET /listings/localities,
// with their real counts and lowest rent), plain locality names and the institutions GHOR
// knows. All of it is matched in the browser, so typing sends no requests.

export type SearchValue = {
  /** What the "Where" field shows: a picked locality, or free text. */
  where: string;
  /** Set when a locality suggestion was picked (exact locality filter); unset = free text. */
  locality?: string;
  propertyType?: PropertyType;
  rentMin?: number;
  rentMax?: number;
};

export const EMPTY_SEARCH: SearchValue = { where: '' };

export const RENT_PRESETS: { label: string; min?: number; max?: number }[] = [
  { label: 'Under ₹5,000', max: 5000 },
  { label: '₹5,000 – ₹10,000', min: 5000, max: 10000 },
  { label: '₹10,000 – ₹20,000', min: 10000, max: 20000 },
  { label: '₹20,000+', min: 20000 },
];

export const TYPE_OPTIONS: { value: PropertyType | undefined; label: string; hint: string }[] = [
  { value: undefined, label: 'Any type', hint: 'Rooms, flats and PGs' },
  { value: 'room', label: 'Room', hint: 'A private room in a shared home' },
  { value: 'flat', label: 'Flat', hint: 'A whole flat to yourself' },
  { value: 'pg', label: 'PG', hint: 'Paying guest: rent is per person' },
];

export function typeLabel(t: PropertyType | undefined) {
  return t === 'room' ? 'Room' : t === 'flat' ? 'Flat' : t === 'pg' ? 'PG' : 'Any type';
}

export function rentLabel(min?: number, max?: number) {
  if (min == null && max == null) return 'Any budget';
  const preset = RENT_PRESETS.find((p) => p.min === min && p.max === max);
  if (preset) return preset.label;
  if (min != null && max != null) return `${formatRent(min)} – ${formatRent(max)}`;
  if (max != null) return `Under ${formatRent(max)}`;
  return `${formatRent(min!)}+`;
}

// ------------------------------------------------------------------ recent searches

const RECENT_KEY = 'ghor.recentSearches';

export function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 4) : [];
  } catch {
    return [];
  }
}

export function rememberSearch(term: string) {
  const t = term.trim();
  if (t.length < 2) return;
  try {
    const next = [t, ...readRecent().filter((r) => r.toLowerCase() !== t.toLowerCase())].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // storage unavailable (private mode) — recents are a convenience only
  }
}

// ------------------------------------------------------------------ "Where" options

export type WhereOption =
  | { kind: 'text'; label: string }
  | { kind: 'recent'; label: string }
  | { kind: 'type'; label: string; propertyType: PropertyType }
  | { kind: 'popular' | 'locality'; label: string; name: string; meta: string; propertyType?: PropertyType }
  | { kind: 'institution'; label: string };

export type WhereSuggestions = {
  options: WhereOption[];
  /** Said out loud when nothing GHOR knows matches what was typed. */
  notice?: string;
};

const homes = (p: PopularLocality) => `${p.count} ${p.count === 1 ? 'home' : 'homes'} · from ${formatRent(p.minRent)}`;
const popularOption = (p: PopularLocality): WhereOption => ({ kind: 'popular', label: p.locality, name: p.locality, meta: homes(p) });

/** `popular` lists every area with homes; undefined until it has loaded. */
export function whereSuggestions(text: string, recent: string[], popular: PopularLocality[] | undefined, institutions: { name: string }[] = []): WhereSuggestions {
  const typed = text.trim();
  if (!typed) {
    return {
      options: [
        ...recent.map((label) => ({ kind: 'recent' as const, label })),
        ...(popular ?? [])
          .filter((p) => !recent.some((r) => r.toLowerCase() === p.locality.toLowerCase()))
          .slice(0, 6)
          .map(popularOption),
      ],
    };
  }

  const { types, place } = splitTyped(typed);
  const propertyType = types.length === 1 ? types[0] : undefined;
  const byRank = <T,>(items: readonly T[], name: (t: T) => string) => {
    const match = (q: string) =>
      items.flatMap((item) => {
        const rank = placeRank(q, name(item));
        return rank == null ? [] : [{ item, rank }];
      });
    const found = match(place);
    // "beltola guwahati": retry without the trailing filler word.
    const finished = splitTyped(typed, true).place;
    return (found.length || !finished ? found : match(finished)).sort((a, b) => a.rank - b.rank);
  };
  const label = (name: string) => (propertyType ? `${kindPlural(propertyType)} in ${name}` : name);

  const live = byRank(popular ?? [], (p) => p.locality).slice(0, 5);
  const other = byRank(
    GUWAHATI_LOCALITIES.filter((l) => !popular?.some((p) => p.locality === l)),
    (l) => l,
  ).slice(0, 5 - Math.min(live.length, 3));
  const colleges = byRank(institutions, (i) => i.name).slice(0, 3);

  const liveOptions = live.map(({ item: p }): WhereOption => ({ kind: 'popular', label: label(p.locality), name: p.locality, meta: propertyType ? 'Guwahati' : homes(p), propertyType }));
  const otherOptions = other.map(({ item }): WhereOption => ({
    kind: 'locality',
    label: label(item),
    name: item,
    meta: popular ? 'No homes listed here right now' : 'Guwahati',
    propertyType,
  }));
  // Areas with homes lead, unless another name is a better match.
  const areas = other[0] && (!live[0] || other[0].rank < live[0].rank) ? [...otherOptions, ...liveOptions] : [...liveOptions, ...otherOptions];
  const known = [...areas, ...colleges.map(({ item }): WhereOption => ({ kind: 'institution', label: item.name }))];
  const textOption: WhereOption = { kind: 'text', label: typed };

  if (propertyType && !place) {
    return { options: [{ kind: 'type', label: `${kindPlural(propertyType)} anywhere in Guwahati`, propertyType }, ...(popular ?? []).slice(0, 5).map((p): WhereOption => ({ kind: 'popular', label: label(p.locality), name: p.locality, meta: 'Guwahati', propertyType }))] };
  }
  if (known.length) {
    const sure = Math.min(live[0]?.rank ?? 9, other[0]?.rank ?? 9, colleges[0]?.rank ?? 9) <= 3;
    return { options: sure ? [...known, textOption] : [textOption, ...known] };
  }
  const unknown = place.length >= 3 && parseSearch(typed).words.some((w) => !w.amenity);
  return {
    options: [textOption, ...(unknown ? (popular ?? []).slice(0, 4).map(popularOption) : [])],
    notice: unknown ? `No locality or college matches “${typed}”` : undefined,
  };
}

export function whereHeading(o: WhereOption): string | null {
  if (o.kind === 'recent') return 'Recent searches';
  if (o.kind === 'popular') return 'Areas with homes on GHOR';
  if (o.kind === 'locality') return 'Other localities';
  if (o.kind === 'institution') return 'Colleges and universities';
  return null;
}

/** Applies a picked option to a draft. */
export function applyWhere(draft: SearchValue, o: WhereOption): SearchValue {
  switch (o.kind) {
    case 'text':
    case 'recent':
    case 'institution':
      return { ...draft, where: o.label, locality: undefined };
    case 'type':
      return { ...draft, where: '', locality: undefined, propertyType: o.propertyType };
    case 'popular':
      return { ...draft, where: o.name, locality: o.name, propertyType: o.propertyType ?? draft.propertyType };
    case 'locality':
      // No homes are filed under it, but one may name it in its title, so search for it.
      return { ...draft, where: o.name, locality: undefined, propertyType: o.propertyType ?? draft.propertyType };
  }
}

/**
 * What a search means once submitted. "pg in zoo rd" becomes the PG filter plus the Zoo
 * Road area, so both show as filters that can be changed or removed. Text that says more
 * than that ("2bhk with parking") is left for the search itself.
 */
export function resolveSearch(draft: SearchValue, popular: PopularLocality[] | undefined): SearchValue {
  const where = draft.where.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (draft.locality || !where) return { ...draft, where };
  const live = popular?.find((p) => normaliseText(p.locality) === normaliseText(where));
  if (live) return { ...draft, where: live.locality, locality: live.locality };

  const { types, localities, words } = parseSearch(where);
  if (words.length || types.length > 1 || localities.length > 1) return { ...draft, where, locality: undefined };
  const propertyType = types[0] ?? draft.propertyType;
  const name = localities[0];
  if (!name) return { ...draft, where: '', locality: undefined, propertyType };
  const area = popular?.find((p) => knownLocality(p.locality) === name)?.locality;
  return { ...draft, where: area ?? name, locality: area, propertyType };
}
