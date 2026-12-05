// Street fix, place 4: Jalan Padungan's west shophouse street, from the bend east of the Cat Column to the gate.
// Pure geometry and tables (no three.js): the mesh builder (PadunganStreetMesh.ts), the road paint (StreetEdges.ts),
// the tree pass, the lamp posts, the lot paint (padungan.ts), the chunk patch and the unit tests read the same numbers.
//
// WHAT IS REAL (OpenStreetMap, unchanged): the two one-way carriageways (way 69063574 eastbound on the north side, way
// 68023796 westbound on the south side) and the shophouse blocks along them. Their centre lines are 9.8 to 11.7 m
// apart, so the median between two 6.6 m carriageways is 3.2 to 5.2 m wide.
// VERIFIED FORM (docs/research/street-photos/03-padungan-east.md section 2: east-padungan-01, -02, -05, -06, Mapillary
// dashcam, evelyn_kong, 2018-05-23; east-padungan-18, -19, Commons, Marufish, 2015):
//  - the median is planted: big rain trees whose crowns close over both carriageways, clipped hedges with red ixora,
//    large terracotta pots with flowering shrubs; its kerb is painted black and white (drawn already);
//  - each carriageway is one driving lane beside the median and a row of parked cars along the shops, with a straight
//    arrow painted in the lane; there is no lane line;
//  - strings of red lanterns hang across the whole street from row to row (photographed in May 2018 and 2015: up for
//    most of the year);
//  - twin-globe ornamental lamp posts, not highway columns;
//  - the lots next to the gate: PD_LOTS below.
// APPROXIMATE: where each tree, hedge, pot, lantern string and arrow is (placed by rule along the median); the bay
// length; the number of lanterns on a string; every lot the photographs do not show.
import { CHUNK_SIZE, QUANT } from '../config.ts';
import { TILE } from '../arch/FacadeAtlas.ts';
import { streetFixEnabled } from './streetfix.ts';

/** The two carriageways (OSM ways): eastbound on the north side, westbound on the south side. */
export const PD_EAST = 69063574, PD_WEST = 68023796;
/** Carriageway width as drawn (`rw` of both ways), metres. */
export const PD_ROAD = 6.6;
/**
 * The median's centre line: midway between the two mapped centre lines, every 10 m, with the clear half width between
 * the two kerbs (x, z, half). From the bend where the median widens to 3 m (west) to the gate's island (east).
 * tools/dev/street-fix/pd-survey.mts --line prints it; tests/unit/streetfix-padungan.test.ts checks it against the map.
 */
export const PD_MEDIAN: [number, number, number][] = [
  [1257.7, 279.6, 1.5], [1265.6, 284.6, 2.2], [1271.8, 290.5, 2.4], [1277.2, 298.8, 1.7], [1282.6, 306.9, 1.7], [1288.2, 315.2, 1.8], [1293.7, 323.5, 1.8],
  [1299.3, 331.8, 1.9], [1304.9, 340.1, 2.0], [1310.5, 348.4, 2.1], [1316.0, 356.7, 2.2], [1321.6, 365.0, 2.3], [1327.8, 373.8, 2.2], [1334.0, 381.4, 2.1],
  [1340.5, 389.0, 2.3], [1347.0, 396.6, 2.6], [1354.7, 404.8, 2.8], [1362.3, 411.3, 2.5], [1369.9, 417.7, 2.3], [1377.7, 424.0, 2.2], [1385.4, 430.3, 2.2],
  [1393.2, 436.6, 2.1], [1401.0, 442.9, 2.0], [1408.7, 449.2, 2.0], [1416.5, 455.5, 1.9], [1424.2, 461.9, 1.8], [1432.0, 468.2, 1.7], [1439.8, 474.5, 1.7],
  [1447.5, 480.8, 1.6], [1455.8, 487.1, 1.8], [1464.1, 492.7, 1.7], [1472.4, 498.3, 1.7], [1481.3, 503.6, 1.6], [1489.9, 508.6, 1.6], [1498.6, 513.5, 1.6],
  [1507.5, 518.4, 1.8], [1516.3, 522.9, 2.1], [1525.2, 527.5, 2.3], [1534.1, 532.0, 2.6], [1542.8, 536.6, 3.0], [1552.4, 541.2, 3.2],
];
export const PD_KEYS = ['4_1', '5_1', '5_2', '6_2'];

/** Rain trees: the first one's station along PD_MEDIAN and the spacing. */
export const PD_TREE_0 = 12, PD_TREE_STEP = 27;
/** Between two trees: a clipped ixora hedge (from, to, metres after the tree) and a potted shrub. */
export const PD_HEDGE: [number, number] = [5.5, 13], PD_POT = 19.5;
/** Lantern strings: the first one's station, the spacing, lanterns on a string, height of its ends, sag in the middle. */
export const PD_LANTERN_0 = 30, PD_LANTERN_STEP = 27, PD_LANTERN_N = 19, PD_LANTERN_H = 8.0, PD_LANTERN_SAG = 1.2;
/** A string's ends, metres beyond the outer kerb of the north and of the south carriageway (the mapped rows stand closer to the north one). */
export const PD_REACH: [number, number] = [0.9, 2.4];
/** Parking bays along the shops: depth from the kerb, length of one bay, first and last station along PD_MEDIAN. */
export const PD_BAY = 2.1, PD_BAY_LEN = 5.6, PD_BAYS: [number, number] = [8, 388];
/** Straight arrows in the driving lane, stations along PD_MEDIAN (the eastbound lane; the westbound ones are 30 m on). */
export const PD_ARROWS = [40, 130, 220, 310];

let off: boolean | null = null;
/**
 * Part of the street fix. `?pdfix=0` is a diagnostic (not a flag): it leaves this place out and keeps the rest of the
 * street fix, for the before | after shots.
 */
export function pdEnabled(): boolean {
  if (off === null) off = /[?&]pdfix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !off;
}
/** Tests and tools: leave this place out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setPadunganOff(v: boolean | null): void { off = v; }

export interface PdPoint { x: number; z: number; tx: number; tz: number; half: number }
const segLen = (i: number) => Math.hypot(PD_MEDIAN[i + 1][0] - PD_MEDIAN[i][0], PD_MEDIAN[i + 1][1] - PD_MEDIAN[i][1]);
/** Point, unit tangent (eastwards) and clear half width at station s along PD_MEDIAN (clamped to its ends). */
export function pdAt(s: number): PdPoint {
  let acc = 0;
  for (let i = 0; i < PD_MEDIAN.length - 1; i++) {
    const l = segLen(i);
    if (s <= acc + l || i === PD_MEDIAN.length - 2) {
      const t = Math.max(0, Math.min(l, s - acc)) / l, [ax, az, ah] = PD_MEDIAN[i], [bx, bz, bh] = PD_MEDIAN[i + 1];
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: (bx - ax) / l, tz: (bz - az) / l, half: ah + (bh - ah) * t };
    }
    acc += l;
  }
  return { x: PD_MEDIAN[0][0], z: PD_MEDIAN[0][1], tx: 1, tz: 0, half: PD_MEDIAN[0][2] };
}
export function pdLength(): number {
  let l = 0;
  for (let i = 0; i < PD_MEDIAN.length - 1; i++) l += segLen(i);
  return l;
}
/** Station along PD_MEDIAN of the point nearest to (x, z), and its distance from the line (signed: + = south side). */
export function pdStation(x: number, z: number): { s: number; d: number } {
  let best = { s: 0, d: Infinity }, acc = 0;
  for (let i = 0; i < PD_MEDIAN.length - 1; i++) {
    const [ax, az] = PD_MEDIAN[i], [bx, bz] = PD_MEDIAN[i + 1], vx = bx - ax, vz = bz - az, l = Math.hypot(vx, vz);
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (l * l))), d = Math.hypot(ax + vx * t - x, az + vz * t - z);
    if (d < Math.abs(best.d)) best = { s: acc + t * l, d: d * (Math.sign(vx * (z - az) - vz * (x - ax)) || 1) };
    acc += l;
  }
  return best;
}
/** True on the median itself (between the two kerbs), `pad` metres more on each side. */
export function pdOnMedian(x: number, z: number, pad = 0): boolean {
  if (!pdEnabled() || x < PD_MEDIAN[0][0] - 12 || x > PD_MEDIAN[PD_MEDIAN.length - 1][0] + 12) return false;
  const q = pdStation(x, z);
  return Math.abs(q.d) <= pdAt(q.s).half + pad;
}

const inChunk = (cx: number, cz: number, x: number, z: number) => Math.floor(x / CHUNK_SIZE) === cx && Math.floor(z / CHUNK_SIZE) === cz;
/** Stations from s0 in steps of `step` up to the end of the median less `tail`. */
function stations(s0: number, step: number, tail: number): number[] {
  const out: number[] = [], L = pdLength();
  for (let s = s0; s <= L - tail + 1e-6; s += step) out.push(s);
  return out;
}
export const pdTreeStations = (): number[] => stations(PD_TREE_0, PD_TREE_STEP, 12);
export const pdLanternStations = (): number[] => stations(PD_LANTERN_0, PD_LANTERN_STEP, 30);

/** The rain trees of the median that stand in chunk (cx, cz): world metres. Empty with the place off. */
export function pdTrees(cx: number, cz: number): { x: number; z: number; s: number }[] {
  if (!pdEnabled() || !PD_KEYS.includes(`${cx}_${cz}`)) return [];
  return pdTreeStations().map((s) => ({ ...pdAt(s), s })).filter((p) => inChunk(cx, cz, p.x, p.z)).map(({ x, z, s }) => ({ x, z, s }));
}
/** Hedges (from, to along the median) and pots of chunk (cx, cz), by the station of their middle. */
export function pdPlanting(cx: number, cz: number): { hedges: [number, number][]; pots: number[] } {
  const hedges: [number, number][] = [], pots: number[] = [];
  if (!pdEnabled() || !PD_KEYS.includes(`${cx}_${cz}`)) return { hedges, pots };
  const L = pdLength();
  for (const t of pdTreeStations()) {
    const h0 = t + PD_HEDGE[0], h1 = Math.min(t + PD_HEDGE[1], L - 4), m = pdAt((h0 + h1) / 2), p = pdAt(t + PD_POT);
    if (h1 - h0 > 3 && inChunk(cx, cz, m.x, m.z)) hedges.push([h0, h1]);
    if (t + PD_POT < L - 3 && inChunk(cx, cz, p.x, p.z)) pots.push(t + PD_POT);
  }
  return { hedges, pots };
}
/** Lantern strings of chunk (cx, cz): station, and how far each end is from the median's centre (north, south). */
export function pdLanterns(cx: number, cz: number): { s: number; north: number; south: number }[] {
  if (!pdEnabled() || !PD_KEYS.includes(`${cx}_${cz}`)) return [];
  return pdLanternStations().map((s) => ({ s, p: pdAt(s) })).filter(({ p }) => inChunk(cx, cz, p.x, p.z)).map(({ s, p }) => ({ s, north: p.half + PD_ROAD + PD_REACH[0], south: p.half + PD_ROAD + PD_REACH[1] }));
}

/** True for a lamp post of the map's street furniture that stands on this median: drawn as a twin-globe post. */
export function pdMedianLamp(x: number, z: number): boolean {
  if (!pdEnabled()) return false;
  if (pdOnMedian(x, z, 1.2)) return true;
  // the gate's island, east of the line's last point
  const n = PD_MEDIAN.length, [ax, az] = PD_MEDIAN[n - 2], [bx, bz] = PD_MEDIAN[n - 1], l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l;
  const along = (x - bx) * tx + (z - bz) * tz, side = (x - bx) * -tz + (z - bz) * tx;
  return along > 0 && along < 34 && Math.abs(side) < 6;
}

/** True for the two carriageways: bays and arrows instead of a lane line (where pdBayAt says so). */
export function pdBayWay(id: number): boolean { return pdEnabled() && (id === PD_EAST || id === PD_WEST); }
/**
 * Station along PD_MEDIAN of a point of one of the two carriageways' centre lines, and whether parking bays are painted
 * there. Null for any other road, away from the median and with the place off. The station runs eastwards whichever
 * way the traffic goes.
 */
export function pdPaintAt(id: number, x: number, z: number): { s: number; bays: boolean } | null {
  if (!pdBayWay(id)) return null;
  const q = pdStation(x, z);
  if (Math.abs(q.d) > 9) return null;
  return { s: q.s, bays: q.s >= PD_BAYS[0] && q.s <= PD_BAYS[1] };
}
/** Arrow stations of a carriageway (the westbound lane's are shifted so the two never lie side by side). */
export const pdArrows = (id: number): number[] => (id === PD_WEST ? PD_ARROWS.map((s) => s + 30) : PD_ARROWS);

// ---- the lots next to the gate, from the photographs ----
export interface PdLot { wall: number; upper: number; parapet?: number; ac?: boolean; ph: string }
const lot = (wall: number, upper: number, ph: string, parapet?: number, ac = false): PdLot => ({ wall, upper, parapet, ac, ph });
const run = (from: number, to: number, l: PdLot): Record<number, PdLot> => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, l]));
const YELLOW = lot(0xf0c63a, TILE.upperCasement, '02, 06'), TIAN_LEE = lot(0xe6dba6, TILE.upperArched, '01, 18');
const OLD = [lot(0xcfc8b8, TILE.upperLouvre, '06', undefined, true), lot(0xb9b2a6, TILE.upperCasement, '06', undefined, true)];
const WHITE3 = lot(0xf1f0ea, TILE.upperCasement, '02', 0.36, true), PINK3 = lot(0xdf5c98, TILE.upperLouvre, '02');
const CREAM = [lot(0xf0ede2, TILE.upperCasement, '02, 06', 0.54, true), lot(0xe7e0cf, TILE.upperCasement, '02, 06', 0.54, true)];
const BRICK = lot(0x9c4d3e, TILE.upperCasement, '02', 0.54, true);
/**
 * "<building>:<edge>" -> lot (0 at the edge's first vertex) -> paint and upper windows, read from east-padungan-NN.
 * Verified form, position good to a lot or two (the photographs look along the street): every other lot keeps the
 * M5 rule (Approximate).
 *  north side, west to east: a white three-storey block with window bands, a pink three-storey house with shutters
 *  (-02); the yellow corner house, older grey two-storey shops (-06); the cream corner house with three round-headed
 *  windows and the Tian Lee coffee shop (-01, and from behind in -18);
 *  south side (lot 0 is the east end): cream flat-topped two-storey shops with wide windows (-06, -02), a brick-red
 *  block with a white band among them (-02).
 */
export const PD_LOTS: Record<string, Record<number, PdLot>> = {
  '236525825:2': { ...run(0, 2, WHITE3), ...run(3, 4, PINK3) },
  '236525827:1': { ...run(0, 1, YELLOW), 2: OLD[0], 3: OLD[1], 4: OLD[0], 5: OLD[1], ...run(6, 7, TIAN_LEE) },
  '236525824:3': { 0: CREAM[0], 1: CREAM[0], 2: CREAM[1], 3: CREAM[0], 4: CREAM[0], 5: CREAM[1], 6: CREAM[1], 7: CREAM[0] },
  '236525828:3': { 0: CREAM[1], 1: CREAM[0], ...run(2, 4, BRICK), 5: CREAM[0], 6: CREAM[1] },
};
/** The photographed look of one lot; undefined for every other lot and with the place off. */
export function pdLot(id: number, edge: number, unit: number): PdLot | undefined { return pdEnabled() ? PD_LOTS[`${id}:${edge}`]?.[unit] : undefined; }

/** The block with the white and the pink three-storey houses (east-padungan-02): mapped without levels, drawn as two storeys. */
export const PD_TALL = 236525825, PD_TALL_H = 11.6;
/** Chunk correction at load (worker/chunkData.ts): that block's three storeys. Nothing with the street fix off. */
export function patchPadunganData(data: { cx: number; cz: number; buildings: { id: number; h: number; a?: { lv: number } }[] }): void {
  if (!pdEnabled() || !PD_KEYS.includes(`${data.cx}_${data.cz}`)) return;
  for (const b of data.buildings) if (b.id === PD_TALL && b.a) { b.h = Math.max(b.h, Math.round(PD_TALL_H * QUANT)); b.a.lv = 3; }
}
