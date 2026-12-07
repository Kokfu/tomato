// Street fix round 2, place 11: the Cat Column junction at the west end of Jalan Padungan and the Great Cat's garden
// at its east end. Pure (no three.js): the landmark models, the lot paint, the chunk patch, the street mesh and the unit
// tests read the same tables.
//
// VERIFIED FORM (docs/research/street-photos/03-padungan-east.md: east-padungan-03, -04, Mapillary dashcam, ronny_mile,
// 2018-05-21, CC BY-SA 4.0; east-padungan-17, -18, -19, Wikimedia Commons, Marufish, 2015-05-13, CC BY-SA 2.0; and
// public/reference/padungan-cat-column.jpg, Medelam, CC BY-SA 4.0):
//  - the Cat Column stands on a wide square slab over a square pedestal, the four cats on the slab's corners; a slim
//    round drum, leaves and red flowers at the shaft's foot, a grey shaft with a diamond key relief, a white collar,
//    a leaf and hibiscus capital, a gold ribbon with scrolls at the corners, the blue crenellated block with the arms;
//  - its island is planted: grass and clipped ixora in red flower (-17);
//  - the block east of the column is the Kapit Hotel: three storeys, white, a wide pink panel beside every window,
//    brown ledges at the floors, brown bamboo blinds over the coffee shop at the corner (-17);
//  - the corner block south-west of the column: a slate-blue corner house with timber windows and red awnings under
//    a red tiled roof, then slate-blue lots with white windows, then a green lot (-04); the dark grey flat-fronted
//    house across the lane from it (21bistro in 2018, -04);
//  - red lanterns on strings across the road at the junction (-03, -04);
//  - the Great Cat sits in a garden, not on a lawn: beds edged with short upright logs, low striped grasses and ixora
//    in front, taller shrubs and spiky red dracaenas behind, a small clipped tree in a round bed of its own, bare earth
//    between; a low white plinth with a dark plaque; pink ears, nose and paw pads (-19);
//  - a row of tall dark columnar trees beside the gate's south end (-18, -19).
// APPROXIMATE: every dimension (the column's 9.3 m is read from the cats' size in two photographs); where each plant
// stands; that the Kapit Hotel's Jalan Padungan face looks like its photographed west face; which lot of a row is which
// to a lot or two (the photographs look along the rows).
// NOT REPRODUCED: signs and their wording, the wording on the column's ribbon. (The hall with pointed windows
// north-west of the column and the junction's paint came in street fix round 3, 2c: catJunction.ts.)
import { CHUNK_SIZE, QUANT } from '../config.ts';
import { TILE } from '../arch/FacadeAtlas.ts';
import { streetFixEnabled } from './streetfix.ts';
import { PD_ROAD, PD_LANTERN_STEP } from './padunganStreet.ts';
import { patchCatJunction } from './catJunction.ts';

let ctOff: boolean | null = null;
/** `?ctfix=0` is a diagnostic (not a flag): it leaves this place out and keeps the rest of the street fix. */
export function ctEnabled(): boolean {
  if (ctOff === null) ctOff = /[?&]ctfix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !ctOff;
}
/** Tests and tools: leave place 11 out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setCatsFixOff(v: boolean | null): void { ctOff = v; }

// ---- the Cat Column -------------------------------------------------------------------------------------------------
/**
 * The column as redrawn, metres above the ground: a stone apron, the pedestal, the slab the cats sit on, then the
 * lengths of drum, shaft, capital, ribbon and block (their sum is the height above the slab). Radii of drum and shaft.
 */
export const CT_COLUMN = {
  apronR: 2.55, apronH: 0.3, pedestal: 1.3, slab: 1.9, slabY: [1.22, 1.5] as const,
  drum: 0.88, shaft: 3.55, capital: 1.75, ribbon: 0.37, block: 1.25, drumR: 0.47, shaftR: 0.4, blockHalf: 0.52, catH: 0.95,
} as const;
/** Total height of the redrawn column. */
export const ctColumnHeight = (): number => CT_COLUMN.slabY[1] + CT_COLUMN.drum + CT_COLUMN.shaft + CT_COLUMN.capital + CT_COLUMN.ribbon + CT_COLUMN.block;

export interface Way { p: number[]; hw: number }
const segDist = (p: number[], x: number, z: number): number => {
  let best = Infinity;
  for (let i = 2; i < p.length; i += 2) {
    const vx = p[i] - p[i - 2], vz = p[i + 1] - p[i - 1], t = Math.max(0, Math.min(1, ((x - p[i - 2]) * vx + (z - p[i - 1]) * vz) / (vx * vx + vz * vz || 1)));
    best = Math.min(best, Math.hypot(p[i - 2] + vx * t - x, p[i - 1] + vz * t - z));
  }
  return best;
};
/** Directions round the column in which its island is measured. */
export const CT_ISLAND_N = 16;
/**
 * How far the column's island reaches in CT_ISLAND_N directions (the first one east, then towards the south): the
 * largest radius, at most `max`, that stays `clear` metres outside the edge of every carriageway. World-metre ways.
 */
export function ctIsland(x: number, z: number, ways: Way[], max = 6.2, clear = 0.75): number[] {
  const out: number[] = [];
  for (let k = 0; k < CT_ISLAND_N; k++) {
    const u = (k / CT_ISLAND_N) * Math.PI * 2, cx = Math.cos(u), cz = Math.sin(u);
    let r = 0;
    for (let t = 0.25; t <= max + 1e-6; t += 0.25) {
      if (ways.some((w) => segDist(w.p, x + cx * t, z + cz * t) < w.hw + clear)) break;
      r = t;
    }
    out.push(r);
  }
  return out;
}
/**
 * Clipped ixora clumps on the island: direction index, distance from the column, radius. Only where the island is deep
 * enough, and not within 40 degrees of due south: the photograph (-17, taken from the south) has open grass in front
 * of the column and the ixora to both sides.
 */
export function ctIxora(island: number[]): { k: number; d: number; r: number }[] {
  const out: { k: number; d: number; r: number }[] = [];
  for (let k = 0; k < island.length; k++) {
    const room = island[k] - CT_COLUMN.apronR, u = (k / island.length) * Math.PI * 2;
    if (room < 1.6 || Math.sin(u) > Math.cos((40 * Math.PI) / 180)) continue;
    const r = Math.min(0.85, room / 2 - 0.1);
    out.push({ k, d: island[k] - 0.25 - r, r });
  }
  return out;
}

// ---- the corner blocks' lots ------------------------------------------------------------------------------------------
export interface CtLot { wall: number; upper: number; parapet?: number; ac?: boolean; blind?: number; ph: string }
const lot = (wall: number, upper: number, ph: string, o: { parapet?: number; ac?: boolean; blind?: number } = {}): CtLot => ({ wall, upper, ph, ...o });
const run = (from: number, to: number, l: CtLot): Record<number, CtLot> => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, l]));
/** The Kapit Hotel block (east of the column): edge 0 is its photographed west face, edge 1 its Jalan Padungan face. */
export const CT_KAPIT = 236497918, CT_KAPIT_H = 11.2;
const BAMBOO = 0x7a4b2c;
const KAPIT = lot(0xf3f1ea, TILE.upperCasement, '17', { parapet: 0.36, ac: true }), KAPIT_SHOP = lot(0xf3f1ea, TILE.upperCasement, '17', { parapet: 0.36, ac: true, blind: BAMBOO });
const SLATE_CORNER = lot(0x3f464e, TILE.upperFrench, '04', { parapet: 0, blind: 0xa8322c }), SLATE = lot(0x4f5f78, TILE.upperLouvre, '04', { parapet: 0, ac: true });
const GREEN = lot(0x7fbf8c, TILE.upperCasement, '04', { parapet: 0, ac: true }), LILAC = lot(0x9d93c4, TILE.upperCasement, '04', { parapet: 0 }), BISTRO = lot(0x56595d, TILE.upperCasement, '04', { parapet: 0.54 });
/**
 * "<building>:<edge>" -> lot (0 at the edge's first vertex) -> paint and upper windows, read from east-padungan-NN.
 *  Kapit Hotel: every lot of both faces; the coffee shop's blinds on the four lots round the south-west corner.
 *  235473998 edge 1 (the south-west block's face to the junction, lot 7 at the lane): the dark corner house with
 *  red-brown timber windows, a slate-blue lot with white shuttered windows, a green lot, a lilac one (a sliver at the
 *  photograph's edge: its colour only).
 *  236513913 edge 8 (the south row, lot 5 at the lane): the dark grey flat-fronted house.
 */
export const CT_LOTS: Record<string, Record<number, CtLot>> = {
  [`${CT_KAPIT}:0`]: { ...run(0, 2, KAPIT), ...run(3, 4, KAPIT_SHOP) },
  [`${CT_KAPIT}:1`]: { ...run(0, 1, KAPIT_SHOP), ...run(2, 7, KAPIT) },
  '235473998:1': { 4: LILAC, 5: GREEN, 6: SLATE, 7: SLATE_CORNER },
  '236513913:8': { 5: BISTRO },
};
/** The photographed look of one lot; undefined for every other lot and with the place off. */
export function ctLot(id: number, edge: number, unit: number): CtLot | undefined { return ctEnabled() ? CT_LOTS[`${id}:${edge}`]?.[unit] : undefined; }
/** True for the Kapit Hotel's two street faces: pink panels beside the windows and brown ledges at the floors. */
export function ctKapitFront(id: number, edge: number): boolean { return ctEnabled() && id === CT_KAPIT && (edge === 0 || edge === 1); }
/** The Kapit Hotel's pink panel and brown ledge paint. */
export const CT_PINK = 0xd8336c, CT_LEDGE = 0x8f5f3e;
export const CT_KEYS = ['4_0', '4_1', '6_2'];
/** Chunk correction at load (worker/chunkData.ts): the Kapit Hotel's three storeys (mapped without levels). Nothing with the place off. */
export function patchCatsData(data: { cx: number; cz: number; buildings: { id: number; h: number; r: number[][]; a?: { lv: number } }[] }): void {
  if (!ctEnabled() || `${data.cx}_${data.cz}` !== '4_0') return;
  for (const b of data.buildings) if (b.id === CT_KAPIT && b.a) { b.h = Math.max(b.h, Math.round(CT_KAPIT_H * QUANT)); b.a.lv = 3; }
  // street fix round 3, 2c: the white hall's corner is cut out of the block north-west of the column (catJunction.ts; not with ?cjfix=0)
  patchCatJunction(data);
}

// ---- lantern strings from the column to where place 4's begin ---------------------------------------------------------
/**
 * Midway between Jalan Padungan's two carriageways from the junction to the bend where place 4's median line starts
 * (x, z, clear half width); tools/dev/street-fix/pd-survey.mts --median prints it.
 */
export const CT_LINE: [number, number, number][] = [
  [1122.1, 253.5, 1.2], [1131.7, 256.1, 1.2], [1141.7, 258.2, 1.6], [1152.3, 259.7, 1.5], [1162.2, 260.8, 1.2], [1172.2, 261.7, 1.1], [1182.1, 262.7, 1.0],
  [1191.6, 264.2, 0.9], [1201.5, 266.0, 0.8], [1211.3, 267.7, 0.6], [1221.0, 269.6, 0.6], [1230.7, 271.6, 0.6], [1240.4, 273.6, 0.6], [1249.7, 276.6, 0.7],
];
/** The first string's station along CT_LINE; the spacing is place 4's. */
export const CT_STRING_0 = 9;
/**
 * Two strings across the road west of the column, from the slate-blue block to the block north of the road (-03, -04):
 * south end x, z, north end x, z.
 */
export const CT_JUNCTION_STRINGS: [number, number, number, number][] = [[1080.6, 248.4, 1091.2, 231.6], [1059.2, 237.9, 1069.0, 218.9]];
/** The slate-blue block's side walls take its paint (its gable end to the lane in -04). */
export const CT_SIDE_WALLS: Record<number, number> = { 235473998: 0x3f464e };
export function ctSideWall(id: number): number { return ctEnabled() ? CT_SIDE_WALLS[id] ?? -1 : -1; }
export interface CtString { ax: number; az: number; bx: number; bz: number }
/** Every lantern string of the place (world metres, north end first). Empty with the place off. */
export function ctStrings(): CtString[] {
  if (!ctEnabled()) return [];
  const out: CtString[] = CT_JUNCTION_STRINGS.map(([sx, sz, nx, nz]) => ({ ax: nx, az: nz, bx: sx, bz: sz }));
  let acc = 0, next = CT_STRING_0;
  for (let i = 0; i < CT_LINE.length - 1; i++) {
    const [ax, az, ah] = CT_LINE[i], [bx, bz, bh] = CT_LINE[i + 1], l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l;
    for (; next <= acc + l; next += PD_LANTERN_STEP) {
      const t = (next - acc) / l, x = ax + (bx - ax) * t, z = az + (bz - az) * t, reach = ah + (bh - ah) * t + PD_ROAD;
      // across the street: north is (tz, -tx) for a line that runs eastwards
      out.push({ ax: x + tz * (reach + 0.9), az: z - tx * (reach + 0.9), bx: x - tz * (reach + 2.4), bz: z + tx * (reach + 2.4) });
    }
    acc += l;
  }
  return out;
}
/** The strings whose middle lies in chunk (cx, cz). */
export function ctStringsIn(cx: number, cz: number): CtString[] {
  return ctStrings().filter((s) => Math.floor((s.ax + s.bx) / 2 / CHUNK_SIZE) === cx && Math.floor((s.az + s.bz) / 2 / CHUNK_SIZE) === cz);
}

// ---- the Great Cat's garden --------------------------------------------------------------------------------------------
/**
 * The garden in the cat's own frame (a = the way the cat faces, b = to its right, metres): the horseshoe bed behind
 * and beside it between two radii, open in front over `open` radians each side of the cat's nose; the round bed of the
 * small clipped tree; the plaque slab in front of the plinth.
 */
export const CT_GARDEN = { r0: 2.5, r1: 5.0, open: 0.95, log: 0.32, tree: { a: 2.9, b: 3.3, r: 0.95 }, slab: { a0: 1.1, a1: 2.0, hb: 0.85, h: 0.22 } } as const;
export interface CtPlant { kind: 'grass' | 'ixora' | 'shrub' | 'dracaena'; a: number; b: number; r: number; h: number }
/** What grows in the horseshoe bed, in the cat's frame: low grasses along the inner edge, ixora, tall shrubs and dracaenas behind. */
export function ctGardenPlants(): CtPlant[] {
  const out: CtPlant[] = [], G = CT_GARDEN;
  const at = (u: number, r: number): [number, number] => [Math.cos(u) * r, Math.sin(u) * r];
  const span = 2 * Math.PI - 2 * G.open;
  for (let i = 0; i < 16; i++) { const [a, b] = at(G.open + ((i + 0.5) / 16) * span, G.r0 + 0.45); out.push({ kind: 'grass', a, b, r: 0.32, h: 0.42 + (i % 3) * 0.06 }); }
  for (let i = 0; i < 11; i++) { const [a, b] = at(G.open + 0.12 + ((i + 0.5) / 11) * (span - 0.24), G.r0 + 1.2); out.push({ kind: 'ixora', a, b, r: 0.55 + (i % 2) * 0.1, h: 0.7 + (i % 3) * 0.12 }); }
  for (let i = 0; i < 8; i++) { const [a, b] = at(G.open + 0.5 + ((i + 0.5) / 8) * (span - 1.0), G.r1 - 0.95); out.push({ kind: 'shrub', a, b, r: 0.85 + (i % 3) * 0.15, h: 1.7 + ((i * 5) % 4) * 0.3 }); }
  for (const u of [Math.PI - 1.05, Math.PI + 0.75, Math.PI - 0.2]) { const [a, b] = at(u, G.r1 - 1.7); out.push({ kind: 'dracaena', a, b, r: 0.75, h: 2.5 }); }
  return out;
}
/** The row of columnar trees beside the gate's south end: how many, the first one's distance beyond the last pier, spacing, height, radius. */
export const CT_CONIFERS = { n: 6, beyond: 5.2, step: 2.9, h: [11.5, 10.2, 11.0, 9.6, 10.6, 9.8], r: 0.95 } as const;
