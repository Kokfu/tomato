// Feature-flag registry. Pure (no three.js, no DOM), safe under node and in a worker.
//
// Reads `location.search` once and returns a frozen object. See docs/FLAGS.md for the precedence rules.
//   N1-M1: the merged features (v9, ux1, c1, char) are ON by default in a browser (a `location` exists).
//   N1-M5: `m5` (hero places: waterfront kit, the rest of Carpenter Street) is on by default in the same way.
//   N1-M6: `life` (ambient traffic and walkers citywide) likewise.
//   N1-M7: `m7` (the play loop: vehicles to take, jobs, money, the phone, collisions with the traffic) likewise.
//   Icons Q1-Q3: `icons` (bronze crocodiles, the real banana fritter cart, the Great Cat's blue eyes and festival outfits) likewise.
//   N3-M3: `nightlight` (lamp, shop and headlight light on walls and people, rain stopped by roofs, wet-road glints) likewise.
//   E0 (PLAN_ECONOMY.md): `econ` (the economy: save version 2, the Wallet, the app-grid phone) likewise, with one flag
//   per later economy system; `?econ=0` turns all of them off together (night 2's game, saving as N1-M7 did).
//   R1 (docs/realism/r1/NOTES.md): `heights` (measured building heights from Google Open Buildings) likewise.
//   R2 (docs/realism/r2/NOTES.md): `canopy` (trees from the Meta / WRI canopy height map) likewise.
//   MAP-REALISM-03 (MAP_REALISM_PROGRESS.md): `realmap` (Sentinel-2 land cover, district roof palettes, frontage) likewise.
//   Street fix (docs/realism/street-fix/PROGRESS.md): `streetfix` (hand-built places redrawn from the street photographs) likewise.
//   Street fix 5: `shoprows` (generic shophouse blocks lot by lot, city-wide) and `bwkerb` (painted kerbs on main roads) likewise.
//   Street fix round 2: `trees` (the tree shapes, colours and bark of src/world/trees.ts, royal palm rows, leaves in the wind) likewise.
//   Leaf cards (docs/realism/street-fix/leaves/NOTES.md): `leaves` (alpha-tested leaf cards on the near crowns, src/world/leaves.ts) likewise.
//   - ?v9=0 / ?ux1=0 / ?c1=0 / ?char=0 / ?m5=0 / ?life=0 / ?m7=0 / ?econ=0 / ?icons=0 / ?places=0 / ?nightlight=0 / ?heights=0 / ?canopy=0 / ?realmap=0 -> that feature off (the previous accepted build); any other value (or none) = on
//   - no `location` (node unit tests, tools) -> everything off, so the tables stay at their V8.6 values
//   - ?lab=1 is kept as a harmless alias (it no longer changes anything)
// `?char=<id>` is still a developer link for one character (see CharacterProfile.ts).

export interface Flags {
  readonly v9: boolean;
  readonly ux1: boolean;
  readonly c1: boolean;
  readonly char: boolean;
  readonly m5: boolean;
  readonly life: boolean;
  readonly m7: boolean;
  readonly roads: boolean;
  readonly signals: boolean;
  readonly inferredSignals: boolean;
  readonly icons: boolean;
  readonly places: boolean;
  readonly nightlight: boolean;
  readonly malls: boolean;
  readonly saradise: boolean;
  readonly airport: boolean;
  readonly airportfix: boolean;
  readonly carfix: boolean;
  /** Street fix round 4: The Spring's main entrance (tour view 10) with framed glazing, the lit hall, a jointed soffit and a paved forecourt. */
  readonly springfix: boolean;
  /** Street fix round 4: Saradise's loop roads painted (edge lines, arrows, humps, zebras) and its ground floor dressed (boards, shaded way, lit glass). */
  readonly sarafix: boolean;
  readonly heights: boolean;
  readonly canopy: boolean;
  readonly realmap: boolean;
  readonly streetfix: boolean;
  readonly shoprows: boolean;
  readonly bwkerb: boolean;
  readonly signs: boolean;
  /** Street fix round 4: the signboards' second pass: real trade words, boards of several heights, blade signs, light boxes at night (needs `signs`). */
  readonly signs2: boolean;
  readonly verges: boolean;
  readonly medians: boolean;
  readonly aprons: boolean;
  readonly kampung: boolean;
  readonly groundfix: boolean;
  readonly railings: boolean;
  readonly trees: boolean;
  readonly leaves: boolean;
  /** Street fix round 4, trees: sixteen rain tree shapes instead of one (src/world/rainShapes.ts). */
  readonly rainvary: boolean;
  /** Street fix round 4, trees: the old town's rain trees and promenade palms from the city's tree kit (src/world/district/cityTrees.ts). */
  readonly citytrees: boolean;
  /** Street fix round 4, trees: palm fronds with cut-out leaflets instead of solid strips (src/world/leaves.ts, trees.ts). */
  readonly palmfronds: boolean;
  /** N3-M4: walkers make way for the player's vehicle, run from a speeding one and look round at its horn (src/life/dodge.ts). */
  readonly dodge: boolean;
  /** N3-M4: kerbs and drains felt through the wheels of the driven vehicle (src/vehicle/kerbs.ts). */
  readonly kerbbump: boolean;
  /** N3-M4: the cameras behind the player keep out of columns, upper floors and the character's head (src/player/cameraSolids.ts). */
  readonly campull: boolean;
  /** N3-M1: people walk the arcades of the hand-built streets end to end and both sides of India Street (src/life/lanes.ts). */
  readonly people: boolean;
  /** N3-M1: by a main road the traffic keeps nearer to the player, so more of it is in view (src/life/traffic.ts `busy`). */
  readonly busyroads: boolean;
  /** N3-M1: a person at every job pick-up and drop-off, and places called by their mapped category or shop name. */
  readonly jobpeople: boolean;
  /** N3-M1: the parked cars of the hand-built streets can be taken like any other parked vehicle (src/world/streetCars.ts). */
  readonly takecars: boolean;
  readonly econ: boolean;
  // the later economy systems (PLAN_ECONOMY.md E1-E9); each is off whenever `econ` is off
  readonly services: boolean;
  readonly hire: boolean;
  readonly fuel: boolean;
  readonly workshops: boolean;
  readonly paint: boolean;
  readonly ride: boolean;
  /** E3b: the passenger rating shapes offers; skill levels per job kind; streaks. */
  readonly rating: boolean;
  /** E3c: e-hail hot spots: bus stops in a downpour, the malls at closing time (bursts of ride requests). */
  readonly hotspots: boolean;
  readonly express: boolean;
  readonly cargo: boolean;
  readonly dealer: boolean;
  readonly home: boolean;
  /** E11a: work at the airport: the Arrival Hall taxi queue, the arrivals board, deadline transfers (S3c's `airport` is the terminal's look). */
  readonly airportJobs: boolean;
  /** E11b: work at Kuching Sentral: bus passengers to taman homes on the meter (x1.2 at dawn), the airport shuttle, bus parcels. */
  readonly sentral: boolean;
  /** E6a: courier rounds: 3-5 parcels from a post office or depot (or the bus parcel counter), dropped in any order, paid a drop and a round bonus. */
  readonly courier: boolean;
  readonly photo: boolean;
  readonly tour: boolean;
  readonly trials: boolean;
  /** E12a: the city's calendar: event surges at an event's place, its closed streets out of routes and traffic, Food Fair deliveries, crowd rides home. */
  readonly events: boolean;
  /** E12b: durian season runs: one more cargo offer, a durian load from a fruit seller or market to a home or restaurant (never a hotel). */
  readonly durian: boolean;
  readonly fines: boolean;
  /** E9: the tambang river ferry: a boat moored at each mapped jetty, carried across the river for RM 1.50 a passenger. */
  readonly ferry: boolean;
  readonly clothes: boolean;
  /** E13: regulars: a place delivered to three times offers a contract, a delivery each game day for five days at x1.1, a retainer at the end. */
  readonly regulars: boolean;
  /** E8b: renting out an owned vehicle at a mapped car rental office: it earns each game day and comes back worn. */
  readonly rental: boolean;
  /** E14: lorry freight: the lorry sold at car dealers, and hauls from the port roads, yards and factories in it. */
  readonly freight: boolean;
  readonly lab: boolean;
}

/** The economy systems that `?econ=0` turns off together. */
export const ECON_SYSTEMS = ['services', 'hire', 'fuel', 'workshops', 'paint', 'ride', 'rating', 'hotspots', 'express', 'cargo', 'dealer', 'home', 'airportJobs', 'sentral', 'courier', 'photo', 'tour', 'trials', 'events', 'durian', 'fines', 'ferry', 'clothes', 'regulars', 'rental', 'freight'] as const;

/** Flags that ?lab=1 switches on. Add a name here only when the owner approves it for the preview. */
export const LAB_FLAGS = ['v9', 'ux1', 'c1', 'char', 'm5', 'life', 'm7', 'roads', 'signals', 'inferredSignals', 'icons', 'places', 'nightlight', 'malls', 'saradise', 'airport', 'airportfix', 'carfix', 'springfix', 'sarafix', 'heights', 'canopy', 'realmap', 'streetfix', 'shoprows', 'bwkerb', 'signs', 'signs2', 'verges', 'medians', 'aprons', 'kampung', 'groundfix', 'railings', 'trees', 'leaves', 'rainvary', 'palmfronds', 'citytrees', 'dodge', 'kerbbump', 'campull', 'people', 'busyroads', 'jobpeople', 'takecars', 'econ', ...ECON_SYSTEMS] as const;

/** Pure: parse a query string such as "?v9=0". `defaultOn` is what a flag without a parameter means. */
export function parseFlags(search: string, defaultOn = true): Flags {
  const q = new URLSearchParams(search);
  const resolve = (name: (typeof LAB_FLAGS)[number]): boolean => (q.has(name) ? q.get(name) !== '0' : defaultOn);
  const econ = resolve('econ');
  const systems = Object.fromEntries(ECON_SYSTEMS.map((n) => [n, econ && resolve(n)])) as Record<(typeof ECON_SYSTEMS)[number], boolean>;
  return Object.freeze({
    v9: resolve('v9'),
    ux1: resolve('ux1'),
    c1: resolve('c1'),
    char: resolve('char'),
    m5: resolve('m5'),
    life: resolve('life'),
    m7: resolve('m7'),
    roads: resolve('roads'),
    signals: resolve('signals'),
    inferredSignals: resolve('inferredSignals'),
    icons: resolve('icons'),
    places: resolve('places'), // N3-M2 the weakest places (Satok, The Spring, City Mosque forecourt, chunk-border types, shopfront lines)
    nightlight: resolve('nightlight'),
    malls: resolve('malls'), // S3a: The Spring all round (car parks, entrances, height) and Vivacity Megamall
    saradise: resolve('saradise'), // S3b: Saradise's four shop-office blocks, their car parks and the mapped shops' boards
    airport: resolve('airport'), // S3c: Kuching International Airport (airfield paint and markings, terminal, tower, fence, aircraft, car park)
    airportfix: resolve('airportfix'), // West terminal kerb, accepted after the second independent review.
    // street fix round 4: the shared parked car's second revision (district/parkedCar.ts; preferred blind 18 : 2 : 12).
    // ?carfix=0 is the old car. (The first revision, improve-4's, was not preferred, 7 : 8 : 13, and is gone.)
    carfix: resolve('carfix'),
    springfix: resolve('springfix'), // street fix round 4: The Spring's main entrance (district/springFront.ts; needs places)
    sarafix: resolve('sarafix'), // street fix round 4: Saradise's road paint and ground floor (district/saradiseFix.ts; needs saradise)
    heights: resolve('heights'), // R1: building heights measured by Google Open Buildings 2.5D Temporal (2023) instead of the guess
    realmap: resolve('realmap'), // MAP-REALISM-03: measured land cover, district roof palettes, frontage (MAP_REALISM_PROGRESS.md)
    streetfix: resolve('streetfix'), // street fix: Main Bazaar's lot table and the places after it, from docs/research/street-photos
    shoprows: resolve('shoprows'), // street fix 5: every generic shophouse block's street walls lot by lot (arch/frontageRow.ts), city-wide
    bwkerb: resolve('bwkerb'), // street fix 5: black-and-white painted kerbs along trunk, primary and secondary roads
    signs: resolve('signs'), // street fix round 3: signboard bands on the generic shop rows (arch/ShopSigns.ts; needs shoprows)
    signs2: resolve('signs2'), // street fix round 4: the signboards' second pass (arch/ShopSigns2.ts; needs signs and shoprows); preferred blind 53 to 0, its terrace boards lost and are off
    // street fix rounds 3 and 4: grass verges and hedges on open main roads (roadside.ts, StreetEdges.ts).
    // OFF by default, on with ?verges=1 (docs/realism/street-fix/verges/NOTES.md)
    verges: q.get('verges') === '1',
    medians: resolve('medians'), // street fix round 3: planted medians on divided roads, yellow rumble bars before junctions (StreetEdges.ts)
    // street fix rounds 3 and 4: painted parking bays along the car park aisle of a shop row (TypedBuilding.ts shopApron);
    // preferred blind 9 to 1 in round 4 (docs/realism/street-fix/aprons/NOTES.md)
    aprons: resolve('aprons'),
    // street fix round 3: kampung lanes without kerb or drain, a narrow concrete edge, yellow bars, a lighter lane surface
    // and brighter kampung houses (roadside.ts); second try preferred blind 6 to 0 (docs/realism/street-fix/kampung/NOTES.md)
    kampung: resolve('kampung'),
    // street fix round 4: clean edges between grass and paving, no mustard patches on the lawns (Materials.ts `ground2`)
    groundfix: resolve('groundfix'),
    // street fix round 4: the slatted railing along the footpaths of Jalan Song Thian Cheok and Jalan Ban Hock (StreetEdges.ts)
    railings: resolve('railings'),
    trees: resolve('trees'), // street fix round 2: crown colours and shading, irregular crowns, roots and limbs, royal palms, wind (docs/realism/street-fix/trees)
    leaves: resolve('leaves'), // leaf cards: near rain-tree and round crowns break up into leaves against the sky (docs/realism/street-fix/leaves)
    citytrees: resolve('citytrees'), // street fix round 4: the old town's trees with leaves (docs/realism/street-fix/trees4/NOTES.md)
    palmfronds: resolve('palmfronds'), // street fix round 4: feathered palm fronds (docs/realism/street-fix/trees4/NOTES.md)
    rainvary: resolve('rainvary'), // street fix round 4: rain trees of many shapes (docs/realism/street-fix/trees4/NOTES.md)
    dodge: resolve('dodge'),
    kerbbump: resolve('kerbbump'),
    campull: resolve('campull'),
    people: resolve('people'),
    busyroads: resolve('busyroads'),
    jobpeople: resolve('jobpeople'),
    takecars: resolve('takecars'),
    canopy: resolve('canopy'), // R2: generated trees stand where the Meta / WRI canopy height map (v2) has canopy, at its heights
    econ,
    ...systems,
    lab: q.get('lab') === '1',
  });
}

let cached: Flags | null = null;

/** The flags of the current page, read from `location.search` on first use and cached. */
export function getFlags(): Flags {
  if (cached) return cached;
  let search = '';
  let hasLocation = false;
  try {
    const loc = (globalThis as { location?: { search?: string } }).location;
    if (loc && typeof loc.search === 'string') { search = loc.search; hasLocation = true; }
  } catch { search = ''; }
  cached = parseFlags(search, hasLocation);
  return cached;
}

/** Forget the cached flags so the next getFlags() reads `location.search` again (tests). */
export function resetFlags(): void {
  cached = null;
}
