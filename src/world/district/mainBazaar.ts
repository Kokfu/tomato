// High-fidelity test district: Jalan Main Bazaar and the Kuching Waterfront promenade.
//
// Pure data and geometry (no three.js): shared by the facade builder, the collision world, the sign
// builder and the unit tests.
//
// WHAT IS REAL HERE
//  - block outlines, street centre lines and the river bank (OpenStreetMap, unchanged);
//  - the lot COUNT of each Main Bazaar frontage, which is fitted to house numbers found in open
//    data (see HOUSE-NUMBER MODEL below);
//  - the businesses pinned to a numbered lot (PINS), each with its evidence class.
// WHAT IS AN APPROXIMATION
//  - every lot's facade style, colour, storey count, awning and shopfront state unless the lot is
//    listed in LOT_NOTES as described from a photograph;
//  - parked vehicles, planters, lamp posts, kiosks, boats and tree positions (street dressing).
//
// HOUSE-NUMBER MODEL
// Main Bazaar has buildings on its south-west side only, numbered consecutively from the Old
// Courthouse end. Eleven open-data records carry a Main Bazaar house number; projected onto the
// frontage they fit number = 1 + distance / 4.8 m within one lot for eight of them, and the block
// breaks (Jalan China after No. 22, Bishopsgate lane after No. 39) fall on the mapped gaps.
// The table below is that fit. Numbers are therefore "interpolated", exact to about one lot.
//
// STREET FIX (2026-12-05, `?streetfix`, on by default in a browser)
// Nineteen frontal photographs of 2024-09 (Mapillary, filipb, CC BY-SA 4.0; docs/research/street-photos/01-...) show
// every lot from No. 26 to No. 71 in order. Counting lots between the numbers painted on the shops (28, 49, 51, 66) and
// the two addressed open-data records (55, 58) gives one consecutive number per lot, the second block ending with No. 40
// at the lane and the third starting with No. 41 (Guan Ho Leong, the corner). FRONTS_PHOTO is that count; LOT_TABLE is
// what each photographed lot looks like. Nos 1-25 have no photograph: they follow PHOTO RULE below (Approximate).
import { streetFixEnabled } from './streetfix.ts';
import { ehEnabled } from './eweHai.ts';
import { WY_ROW, wyEnabled } from './wayang.ts';

export interface FrontDef {
  /** Number of shop lots along this wall edge (edge parameter t runs 0..1 in ring order). */
  n: number;
  /** House number of the lot at t = 0, or null where numbering is unknown. */
  first: number | null;
}

/** Frontages of Main Bazaar itself, keyed "buildingId:edgeIndex". */
export const FRONTS: Record<string, FrontDef> = {
  '233690737:2': { n: 22, first: 1 },
  '236495303:18': { n: 17, first: 23 },
  '236495776:0': { n: 10, first: 40 },
  '236495776:1': { n: 10, first: 50 },
  '236495776:2': { n: 5, first: 60 },
  '236495776:3': { n: 4, first: 65 },
  '236495776:4': { n: 3, first: 69 },
};

/**
 * Street fix: the lot count per frontage as the 2024 photographs show it. 18 lots west of the lane, No. 41 at its east
 * corner, and 33 lot widths from there to the east corner: Nos 41-71 and the white two-bay corner block beyond the
 * pink No. 71 (mainbazaar-19, -21), counted on as Nos 72-73. That makes the lots of the third block 4.6 m wide, the
 * width the second block already has (83.9 m / 18).
 */
export const FRONTS_PHOTO: Record<string, FrontDef> = {
  ...FRONTS,
  '236495303:18': { n: 18, first: 23 },
  '236495776:0': { n: 10, first: 41 },
  '236495776:1': { n: 11, first: 51 },
  '236495776:2': { n: 5, first: 62 },
  '236495776:3': { n: 4, first: 67 },
  '236495776:4': { n: 3, first: 71 },
};
/** The frontage table in use: FRONTS, or FRONTS_PHOTO with `?streetfix` on. */
export function fronts(): Record<string, FrontDef> { return streetFixEnabled() ? FRONTS_PHOTO : FRONTS; }

/** Evidence classes for a business pinned to a lot. */
export type PinEvidence =
  /** Source gives a Main Bazaar house number AND its mapped point falls within one lot of that number. */
  | 'address+position'
  /** Source gives a house number; its mapped point is 2+ lots away or off the frontage. Pinned by number. */
  | 'address-only'
  /** The OSM node has the name and position; its Overture duplicate supplies the house number. */
  | 'osm-name-match+address-duplicate'
  /** Street fix: the shop's own signboard on that lot in a dated, licensed photograph. */
  | 'photo';

export interface Pin {
  /** House numbers occupied (a business may span two lots). */
  nos: number[];
  evidence: PinEvidence;
  /** Display name for the signboard when the source name is long. */
  sign?: string;
}

/**
 * Place id -> lot. Pinned records state a Main Bazaar house number in their own source, except No. 42,
 * whose number comes from its Overture duplicate (see PIN_DUPLICATES).
 * `sign` is a display name used only when the place is allowed a sign (OSM or owner-verified);
 * unverified Overture pins stay inspectable on their lot but render no signboard.
 */
export const PINS: Record<string, Pin> = {
  'osm:node/12074799663': { nos: [6, 7], evidence: 'address+position', sign: 'The Ranee' },
  'osm:node/6169920185': { nos: [11], evidence: 'address-only' },
  'osm:node/2420355196': { nos: [12], evidence: 'address+position' },
  'overture:56c62a7a-f9bb-426a-841d-430ce94adeea': { nos: [18], evidence: 'address+position' },
  'overture:6e2c273f-9115-4ba6-a0e6-df688b9b7d90': { nos: [32], evidence: 'address+position' },
  'overture:89019c85-1dc6-4620-ba5f-876bb77ae018': { nos: [39], evidence: 'address+position' },
  'overture:f25d67a7-3f91-4cd1-a5b4-924415ee98e9': { nos: [41], evidence: 'address+position' },
  'osm:node/12778741079': { nos: [42], evidence: 'osm-name-match+address-duplicate' },
  'overture:3b7a59f5-8a7d-42f7-a3e2-e9668dbd0499': { nos: [55], evidence: 'address-only' },
  'overture:ac24f28a-4f95-4638-8377-77c09bc9ee82': { nos: [58], evidence: 'address+position', sign: 'Kek Lapis Mama Su' },
  'overture:c4bc392d-d810-4573-af4a-f159cde293f6': { nos: [66], evidence: 'address-only', sign: 'Little Borneo' },
};
/**
 * Street fix: lots corrected from the photographs. Kelvin Gallery's Overture address says No. 32; its signboard hangs
 * on the cream lot with maroon shutters three lots east of the "66" sign (mainbazaar-17, -18, 2024-09): No. 68.
 */
export const PINS_PHOTO: Record<string, Pin> = {
  'overture:6e2c273f-9115-4ba6-a0e6-df688b9b7d90': { nos: [68], evidence: 'photo' },
};
/** Records that duplicate a pinned business (same shop in a second source): hidden from signage. */
export const PIN_DUPLICATES = new Set(['overture:faa64913-6eea-40f5-9cac-feb9416ee61a']);

/** Centre line of the shophouse-side carriageway (world metres), west to east. */
export const MB_LINE: [number, number][] = [
  [114.6, -132.9], [122.4, -134], [129.9, -131], [218.2, -68.7], [256, -41.5], [288.8, -17.8], [316.2, 0],
  [329.8, 8.9], [356.1, 20.7], [381.1, 31.3], [403, 42.2], [417, 52.7], [421.8, 58.6],
];
/** Centre line of the river-side carriageway (world metres), west to east. */
export const MB_NORTH: [number, number][] = [
  [107.9, -155.1], [125.2, -143], [216.6, -79.1], [223.5, -74.3], [256, -51.6], [292.8, -25.8], [333.6, -0.4],
  [360.4, 12.8], [385, 22.4], [404.4, 32.4], [423, 46.8], [431.1, 57],
];

/** Distance from (x, z) to the Main Bazaar centre line, the station along it and the side (+1 = shophouse side). */
export function stationOf(x: number, z: number, line: [number, number][] = MB_LINE): { d: number; s: number; side: number } {
  let d = 1e9, s = 0, side = 0, acc = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i];
    const vx = bx - ax, vz = bz - az, l = Math.hypot(vx, vz);
    let t = ((x - ax) * vx + (z - az) * vz) / (l * l);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dd = Math.hypot(ax + vx * t - x, az + vz * t - z);
    if (dd < d) { d = dd; s = acc + t * l; side = Math.sign(vx * (z - az) - vz * (x - ax)); }
    acc += l;
  }
  return { d, s, side };
}

/** Point at station s along a polyline, plus the unit tangent. */
export function pointAt(line: [number, number][], s: number): { x: number; z: number; tx: number; tz: number } {
  let acc = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i];
    const l = Math.hypot(bx - ax, bz - az);
    if (s <= acc + l || i === line.length - 1) {
      const t = (s - acc) / l;
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: (bx - ax) / l, tz: (bz - az) / l };
    }
    acc += l;
  }
  return { x: line[0][0], z: line[0][1], tx: 1, tz: 0 };
}
export function lineLength(line: [number, number][]): number {
  let l = 0;
  for (let i = 1; i < line.length; i++) l += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  return l;
}

/** True within the test district (within 85 m of Main Bazaar). */
export function inDistrict(x: number, z: number): boolean {
  if (x < 20 || x > 520 || z < -290 || z > 150) return false;
  return stationOf(x, z).d < 85;
}

function hash(a: number, b = 0, c = 0): number {
  let h = Math.imul((a | 0) ^ Math.floor(a / 4294967296), 2654435761) ^ Math.imul(b + 0x9e3779b9, 2246822519) ^ Math.imul(c + 0x85ebca6b, 3266489917);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Facade families seen on Main Bazaar (see docs/V3_REPORT.md for the photo references). */
export const STYLE = { vernacular: 0, straits: 1, deco: 2, modern: 3 } as const;
export const FRONT = { open: 0, half: 1, doors: 2, roller: 3 } as const;

export interface Lot {
  /** Interpolated house number, or null. */
  no: number | null;
  storeys: 2 | 3 | 4;
  style: number;
  /** Paint colours (hex): wall, trim, shutters / joinery. */
  wall: number; trim: number; joinery: number;
  front: number;
  /** Interior flavour 0..2 (craft, kopitiam, dry goods). */
  interior: number;
  /** 0 none, 1 canvas awning, 2 zinc lean-to. */
  awning: number;
  awningCol: number;
  /** Chick blind hanging between the columns. */
  blind: boolean;
  /** Per-lot random bits for small variation. */
  h: number;
  /** Lots sharing a "group" were built as one building and share height, style and colours. */
  group: number;
  /** True when style/storeys/colour were set from a photograph (LOT_NOTES); false = approximation. */
  described: boolean;
  // ---- street fix (set on every numbered Main Bazaar lot with `?streetfix` on; absent otherwise) ----
  /** Upper-floor windows per level, first floor first (WIN); the last entry repeats. Its presence selects the photo facade. */
  win?: number[];
  /** Paint of the floors above the first, where it differs. */
  wall2?: number;
  /** Paint of full-height pilasters at the party walls, where they contrast with the wall. */
  pil?: number;
  /** Paint of the five-foot way's pillars, where they are painted apart from the wall (Ewe Hai Street's corner block). */
  pier?: number;
  /** How the facade ends (TOP) and its plaster ornament (ORN). */
  top?: number;
  orn?: number;
  /** Signboard on the fascia: a name read from the photographs (2024-09), and its SIGN_STYLES index. */
  sign?: string;
  signStyle?: number;
  /** Street fix: the board runs over this many lots, starting at this one (default 1). */
  signSpan?: number;
  /** 2 = Verified (facade from a photograph, number from a painted sign or an addressed record), 1 = Verified form, 0 = Approximate. */
  status?: 0 | 1 | 2;
  /** The photographs the lot was read from (ids of docs/research/street-photos/01-main-bazaar-waterfront.md). */
  photos?: string;
}

// Paint seen on the street: mostly white, cream and pale yellow with a few pastel units; joinery in
// green, blue, brown or off-white. Deliberately NOT a rainbow.
const WALLS = [0xf1ede2, 0xf4efe0, 0xefe6cf, 0xf3e7b9, 0xeedc9c, 0xf1ede2, 0xe9e4d6, 0xdfe7d8, 0xd5e3ea, 0xf0d9c8, 0xf4efe0, 0xe6ddc9, 0xf2e2a8, 0xe7c9b0];
// Brighter repainted units, seen mainly on the eastern third of the street (toward Lebuh Wayang).
const WALLS_EAST = [0xf3e7b9, 0x9cc4dc, 0xf0c56a, 0xf2b38a, 0xf2c4cc, 0xcfe3c0, 0xf1ede2, 0x8fb8d8, 0xf4d77a, 0xf1ede2, 0xe9a67c, 0xd9e6c2];
const JOINERY = [0x5a3a26, 0x2f6b52, 0x6a4630, 0x2c5f86, 0x4a3324, 0x3b7a6c, 0x5a3a26, 0x4d4a44, 0x6a4630, 0x2f7f76];
const AWNINGS = [0x2f6b52, 0xb8362b, 0x2c5f86, 0xd9a520, 0x6a6f73, 0xd8d2c2];

/**
 * Lots described from photographs rather than generated. Kept deliberately short: only what the
 * reference photographs listed in docs/V3_REPORT.md actually show.
 */
export const LOT_NOTES: Record<number, Partial<Lot> & { note: string }> = {
  // No individual facade has been confirmed lot-by-lot from a licensed photograph yet. The general
  // character (mixed 2/3 storeys, rectangular shuttered or casement windows, white/cream/pale
  // yellow at the west end, brighter paint toward Lebuh Wayang) is applied statistically instead.
};

/** V9-P3: the arcade paint is the facade paint, this much more saturated (HSL, 0-1)... */
export const V9_PAINT_SAT = 0.12;
/** ...and this much darker (HSL lightness, 0-1), so it reads as the same paint in the shade of the walkway. */
export const V9_PAINT_DARK = 0.06;
/**
 * V9 prototype (?v9=1): paint of a building's five-foot-way piers, party walls and spandrels, derived from
 * the building's upper-facade colour `wall` (Lot.wall, the colour addUpper paints): same hue, slightly more
 * saturated and darker. Whole shophouses are painted in one colour in the Commons photos M3/M4 (2010-2012);
 * typology, not per-lot survey. Pure: sRGB hex in, sRGB hex out.
 */
export function v9FacadePaint(wall: number): number {
  const r = ((wall >> 16) & 255) / 255, g = ((wall >> 8) & 255) / 255, b = (wall & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, c = mx - mn;
  // hue in sextants (0..6) and HSL saturation
  const h = c === 0 ? 0 : mx === r ? (((g - b) / c) + 6) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4;
  const s = c === 0 ? 0 : c / (1 - Math.abs(2 * l - 1));
  const s2 = c === 0 ? 0 : Math.min(1, s + V9_PAINT_SAT), l2 = Math.max(0, l - V9_PAINT_DARK);
  const c2 = (1 - Math.abs(2 * l2 - 1)) * s2, x = c2 * (1 - Math.abs((h % 2) - 1)), m = l2 - c2 / 2;
  const [r2, g2, b2] = h < 1 ? [c2, x, 0] : h < 2 ? [x, c2, 0] : h < 3 ? [0, c2, x] : h < 4 ? [0, x, c2] : h < 5 ? [x, 0, c2] : [c2, 0, x];
  const q = (v: number) => Math.round(Math.min(1, Math.max(0, v + m)) * 255);
  return (q(r2) << 16) | (q(g2) << 8) | q(b2);
}

// ------------------------------------------------------------------ street fix: the photographed lots
/** Upper-floor window forms seen on the row. */
export const WIN = {
  /** two / three pairs of closed louvre shutters; four leaves in one wide opening */
  lv2: 0, lv3: 1, lv4: 2,
  /** two / three glazed casements with glazing bars */
  cs2: 3, cs3: 4,
  /** one wide glazed band across the lot */
  band: 5,
  /** modern skins over the whole floor: horizontal louvre screen, glass curtain wall, lattice grille */
  screen: 6, glass: 7, trellis: 8,
  /** recessed balcony behind a balustrade */
  balc: 9,
  /** two round-headed windows */
  arch2: 10,
  /** a blank wall panel (the real one carries a painted or boxed sign) */
  board: 11,
} as const;
/** How a facade ends: the roof's eave oversails it, a moulded cornice under a low parapet, a tall parapet, a plain flat coping. */
export const TOP = { eave: 0, cornice: 1, parapet: 2, flat: 3 } as const;
/** Plaster ornament: stucco panels round the windows, round plaques, moulded bands, concrete ledges, tin hoods over the windows, a tiled pent roof at each floor. */
export const ORN = { none: 0, panels: 1, roundels: 2, bands: 3, ledges: 4, hoods: 5, pent: 6 } as const;
/** Lot.awning values: 3 and 4 are drawn only on photo facades. */
export const AWN = { none: 0, canvas: 1, zinc: 2, tiled: 3, flat: 4 } as const;

interface PhotoLot {
  s: 2 | 3 | 4; wall: number; join: number; win: number[];
  top?: number; trim?: number; wall2?: number; pil?: number; orn?: number;
  awn?: number; awnCol?: number; front?: number; interior?: number; blind?: boolean;
  sign?: string; signStyle?: number;
  /** the lot is one building with the lot before it (one paint, one roof); `span`: its board runs over that many lots */
  joined?: boolean; span?: number;
  /** side rows (place 3): lots with the same `grp` are one building; `pier`: the paint of the five-foot way's pillars */
  grp?: number; pier?: number;
  /** 2 = the number itself is on the shop or in an addressed record; default 1 = counted from those. */
  ok?: 2;
  /** mainbazaar-NN photographs */
  ph: string;
}
const W = WIN, T = TOP, O = ORN, A = AWN;
/**
 * Nos 26-71 as the frontal photographs of 2024-09-26 show them (mainbazaar-01..19, Mapillary, filipb, CC BY-SA 4.0),
 * read west to east. Colours are eyeballed from the photographs (overcast light). Shop names are the signs of that day:
 * shops change, the board is drawn as a record of the photograph. See docs/realism/street-fix/main-bazaar/NOTES.md.
 */
export const LOT_TABLE: Record<number, PhotoLot> = {
  26: { s: 2, wall: 0x9c9d86, join: 0x3c4038, win: [W.cs2], awn: A.flat, awnCol: 0x8a8d86, front: 1, interior: 1, sign: 'Nasi Abe', signStyle: 11, ph: '01' },
  27: { s: 2, wall: 0xe3b1ae, join: 0x4a3b36, win: [W.band], orn: O.hoods, front: 1, interior: 0, sign: 'Bong Gallery', signStyle: 6, ph: '01' },
  28: { s: 2, wall: 0xb5a8cf, join: 0xe9e6dc, win: [W.band], awn: A.zinc, awnCol: 0x4f8a68, front: 1, interior: 2, sign: 'Siam Co.', signStyle: 4, ok: 2, ph: '01' },
  29: { s: 3, wall: 0xf08f52, trim: 0x4b5a50, join: 0x2f8a5c, win: [W.band], awn: A.zinc, awnCol: 0x8a5a4a, front: 1, interior: 2, ph: '01, 02' },
  30: { s: 4, wall: 0xb4b6b2, join: 0xdfe1de, win: [W.screen], top: T.flat, awn: A.flat, awnCol: 0x9a9d9a, front: 3, sign: 'Star Company', signStyle: 1, ph: '02' },
  31: { s: 3, wall: 0xf07c38, join: 0x33373b, win: [W.cs2, W.band], awn: A.zinc, awnCol: 0x4a4d50, front: 1, interior: 2, ph: '02, 03' },
  32: { s: 3, wall: 0x8fd3ea, join: 0x8bc53f, win: [W.lv2], orn: O.panels, awn: A.canvas, awnCol: 0x2a2c2e, front: 2, ph: '02, 03' },
  33: { s: 3, wall: 0xf4d51c, join: 0x5a3b28, win: [W.cs2], top: T.cornice, trim: 0xf4d51c, awn: A.zinc, awnCol: 0x5f8a9a, front: 3, ph: '02, 03' },
  34: { s: 3, wall: 0x5b6878, join: 0xc23240, win: [W.band], awn: A.flat, awnCol: 0x2a2c2e, front: 0, interior: 0, ph: '03, 04' },
  35: { s: 3, wall: 0xb9b5a8, join: 0xe6e3da, win: [W.lv3], top: T.flat, orn: O.ledges, front: 1, interior: 0, ph: '03, 04' },
  36: { s: 3, wall: 0xf1f0ea, join: 0x3b3e42, win: [W.band], front: 0, interior: 1, sign: 'Maria Kek Lapis', signStyle: 17, ph: '04, 05' },
  37: { s: 3, wall: 0xeceae2, join: 0x8a3b36, win: [W.band], orn: O.hoods, front: 0, interior: 2, sign: 'F.L.N Mini Mart', signStyle: 18, ph: '04, 05' },
  38: { s: 3, wall: 0xf0d67c, join: 0xf3f0e6, win: [W.cs2], top: T.cornice, trim: 0xa9693f, pil: 0xa9693f, front: 0, interior: 0, sign: '99 Elegance', signStyle: 5, ph: '05, 06' },
  39: { s: 3, wall: 0x2f63b3, join: 0xe8ecf0, win: [W.cs3, W.cs2], trim: 0x2f63b3, awn: A.canvas, awnCol: 0x3f8f7a, front: 0, interior: 0, ph: '05, 06' },
  40: { s: 3, wall: 0xe9d8cc, wall2: 0xf0a43e, join: 0x8a3030, win: [W.cs2], pil: 0xd98c7c, trim: 0xd98c7c, awn: A.tiled, front: 0, interior: 2, ph: '06' },
  41: { s: 2, wall: 0xcfdcc0, join: 0x3a4038, win: [W.cs2], awn: A.zinc, awnCol: 0x8a5348, front: 0, interior: 2, sign: 'Guan Ho Leong Optical', signStyle: 3, ok: 2, ph: '07' },
  42: { s: 2, wall: 0xd9d9bd, join: 0x3a4038, win: [W.cs2], front: 3, sign: 'JD Massage Centre', signStyle: 11, ok: 2, ph: '07' },
  43: { s: 2, wall: 0xf0deb2, join: 0x34363a, win: [W.cs2], awn: A.zinc, awnCol: 0x8f9296, front: 1, interior: 2, ph: '08' },
  44: { s: 2, wall: 0x2372d3, join: 0xc9ced3, win: [W.cs2], awn: A.zinc, awnCol: 0x5f93b5, front: 0, interior: 2, sign: 'ezee Supermart', signStyle: 19, ph: '08' },
  45: { s: 2, wall: 0x8b3040, wall2: 0xe8964a, join: 0x26302c, win: [W.lv2], top: T.parapet, trim: 0x6e2632, orn: O.roundels, awn: A.tiled, front: 0, interior: 1, ph: '08, 09' },
  46: { s: 3, wall: 0xf3eedc, join: 0x8f979c, win: [W.cs2], top: T.cornice, front: 0, interior: 2, sign: 'Yeo Hong Chuan Trading', signStyle: 2, ph: '09' },
  47: { s: 3, wall: 0xe4e0d5, join: 0x5b4a3b, win: [W.band, W.board], front: 1, interior: 2, sign: 'Chai Chiang Co.', signStyle: 6, ph: '09, 10' },
  48: { s: 3, wall: 0xe8d050, join: 0xf3f0e6, win: [W.cs2, W.band], top: T.cornice, trim: 0xe8d050, awn: A.canvas, awnCol: 0x7f9bb0, front: 0, interior: 2, sign: 'Thian Seng', signStyle: 16, ph: '09, 10' },
  49: { s: 2, wall: 0x1f6c50, join: 0x7a2f3b, win: [W.lv2], top: T.parapet, front: 3, sign: 'Forest Craft', signStyle: 16, ok: 2, ph: '10' },
  50: { s: 4, wall: 0x4a9aa5, join: 0x2f4f55, win: [W.glass], top: T.flat, front: 3, ph: '10, 11' },
  51: { s: 3, wall: 0xf3f1ea, join: 0xf3f1ea, win: [W.arch2, W.board], awn: A.canvas, awnCol: 0xb8362b, front: 0, interior: 1, sign: 'Mira Cake House', signStyle: 16, ok: 2, ph: '11' },
  52: { s: 3, wall: 0xb4483e, join: 0x3a3d40, win: [W.band], trim: 0xb4483e, front: 0, interior: 2, ph: '11, 12' },
  53: { s: 3, wall: 0xf39c22, join: 0x2e3338, win: [W.lv2, W.band], trim: 0xf39c22, orn: O.roundels, front: 0, interior: 2, sign: 'Sin Ho Hong', signStyle: 1, ph: '11, 12' },
  54: { s: 3, wall: 0xdcd9ce, join: 0x8a8f8c, win: [W.lv2, W.lv3], top: T.cornice, awn: A.zinc, awnCol: 0x6f7f78, front: 3, ph: '11, 12' },
  55: { s: 3, wall: 0xf5f4ee, join: 0x2f63b3, win: [W.cs2, W.band], top: T.cornice, trim: 0xe3c64a, orn: O.bands, awn: A.canvas, awnCol: 0x2f8f6a, front: 0, interior: 0, sign: 'Borneo Adventure', signStyle: 17, ok: 2, ph: '12, 13' },
  56: { s: 3, wall: 0xf2a970, join: 0xe9dcc0, win: [W.cs2, W.cs3], trim: 0xf2a970, orn: O.pent, awn: A.tiled, front: 1, interior: 0, ph: '12, 13' },
  57: { s: 3, wall: 0x2f87c9, join: 0xb53b3b, win: [W.band], trim: 0x2f87c9, awn: A.zinc, awnCol: 0x8f9296, front: 1, interior: 2, ph: '13, 14' },
  58: { s: 4, wall: 0xe6ca5c, join: 0xe6ca5c, win: [W.trellis], top: T.flat, front: 0, interior: 1, sign: 'Kek Lapis Mama Su', signStyle: 20, ok: 2, ph: '13, 14' },
  59: { s: 3, wall: 0x3f7088, join: 0xcfd4d1, win: [W.lv4], trim: 0x3f7088, awn: A.zinc, awnCol: 0x4a4d50, front: 0, interior: 0, ph: '14, 15' },
  60: { s: 3, wall: 0xcdc8b9, join: 0x9a5b30, win: [W.balc], top: T.flat, orn: O.ledges, front: 3, sign: 'Kim Yong', signStyle: 6, ph: '14, 15' },
  61: { s: 2, wall: 0x66717d, join: 0xf0f0ec, win: [W.band], top: T.parapet, trim: 0x66717d, awn: A.canvas, awnCol: 0x2f9a8b, front: 0, interior: 2, sign: 'Soon Lee', signStyle: 1, ph: '15' },
  62: { s: 2, wall: 0xf0e7ca, join: 0xf6f4ee, win: [W.arch2], front: 2, ph: '15, 16' },
  63: { s: 2, wall: 0xf1efe9, join: 0x34373b, win: [W.band], awn: A.flat, awnCol: 0x4a4d50, front: 0, interior: 2, ph: '15, 16' },
  64: { s: 2, wall: 0xf3f2ed, join: 0x2f5fa9, win: [W.band], front: 1, blind: true, interior: 1, ph: '16, 17' },
  65: { s: 2, wall: 0xf3f2ed, join: 0x2f5fa9, win: [W.band], orn: O.hoods, awn: A.canvas, awnCol: 0x2f7a4f, front: 0, interior: 0, ph: '16, 17' },
  66: { s: 3, wall: 0xf4f3ee, join: 0x2f63b3, win: [W.lv3, W.lv2], awn: A.canvas, awnCol: 0x2f7a4f, front: 0, interior: 2, ok: 2, ph: '16, 17' },
  67: { s: 3, wall: 0xeee9da, join: 0x7d9a3c, win: [W.lv2], top: T.cornice, orn: O.bands, front: 0, interior: 0, ph: '17, 18' },
  68: { s: 3, wall: 0xeee9da, join: 0x8a403b, win: [W.lv2], top: T.cornice, orn: O.bands, front: 0, interior: 0, sign: 'Kelvin Gallery', signStyle: 5, ph: '17, 18' },
  69: { s: 3, wall: 0xe9e2c5, join: 0x4a4d50, win: [W.band], front: 0, interior: 2, ph: '18, 19' },
  70: { s: 3, wall: 0xf2a7cf, join: 0xb5572f, win: [W.cs2, W.balc], trim: 0xf2a7cf, front: 2, ph: '18, 19' },
  71: { s: 2, wall: 0xf4a9cd, join: 0xd97840, win: [W.lv2], trim: 0xf4a9cd, awn: A.flat, awnCol: 0xe9e6de, front: 1, blind: true, ph: '19' },
  // the white rebuilt corner block, two bays (no number seen: counted on from No 71)
  72: { s: 2, wall: 0xeef0ef, join: 0x2b2f33, win: [W.band], top: T.flat, front: 0, interior: 1, sign: 'Peanuts Anchovies', signStyle: 17, span: 2, ph: '19, 21' },
  73: { s: 2, wall: 0xeef0ef, join: 0x2b2f33, win: [W.cs3], top: T.flat, pil: 0xdfe2e1, front: 0, interior: 1, joined: true, ph: '19, 21' },
};

// PHOTO RULE for the lots no photograph shows (Nos 1-25; the 2018 dashcam frames mainbazaar-26..28 see them obliquely:
// three-storey lots with red, orange, yellow, white and green fronts). Drawn from what the 46 photographed lots have:
// 28 of them three storeys, 15 two, 3 modern four-storey blocks (not invented here); one building per lot; paint as below.
// (quieter than the photographed lots on purpose: an invented lot should not be the loudest thing on the street)
const RULE_WALLS = [0xf1f0ea, 0xf0d67c, 0xf3eedc, 0x8fd3ea, 0xeee9da, 0xf2a970, 0xf4f3ee, 0xe8d9a0, 0xdcd9ce, 0xb9cfe0, 0xe9e2c5, 0xe3b1ae, 0xf6f1e4, 0xcfdcc0, 0xe4e0d5, 0xb5a8cf, 0xf08f52, 0xece8dc, 0x7fa8c9, 0xe8d050];
const RULE_JOIN = [0x2f8a5c, 0x5a3b28, 0x3b3e42, 0x4a3b36, 0x8a403b, 0x3a4038, 0x7d9a3c, 0x33373b, 0x2f5fa9, 0x8a8f8c];
const RULE_WIN = [W.lv2, W.cs2, W.band, W.lv2, W.cs2, W.band, W.lv3, W.cs2];
const RULE_AWN = [A.zinc, A.zinc, A.none, A.canvas, A.zinc, A.flat, A.none, A.zinc];
const RULE_AWNCOL = [0x8f9296, 0x8a5a4a, 0x4a4d50, 0x2f7a4f, 0x5f8a9a, 0x2a2c2e];

// ---- Street fix, place 3: Ewe Hai Street's rows (the frontages FRONTS does not number) ----
interface SideDef { n: number; key: number; lots: Record<number, PhotoLot> }
const EH_ORANGE = 0xf0581e, EH_PINK = 0xef8fd0;
/** One bay of the cream corner block: moulded bands, grey pilaster strips, one teal casement pair, a painted pillar below (orange and pink in turn). */
const ehCream = (i: number, grp: number): PhotoLot => ({ s: 2, wall: 0xe9d9a4, trim: 0xb9c2c4, join: 0x4fa596, win: [W.cs2], top: T.cornice, orn: O.bands, front: FRONT.doors, pil: 0xb9c2c4, pier: i % 2 ? EH_PINK : EH_ORANGE, grp, ph: 'ewe-hai-06, -07' });
const ehYellow = (grp: number): PhotoLot => ({ s: 2, wall: 0xe8c65a, join: 0x8a8f8c, win: [W.lv2], top: T.eave, front: FRONT.roller, grp, ph: 'ewe-hai-04, -05' });
/**
 * Ewe Hai Street as the 2024-09 street photographs show it (oldtown-ewe-hai-04..10, Mapillary, filipb, CC BY-SA 4.0).
 * The photographs look along the street, not at the fronts, so only the lots below are read from them (Verified form,
 * position good to a lot or two); every other lot takes the photo rule with fewer three-storey lots (Approximate).
 * Lot 0 is at the edge's first vertex. `key` only seeds the rule and the building groups: these lots have no house number.
 */
const SIDE_FRONTS: Record<string, SideDef> = {
  // north block, the face on the lane to Main Bazaar (north to south): the cream corner block is its last four bays
  '236495782:0': { n: 6, key: 3100, lots: { 2: ehCream(0, 3102), 3: ehCream(1, 3102), 4: ehCream(0, 3102), 5: ehCream(1, 3102) } },
  // the corner block's first two bays on Ewe Hai Street (the short edge at the mouth)
  '236495782:1': { n: 2, key: 3200, lots: { 0: ehCream(0, 3200), 1: ehCream(1, 3200) } },
  // north row, west to east
  '236495782:2': {
    n: 21, key: 3300,
    lots: {
      0: ehCream(0, 3300), 1: ehCream(1, 3300), 2: ehCream(0, 3300), 3: ehCream(1, 3300), 4: ehCream(0, 3300), 5: ehCream(1, 3300), 6: ehCream(0, 3300),
      7: { s: 2, wall: 0xcfdcc0, join: 0x2f8a5c, win: [W.lv2], awn: A.zinc, awnCol: 0x4f8a68, front: FRONT.half, ph: 'ewe-hai-06' },
      16: { s: 2, wall: 0xd8d5cd, join: 0x8a6b4f, win: [W.cs3], front: FRONT.doors, ph: 'ewe-hai-05' },
      17: { s: 2, wall: 0xeeeeea, join: 0xdfe3e0, win: [W.band], front: FRONT.open, interior: 1, ph: 'ewe-hai-05' },
      18: { s: 2, wall: 0xeee6cf, join: 0x5a4a3a, win: [W.cs3], awn: A.canvas, awnCol: 0x2a2c2e, front: FRONT.open, interior: 1, ph: 'ewe-hai-05' },
    },
  },
  // the yellow building at the east end
  '1380299000:0': { n: 6, key: 3400, lots: { 0: ehYellow(3400), 1: ehYellow(3400), 2: ehYellow(3400), 3: ehYellow(3400), 4: ehYellow(3400), 5: ehYellow(3400) } },
  // the south block's other frontage (the lane behind Carpenter Street): no photograph, the rule
  '236495481:3': { n: 13, key: 3600, lots: {} },
  // south row, east to west: the white building with terracotta shutters is its last two bays, a grey lot with a balcony before it
  '236495481:5': {
    n: 21, key: 3500,
    lots: {
      18: { s: 2, wall: 0x9d9990, join: 0x3b3e42, win: [W.balc], front: FRONT.doors, ph: 'ewe-hai-06' },
      19: { s: 2, wall: 0xf2f2ef, join: 0xa9604a, win: [W.lv4], front: FRONT.roller, grp: 3519, ph: 'ewe-hai-06' },
      20: { s: 2, wall: 0xf2f2ef, join: 0xa9604a, win: [W.lv4], front: FRONT.roller, grp: 3519, ph: 'ewe-hai-06' },
    },
  },
};
/**
 * Street fix, place 6: the west row of Lebuh Wayang north of Jalan Ewe Hai as oldtown-wayang-02 shows it (Marufish,
 * 2015, CC BY-SA 2.0), south to north. Verified form for the forms; which mapped lot is which and every paint are
 * Approximate (wayang.ts). The corner building is yellow in the 2024 photograph of its Ewe Hai face (pink in 2015).
 * No board: the names on the 2015 photograph are not verified for today.
 */
const WY_FRONTS: Record<string, SideDef> = {
  [`${WY_ROW.b}:${WY_ROW.e}`]: {
    n: WY_ROW.n, key: 3700,
    lots: {
      0: { s: 2, wall: 0xe8c65a, trim: 0x9a4a40, join: 0xcfd6d2, win: [W.band], top: T.flat, awn: A.flat, awnCol: 0xe3c670, front: FRONT.roller, grp: 3700, ph: 'wayang-02, ewe-hai-04' },
      1: { s: 2, wall: 0xe8c65a, trim: 0x9a4a40, join: 0xcfd6d2, win: [W.band], top: T.flat, awn: A.flat, awnCol: 0xe3c670, front: FRONT.roller, grp: 3700, ph: 'wayang-02, ewe-hai-04' },
      2: { s: 2, wall: 0x232325, trim: 0x232325, join: 0x3a3c40, win: [W.band], top: T.eave, front: FRONT.doors, ph: 'wayang-02' },
      3: { s: 2, wall: 0xe9a58e, trim: 0xf0c9b8, join: 0x3b3e42, win: [W.cs2], top: T.eave, front: FRONT.roller, ph: 'wayang-02' },
      4: { s: 2, wall: 0xeeeeea, join: 0x4a4d50, win: [W.balc], top: T.cornice, orn: O.panels, front: FRONT.open, interior: 0, ph: 'wayang-02' },
      5: { s: 3, wall: 0x6f5d4c, trim: 0x5a4a3c, join: 0x2f2f2e, win: [W.cs3], top: T.eave, awn: A.zinc, awnCol: 0x4a4d50, front: FRONT.open, interior: 1, ph: 'wayang-02' },
    },
  },
};
/** Blocks outside the 85 m district band that the street fix draws as district rows. */
const SIDE_ROWS = new Set([236495481]);
/** Share of three-storey lots (tenths) among the side rows' unphotographed lots: the photographs show mostly two storeys. */
const SIDE_TALL = 2;
/** The lot plan of a side frontage of the street fix; undefined with the street fix off or its place switched off (`?ehfix=0`, `?wyfix=0`). */
export function sideFront(buildingId: number, edge: number): SideDef | undefined {
  const k = `${buildingId}:${edge}`;
  return (ehEnabled() ? SIDE_FRONTS[k] : undefined) ?? (wyEnabled() ? WY_FRONTS[k] : undefined);
}

/** The street-fix look of numbered lot `no`: the photographed lot, or the photo rule (Approximate) where no photograph shows it. */
function photoLot(base: Lot, no: number, p: PhotoLot | undefined = LOT_TABLE[no], tall = 7): Lot {
  const h = base.h;
  if (p) {
    return {
      ...base, storeys: p.s, style: p.top === T.eave || p.top === undefined ? STYLE.vernacular : STYLE.straits,
      wall: p.wall, trim: p.trim ?? 0xf7f4ec, joinery: p.join,
      front: p.front ?? base.front, interior: p.interior ?? base.interior, awning: p.awn ?? A.none, awningCol: p.awnCol ?? 0x8f9296, blind: p.blind ?? false,
      group: 1000 + (p.grp ?? (p.joined ? no - 1 : no)), described: true, signSpan: p.span,
      win: p.win, wall2: p.wall2, pil: p.pil, pier: p.pier, top: p.top ?? T.eave, orn: p.orn ?? O.none, sign: p.sign, signStyle: p.signStyle, status: p.ok ?? 1, photos: p.ph,
    };
  }
  // Nos 6 and 7 are one hotel (pinned from the map): one building.
  const k = no === 7 ? hash(233690737, 977, 6) : h;
  const top = (k >>> 3) % 4 === 0 ? T.cornice : T.eave, w1 = RULE_WIN[(k >>> 13) % RULE_WIN.length];
  return {
    ...base, storeys: (k >>> 17) % 10 < tall ? 3 : 2, style: top === T.eave ? STYLE.vernacular : STYLE.straits,
    // (never the neighbour's paint: seven steps through the palette per number, give or take two)
    wall: RULE_WALLS[((no === 7 ? 6 : no) * 7 + ((k >>> 8) % 3)) % RULE_WALLS.length], trim: 0xf7f4ec, joinery: RULE_JOIN[(k >>> 21) % RULE_JOIN.length],
    awning: RULE_AWN[(h >>> 14) % RULE_AWN.length], awningCol: RULE_AWNCOL[(h >>> 18) % RULE_AWNCOL.length],
    group: 1000 + (no === 7 ? 6 : no), described: false,
    win: (k >>> 25) % 3 === 0 ? [w1, RULE_WIN[(k >>> 5) % RULE_WIN.length]] : [w1], top, orn: O.none, status: 0,
  };
}

/** Deterministic plan of the lots along one frontage. */
export function planFront(buildingId: number, edge: number, len: number): Lot[] {
  const def = fronts()[`${buildingId}:${edge}`];
  const fix = streetFixEnabled();
  const side = fix && !def ? sideFront(buildingId, edge) : undefined;
  const n = def ? def.n : side ? side.n : Math.max(1, Math.round(len / 4.9));
  const lots: Lot[] = [];
  let group = 0, left = 0;
  let cur: Lot | null = null;
  for (let i = 0; i < n; i++) {
    const no = def?.first != null ? def.first + i : null;
    const key = no ?? i + 1000 * (edge + 1);
    const h = hash(buildingId, 977, key);
    if (left <= 0 || !cur) {
      // New building: one to three lots built together.
      const hb = hash(buildingId, 131, key);
      left = [1, 1, 2, 2, 2, 3, 1, 2][hb % 8];
      group++;
      const s = hb >>> 3;
      const style = [0, 0, 0, 1, 1, 1, 2, 3, 0, 1][s % 10];
      const storeys = style === STYLE.deco ? 3 : style === STYLE.straits && (s >>> 5) % 3 === 0 ? 3 : style === STYLE.modern && (s >>> 5) % 2 === 0 ? 3 : style === STYLE.vernacular && (s >>> 5) % 5 === 0 ? 3 : 2;
      cur = {
        no, storeys: storeys as 2 | 3, style,
        wall: (no ?? 0) >= 46 ? WALLS_EAST[(s >>> 8) % WALLS_EAST.length] : WALLS[(s >>> 8) % WALLS.length], trim: 0xf7f4ec, joinery: JOINERY[(s >>> 13) % JOINERY.length],
        front: 0, interior: 0, awning: 0, awningCol: 0, blind: false, h, group, described: false,
      };
    }
    left--;
    const f = (h >>> 4) % 100;
    const lot: Lot = {
      ...cur!, no, h, group,
      // Daytime trading street: most shopfronts are open.
      front: f < 62 ? FRONT.open : f < 78 ? FRONT.half : f < 88 ? FRONT.doors : FRONT.roller,
      interior: (h >>> 11) % 3,
      awning: [0, 1, 1, 2, 0, 1, 0, 2, 1, 0][(h >>> 14) % 10],
      awningCol: AWNINGS[(h >>> 18) % AWNINGS.length],
      blind: (h >>> 22) % 4 === 0,
    };
    const note = no != null ? LOT_NOTES[no] : undefined;
    if (note) { const { note: _n, ...rest } = note; void _n; Object.assign(lot, rest, { described: true }); }
    lots.push(fix && no != null ? photoLot(lot, no) : side ? photoLot(lot, side.key + i, side.lots[i], SIDE_TALL) : lot);
  }
  return lots;
}

/** Lot index (0-based) and frontage of a house number. */
export function lotOfNumber(no: number): { key: string; buildingId: number; edge: number; index: number; n: number } | null {
  for (const [key, def] of Object.entries(fronts())) {
    if (def.first == null || no < def.first || no >= def.first + def.n) continue;
    const [b, e] = key.split(':').map(Number);
    return { key, buildingId: b, edge: e, index: no - def.first, n: def.n };
  }
  return null;
}

/** Where a pinned place sits: building, wall edge and position along it. Null when the place is not pinned. */
export function pinPosition(placeId: string): { b: number; e: number; t: number; no: number; span: number; pin: Pin } | null {
  const pin = (streetFixEnabled() ? PINS_PHOTO[placeId] : undefined) ?? PINS[placeId];
  if (!pin) return null;
  const a = lotOfNumber(pin.nos[0]);
  if (!a) return null;
  const span = pin.nos.length;
  return { b: a.buildingId, e: a.edge, t: (a.index + span / 2) / a.n, no: pin.nos[0], span, pin };
}

/** True for a shophouse block of the district. ring = outer ring in chunk file units, (ox, oz) = chunk origin in metres. */
export function isDistrictRow(b: { id?: number; r: number[][]; a?: { f: number[] } }, ox: number, oz: number, quant = 100): boolean {
  if (!b.a?.f.length) return false;
  // street fix 3: the south row of Ewe Hai Street (its centre is 90 m from Main Bazaar) is drawn like the district's rows
  if (b.id !== undefined && SIDE_ROWS.has(b.id) && ehEnabled()) return true;
  const r = b.r[0];
  let x = 0, z = 0;
  for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; }
  const k = (r.length / 2) * quant;
  return inDistrict(ox + x / k, oz + z / k);
}

/**
 * Carriageway width of the two Main Bazaar one-way ways (OSM way ids), metres. OpenStreetMap has no
 * width for them; the class default (7.2 m each) makes the two carriageways touch, but photographs
 * show two narrow lanes each side of a raised median about 1.5 to 2 m wide. Estimated value.
 */
export const MB_CARRIAGEWAY = 5.4;
export const ROAD_WIDTHS: Record<number, number> = { 68332963: MB_CARRIAGEWAY, 69725588: MB_CARRIAGEWAY };
