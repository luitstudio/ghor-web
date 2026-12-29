// Understands what someone typed into search. Pure, no dependencies, and kept as two
// identical copies because the apps share no package: apps/api/src/listings/search-terms.ts
// (runs the search) and apps/web/features/listings/searchTerms.ts (suggestions).
// search-terms.spec.ts fails if they drift apart.

export type SearchPropertyType = 'room' | 'flat' | 'pg';

// Well-known Guwahati localities with the other spellings people use. Names only: this
// never implies that homes exist in an area. Add to it freely.
export const LOCALITIES: Record<string, readonly string[]> = {
  Beltola: ['beltala'],
  'Six Mile': ['6 mile', 'sixmile', '6mile', 'six miles', '6th mile'],
  Jalukbari: ['jalukbary', 'jalukbarie', 'jaluk bari'],
  Hatigaon: ['hatigaen', 'hati gaon', 'hathigaon', 'hatigoan'],
  Chandmari: ['chanmari', 'chandmary', 'chand mari'],
  Dispur: ['dishpur'],
  Ganeshguri: ['ganeshgari', 'ganesguri', 'ganesh guri', 'ganeshpuri'],
  'Zoo Road': ['zoo rd', 'zooroad', 'rg baruah road', 'r g baruah road'],
  Panbazar: ['pan bazar', 'panbazaar', 'pan bazaar'],
  'Paltan Bazaar': ['paltan bazar', 'paltanbazar', 'paltanbazaar'],
  Khanapara: ['khana para', 'khanapra'],
  Maligaon: ['maligoan', 'mali gaon'],
  'Lachit Nagar': ['lachitnagar'],
  Bhangagarh: ['bhangagar', 'bhanga garh'],
  Adabari: ['adabary', 'ada bari'],
  Basistha: ['bashistha', 'vasistha', 'vashistha', 'basistha chariali'],
  'Beltola Tiniali': ['beltola tinali', 'beltola tiniyali'],
  Bhetapara: ['bheta para'],
  Birubari: ['biru bari'],
  Chandrapur: ['chandra pur'],
  'Christian Basti': ['christianbasti', 'christan basti', 'christian basthi'],
  Dhirenpara: ['dhiren para'],
  Fatasil: ['fatasil ambari', 'phatasil'],
  Gandhibasti: ['gandhi basti'],
  Garchuk: ['gorchuk', 'garchuk chariali'],
  Geetanagar: ['geeta nagar', 'gitanagar', 'gita nagar'],
  Hengrabari: ['hengerabari', 'hengra bari'],
  Kahilipara: ['kahili para', 'kahelipara'],
  Lokhra: ['lakhra', 'lokhara'],
  'Maligaon Chariali': ['maligaon charali'],
  Narengi: ['narangi'],
  Noonmati: ['nunmati', 'noon mati'],
  Pandu: ['pandu port'],
  Rukminigaon: ['rukmini gaon', 'rukmini nagar', 'rukmininagar'],
  Silpukhuri: ['shilpukhuri', 'sil pukhuri', 'silphukhuri'],
  Survey: [],
  Ulubari: ['ulubary', 'ulu bari'],
  'Uzan Bazar': ['uzan bazaar', 'uzanbazar', 'uzanbazaar', 'ujan bazar'],
  'VIP Road': ['vip rd', 'viproad'],
};

// Places searched as one phrase, so the "Guwahati" inside a name isn't dropped.
const LANDMARKS: Record<string, readonly string[]> = {
  'gauhati university': [
    'guwahati university',
    'gauhati univ',
    'guwahati univ',
  ],
  'gauhati medical college': ['guwahati medical college', 'gmch'],
  'gs road': ['g s road', 'gs rd', 'g s rd'],
};

const TYPE_WORDS: Record<string, SearchPropertyType> = {
  room: 'room',
  rooms: 'room',
  flat: 'flat',
  flats: 'flat',
  apartment: 'flat',
  apartments: 'flat',
  pg: 'pg',
  pgs: 'pg',
  hostel: 'pg',
  hostels: 'pg',
};

const STOP_WORDS = new Set(
  (
    'a an and any around assam at available by close for from guwahati home homes in is ' +
    'looking me my near nearby need of on or property properties rent rental rented renting ' +
    'the to want with accommodation'
  ).split(' '),
);

// Owner-ticked amenities. "Furnished" relies on the tick alone: as text it would also
// match "unfurnished".
const AMENITY_WORDS: Record<string, { key: string; words: string[] }> = {
  furnished: { key: 'furnished', words: [] },
  wifi: { key: 'wifi', words: ['wifi', 'wi-fi'] },
  'wi-fi': { key: 'wifi', words: ['wifi', 'wi-fi'] },
  parking: { key: 'parking', words: ['parking'] },
  lift: { key: 'lift', words: ['lift'] },
  elevator: { key: 'lift', words: ['lift', 'elevator'] },
};

export type SearchTerms = {
  /** Property types named in the text ("pg near…"). */
  types: SearchPropertyType[];
  /** Known localities named in the text, by their usual name. */
  localities: string[];
  /** Everything else. Each entry must match; its words are alternatives. */
  words: { any: string[]; amenity?: string }[];
};

const MAX_WORDS = 8;
const HOLE = '|';

/** Lower case, single spaces, no punctuation. `%`, `_` and `\` are LIKE wildcards. */
export function normaliseText(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\bp\.\s?g\b\.?/g, 'pg')
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, ' ')
    .replace(/(^|\s)-+|-+(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const flat = (s: string) => normaliseText(s).replace(/-/g, ' ');
const compact = (s: string) => flat(s).replace(/ /g, '');

const SPELLINGS: [spelling: string, name: string][] = Object.entries(LOCALITIES)
  .flatMap(([name, other]) =>
    [name.toLowerCase(), ...other].map((s): [string, string] => [s, name]),
  )
  .sort((a, b) => b[0].length - a[0].length);
const NAME_BY_SPELLING = new Map(
  SPELLINGS.map(([s, name]) => [compact(s), name]),
);

/** The usual name of a locality, however it was spelled; null when it isn't a known one. */
export function knownLocality(text: string): string | null {
  return NAME_BY_SPELLING.get(compact(text)) ?? null;
}

/** Every spelling of a locality, so "Zoo Rd" and "Zoo Road" find the same homes. */
export function localitySpellings(text: string): string[] {
  const name = knownLocality(text);
  return name
    ? [name.toLowerCase(), ...LOCALITIES[name]]
    : [normaliseText(text)];
}

function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(
        prev[j] + 1,
        row[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = row;
  }
  return prev[b.length];
}

/** The locality a small typo was probably meant to be ("Beltolla"); null when unsure. */
export function nearestLocality(text: string): string | null {
  const t = compact(text);
  if (t.length < 6) return null;
  const allowed = t.length >= 9 ? 2 : 1;
  let best: { name: string; d: number } | null = null;
  for (const [spelling, name] of NAME_BY_SPELLING) {
    if (spelling[0] !== t[0] || Math.abs(spelling.length - t.length) > allowed)
      continue;
    const d = distance(t, spelling);
    if (d <= allowed && (!best || d < best.d)) best = { name, d };
  }
  return best?.name ?? null;
}

export function parseSearch(text: string): SearchTerms {
  const out: SearchTerms = { types: [], localities: [], words: [] };
  const addType = (t: SearchPropertyType) => {
    if (!out.types.includes(t)) out.types.push(t);
  };
  const addLocality = (name: string) => {
    if (!out.localities.includes(name)) out.localities.push(name);
  };
  let rest = ` ${normaliseText(text)} `;
  const take = (phrase: string, found: () => void) => {
    // Hyphens count as spaces here ("six-mile").
    const at = rest.replace(/-/g, ' ').indexOf(` ${phrase} `);
    if (at < 0) return;
    rest = `${rest.slice(0, at)} ${HOLE} ${rest.slice(at + phrase.length + 2)}`;
    found();
  };

  for (const [name, other] of Object.entries(LANDMARKS)) {
    for (const p of [name, ...other])
      take(p, () => out.words.push({ any: [name, ...other] }));
  }
  for (const [spelling, name] of SPELLINGS)
    take(spelling, () => addLocality(name));
  take('paying guest', () => addType('pg'));
  take('semi furnished', () =>
    out.words.push({ any: ['semi-furnished', 'semi furnished'] }),
  );
  take('un furnished', () => out.words.push({ any: ['unfurnished'] }));
  // "2 BHK" and "2bhk" are the same thing.
  rest = rest.replace(/ (\d) ?(bhk|rk)(?= )/g, (_, n: string, unit: string) => {
    out.words.push({ any: [`${n}${unit}`, `${n} ${unit}`] });
    return ` ${HOLE}`;
  });

  let run: string[] = [];
  const flush = () => {
    for (let i = 0; i < run.length;) {
      // Longest first: "beltolla tiniali" before "beltolla".
      let used = 0;
      for (let n = Math.min(3, run.length - i); n >= 1 && !used; n--) {
        const name = nearestLocality(run.slice(i, i + n).join(' '));
        if (name) {
          addLocality(name);
          used = n;
        }
      }
      if (!used) {
        const w = run[i];
        // "students" also finds "student".
        out.words.push({
          any: [w.length > 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w],
        });
        used = 1;
      }
      i += used;
    }
    run = [];
  };
  for (const w of rest.trim().split(' ')) {
    const type = Object.hasOwn(TYPE_WORDS, w) ? TYPE_WORDS[w] : undefined;
    const amenity = Object.hasOwn(AMENITY_WORDS, w)
      ? AMENITY_WORDS[w]
      : undefined;
    if (w && w !== HOLE && !type && !amenity && !STOP_WORDS.has(w)) {
      run.push(w);
      continue;
    }
    flush();
    if (type) addType(type);
    if (amenity) out.words.push({ any: amenity.words, amenity: amenity.key });
  }
  flush();
  out.words = out.words.slice(0, MAX_WORDS);
  return out;
}

/**
 * While someone is still typing: the property types already named, and what is left to
 * match against place names ("pg jal" → pg + "jal"). The last word is never dropped as
 * filler, because it may be the start of a name, unless the text is `finished`.
 */
export function splitTyped(
  text: string,
  finished = false,
): { types: SearchPropertyType[]; place: string } {
  const types: SearchPropertyType[] = [];
  const all = normaliseText(text).replace('paying guest', 'pg').split(' ');
  const place = all.filter((w, i) => {
    const type = Object.hasOwn(TYPE_WORDS, w) ? TYPE_WORDS[w] : undefined;
    if (type && !types.includes(type)) types.push(type);
    return !type && ((i === all.length - 1 && !finished) || !STOP_WORDS.has(w));
  });
  return { types, place: place.join(' ') };
}

/** How well a place name fits what was typed: 0 is exact, null is no match. */
export function placeRank(typed: string, name: string): number | null {
  const q = compact(typed);
  if (!q) return null;
  const known = knownLocality(name);
  const spellings = known ? [name, ...LOCALITIES[known]] : [name];
  if (spellings.some((s) => compact(s) === q)) return 0;
  if (compact(name).startsWith(q)) return 1;
  if (spellings.some((s) => compact(s).startsWith(q))) return 2;
  // Every typed word starts a word of the name ("univ cotton").
  const parts = flat(name).split(' ');
  if (
    flat(typed)
      .split(' ')
      .every((w) => parts.some((n) => n.startsWith(w)))
  )
    return 3;
  if (q.length >= 3 && compact(name).includes(q)) return 4;
  return known && nearestLocality(typed) === known ? 5 : null;
}
