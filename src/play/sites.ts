// N1-M7: the real places that jobs go to. Pure (no three.js, no DOM): shared by the data tool
// (tools/generate-world/build-jobs.ts), the game and the unit tests.
//
// A place is described by what kind of place it is and by the mapped street it stands on: "a restaurant, Jalan
// Padungan". The game's landmarks, public places already listed in the GPS, are called by their mapped names. N3-M1 (flag
// `jobpeople`): the word is the place's own mapped category, and a place to eat or a shop that OpenStreetMap maps is
// called by its mapped name (placeWords.ts), never by an invented one. Without the flag: the group's word, no name.

/** Groups of mapped place categories, in the order stored in jobs.json. */
export const GROUPS = ['food', 'stay', 'care', 'office', 'school', 'shop', 'worship', 'sight'] as const;
export type Group = (typeof GROUPS)[number];

/** What a place of each group is called in a job (never a name). */
export const GROUP_LABEL: Record<Group, string> = {
  food: 'a restaurant', stay: 'a hotel', care: 'a clinic or hospital', office: 'an office', school: 'a school', shop: 'a shop', worship: 'a place of worship', sight: 'a place to visit',
};

const BY_CAT: Record<string, Group> = {};
const put = (g: Group, cats: string) => { for (const c of cats.split(' ')) BY_CAT[c] = g; };
put('food', 'restaurant cafe coffee_shop fast_food casual_eatery food_court food_and_drink bakery eatery asian_restaurant chinese_restaurant malaysian_restaurant seafood_restaurant noodle_restaurant pizza_restaurant burger_restaurant chicken_restaurant indian_restaurant japanese_restaurant korean_restaurant thai_restaurant vegetarian_restaurant breakfast_and_brunch_restaurant dessert_shop ice_cream bubble_tea tea_room');
put('stay', 'hotel lodging guest_house hostel motel resort inn bed_and_breakfast');
put('care', 'hospital clinic doctors dentist medical_center health_and_medical pharmacy');
put('office', 'government_office office bank community_and_government post_office townhall police courthouse embassy professional_service corporate_office');
put('school', 'school place_of_learning college university preschool kindergarten education library');
put('shop', 'convenience supermarket shop mall shopping_mall shopping_center department_store marketplace fashion_and_apparel_store electronics_store food_and_beverage_store hardware_home_and_garden_store grocery_store clothing_store books');
put('worship', 'place_of_worship muslim_place_of_worship christian_place_of_worship buddhist_place_of_worship hindu_place_of_worship church mosque temple');
put('sight', 'park attraction historic_site museum garden viewpoint playground stadium sports_centre');

/** The group of a mapped category, or null for categories no job uses. */
export function groupOf(cat: string | undefined | null): Group | null {
  return cat ? BY_CAT[cat] ?? null : null;
}

/**
 * Which of the game's landmarks a job may name. A landmark is a public place with a mapped name, already listed in
 * the GPS and on the map; but some of them are businesses (a mall, a market, a food court), and a job never names a
 * business. By kind, plus the public monuments among the plain 'landmark' kind.
 */
const PUBLIC_KINDS: readonly string[] = ['civic', 'worship', 'museum', 'park', 'street', 'bridge'];
const PUBLIC_MONUMENTS: readonly string[] = ['waterfront', 'fort-margherita', 'square-tower', 'old-courthouse', 'cat-statue'];
export function isPublicLandmark(l: { id: string; kind: string }): boolean {
  return PUBLIC_KINDS.includes(l.kind) || PUBLIC_MONUMENTS.includes(l.id);
}

/**
 * E4b: the places of services.json that pickup cargo loads at and takes loads to (src/play/cargo.ts), as a job names
 * them: never a name, as for every place.
 */
export const CARGO_LABEL = {
  // (a hardware shop, a market or a freight yard: said short, to fit the phone's job card)
  cargo: 'a supplier', market: 'a market', flats: 'a block of flats', terrace: 'terrace houses',
  // (E6a: services.json's post offices and parcel depots, where courier rounds start: never a company's name)
  courier: 'a post office or depot',
} as const;
export type CargoGroup = keyof typeof CARGO_LABEL;
export const CARGO_GROUPS = Object.keys(CARGO_LABEL) as readonly CargoGroup[];

/**
 * E14: the places of src/play/freightSites.json (tools/generate-world/build-freight.ts) that lorry freight loads at and
 * takes loads to (src/play/freight.ts): the roads in from the ports beyond the map, industrial land, freight yards and
 * factories; warehouses, building sites, builders' merchants and markets. Never a name: a port road is said by the place
 * it comes in from (`Site.name`, a port or an industrial area, not a business).
 */
export const FREIGHT_LABEL = {
  port: 'the road in from', estate: 'industrial land', yard: 'a freight yard', factory: 'a factory',
  warehouse: 'a warehouse', site: 'a building site', merchant: "a builders' merchant", market: 'a market',
} as const;
export type FreightGroup = keyof typeof FREIGHT_LABEL;
export const FREIGHT_GROUPS = Object.keys(FREIGHT_LABEL) as readonly FreightGroup[];

/** E12b: OSM greengrocers and Overture farmers' markets (src/play/fruitSellers.json), where durian loads come from. */
export const FRUIT_LABEL = 'a fruit seller';

/** One place a job can start or end at. `name` only for the game's landmarks; `street` when a mapped street is known. */
export interface Site { x: number; z: number; group: Group | 'landmark' | CargoGroup | FreightGroup | 'fruit'; name?: string; street?: string }

/** jobs.json: every usable place as [x, z, group index] triples in whole metres. */
export interface JobsFile { v: 1; groups: readonly string[]; sites: number[] }

export function sitesOf(file: JobsFile): Site[] {
  const out: Site[] = [];
  for (let i = 0; i + 2 < file.sites.length; i += 3) {
    const g = file.groups[file.sites[i + 2]] as Group | undefined;
    if (g && (GROUPS as readonly string[]).includes(g)) out.push({ x: file.sites[i], z: file.sites[i + 1], group: g });
  }
  return out;
}

/** N3-M1: the words of a mapped place (placeWords.ts), set by the game with `jobpeople` on. */
let wordsOf: ((s: Site) => { word: string; name?: string } | null) | null = null;
export function setPlaceWords(of: typeof wordsOf): void { wordsOf = of; }

/**
 * "a restaurant, Jalan Padungan" / "Kuching Waterfront": how a job names a place. `named` false: by its category only
 * (a regular's contract: the game does not say of a real business that it made or ended one).
 */
export function describeSite(s: Site, named = true): string {
  if (s.group === 'landmark') return s.name ?? 'a landmark';
  // (E14: "the road in from Pending, Jalan Pending")
  if (s.group === 'port') return `the road in from ${s.name ?? 'the port'}${s.street ? `, ${s.street}` : ''}`;
  const own = wordsOf?.(s), said = (named && own?.name) || own?.word;
  const label = said ? said : s.group === 'fruit' ? FRUIT_LABEL : s.group in CARGO_LABEL ? CARGO_LABEL[s.group as CargoGroup] : s.group in FREIGHT_LABEL ? FREIGHT_LABEL[s.group as FreightGroup] : GROUP_LABEL[s.group as Group];
  return s.street ? `${label}, ${s.street}` : label;
}
