import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  knownLocality,
  localitySpellings,
  nearestLocality,
  parseSearch,
  placeRank,
  splitTyped,
} from './search-terms';

const words = (q: string) => parseSearch(q).words.map((w) => w.any[0]);

describe('parseSearch', () => {
  it('ignores case, extra spaces and punctuation', () => {
    expect(parseSearch('  BELTOLA ,  ')).toEqual({
      types: [],
      localities: ['Beltola'],
      words: [],
    });
  });

  it.each([
    ['zoo rd', 'Zoo Road'],
    ['6 mile', 'Six Mile'],
    ['Six-Mile', 'Six Mile'],
    ['sixmile', 'Six Mile'],
    ['paltan bazar', 'Paltan Bazaar'],
    ['beltolla', 'Beltola'],
    ['ganeshgudi', 'Ganeshguri'],
  ])('understands "%s" as %s', (typed, name) => {
    expect(parseSearch(typed)).toMatchObject({ localities: [name], words: [] });
  });

  it('prefers the longer locality name', () => {
    expect(parseSearch('beltola tiniali').localities).toEqual([
      'Beltola Tiniali',
    ]);
  });

  it('separates the property type from the place', () => {
    expect(parseSearch('PG near Jalukbari')).toEqual({
      types: ['pg'],
      localities: ['Jalukbari'],
      words: [],
    });
    expect(parseSearch('paying guest').types).toEqual(['pg']);
    expect(parseSearch('P.G. for rent').types).toEqual(['pg']);
    expect(parseSearch('apartments').types).toEqual(['flat']);
  });

  it('keeps an institution whose name contains the city', () => {
    expect(words('guwahati university')).toEqual(['gauhati university']);
    expect(words('Cotton University')).toEqual(['cotton', 'university']);
  });

  it('treats 2BHK and 2 BHK alike', () => {
    expect(parseSearch('2 bhk').words).toEqual(parseSearch('2BHK').words);
  });

  it('never matches "unfurnished" for "furnished"', () => {
    expect(parseSearch('furnished flat')).toEqual({
      types: ['flat'],
      localities: [],
      words: [{ any: [], amenity: 'furnished' }],
    });
    expect(words('unfurnished')).toEqual(['unfurnished']);
    expect(words('semi furnished')).toEqual(['semi-furnished']);
  });

  it('drops LIKE wildcards and words that carry no meaning', () => {
    expect(parseSearch('%_ \\')).toEqual({
      types: [],
      localities: [],
      words: [],
    });
    expect(words('homes for students in Guwahati')).toEqual(['student']);
  });

  it('is safe with object property names and long input', () => {
    expect(words('constructor')).toEqual(['constructor']);
    expect(words('b c d e f g h i j k l')).toHaveLength(8);
  });
});

describe('locality spellings', () => {
  it('maps every spelling to one name', () => {
    expect(knownLocality('ZOO  RD')).toBe('Zoo Road');
    expect(knownLocality('Somewhere')).toBeNull();
    expect(localitySpellings('Zoo Rd')).toContain('zoo road');
    expect(localitySpellings('Somewhere New')).toEqual(['somewhere new']);
  });

  it('does not guess from short or distant words', () => {
    expect(nearestLocality('panda')).toBeNull();
    expect(nearestLocality('furnished')).toBeNull();
    expect(nearestLocality('station')).toBeNull();
  });
});

describe('suggestions while typing', () => {
  it('sets property types aside', () => {
    expect(splitTyped('PG in jal')).toEqual({ types: ['pg'], place: 'jal' });
    expect(splitTyped('a')).toEqual({ types: [], place: 'a' });
  });

  it('ranks exact names above prefixes, other spellings and typos', () => {
    const rank = (q: string, name: string) => placeRank(q, name);
    expect(rank('beltola', 'Beltola')).toBe(0);
    expect(rank('6 mile', 'Six Mile')).toBe(0);
    expect(rank('beltola', 'Beltola Tiniali')).toBe(1);
    expect(rank('road', 'Zoo Road')).toBe(3);
    expect(rank('beltolla', 'Beltola')).toBe(5);
    expect(rank('xyz', 'Beltola')).toBeNull();
    expect(rank('univ cotton', 'Cotton University')).toBe(3);
  });
});

it('matches the copy the web app uses', () => {
  const web = join(
    __dirname,
    '../../../web/features/listings/searchTerms.ts',
  );
  if (!existsSync(web)) return;
  const read = (p: string) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
  expect(read(web)).toBe(read(join(__dirname, 'search-terms.ts')));
});
