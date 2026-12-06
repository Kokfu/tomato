// Street fix round 2, place 12: Jalan Padungan east of the gate, the dual carriageway from the Jalan Petanak junction
// to where the road turns south (about 700 m, chunks 6_2 to 9_2).
// Pure (no three.js): the mesh builder (PadunganEastMesh.ts), the kerb generator, the lamp posts, the tree pass, the
// chunk patch and the unit tests read the same numbers.
//
// WHAT IS REAL (OpenStreetMap, unchanged): the two one-way carriageways (way 1198221692 eastbound on the north side,
// way 1150131285 westbound on the south side), their centre lines 11.2 to 16.4 m apart; Jalan Datuk Wee Kheng Chiang,
// the shops' service road, 20 to 25 m north of the eastbound carriageway; the footbridge (way 232143130); the bus stops.
// VERIFIED (measured, Meta / WRI canopy height map): crown tops of 12 to 16 m in a row 1.6 m behind the north kerb
// between stations 280 and 640.
// VERIFIED FORM (docs/research/street-photos/03-padungan-east.md section 2: east-padungan-07 .. -12, -15, -16,
// Mapillary dashcam, addx, 2019-07-08 and -09, CC BY-SA 4.0):
//  - north of the eastbound carriageway: a kerb painted in black and white blocks, then grass (no paved footpath at the
//    kerb, no lamp columns), very large rain trees standing in the grass right behind the kerb, clumps of feathery
//    palms further back, a narrow footpath through the grass, a bus shelter with a curved roof beside it (-08, -09,
//    -10, -11, -15);
//  - the median: a clipped hedge along its kerb with gaps, and behind it bushy palms, dark red cordylines, round
//    clipped bushes and a few tall columnar trees; lamp columns stand at its edges, one row for each carriageway, with
//    a short arm and a pair of banners on the column (-08, -09, -10, -11, -16);
//  - the footbridge: a flat deck on buff-yellow piers with flared heads, a long flat roof with a deep pale fascia on
//    thin steel posts, planters along the deck's edge, and a straight stair that comes down westwards along the road on
//    the north side, on a pier of its own (-11; the roof's whole length in -12).
// APPROXIMATE: where each hedge, clump and tree of the median stands (placed by rule); which measured tops are one
// rain tree, and its spread; the two rain trees and the palm clumps west of station 280, where the height map holds no
// tops and the photographs (-10, -11) show them; the footpath's line; every dimension of the footbridge (read off -11
// against the cars under it), that its deck reaches 4.6 m past the north kerb (the mapped way ends at the kerb).
// INFERRED: the south stair (no photograph shows it; it runs east, away from the side road's mouth).
// NOT REPRODUCED: the Shell station of -12 (no footprint is mapped), the steel fence behind the verge of -15, the
// banners' wording, the fence and marquees of the stadium (-16).
import { CHUNK_SIZE, QUANT } from '../config.ts';
import { crownRadius } from '../canopy.ts';
import { streetFixEnabled } from './streetfix.ts';

let peOff: boolean | null = null;
/** `?pefix=0` is a diagnostic (not a flag): it leaves this place out and keeps the rest of the street fix. */
export function peEnabled(): boolean {
  if (peOff === null) peOff = /[?&]pefix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !peOff;
}
/** Tests and tools: leave place 12 out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setPadunganEastOff(v: boolean | null): void { peOff = v; }

/** The two carriageways (OSM ways) and half their drawn width (`rw` 6.8 m). */
export const PE_EAST = 1198221692, PE_WEST = 1150131285, PE_HW = 3.4;
export const PE_KEYS = ['6_2', '7_2', '8_2', '9_2'];
/**
 * The eastbound carriageway's mapped centre line every 20 m from its west end, with the distance to the westbound
 * one's centre line there (x, z, gap). tools/dev/street-fix/pe-survey.mts --line prints it; the unit test checks it
 * against the map. Stations (`s`) are metres along this line; `d` is metres to its right (south): the median lies at
 * d = PE_HW .. gap - PE_HW, the north kerb at d = -PE_HW.
 */
export const PE_LINE: [number, number, number][] = [
  [1687.3, 580.2, 15.2], [1700.6, 595.0, 11.7], [1717.4, 605.8, 13.0], [1734.9, 615.6, 12.1], [1753.2, 623.5, 12.8], [1771.6, 631.4, 13.4], [1789.7, 640.0, 13.3],
  [1808.4, 646.9, 13.5], [1827.7, 652.2, 15.5], [1847.5, 655.0, 16.4], [1867.3, 657.8, 16.2], [1887.1, 660.1, 16.2], [1907.0, 662.1, 15.9], [1926.9, 664.0, 15.5],
  [1946.8, 666.0, 15.1], [1966.7, 668.1, 14.7], [1986.6, 670.1, 14.2], [2006.5, 672.1, 13.8], [2026.4, 674.1, 13.4], [2046.3, 676.1, 13.0], [2066.2, 678.4, 12.3],
  [2086.1, 680.5, 11.8], [2106.0, 682.1, 11.8], [2126.0, 683.7, 11.8], [2145.9, 685.3, 11.5], [2165.8, 686.8, 11.2], [2185.8, 688.3, 11.2], [2205.7, 689.8, 11.5],
  [2225.7, 691.3, 11.7], [2245.6, 692.6, 12.2], [2265.6, 693.3, 13.3], [2285.5, 695.6, 13.2], [2305.4, 696.2, 14.8], [2325.4, 696.3, 17.4], [2345.4, 696.7, 22.3],
  [2365.4, 697.3, 28.0], [2385.2, 699.8, 33.1],
];
/** Stations: the median's planting; the grass verge at the north kerb; the footpath through the strip. */
export const PE_MEDIAN: [number, number] = [26, 646], PE_VERGE: [number, number] = [138, 700], PE_PATH: [number, number] = [150, 690];
/** The verge's grass behind the kerb, the footpath's line and width (metres north of the kerb), the kerb strip of the median. */
/** The footbridge's station: nothing tall is planted on the median within PE_BRIDGE_CLEAR metres of it. */
export const PE_BRIDGE_S = 165, PE_BRIDGE_CLEAR = 11;
export const PE_VERGE_W = 3.2, PE_PATH_D = 6.6, PE_PATH_W = 1.5, PE_MEDIAN_KERB = 0.55;
/** West of this station the median is plain grass behind its kerb (east-padungan-12); the hedge and the planting begin 60 m before the footbridge. */
export const PE_PLANT0 = 104;

export interface PePoint { x: number; z: number; tx: number; tz: number; gap: number }
const segLen = (i: number) => Math.hypot(PE_LINE[i + 1][0] - PE_LINE[i][0], PE_LINE[i + 1][1] - PE_LINE[i][1]);
/** Point, unit tangent (eastwards) and gap at station s along PE_LINE (clamped to its ends). */
export function peAt(s: number): PePoint {
  let acc = 0;
  for (let i = 0; i < PE_LINE.length - 1; i++) {
    const l = segLen(i);
    if (s <= acc + l || i === PE_LINE.length - 2) {
      const t = Math.max(0, Math.min(l, s - acc)) / l, [ax, az, ag] = PE_LINE[i], [bx, bz, bg] = PE_LINE[i + 1];
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: (bx - ax) / l, tz: (bz - az) / l, gap: ag + (bg - ag) * t };
    }
    acc += l;
  }
  return { x: PE_LINE[0][0], z: PE_LINE[0][1], tx: 1, tz: 0, gap: PE_LINE[0][2] };
}
/** World point at station s, d metres to the right (south) of the eastbound centre line. */
export function pePoint(s: number, d: number): [number, number] { const p = peAt(s); return [p.x - p.tz * d, p.z + p.tx * d]; }
/** Station along PE_LINE of the point nearest to (x, z) and its signed distance from the line (+ = south). */
export function peStation(x: number, z: number): { s: number; d: number } {
  let best = { s: 0, d: Infinity }, acc = 0;
  for (let i = 0; i < PE_LINE.length - 1; i++) {
    const [ax, az] = PE_LINE[i], [bx, bz] = PE_LINE[i + 1], vx = bx - ax, vz = bz - az, l = Math.hypot(vx, vz);
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (l * l))), d = Math.hypot(ax + vx * t - x, az + vz * t - z);
    if (d < Math.abs(best.d)) best = { s: acc + t * l, d: d * (Math.sign(vx * (z - az) - vz * (x - ax)) || 1) };
    acc += l;
  }
  return best;
}
const BOX = { x0: PE_LINE[0][0] - 40, x1: PE_LINE[PE_LINE.length - 1][0] + 40, z0: 540, z1: 760 };
const inBox = (x: number, z: number): boolean => x >= BOX.x0 && x <= BOX.x1 && z >= BOX.z0 && z <= BOX.z1;
const inChunk = (cx: number, cz: number, x: number, z: number) => Math.floor(x / CHUNK_SIZE) === cx && Math.floor(z / CHUNK_SIZE) === cz;
/** A number in [0, 1) from two integers (the same in every chunk and on every preset). */
export const peHash = (a: number, b: number): number => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

// ---- the north kerb: grass, no footpath ----------------------------------------------------------------------------------
/**
 * Width of the grass behind a kerb at this point of it, or 0: the north kerb of the eastbound carriageway along the
 * strip (VERIFIED -08 .. -11, -15: a painted kerb, then grass with the trees in it).
 */
export function peVergeWidth(wx: number, wz: number): number {
  if (!peEnabled() || !inBox(wx, wz)) return 0;
  const q = peStation(wx, wz);
  return q.s >= PE_VERGE[0] && q.s <= PE_VERGE[1] && q.d < -PE_HW + 0.4 && q.d > -PE_HW - 1.2 ? PE_VERGE_W : 0;
}

// ---- lamp columns -------------------------------------------------------------------------------------------------------
/**
 * What becomes of a generated lamp post here: 'drop' for the twin-arm columns in the middle of the median and the
 * columns on the outer kerbs (VERIFIED -08 .. -11, -16: the only columns stand at the median's two edges), 'banner' for
 * the columns at the median's edges (a pair of banners on each), null for every other lamp.
 */
export function peLamp(wx: number, wz: number, twin: boolean): 'drop' | 'banner' | null {
  if (!peEnabled() || !inBox(wx, wz)) return null;
  const q = peStation(wx, wz), gap = peAt(q.s).gap;
  if (q.s < PE_MEDIAN[0] || q.s > PE_VERGE[1]) return null;
  const onMedian = q.d > PE_HW - 0.3 && q.d < gap - PE_HW + 0.3 && q.s <= PE_MEDIAN[1] + 30;
  if (onMedian) return twin ? 'drop' : 'banner';
  if (twin) return null;
  // the outer kerbs: north of the eastbound carriageway along the verge, south of the westbound one beside the median
  if (q.d < -PE_HW && q.d > -PE_HW - 2.2 && q.s >= PE_VERGE[0]) return 'drop';
  if (q.d > gap + PE_HW && q.d < gap + PE_HW + 2.2 && q.s >= PE_VERGE[0] && q.s <= PE_MEDIAN[1]) return 'drop';
  return null;
}
/** True for a bus shelter on the strip: drawn with the curved roof of -08 and -10, on a paved pad. */
export function peShelter(wx: number, wz: number): boolean {
  if (!peEnabled() || !inBox(wx, wz)) return false;
  const q = peStation(wx, wz);
  return q.s >= PE_VERGE[0] && q.s <= PE_VERGE[1] && q.d < -PE_HW && q.d > -22;
}

// ---- the median's planting ----------------------------------------------------------------------------------------------
/** Hedge: how far its middle is from the median's kerb face, its half width and height; one run and the break after it. */
export const PE_HEDGE = { off: 1.25, half: 0.5, h: 0.95, run: 13, gap: 3, piece: 4.33 } as const;
export type PePlantKind = 'palm' | 'cordyline' | 'bush' | 'column';
export interface PePlant { kind: PePlantKind; s: number; d: number; r: number; h: number; k: number }
/** Clear width of the median at station s (between the two kerb strips). */
export const peMedianClear = (s: number): number => peAt(s).gap - 2 * PE_HW - 2 * PE_MEDIAN_KERB;
/**
 * The hedge pieces of the median whose middle lies in chunk (cx, cz): station of the middle, d of the middle, length.
 * Two rows (one behind each kerb) in runs of PE_HEDGE.run metres with a break after each; the south row's runs are
 * shifted by half a period, so the two rows' breaks never face each other.
 */
export function peHedges(cx: number, cz: number): { s: number; d: number; len: number }[] {
  const out: { s: number; d: number; len: number }[] = [];
  if (!peEnabled() || !PE_KEYS.includes(`${cx}_${cz}`)) return out;
  const H = PE_HEDGE, period = H.run + H.gap, n = Math.round(H.run / H.piece), len = H.run / n;
  for (const row of [0, 1]) {
    for (let s0 = PE_MEDIAN[0] + (row ? period / 2 : 0); s0 + H.run <= PE_MEDIAN[1]; s0 += period) {
      if (s0 < PE_PLANT0) continue;
      for (let i = 0; i < n; i++) {
        const s = s0 + (i + 0.5) * len, gap = peAt(s).gap, d = row ? gap - PE_HW - H.off : PE_HW + H.off;
        if (peMedianClear(s) < 3.2) continue;
        const [x, z] = pePoint(s, d);
        if (inChunk(cx, cz, x, z)) out.push({ s, d, len });
      }
    }
  }
  return out;
}
/**
 * What grows along the middle of the median, every 8 m where it is wide enough, and in the breaks of the north hedge
 * (where the planting comes forward to the kerb in -09 and -10). The plants of chunk (cx, cz).
 */
export function pePlants(cx: number, cz: number): PePlant[] {
  const out: PePlant[] = [];
  if (!peEnabled() || !PE_KEYS.includes(`${cx}_${cz}`)) return out;
  const push = (p: PePlant) => { const [x, z] = pePoint(p.s, p.d); if (inChunk(cx, cz, x, z)) out.push(p); };
  for (let i = 0, s = PE_MEDIAN[0] + 4; s <= PE_MEDIAN[1] - 4; s += 8, i++) {
    const clear = peMedianClear(s), mid = peAt(s).gap / 2, k = peHash(i, 7), v = peHash(i, 23);
    if (clear < 3.2 || s < PE_PLANT0) continue;
    const tall: PePlantKind | null = k < 0.34 ? 'palm' : k < 0.58 ? 'cordyline' : k < 0.84 ? 'bush' : k < 0.92 ? 'column' : null;
    if (!tall) continue;
    const kind: PePlantKind = Math.abs(s - PE_BRIDGE_S) < PE_BRIDGE_CLEAR && (tall === 'palm' || tall === 'column') ? 'bush' : tall;
    // (a palm's fronds may reach over the kerb; everything else stays between the kerb strips)
    const fit = clear / 2 - 0.1, r = kind === 'palm' ? 1.5 + v * 0.5 : Math.min(fit, kind === 'cordyline' ? 0.8 + v * 0.3 : kind === 'bush' ? 0.8 + v * 0.45 : 0.62 + v * 0.2);
    const h = kind === 'palm' ? 2.9 + v * 1.5 : kind === 'cordyline' ? 1.7 + v * 0.8 : kind === 'bush' ? 1.15 + v * 0.5 : 8.5 + v * 3.5;
    push({ kind, s, d: mid + (peHash(i, 41) - 0.5) * Math.max(0, Math.min(1.6, clear - 4.2)), r, h, k: i });
  }
  // in each break of the north hedge: a low cordyline and a round bush at the kerb
  const period = PE_HEDGE.run + PE_HEDGE.gap;
  for (let j = 0, s0 = PE_MEDIAN[0]; s0 + period <= PE_MEDIAN[1]; s0 += period, j++) {
    const s = s0 + PE_HEDGE.run + PE_HEDGE.gap / 2;
    if (peMedianClear(s) < 3.2 || s0 < PE_PLANT0) continue;
    const v = peHash(j, 59);
    push({ kind: v < 0.5 ? 'cordyline' : 'bush', s, d: PE_HW + PE_HEDGE.off, r: v < 0.5 ? 0.7 : 0.75, h: v < 0.5 ? 1.5 + v : 0.95 + v * 0.4, k: 1000 + j });
  }
  return out;
}

// ---- trees --------------------------------------------------------------------------------------------------------------
/** The strip north of the eastbound carriageway in which the measured tops are the rain trees of the photographs. */
export const PE_STRIP = { s0: 130, s1: 720, d0: -22, d1: -PE_HW - 0.4 } as const;
/** `min`: a top at least this high seeds a rain tree; `reach`: it takes in the tops this close; `rMin`, `rMax`: its drawn radius. */
export const PE_RAIN = { min: 11, reach: 11, rMin: 8.5, rMax: 12.5 } as const;
export const chunkInEast = (cx: number, cz: number): boolean => PE_KEYS.includes(`${cx}_${cz}`);
const inStrip = (wx: number, wz: number): boolean => {
  if (!inBox(wx, wz)) return false;
  const q = peStation(wx, wz);
  return q.s >= PE_STRIP.s0 && q.s <= PE_STRIP.s1 && q.d >= PE_STRIP.d0 && q.d <= PE_STRIP.d1;
};
export interface PeTree { x: number; z: number; h: number; r: number }
/**
 * The strip's rain trees among a chunk's measured crown tops (`all`: chunk-local metres, as stored), as place 10's rule
 * for Padang Merdeka: the tallest tops seed a tree, each takes in the tops within reach (the lobes of its own crown)
 * and is drawn as wide as what it took in. `taken[i]`: that top is not drawn on its own.
 */
export function peRainTrees(all: readonly { x: number; z: number; h: number }[], cx: number, cz: number): { trees: PeTree[]; taken: boolean[] } {
  const taken = all.map(() => false), trees: PeTree[] = [], ox = cx * CHUNK_SIZE, oz = cz * CHUNK_SIZE;
  const inside = all.map((t) => inStrip(ox + t.x, oz + t.z));
  const order = all.map((_, i) => i).filter((i) => inside[i] && all[i].h >= PE_RAIN.min).sort((a, b) => all[b].h - all[a].h || a - b);
  for (const i of order) {
    if (taken[i]) continue;
    const seed = all[i];
    let far = 0;
    for (let j = 0; j < all.length; j++) {
      if (taken[j] || !inside[j]) continue;
      const d = Math.hypot(all[j].x - seed.x, all[j].z - seed.z);
      if (d <= PE_RAIN.reach) { taken[j] = true; far = Math.max(far, d + crownRadius(all[j].h) * 0.8); }
    }
    trees.push({ x: seed.x, z: seed.z, h: seed.h, r: Math.max(PE_RAIN.rMin, Math.min(PE_RAIN.rMax, far)) });
  }
  return { trees, taken };
}
export interface PeSite { s: number; d: number; kind: 'rain' | 'palm' | 'round'; top: number; r?: number }
/**
 * Trees placed by rule (APPROXIMATE positions, VERIFIED form):
 *  - two rain trees by the footbridge, where the height map holds no tops and -11 shows a trunk at the kerb under the
 *    bridge and another beyond it;
 *  - clumps of three feathery palms on the strip (-10: beside the bus shelter; -08, -09: between the rain trees);
 *  - on the median: a palm every 40 m and a round-headed tree every 80 m where it is 6 m wide or more (-08, -09, -16).
 */
export function peSites(): PeSite[] {
  const out: PeSite[] = [{ s: 157, d: -5.3, kind: 'rain', top: 17, r: 11 }, { s: 189, d: -5.6, kind: 'rain', top: 16, r: 10 }];
  for (const [s, d] of [[212, -10.5], [226, -13], [241, -10], [268, -12.5], [372, -11], [384, -12.5], [471, -10.5], [548, -11.5]] as const) {
    for (let k = 0; k < 3; k++) out.push({ s: s + [0, 1.1, -0.8][k], d: d + [0, 0.8, 1.0][k], kind: 'palm', top: 5 + peHash(s, k) * 1.8 });
  }
  for (let i = 0, s = PE_MEDIAN[0] + 20; s <= PE_MEDIAN[1] - 10; s += 40, i++) {
    if (peMedianClear(s) < 3.2 || s < PE_PLANT0 || Math.abs(s - PE_BRIDGE_S) < PE_BRIDGE_CLEAR) continue;
    const round = i % 2 === 1 && peMedianClear(s) >= 6;
    out.push({ s, d: peAt(s).gap / 2 + (peHash(i, 91) - 0.5) * Math.max(0, Math.min(1, peMedianClear(s) - 4.2)), kind: round ? 'round' : 'palm', top: round ? 8 + peHash(i, 3) * 2.5 : 6.5 + peHash(i, 5) * 2 });
  }
  return out;
}
/** The rule-placed trees of chunk (cx, cz), world metres. Empty with the place off. */
export function peTrees(cx: number, cz: number): (PeSite & { x: number; z: number })[] {
  if (!peEnabled() || !chunkInEast(cx, cz)) return [];
  return peSites().map((t) => { const [x, z] = pePoint(t.s, t.d); return { ...t, x, z }; }).filter((t) => inChunk(cx, cz, t.x, t.z));
}
/** True on the median between its kerbs (the generic planting of medians is left out there). */
export function peOnMedian(wx: number, wz: number): boolean {
  if (!peEnabled() || !inBox(wx, wz)) return false;
  const q = peStation(wx, wz);
  return q.s >= PE_MEDIAN[0] - 6 && q.s <= PE_MEDIAN[1] + 6 && q.d > PE_HW && q.d < peAt(q.s).gap - PE_HW;
}

// ---- the footbridge -------------------------------------------------------------------------------------------------------
/**
 * The covered footbridge. `a`, `b`: the mapped way's south and north ends (world metres). The deck is drawn from
 * `south` metres short of `a` to `north` metres past `b`, `deck` metres above the mapped ends' ground, `w` wide; from
 * each end a straight stair `run` metres long comes down along the road (the north one westwards, the south one
 * eastwards). The roof stands `roofH` above the deck and is `roofW` wide.
 */
export const PE_BRIDGE = {
  way: 232143130, key: '7_2', a: [1832.37, 677.73] as const, b: [1836.35, 650.07] as const,
  north: 4.6, south: -1.5, deck: 5.65, w: 2.2, run: 11.5, roofH: 2.75, roofW: 4.2, beam: 0.85,
} as const;
export interface PeBridge { sf: [number, number]; s: [number, number]; n: [number, number]; nf: [number, number]; u: [number, number]; piers: [number, number][] }
/** The bridge's plan: stair foot, landing, landing, stair foot (south to north, world metres), the deck's unit direction, the piers. */
export function peBridge(): PeBridge {
  const B = PE_BRIDGE, l = Math.hypot(B.b[0] - B.a[0], B.b[1] - B.a[1]), ux = (B.b[0] - B.a[0]) / l, uz = (B.b[1] - B.a[1]) / l;
  const s: [number, number] = [B.a[0] - ux * B.south, B.a[1] - uz * B.south], n: [number, number] = [B.b[0] + ux * B.north, B.b[1] + uz * B.north];
  const t = peAt(peStation(n[0], n[1]).s);
  const nf: [number, number] = [n[0] - t.tx * B.run, n[1] - t.tz * B.run], sf: [number, number] = [s[0] + t.tx * B.run, s[1] + t.tz * B.run];
  // piers: under each landing, and one at the median's north edge (-11)
  const qn = peStation(n[0], n[1]), m = pePoint(qn.s, PE_HW + PE_MEDIAN_KERB + 0.9);
  // the pier at the median stands on the deck's axis: the point of the axis nearest to m
  const k = (m[0] - s[0]) * ux + (m[1] - s[1]) * uz;
  return { sf, s, n, nf, u: [ux, uz], piers: [s, [s[0] + ux * k, s[1] + uz * k], n] };
}
/**
 * Chunk correction at load (worker/chunkData.ts): the footbridge's way and its walkable decks take the photographed
 * form (a level deck with a stair at each end) in place of the mapped line's ramp to a point. Nothing with the place off.
 */
export function patchPadunganEastData(data: { cx: number; cz: number; roads: { id: number; p: number[]; e?: number[] }[]; decks?: number[] }): void {
  if (!peEnabled() || `${data.cx}_${data.cz}` !== PE_BRIDGE.key) return;
  const r = data.roads.find((q) => q.id === PE_BRIDGE.way);
  if (!r?.e || r.p.length !== 6) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, P = peBridge();
  const gs = r.e[0], gn = r.e[r.e.length - 1], top = Math.round(Math.max(gs, gn) + PE_BRIDGE.deck * QUANT);
  const q = (p: [number, number]): [number, number] => [Math.round((p[0] - ox) * QUANT), Math.round((p[1] - oz) * QUANT)];
  const pts = [q(P.sf), q(P.s), q(P.n), q(P.nf)], e = [gs, top, top, gn], hw = Math.round((PE_BRIDGE.w / 2) * QUANT);
  if (data.decks) {
    // the way's own deck segments (they start and end on its mapped vertices) make way for the three new ones
    const old = r.p, keep: number[] = [];
    const onWay = (x: number, z: number) => { for (let i = 0; i < old.length; i += 2) if (old[i] === x && old[i + 1] === z) return true; return false; };
    for (let i = 0; i < data.decks.length; i += 7) if (!(onWay(data.decks[i], data.decks[i + 1]) && onWay(data.decks[i + 3], data.decks[i + 4]))) keep.push(...data.decks.slice(i, i + 7));
    for (let i = 0; i < 3; i++) keep.push(pts[i][0], pts[i][1], e[i], pts[i + 1][0], pts[i + 1][1], e[i + 1], hw);
    data.decks = keep;
  }
  r.p = pts.flat();
  r.e = e;
}
/** True for the footbridge's way with the place on: PadunganEastMesh draws its structure, not the generic bridge builder. */
export const peBridgeWay = (id: number): boolean => id === PE_BRIDGE.way && peEnabled();
