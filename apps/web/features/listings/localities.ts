import { LOCALITIES, placeRank } from './searchTerms';

// Well-known Guwahati localities, for suggestions only. Never implies that listings exist
// in an area (real per-area counts come from GET /listings/localities).
export const GUWAHATI_LOCALITIES = Object.keys(LOCALITIES);

/** Best matches first; other spellings and small typos are understood. */
export function suggestLocalities(query: string, limit = 6): string[] {
  return GUWAHATI_LOCALITIES.map((name) => ({ name, rank: placeRank(query, name) }))
    .filter((l): l is { name: string; rank: number } => l.rank != null)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((l) => l.name);
}
