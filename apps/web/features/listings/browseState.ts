import type { BrowseFilters, BathroomType, PgSharing, PropertyType } from './api';
import { AMENITIES } from './amenities';

// Everything the marketplace is currently showing, and the only place that reads or writes
// it in the URL. The URL is the source of truth: a refresh, a shared link and Back/Forward
// all go through parseBrowse().

export type BrowseSort = NonNullable<BrowseFilters['sort']>;

export type PgFilters = {
  sharing: PgSharing[];
  meals: boolean;
  bathroom?: BathroomType;
  /** At least one bed free. */
  bedFree: boolean;
};

/** What can be filtered by. */
export type Criteria = {
  q: string;
  locality?: string;
  propertyType?: PropertyType;
  rentMin?: number;
  rentMax?: number;
  /** 'now', or a YYYY-MM-DD move-in date. */
  available?: string;
  amenities: string[];
  institutionIds: string[];
  /** Used only while the property type is PG. */
  pg: PgFilters;
};

export type BrowseState = Criteria & {
  sort: BrowseSort;
  view: 'list' | 'map';
  /** Results opened with nothing filtered ("All homes"), rather than the homepage. */
  all: boolean;
};

export const NO_PG: PgFilters = { sharing: [], meals: false, bedFree: false };
// Every key is present, so spreading it over a state clears all of them.
export const NO_CRITERIA: Criteria = {
  q: '',
  locality: undefined,
  propertyType: undefined,
  rentMin: undefined,
  rentMax: undefined,
  available: undefined,
  amenities: [],
  institutionIds: [],
  pg: NO_PG,
};
export const HOME_STATE: BrowseState = { ...NO_CRITERIA, sort: 'newest', view: 'list', all: false };

export const SHARING: PgSharing[] = ['single', 'double', 'triple'];
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Today in the visitor's own calendar, as YYYY-MM-DD. */
export function today(): string {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

function isDate(v: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}

/** Reads a query string. Anything unknown or malformed is ignored, never an error. */
export function parseBrowse(params: Pick<URLSearchParams, 'get'>): BrowseState {
  const text = (k: string, max: number) => (params.get(k) ?? '').trim().slice(0, max);
  const num = (k: string) => {
    const n = Math.trunc(Number(params.get(k)));
    return n > 0 && n <= 10_000_000 ? n : undefined;
  };
  const list = (k: string, ok: (v: string) => boolean) => [...new Set((params.get(k) ?? '').split(',').filter(ok))];

  const type = params.get('type');
  const propertyType = type === 'room' || type === 'flat' || type === 'pg' ? type : undefined;
  const locality = text('locality', 100) || undefined;
  let [rentMin, rentMax] = [num('rentMin'), num('rentMax')];
  if (rentMin && rentMax && rentMin > rentMax) [rentMin, rentMax] = [rentMax, rentMin];
  const available = params.get('available') ?? '';
  const bath = params.get('bath');
  const sort = params.get('sort');
  return {
    q: locality ? '' : text('q', 80),
    locality,
    propertyType,
    rentMin,
    rentMax,
    available: available === 'now' || isDate(available) ? available : undefined,
    amenities: list('amenities', (v) => (AMENITIES as readonly string[]).includes(v)),
    institutionIds: list('near', (v) => UUID.test(v)),
    pg:
      propertyType === 'pg'
        ? {
            sharing: SHARING.filter((s) => list('sharing', Boolean).includes(s)),
            meals: params.get('meals') === '1',
            bathroom: bath === 'attached' || bath === 'shared' ? bath : undefined,
            bedFree: params.get('beds') === '1',
          }
        : NO_PG,
    sort: sort === 'price_asc' || sort === 'price_desc' ? sort : 'newest',
    view: params.get('view') === 'map' ? 'map' : 'list',
    all: params.get('all') === '1',
  };
}

/** The path for a state: "/" for the homepage, "/?type=pg&…" otherwise. */
export function browseHref(s: BrowseState): string {
  const sp = new URLSearchParams();
  const set = (k: string, v: string | number | undefined | false) => v && sp.set(k, String(v));
  set('q', !s.locality && s.q);
  set('locality', s.locality);
  set('type', s.propertyType);
  set('rentMin', s.rentMin);
  set('rentMax', s.rentMax);
  set('available', s.available);
  set('amenities', s.amenities.join(','));
  set('near', s.institutionIds.join(','));
  if (s.propertyType === 'pg') {
    set('sharing', s.pg.sharing.join(','));
    set('meals', s.pg.meals && 1);
    set('bath', s.pg.bathroom);
    set('beds', s.pg.bedFree && 1);
  }
  set('sort', s.sort !== 'newest' && s.sort);
  set('view', s.view === 'map' && 'map');
  set('all', s.all && !hasCriteria(s) && 1);
  const qs = sp.toString().replace(/%2C/g, ',');
  return qs ? `/?${qs}` : '/';
}

/** The API's version of the filters; the list, the map and the counts all use this. */
export function toApiFilters(c: Criteria): BrowseFilters {
  const pg = c.propertyType === 'pg' ? c.pg : NO_PG;
  return {
    propertyType: c.propertyType,
    q: (!c.locality && c.q) || undefined,
    locality: c.locality,
    rentMin: c.rentMin,
    rentMax: c.rentMax,
    availableBy: c.available === 'now' ? today() : c.available,
    amenities: c.amenities.join(',') || undefined,
    institutionIds: c.institutionIds.join(',') || undefined,
    pgSharing: pg.sharing.join(',') || undefined,
    pgFood: pg.meals || undefined,
    pgBathroom: pg.bathroom,
    pgBeds: pg.bedFree || undefined,
  };
}

/** How many filters are applied, not counting search text (it shows in the search bar). */
export function countFilters(c: Criteria): number {
  const pg = c.propertyType === 'pg' ? c.pg : NO_PG;
  return (
    [c.locality, c.propertyType, c.rentMin ?? c.rentMax, c.available, pg.meals, pg.bathroom, pg.bedFree].filter(Boolean).length +
    c.amenities.length +
    c.institutionIds.length +
    pg.sharing.length
  );
}

export const hasCriteria = (c: Criteria) => !!c.q || countFilters(c) > 0;
