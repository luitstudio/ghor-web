import type { PopularLocality, PropertyType } from './api';
import { suggestLocalities } from './localities';
import { formatRent } from '@/components/ui';

// Shared by the desktop search pill and the phone search sheet. Everything offered is
// true: this device's recent searches, areas with live listings (GET /listings/localities,
// with their real counts and lowest rent) and plain locality names.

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
  { value: 'pg', label: 'PG', hint: 'Paying guest: a bed, often with meals' },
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
  | { kind: 'popular'; label: string; meta: string }
  | { kind: 'locality'; label: string };

const homes = (p: PopularLocality) => `${p.count} ${p.count === 1 ? 'home' : 'homes'} · from ${formatRent(p.minRent)}`;

export function whereOptions(text: string, recent: string[], popular: PopularLocality[] | undefined): WhereOption[] {
  const q = text.trim().toLowerCase();
  if (!q) {
    return [
      ...recent.map((label) => ({ kind: 'recent' as const, label })),
      ...(popular ?? [])
        .filter((p) => !recent.some((r) => r.toLowerCase() === p.locality.toLowerCase()))
        .slice(0, 6)
        .map((p) => ({ kind: 'popular' as const, label: p.locality, meta: homes(p) })),
    ];
  }
  const pop = (popular ?? []).filter((p) => p.locality.toLowerCase().includes(q));
  const popNames = new Set(pop.map((p) => p.locality.toLowerCase()));
  const exact = pop.some((p) => p.locality.toLowerCase() === q);
  return [
    ...(exact ? [] : [{ kind: 'text' as const, label: text.trim() }]),
    ...pop.slice(0, 4).map((p) => ({ kind: 'popular' as const, label: p.locality, meta: homes(p) })),
    ...suggestLocalities(q, 5)
      .filter((l) => !popNames.has(l.toLowerCase()))
      .map((label) => ({ kind: 'locality' as const, label })),
  ].slice(0, 8);
}

export function whereHeading(o: WhereOption): string | null {
  if (o.kind === 'recent') return 'Recent searches';
  if (o.kind === 'popular') return 'Areas with homes on GHOR';
  if (o.kind === 'locality') return 'Other localities';
  return null;
}

/** Applies a picked option to a draft. */
export function applyWhere(draft: SearchValue, o: WhereOption): SearchValue {
  if (o.kind === 'text' || o.kind === 'recent') return { ...draft, where: o.label, locality: undefined };
  return { ...draft, where: o.label, locality: o.label };
}
