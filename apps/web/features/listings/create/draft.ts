import type { CreateListingInput, Listing, PgSharing, PropertyType } from '../api';
import { today } from '../browseState';
import { kindLabel } from '../propertyTypes';
import { EMPTY_PG, MAX_BEDS, pgPayload, type PgDraft } from '../components/ListingFormFields';
import { formatRent } from '@/components/ui';

// A listing that is still being written: its steps, its rules, and the copy kept on this
// device so a refresh, a closed tab or a lost connection never costs the owner their work.

export const STEPS = [
  { id: 'type', name: 'Property type' },
  { id: 'location', name: 'Location' },
  { id: 'details', name: 'Details' },
  { id: 'price', name: 'Rent and deposit' },
  { id: 'amenities', name: 'Amenities' },
  { id: 'photos', name: 'Photos' },
  { id: 'preview', name: 'Preview' },
] as const;
export type StepId = (typeof STEPS)[number]['id'];
export const stepIndex = (id: string | null | undefined) => STEPS.findIndex((s) => s.id === id);

export type ListingDraft = {
  propertyType: PropertyType | null;
  locality: string;
  institutionIds: string[];
  title: string;
  pg: PgDraft;
  description: string;
  availableFrom: string;
  rent: string;
  deposit: string;
  amenities: string[];
};

export const EMPTY_DRAFT: ListingDraft = {
  propertyType: null,
  locality: '',
  institutionIds: [],
  title: '',
  pg: EMPTY_PG,
  description: '',
  availableFrom: '',
  rent: '',
  deposit: '',
  amenities: [],
};

export const MIN_PHOTOS = 3;
export const MAX_PHOTOS = 20;
export const RENT_MIN = 500;
export const RENT_MAX = 200000;

// ------------------------------------------------------------------ rules

export type FieldKey = 'type' | 'locality' | 'title' | 'beds' | 'availableFrom' | 'rent' | 'deposit';
export const STEP_FIELDS: Record<StepId, FieldKey[]> = {
  type: ['type'],
  location: ['locality'],
  details: ['title', 'beds', 'availableFrom'],
  price: ['rent', 'deposit'],
  amenities: [],
  photos: [],
  preview: [],
};
/** The control to focus when a field needs attention. */
export const FIELD_IDS: Record<FieldKey, string> = { type: 'type', locality: 'locality', title: 'title', beds: 'pg-beds', availableFrom: 'available', rent: 'rent', deposit: 'deposit' };

/** Messages say what's wrong and what's accepted. */
export function validate(d: ListingDraft): Partial<Record<FieldKey, string>> {
  const e: Partial<Record<FieldKey, string>> = {};
  const isPg = d.propertyType === 'pg';
  if (!d.propertyType) e.type = 'Choose what you’re renting out.';
  if (d.locality.trim().length < 2) e.locality = 'Enter the locality, e.g. Jalukbari or Six Mile.';
  const title = d.title.trim();
  if (!title) e.title = 'Give your listing a title.';
  else if (title.length < 8) e.title = 'Make the title a little longer, at least 8 characters.';
  if (isPg && Number(d.pg.beds) > MAX_BEDS) e.beds = `Enter ${MAX_BEDS} beds or fewer.`;
  if (d.availableFrom && d.availableFrom < today()) e.availableFrom = 'Choose today or a later date, or leave it empty.';
  const rent = Number(d.rent);
  if (!d.rent) e.rent = isPg ? 'Enter the monthly rent for one person.' : 'Enter the monthly rent.';
  else if (rent < RENT_MIN || rent > RENT_MAX) e.rent = `Enter an amount between ${formatRent(RENT_MIN)} and ${formatRent(RENT_MAX)}.`;
  else if (d.deposit && Number(d.deposit) > rent * 12) e.deposit = `That’s more than 12 months’ rent (${formatRent(rent * 12)}). Check the amount.`;
  return e;
}

export const SHARERS: Record<PgSharing, number> = { single: 1, double: 2, triple: 3 };

/** A plain title made only from what the owner has already said. */
export function suggestedTitle(d: ListingDraft): string | null {
  const place = d.locality.trim();
  if (!d.propertyType || place.length < 2) return null;
  const sharing = d.propertyType === 'pg' && d.pg.sharing ? { single: 'Single occupancy ', double: 'Double sharing ', triple: 'Triple sharing ' }[d.pg.sharing] : '';
  return `${sharing}${kindLabel(d.propertyType)} in ${place}`;
}

/** A PG that states its bathroom has answered "Attached bath" already. */
export const pgStatesBathroom = (d: ListingDraft) => d.propertyType === 'pg' && d.pg.bathroom != null;

function amenityKeys(d: ListingDraft): string[] {
  if (!pgStatesBathroom(d)) return d.amenities;
  const rest = d.amenities.filter((a) => a !== 'attached_bath');
  return d.pg.bathroom === 'attached' ? [...rest, 'attached_bath'] : rest;
}

/** What GHOR stores. null means "not given", and clears an earlier value. */
export function toListingInput(d: ListingDraft, photoUrls: string[]): CreateListingInput {
  return {
    title: d.title.trim(),
    description: d.description.trim() || null,
    propertyType: d.propertyType!,
    ...(d.propertyType === 'pg' ? pgPayload(d.pg) : {}),
    rent: Number(d.rent),
    deposit: d.deposit ? Number(d.deposit) : null,
    locality: d.locality.trim(),
    availableFrom: d.availableFrom || null,
    amenities: Object.fromEntries(amenityKeys(d).map((a) => [a, true])),
    images: photoUrls.map((cloudinaryUrl, position) => ({ cloudinaryUrl, position })),
    institutionIds: d.institutionIds,
  };
}

/** The draft in the shape the marketplace's own components take. */
export function toPreviewListing(
  d: ListingDraft,
  photos: { id: string; url: string }[],
  owner: Listing['owner'],
  institutions: Listing['institutions'] = [],
): Listing {
  const input = toListingInput(d, []);
  return {
    pgSharing: null,
    pgFoodIncluded: null,
    pgBathroom: null,
    pgBedsAvailable: null,
    ...input,
    id: 'preview',
    ownerId: owner.id,
    description: input.description ?? null,
    deposit: input.deposit ?? null,
    availableFrom: input.availableFrom ?? null,
    amenities: input.amenities ?? {},
    city: 'Guwahati',
    state: 'Assam',
    status: 'draft',
    propertyVerified: false,
    latitude: null,
    longitude: null,
    avgRating: null,
    reviewCount: 0,
    createdAt: '',
    updatedAt: '',
    images: photos.map((p, position) => ({ id: p.id, cloudinaryUrl: p.url, position })),
    institutions,
    owner,
  };
}

// ------------------------------------------------------------------ this device

export type SavedDraft = {
  draft: ListingDraft;
  photos: string[];
  step: StepId;
  /** The draft on GHOR this one continues, once it has been created there. */
  listingId?: string;
  /** GHOR was asked to create it and never answered, so it may exist already. */
  unconfirmed?: boolean;
};

// One per account: a shared phone must not show one owner's draft to another.
const key = (ownerId: string) => `ghor.newListingDraft.v2.${ownerId}`;
// Until 2026-12-29: one draft per device, steps saved by number.
const OLD_KEY = 'ghor.newListingDraft.v1';
const OLD_STEPS: StepId[] = ['type', 'location', 'photos', 'amenities', 'details', 'preview'];

const str = (v: unknown, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : '');
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function clean(d: Record<string, unknown>): ListingDraft {
  const pg = (d.pg && typeof d.pg === 'object' ? d.pg : {}) as Record<string, unknown>;
  return {
    propertyType: d.propertyType === 'room' || d.propertyType === 'flat' || d.propertyType === 'pg' ? d.propertyType : null,
    locality: str(d.locality, 100),
    institutionIds: strings(d.institutionIds),
    title: str(d.title, 120),
    pg: {
      sharing: pg.sharing === 'single' || pg.sharing === 'double' || pg.sharing === 'triple' ? pg.sharing : null,
      food: typeof pg.food === 'boolean' ? pg.food : null,
      bathroom: pg.bathroom === 'attached' || pg.bathroom === 'shared' ? pg.bathroom : null,
      beds: str(pg.beds, 3).replace(/\D/g, ''),
    },
    description: str(d.description),
    availableFrom: str(d.availableFrom, 10),
    rent: str(d.rent, 7).replace(/\D/g, ''),
    deposit: str(d.deposit, 7).replace(/\D/g, ''),
    amenities: strings(d.amenities),
  };
}

export function isBlank(draft: ListingDraft, photoCount = 0): boolean {
  return !photoCount && JSON.stringify(draft) === JSON.stringify(EMPTY_DRAFT);
}

export function readDraft(ownerId: string): SavedDraft | null {
  try {
    const own = JSON.parse(localStorage.getItem(key(ownerId)) ?? 'null');
    const old = own ? null : JSON.parse(localStorage.getItem(OLD_KEY) ?? 'null');
    const raw = own ? { ...own.draft, ...own } : old;
    if (!raw) return null;
    const saved: SavedDraft = {
      draft: clean(raw),
      // Photos that finished uploading live on Cloudinary, so they survive too.
      photos: strings(raw.photos).filter((u) => /^https:\/\/res\.cloudinary\.com\//.test(u)),
      step: old ? (OLD_STEPS[Number(raw.step)] ?? 'type') : (STEPS[stepIndex(raw.step)]?.id ?? 'type'),
      listingId: str(raw.listingId, 36) || undefined,
      unconfirmed: raw.unconfirmed === true || undefined,
    };
    return isBlank(saved.draft, saved.photos.length) ? null : saved;
  } catch {
    return null;
  }
}

/** False when this browser won't store it (private mode, storage full). */
export function writeDraft(ownerId: string, saved: SavedDraft): boolean {
  try {
    localStorage.setItem(key(ownerId), JSON.stringify(saved));
    localStorage.removeItem(OLD_KEY);
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(ownerId: string) {
  try {
    localStorage.removeItem(key(ownerId));
    localStorage.removeItem(OLD_KEY);
  } catch {
    // nothing was stored
  }
}
