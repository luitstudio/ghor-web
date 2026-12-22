// One place for how each property type is named and priced (2026-12-23, PG added). Every
// surface — cards, map, search, filters, detail, the listing form — reads from here, so a
// PG is never shown as "Room" anywhere.
import type { Listing, PgSharing, PropertyType } from './api';

export const PROPERTY_TYPES: PropertyType[] = ['room', 'flat', 'pg'];

/** "Room" / "Flat" / "PG" — as in "PG in Jalukbari". */
export function kindLabel(t: PropertyType): string {
  return t === 'room' ? 'Room' : t === 'flat' ? 'Flat' : 'PG';
}

/** Plural, for categories and counts: "Rooms" / "Flats" / "PGs". */
export function kindPlural(t: PropertyType): string {
  return t === 'room' ? 'Rooms' : t === 'flat' ? 'Flats' : 'PGs';
}

/** What the renter gets: "Private room" / "Whole flat" / "Paying guest (PG)". */
export function kindDescription(t: PropertyType): string {
  return t === 'room' ? 'Private room' : t === 'flat' ? 'Whole flat' : 'Paying guest (PG)';
}

/** A PG's rent is per person. "/ month" or "/ person / month". */
export function rentUnit(t: PropertyType): string {
  return t === 'pg' ? '/ person / month' : '/ month';
}

export const SHARING_LABEL: Record<PgSharing, string> = {
  single: 'Single occupancy',
  double: 'Double sharing',
  triple: 'Triple sharing',
};

type PgFields = Pick<Listing, 'propertyType' | 'pgSharing' | 'pgFoodIncluded' | 'pgBathroom' | 'pgBedsAvailable'>;

/** Short PG facts for cards: "Double sharing · Food included". Only what the owner stated. */
export function pgSummary(l: PgFields): string[] {
  if (l.propertyType !== 'pg') return [];
  return [
    l.pgSharing ? SHARING_LABEL[l.pgSharing] : null,
    l.pgFoodIncluded == null ? null : l.pgFoodIncluded ? 'Food included' : 'Food not included',
  ].filter(Boolean) as string[];
}

/** Every stated PG fact, for the detail page. */
export function pgFacts(l: PgFields): { key: string; label: string }[] {
  if (l.propertyType !== 'pg') return [];
  const out: { key: string; label: string }[] = [];
  if (l.pgSharing) out.push({ key: 'sharing', label: SHARING_LABEL[l.pgSharing] });
  if (l.pgFoodIncluded != null) out.push({ key: 'food', label: l.pgFoodIncluded ? 'Food included' : 'Food not included' });
  if (l.pgBathroom) out.push({ key: 'bathroom', label: l.pgBathroom === 'attached' ? 'Attached bathroom' : 'Shared bathroom' });
  if (l.pgBedsAvailable != null)
    out.push({ key: 'beds', label: l.pgBedsAvailable === 0 ? 'No beds free right now' : `${l.pgBedsAvailable} ${l.pgBedsAvailable === 1 ? 'bed' : 'beds'} available` });
  return out;
}
