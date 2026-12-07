// Street fix round 3, priority 2c: the Cat Column junction's leftovers (docs/realism/street-fix/cat-junction/NOTES.md;
// gaps from ../padungan-cats/GAPS.md rows 10 and 11). Pure (no three.js): the chunk patch, the landmark model, the
// road paint, the collision world and the unit tests read the same tables.
//
// VERIFIED FORM (docs/research/street-photos/03-padungan-east.md; east-padungan-17, Wikimedia Commons, Marufish,
// 2015-05-13, CC BY-SA 2.0; east-padungan-03, Mapillary dashcam, ronny_mile, 2018-05-21, CC BY-SA 4.0):
//  - north-west of the column, on the corner of the block, a white hall with its gable end to the junction: steep
//    red-brown roof, dark blue-grey bargeboards, tall pointed windows in dark blue-grey frames high in the wall, a dark
//    string course under them, a plain white lower wall with a door (-17);
//  - west of the junction (-03): a zebra crossing of white bars across Jalan Padungan just past the mouth of Jalan
//    Song Thian Cheok, from the kerbed island in the mouth to the far kerb; a single yellow line along the left
//    (south) kerb from the junction to that mouth.
// WHAT IS REAL: the block the hall belongs to (OSM way 236513587, commercial, mapped as one outline) and its corner;
// Jalan Padungan (way 1535315127) and the mouth of Jalan Song Thian Cheok (way 69065599) (OpenStreetMap contributors,
// ODbL).
// APPROXIMATE: the hall's size (12 m of gable along the block's east face, 18 m deep along the street: no footprint of
// its own is mapped, and -17 shows it from one side), its heights (eaves 6.6 m, ridge 11 m, against the doors and the
// hotel's storeys), the number and size of its windows; where the zebra lies (34 m from the junction node, read off
// -03 against the side street's mouth), its bar size and pitch; where the yellow line ends.
// NOT DRAWN: the hall's door details, signs and lettering of any kind, the traffic signals (they carry the traffic
// logic: a signal at this junction belongs to the signals data, not to a hand-built place).
import { CHUNK_SIZE, QUANT } from '../config.ts';
import { m5Enabled } from './m5.ts';
import { ctEnabled } from './padunganCats.ts';

let off: boolean | null = null;
/**
 * `?cjfix=0` is a diagnostic (not a flag): it leaves this item out and keeps the rest of the street fix (place 11
 * included). The hall is drawn by the Cat Column's landmark model, so it needs that place (and `m5`) on.
 */
export function cjEnabled(): boolean {
  if (off === null) off = /[?&]cjfix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return ctEnabled() && m5Enabled() && !off;
}
/** Tests and tools: leave this item out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setCatJunctionOff(v: boolean | null): void { off = v; }

// ---- the hall -------------------------------------------------------------------------------------------------------
/** The block the hall is cut from, its chunk, and the index of its corner on the junction (between its street face and its east face). */
export const CJ_BLOCK = 236513587, CJ_KEY = '4_0', CJ_CORNER = 2;
/**
 * The hall: `w` along the block's east face from the corner (the gable end), `d` along its street face (the depth),
 * eaves and ridge above the ground, overhang at the eaves and at the gables, the string course, the pointed windows'
 * sill and spring heights and width.
 */
export const CJ_HALL = { w: 12, d: 18, eave: 6.6, ridge: 11, overEave: 0.55, overGable: 0.3, string: 3.3, sill: 3.8, spring: 5.9, win: 0.95 } as const;
export const CJ_COLOURS = { wall: 0xeeece6, roof: 0x7a3b2e, trim: 0x3a4656, glass: 0x25303b, door: 0x5a4a3e, plinth: 0xc9c6bd } as const;

export interface Hall {
  /** Corners in world metres: the junction corner, along the east face, then back along the street face. */
  a: [number, number]; b: [number, number]; c: [number, number]; d: [number, number];
  /** Unit vectors from the corner along the east face (u) and along the street face (v). */
  u: [number, number]; v: [number, number];
}

/** The hall's corners from the block's outer ring (chunk-local centimetres, as in the data), in world metres. */
export function hallFrom(ring: readonly number[], cx: number, cz: number): Hall {
  const n = ring.length / 2, k = CJ_CORNER, ox = cx * CHUNK_SIZE, oz = cz * CHUNK_SIZE;
  const P = (i: number): [number, number] => [ox + ring[((i + n) % n) * 2] / QUANT, oz + ring[((i + n) % n) * 2 + 1] / QUANT];
  const a = P(k), east = P(k + 1), street = P(k - 1);
  const unit = (p: [number, number]): [number, number] => { const l = Math.hypot(p[0] - a[0], p[1] - a[1]); return [(p[0] - a[0]) / l, (p[1] - a[1]) / l]; };
  const u = unit(east), v = unit(street), H = CJ_HALL;
  return { a, b: [a[0] + u[0] * H.w, a[1] + u[1] * H.w], c: [a[0] + u[0] * H.w + v[0] * H.d, a[1] + u[1] * H.w + v[1] * H.d], d: [a[0] + v[0] * H.d, a[1] + v[1] * H.d], u, v };
}

/** Block 236513587's outline as mapped (chunk 4_0, local centimetres): the hall is cut from it, the patch checks it. */
export const CJ_BLOCK_RING: readonly number[] = [2682, 18576, 2563, 20889, 6801, 23051, 7158, 20222, 5189, 19377, 5189, 19733];
const HALL = hallFrom(CJ_BLOCK_RING, 4, 0);
/** The hall (null with the item off). */
export function cjHall(): Hall | null { return cjEnabled() ? HALL : null; }

/**
 * Chunk correction at load (district/padunganCats.ts patchCatsData, worker/chunkData.ts): the hall's corner is cut out
 * of block 236513587, which keeps the rest of its outline (its street face now starts at the hall's back wall). The
 * hall itself is not a data building: the Cat Column's landmark model draws it and its walls block (cjObstacles).
 */
export function patchCatJunction(data: { cx: number; cz: number; buildings: { id: number; r: number[][] }[] }): void {
  if (!cjEnabled() || `${data.cx}_${data.cz}` !== CJ_KEY) return;
  const b = data.buildings.find((q) => q.id === CJ_BLOCK);
  // only the outline as mapped (not one patched already, nor a different one in a later data build)
  if (!b || b.r[0].length !== CJ_BLOCK_RING.length || b.r[0].some((v, i) => v !== CJ_BLOCK_RING[i])) return;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, h = HALL, k = CJ_CORNER, r = b.r[0];
  const L = (p: [number, number]) => [Math.round((p[0] - ox) * QUANT), Math.round((p[1] - oz) * QUANT)];
  b.r[0] = [...r.slice(0, k * 2), ...L(h.d), ...L(h.c), ...L(h.b), ...r.slice((k + 1) * 2)];
}

/** Collision of the hall's walls when its chunk is built (world-metre rings). */
export function cjObstacles(data: { cx: number; cz: number }): { ring: number[]; h: number }[] {
  const h = cjHall();
  if (!h || `${data.cx}_${data.cz}` !== CJ_KEY) return [];
  return [{ ring: [...h.a, ...h.b, ...h.c, ...h.d], h: CJ_HALL.eave }];
}

// ---- the paint west of the junction -----------------------------------------------------------------------------------
/** Jalan Padungan west of the junction (way 1535315127): its line from the junction node (world metres), its carriageway width. */
export const CJ_ROAD = { way: 1535315127, line: [[1081.7, 242.9], [1067.9, 235.6], [1054.6, 229.5], [1027.3, 214.0]] as readonly (readonly [number, number])[], width: 6.8 } as const;
/** The zebra: station from the junction node, bar length (along the road), bar width and pitch (across), clear of the kerbs. */
export const CJ_ZEBRA = { s: 34, len: 3.0, bar: 0.42, pitch: 0.8, clear: 0.35 } as const;
/** The yellow line: from and to (stations), its offset from the road's centre to the left (south) side, its width. */
export const CJ_YELLOW = { s0: 1.5, s1: 25.5, off: 3.05, width: 0.11 } as const;

/** Point at station s on the road's line, offset b metres to the left of the direction of travel (west), with the unit tangent. */
export function cjRoadPoint(s: number, b: number): { x: number; z: number; tx: number; tz: number } {
  const P = CJ_ROAD.line;
  let i = 0, d = s;
  for (; i < P.length - 2; i++) {
    const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
    if (d <= l) break;
    d -= l;
  }
  const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), tx = (P[i + 1][0] - P[i][0]) / l, tz = (P[i + 1][1] - P[i][1]) / l;
  // left of travel, with x east and z south: (tz, -tx)
  return { x: P[i][0] + tx * d + tz * b, z: P[i][1] + tz * d - tx * b, tx, tz };
}

/** The zebra's bars as quads (world metres, four corners each). */
export function cjZebraBars(): [number, number][][] {
  const Z = CJ_ZEBRA, hw = CJ_ROAD.width / 2 - Z.clear, out: [number, number][][] = [];
  const n = Math.floor((2 * hw - Z.bar) / Z.pitch) + 1, b0 = -((n - 1) * Z.pitch) / 2;
  for (let k = 0; k < n; k++) {
    const b = b0 + k * Z.pitch, q = (s: number, bb: number): [number, number] => { const p = cjRoadPoint(s, bb); return [p.x, p.z]; };
    out.push([q(Z.s - Z.len / 2, b - Z.bar / 2), q(Z.s + Z.len / 2, b - Z.bar / 2), q(Z.s + Z.len / 2, b + Z.bar / 2), q(Z.s - Z.len / 2, b + Z.bar / 2)]);
  }
  return out;
}

/** The yellow line in pieces of at most 1.5 m (world metres, four corners each). */
export function cjYellowLine(): [number, number][][] {
  const Y = CJ_YELLOW, n = Math.ceil((Y.s1 - Y.s0) / 1.5), l = (Y.s1 - Y.s0) / n, out: [number, number][][] = [];
  const q = (s: number, b: number): [number, number] => { const p = cjRoadPoint(s, b); return [p.x, p.z]; };
  for (let i = 0; i < n; i++) {
    const s0 = Y.s0 + i * l, s1 = s0 + l;
    out.push([q(s0, Y.off - Y.width / 2), q(s1, Y.off - Y.width / 2), q(s1, Y.off + Y.width / 2), q(s0, Y.off + Y.width / 2)]);
  }
  return out;
}
