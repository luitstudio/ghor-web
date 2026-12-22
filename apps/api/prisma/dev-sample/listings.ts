// Fictional sample listings for LOCAL design review only (see seed.ts). Every value here is
// invented: no real owner, address, phone number or property. Locations are locality-level
// centres (the API adds its usual ~150 m map offset per listing); nothing points at a real
// private address. Sizes, furnishing and house details live in title/description (there are
// no size or furnishing columns). PGs (2026-12-23) use the real `pg` type and PG fields; a
// PG field left out means the fictional owner didn't state it, and nothing is shown for it.

export type Amenity = 'wifi' | 'parking' | 'attached_bath' | 'furnished' | 'water_24x7' | 'lift';

export interface SampleOwner {
  n: number;
  fullName: string;
}

export interface SampleListing {
  n: number;
  owner: number;
  locality: string;
  propertyType: 'room' | 'flat' | 'pg';
  title: string;
  rent: number;
  deposit: number;
  availableFrom: string;
  amenities: Amenity[];
  details: string;
  /** PG only — each optional, exactly as a real owner may leave them blank. */
  pg?: { sharing?: 'single' | 'double' | 'triple'; food?: boolean; bathroom?: 'attached' | 'shared'; beds?: number };
}

export const LOCALITY_CENTRES: Record<string, [number, number]> = {
  Beltola: [26.127, 91.793],
  'Six Mile': [26.133, 91.813],
  Ganeshguri: [26.15, 91.786],
  'Zoo Road': [26.165, 91.78],
  Chandmari: [26.183, 91.767],
  Maligaon: [26.158, 91.69],
  Jalukbari: [26.153, 91.663],
  Hatigaon: [26.131, 91.777],
};

// Identifiable on every surface that shows an owner name.
export const SAMPLE_OWNERS: SampleOwner[] = [
  { n: 1, fullName: 'Rupjyoti Das (Sample)' },
  { n: 2, fullName: 'Mitali Baruah (Sample)' },
  { n: 3, fullName: 'Pranjal Kalita (Sample)' },
  { n: 4, fullName: 'Nilakshi Saikia (Sample)' },
  { n: 5, fullName: 'Bikash Deka (Sample)' },
  { n: 6, fullName: 'Jahnabi Gogoi (Sample)' },
];

export const SAMPLE_NOTICE =
  'SAMPLE LISTING — a fictional property created for GHOR design review. The photos are illustrative stock images, not this property.';

export const SAMPLE_LISTINGS: SampleListing[] = [
  // ---------------------------------------------------------------- Beltola
  { n: 1, owner: 1, locality: 'Beltola', propertyType: 'flat', title: 'Furnished 2BHK in Beltola', rent: 15500, deposit: 31000, availableFrom: '2027-01-05',
    amenities: ['wifi', 'parking', 'attached_bath', 'furnished', 'water_24x7'],
    details: '2BHK · approx. 950 sq ft · fully furnished. Two bedrooms with wardrobes, a modular kitchen with chimney and a living room with a sofa set. Third floor, covered two-wheeler parking. Suits a small family or two working professionals.' },
  { n: 2, owner: 1, locality: 'Beltola', propertyType: 'room', title: 'Single room for a working professional', rent: 4500, deposit: 4500, availableFrom: '2027-01-01',
    amenities: ['water_24x7'],
    details: 'Single room · approx. 120 sq ft · unfurnished. Bathroom shared with one other tenant, 24×7 water, quiet lane off the main road. Bring your own bed and cupboard.' },
  { n: 3, owner: 1, locality: 'Beltola', propertyType: 'flat', title: 'Independent Assam-type house, 2 bedrooms', rent: 13000, deposit: 26000, availableFrom: '2027-02-01',
    amenities: ['parking', 'water_24x7'],
    details: 'Independent house · 2 bedrooms · approx. 800 sq ft · unfurnished. Traditional Assam-type home with its own gate and a small front yard, kitchen with a gas pipeline point and space for one car. The owner lives nearby, not on the premises.' },
  // ---------------------------------------------------------------- Six Mile
  { n: 4, owner: 1, locality: 'Six Mile', propertyType: 'flat', title: 'Semi-furnished 1BHK in Six Mile', rent: 9000, deposit: 18000, availableFrom: '2027-01-10',
    amenities: ['attached_bath', 'water_24x7', 'parking'],
    details: '1BHK · approx. 550 sq ft · semi-furnished (bed, wardrobe, fans and lights). Separate dining space and a balcony facing the inner courtyard. Second floor, no lift.' },
  { n: 5, owner: 2, locality: 'Six Mile', propertyType: 'pg', pg: { sharing: 'double', food: true, beds: 1 }, title: 'PG for working women, twin sharing with meals', rent: 7000, deposit: 7000, availableFrom: '2027-01-01',
    amenities: ['wifi', 'furnished', 'water_24x7'],
    details: 'PG · twin sharing · furnished. Rent is per person and includes breakfast and dinner, Wi-Fi and weekly housekeeping. A study table for each resident; the gate closes at 10 pm.' },
  { n: 6, owner: 2, locality: 'Six Mile', propertyType: 'flat', title: '2BHK with lift and car parking', rent: 14000, deposit: 28000, availableFrom: '2027-01-20',
    amenities: ['lift', 'parking', 'water_24x7', 'attached_bath'],
    details: '2BHK · approx. 1,050 sq ft · semi-furnished. Modular kitchen, two attached bathrooms, power backup for the lift and common areas, and a reserved car parking space in the basement.' },
  // ---------------------------------------------------------------- Ganeshguri
  { n: 7, owner: 2, locality: 'Ganeshguri', propertyType: 'room', title: 'Furnished room with attached bathroom', rent: 6500, deposit: 6500, availableFrom: '2027-01-03',
    amenities: ['attached_bath', 'furnished', 'wifi', 'water_24x7'],
    details: 'Single room · approx. 160 sq ft · furnished with a double bed, wardrobe and study table. Attached bathroom with a geyser. Shared kitchen access; electricity billed by sub-meter.' },
  { n: 8, owner: 2, locality: 'Ganeshguri', propertyType: 'flat', title: 'Family 2BHK, semi-furnished', rent: 16000, deposit: 32000, availableFrom: '2027-02-01',
    amenities: ['parking', 'lift', 'water_24x7', 'attached_bath'],
    details: '2BHK · approx. 1,100 sq ft · semi-furnished. Spacious living room, modular kitchen, one attached and one common bathroom. A short walk to buses on GS Road.' },
  { n: 9, owner: 3, locality: 'Ganeshguri', propertyType: 'flat', title: '1BHK for a couple or a single professional', rent: 10500, deposit: 21000, availableFrom: '2027-01-15',
    amenities: ['wifi', 'attached_bath', 'water_24x7', 'lift'],
    details: '1BHK · approx. 600 sq ft · semi-furnished. Bright living room, separate kitchen, and a bedroom with an attached bathroom. Fourth floor with lift.' },
  // ---------------------------------------------------------------- Zoo Road
  { n: 10, owner: 3, locality: 'Zoo Road', propertyType: 'flat', title: 'Spacious 3BHK, unfurnished', rent: 24000, deposit: 48000, availableFrom: '2027-02-10',
    amenities: ['lift', 'parking', 'water_24x7', 'attached_bath'],
    details: '3BHK · approx. 1,450 sq ft · unfurnished (fans, lights and kitchen cabinets fitted). Three bedrooms, two bathrooms, a utility room and two balconies. Covered car parking.' },
  { n: 11, owner: 3, locality: 'Zoo Road', propertyType: 'flat', title: 'Fully furnished 2BHK', rent: 19000, deposit: 38000, availableFrom: '2027-01-08',
    amenities: ['wifi', 'parking', 'attached_bath', 'furnished', 'water_24x7', 'lift'],
    details: '2BHK · approx. 1,000 sq ft · fully furnished, including sofa, dining table, beds, fridge and washing machine. Suits a family relocating to Guwahati.' },
  { n: 12, owner: 3, locality: 'Zoo Road', propertyType: 'room', title: 'Studio room (1RK) with kitchenette', rent: 8500, deposit: 17000, availableFrom: '2027-01-01',
    amenities: ['furnished', 'attached_bath', 'water_24x7', 'wifi'],
    details: '1RK · approx. 300 sq ft · furnished. One large room with a kitchenette counter and an attached bathroom. Suitable for one person.' },
  // ---------------------------------------------------------------- Chandmari
  { n: 13, owner: 4, locality: 'Chandmari', propertyType: 'flat', title: '2BHK with balcony in Chandmari', rent: 15000, deposit: 30000, availableFrom: '2027-01-25',
    amenities: ['parking', 'water_24x7', 'attached_bath'],
    details: '2BHK · approx. 980 sq ft · semi-furnished. Living-dining hall, two bedrooms, a balcony and covered two-wheeler parking. Close to schools and the local market.' },
  { n: 14, owner: 4, locality: 'Chandmari', propertyType: 'room', title: 'Single room for students', rent: 4000, deposit: 4000, availableFrom: '2027-01-01',
    amenities: ['wifi', 'water_24x7'],
    details: 'Single room · approx. 110 sq ft · basic furniture (bed and study table). Shared bathroom on the same floor. Suits a student; quiet hours after 9 pm.' },
  { n: 15, owner: 4, locality: 'Chandmari', propertyType: 'flat', title: 'Furnished 1BHK in Chandmari', rent: 11000, deposit: 22000, availableFrom: '2027-01-12',
    amenities: ['furnished', 'attached_bath', 'wifi', 'water_24x7'],
    details: '1BHK · approx. 580 sq ft · furnished with bed, wardrobe, sofa and fridge. Modular kitchen; first floor.' },
  // ---------------------------------------------------------------- Maligaon
  { n: 16, owner: 4, locality: 'Maligaon', propertyType: 'flat', title: 'Ground-floor 2BHK in Maligaon', rent: 12500, deposit: 25000, availableFrom: '2027-02-01',
    amenities: ['parking', 'water_24x7'],
    details: '2BHK · approx. 900 sq ft · unfurnished. Ground-floor flat with a small sit-out, two bedrooms and a common bathroom. Easy bus connections towards Jalukbari and Paltan Bazaar.' },
  { n: 17, owner: 5, locality: 'Maligaon', propertyType: 'pg', pg: { sharing: 'triple', food: true, bathroom: 'shared', beds: 2 }, title: "Boys' PG, triple sharing with meals", rent: 6000, deposit: 6000, availableFrom: '2027-01-01',
    amenities: ['wifi', 'furnished', 'water_24x7'],
    details: 'PG · triple sharing · furnished with beds, a desk and lockers. Rent is per person and includes two meals a day, Wi-Fi and weekly laundry.' },
  { n: 18, owner: 5, locality: 'Maligaon', propertyType: 'flat', title: 'Independent house with garden, 2 bedrooms', rent: 14500, deposit: 29000, availableFrom: '2027-01-18',
    amenities: ['parking', 'water_24x7', 'attached_bath'],
    details: 'Independent house · 2 bedrooms · approx. 850 sq ft · semi-furnished. Assam-type house with a flowering garden, separate entrance and parking for one car. The owner lives in a separate house on the same plot.' },
  // ---------------------------------------------------------------- Jalukbari
  { n: 19, owner: 5, locality: 'Jalukbari', propertyType: 'room', title: 'Room near the university for students', rent: 3800, deposit: 3800, availableFrom: '2027-01-01',
    amenities: ['wifi', 'water_24x7'],
    details: 'Single room · approx. 120 sq ft · furnished with bed, mattress and study table. Bathroom shared between two rooms. A short walk to the Jalukbari bus stop.' },
  { n: 20, owner: 5, locality: 'Jalukbari', propertyType: 'pg', pg: { sharing: 'double', food: true }, title: 'Student PG, twin sharing', rent: 5500, deposit: 5500, availableFrom: '2027-01-06',
    amenities: ['wifi', 'furnished', 'water_24x7'],
    details: 'PG · twin sharing · furnished. Rent is per person and includes breakfast and dinner. Common study room and a terrace with seating.' },
  { n: 21, owner: 6, locality: 'Jalukbari', propertyType: 'flat', title: 'Compact 1BHK with terrace access', rent: 8000, deposit: 16000, availableFrom: '2027-01-22',
    amenities: ['water_24x7', 'attached_bath'],
    details: '1BHK · approx. 480 sq ft · semi-furnished. Bedroom with an attached bathroom, small kitchen and a balcony. Top floor with terrace access.' },
  // ---------------------------------------------------------------- Hatigaon
  { n: 22, owner: 6, locality: 'Hatigaon', propertyType: 'flat', title: '2BHK in a gated society', rent: 13500, deposit: 27000, availableFrom: '2027-02-05',
    amenities: ['lift', 'parking', 'water_24x7'],
    details: '2BHK · approx. 1,000 sq ft · semi-furnished. Gated society with security, lift and power backup. Two balconies and a children’s play area in the compound.' },
  { n: 23, owner: 6, locality: 'Hatigaon', propertyType: 'flat', title: 'Independent house, 3 bedrooms', rent: 22000, deposit: 44000, availableFrom: '2027-02-15',
    amenities: ['parking', 'water_24x7', 'attached_bath'],
    details: 'Independent house · 3 bedrooms · approx. 1,300 sq ft · unfurnished. Assam-type house with a fenced compound, front garden and parking for two cars. Suits a family.' },
  { n: 24, owner: 6, locality: 'Hatigaon', propertyType: 'room', title: 'Furnished single room with balcony', rent: 5500, deposit: 5500, availableFrom: '2027-01-04',
    amenities: ['furnished', 'wifi', 'water_24x7'],
    details: 'Single room · approx. 140 sq ft · furnished with bed, wardrobe and table. Balcony and bathroom shared with one other tenant. Kitchen access on request.' },
  // ---------------------------------------------------------------- PG (2026-12-23)
  { n: 25, owner: 3, locality: 'Ganeshguri', propertyType: 'pg', pg: { sharing: 'double', food: true, bathroom: 'attached', beds: 1 }, title: "Girls' PG near Ganeshguri, twin sharing", rent: 6500, deposit: 6500, availableFrom: '2027-01-05',
    amenities: ['wifi', 'furnished', 'water_24x7', 'attached_bath'],
    details: 'PG · twin sharing · furnished with beds, wardrobes and a study table each. Rent is per person and includes breakfast and dinner from the in-house kitchen. Attached bathroom, a resident warden and a 9:30 pm gate time.' },
  { n: 26, owner: 4, locality: 'Zoo Road', propertyType: 'pg', pg: { sharing: 'double', food: false, bathroom: 'attached', beds: 2 }, title: 'PG for working professionals, double sharing', rent: 7500, deposit: 7500, availableFrom: '2027-01-12',
    amenities: ['wifi', 'furnished', 'water_24x7', 'attached_bath', 'parking'],
    details: 'PG · double sharing · furnished. Rent is per person; meals are not included, but residents share a fitted kitchen and a dining table. Two-wheeler parking and weekly housekeeping.' },
  { n: 27, owner: 5, locality: 'Jalukbari', propertyType: 'pg', pg: { sharing: 'triple', food: true, bathroom: 'shared', beds: 3 }, title: "Boys' PG for students, triple sharing", rent: 4500, deposit: 4500, availableFrom: '2027-01-02',
    amenities: ['wifi', 'water_24x7'],
    details: 'PG · triple sharing with bunk beds and lockers. Rent is per person and includes three meals a day. Bathrooms are shared on each floor. A short walk to the university gate.' },
  { n: 28, owner: 6, locality: 'Hatigaon', propertyType: 'pg', pg: { sharing: 'single', food: true, bathroom: 'attached', beds: 1 }, title: 'Single-occupancy PG room with meals', rent: 9000, deposit: 9000, availableFrom: '2027-01-20',
    amenities: ['wifi', 'furnished', 'water_24x7', 'attached_bath'],
    details: 'PG · single occupancy · furnished with a bed, desk and wardrobe. Rent includes breakfast and dinner, Wi-Fi and electricity. Common dining room on the ground floor.' },
  { n: 29, owner: 1, locality: 'Beltola', propertyType: 'pg', pg: { sharing: 'double', food: true }, title: "Women's PG in Beltola, double sharing", rent: 6000, deposit: 6000, availableFrom: '2027-01-08',
    amenities: ['wifi', 'furnished', 'water_24x7'],
    details: 'PG · double sharing · furnished. Rent is per person and includes breakfast and dinner. Quiet lane close to Beltola Tiniali; family-run.' },
  { n: 30, owner: 4, locality: 'Chandmari', propertyType: 'pg', pg: { sharing: 'triple', food: false, bathroom: 'shared', beds: 2 }, title: 'Budget PG near Chandmari, triple sharing', rent: 4200, deposit: 4200, availableFrom: '2027-01-01',
    amenities: ['water_24x7'],
    details: 'PG · triple sharing · beds and shelves provided. Rent is per person; no meals, with a shared kitchen. Bathrooms shared between two rooms. Close to the Chandmari colleges.' },
];
