// N3-M2: Medan Niaga Satok and its weekend market (pure geometry: the model builder, the collision world and the sign
// pass read it). Method: kuching-district (docs/night3/m2/satok.md has the references and the honesty table).
//
// WHAT IS REAL (OpenStreetMap): the marketplace (way 235781083, amenity=marketplace, "Medan Niaga Satok"), the outlines
// and names of its blocks (B Wet Market 235779276, C Dry Market 235777840, D Plaza & Cafetaria 235780033, E Benteng
// Food Court 235777808), the car parks inside it (amenity=parking) and the service roads through them.
// VERIFIED FORM (Medelam, "Medan Niaga Satok.jpg", 2024, CC BY-SA 4.0): the market halls carry tall pointed shell
// ("sail") roofs of ribbed grey metal, some red, over a low white block with a steel-truss canopy; the name hangs in
// white capitals on an orange-red board over an entrance between orange piers; white pyramid canopy tents stand on the
// car park beside it.
// APPROXIMATE, ALL THE REST: which blocks carry how many shells and their sizes; the board's place (the face of the
// wet market that the tour camera sees); the stalls (every position, the rows, the goods). The market is shown every
// day, not only at the weekend: the game has no day of the week.
import { CHUNK_SIZE, QUANT } from '../config.ts';
import type { ChunkData } from '../types.ts';
import { AREA_KINDS } from '../types.ts';
import { hash3 } from '../arch/frontage.ts';
import { placesEnabled } from './places3.ts';

/** The market blocks drawn as halls (OSM ids), with the number of shells along each. A (FAMA HQ, an office) stays generic. */
export const SATOK_HALLS: Record<number, { block: string; shells: number }> = {
  235779276: { block: 'B', shells: 3 },
  235777840: { block: 'C', shells: 3 },
  235780033: { block: 'D', shells: 1 },
  235777808: { block: 'E', shells: 3 },
};
export const SATOK_HALL_IDS = Object.keys(SATOK_HALLS).map(Number);
/** Chunks the model builder runs in: the halls' chunk and the chunk of the western car parks. */
export const SATOK_CHUNKS = ['-10_1', '-11_1'];
/** The mapped marketplace (OSM way 235781083), world metres. */
export const MARKET_RING = [-2483.7, 233.8, -2408.6, 304.1, -2446.8, 342.9, -2513.8, 398.6, -2475.3, 476.3, -2525.2, 500.3, -2758.6, 547.8, -2786.9, 480.4, -2562, 328.8];
/** Between the wet market (B) and the food court (E), world metres: the stalls nearest it are kept first. */
export const MARKET_MID: [number, number] = [-2545, 440];
/** Hall dimensions (metres above the hall's floor). */
export const HALL = { dado: 1.3, eave: 5.2, deck: 0.45, post: 0.35, postStep: 7.5 };
/**
 * Stall: canopy tent `w` x `w`, legs `leg` high, peak `peak`; rows run along STALL_AXIS in pairs back to back with an
 * aisle between pairs; `road` = clearance from a road's edge (room for the cars parked beside the aisle), `wall` from a
 * building; at most `max` per chunk (the triangle guide).
 */
export const STALL = { w: 3, leg: 2.25, peak: 3.05, aisle: 3.6, gapEvery: 5, road: 3.4, wall: 2.2, max: 44 };
/** Rows follow the long side of the wet market (its mapped edge 0), so they line up across a chunk border. */
export const STALL_AXIS: [number, number] = [0.5893, 0.8079];

export interface Stall {
  /** Centre (world metres), unit vector along the row, which way the table faces (+1/-1 across the row), a seed. */
  x: number; z: number; ax: number; az: number; face: number; seed: number;
}

const inRing = (x: number, z: number, r: ArrayLike<number>) => {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
};
const segDist = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
};

const cache = new WeakMap<ChunkData, Stall[]>();

/** The weekend-market stalls of a chunk (empty with `?places=0` or away from Satok). Same result every time. */
export function satokStalls(data: ChunkData): Stall[] {
  if (!placesEnabled() || !SATOK_CHUNKS.includes(`${data.cx}_${data.cz}`)) return [];
  const hit = cache.get(data);
  if (hit) return hit;
  const out: Stall[] = [];
  cache.set(data, out);
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, world = (p: number[]) => p.map((v, i) => (i % 2 ? oz : ox) + v / QUANT);
  const roads = data.roads.filter((r) => !(r.f & 2)).map((r) => ({ p: world(r.p), m: r.w / QUANT / 2 + STALL.road }));
  const blds = data.buildings.map((b) => world(b.r[0]));
  const [ax, az] = STALL_AXIS, bx = -az, bz = ax, half = STALL.w / 2, pitch = STALL.w * 2 + STALL.aisle;
  const parking = AREA_KINDS.indexOf('parking');
  const free = (x: number, z: number): boolean => {
    for (const r of roads) for (let i = 2; i < r.p.length; i += 2) if (segDist(x, z, r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1]) < r.m + half) return false;
    for (const b of blds) {
      if (inRing(x, z, b)) return false;
      for (let i = 0, j = b.length - 2; i < b.length; j = i, i += 2) if (segDist(x, z, b[j], b[j + 1], b[i], b[i + 1]) < STALL.wall + half) return false;
    }
    return true;
  };
  const cands: Stall[] = [];
  for (const a of data.areas) {
    if (a.k !== parking) continue;
    const ring = world(a.r[0]);
    let cx = 0, cz = 0;
    for (let i = 0; i < ring.length; i += 2) { cx += ring[i]; cz += ring[i + 1]; }
    cx /= ring.length / 2; cz /= ring.length / 2;
    if (!inRing(cx, cz, MARKET_RING)) continue; // only the car parks of the mapped marketplace
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let i = 0; i < ring.length; i += 2) { const u = ring[i] * ax + ring[i + 1] * az, v = ring[i] * bx + ring[i + 1] * bz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    // a grid fixed in the world: along the row every w (a gap every few stalls), across it pairs of rows and an aisle
    for (let iu = Math.ceil(u0 / STALL.w); iu * STALL.w < u1; iu++) for (let iv = Math.floor(v0 / pitch); iv * pitch < v1; iv++) for (const side of [-1, 1]) {
      if (((iu % STALL.gapEvery) + STALL.gapEvery) % STALL.gapEvery === 0) continue;
      const u = iu * STALL.w, v = iv * pitch + side * half;
      const x = u * ax + v * bx, z = u * az + v * bz;
      if (x < ox + half || z < oz + half || x > ox + CHUNK_SIZE - half || z > oz + CHUNK_SIZE - half) continue;
      let inside = true;
      for (const [du, dv] of [[-half, -half], [half, -half], [half, half], [-half, half]]) if (!inRing(x + du * ax + dv * bx, z + du * az + dv * bz, ring)) inside = false;
      if (!inside || !free(x, z)) continue;
      cands.push({ x, z, ax, az, face: -side, seed: hash3(iu, iv * 2 + (side > 0 ? 1 : 0), 235781083) });
    }
  }
  // the triangle guide: keep the stalls nearest the market halls first (MARKET_MID: between the wet market and block E)
  cands.sort((p, q) => Math.hypot(p.x - MARKET_MID[0], p.z - MARKET_MID[1]) - Math.hypot(q.x - MARKET_MID[0], q.z - MARKET_MID[1]));
  out.push(...cands.slice(0, STALL.max));
  return out;
}

/** Blocking boxes of the stalls (tables and legs as one box each, waist high): [ring, height]. */
export function satokObstacles(data: ChunkData): { ring: number[]; h: number }[] {
  return satokStalls(data).map((s) => {
    const bx = -s.az, bz = s.ax, a = STALL.w / 2 - 0.15, b = STALL.w / 2 - 0.15, ring: number[] = [];
    for (const [p, q] of [[-a, -b], [a, -b], [a, b], [-a, b]]) ring.push(s.x + s.ax * p + bx * q, s.z + s.az * p + bz * q);
    return { ring, h: 1.0 };
  });
}

/** The market's mapped name on the wet market's face toward the tour camera (edge 1): centre, height, directions. */
export const SATOK_SIGN = { building: 235779276, edge: 1, text: 'MEDAN NIAGA SATOK', h: 1.25, maxW: 11 };
export function satokSign(data: ChunkData): { text: string; x: number; z: number; up: number; ex: number; ez: number; nx: number; nz: number; maxW: number; h: number } | null {
  if (!placesEnabled()) return null;
  const b = data.buildings.find((q) => q.id === SATOK_SIGN.building);
  if (!b) return null;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, r = b.r[0], n = r.length / 2, e = SATOK_SIGN.edge, j = (e + 1) % n;
  const ax = ox + r[e * 2] / QUANT, az = oz + r[e * 2 + 1] / QUANT, bx = ox + r[j * 2] / QUANT, bz = oz + r[j * 2 + 1] / QUANT, len = Math.hypot(bx - ax, bz - az);
  let cx = 0, cz = 0;
  for (let i = 0; i < n; i++) { cx += ox + r[i * 2] / QUANT; cz += oz + r[i * 2 + 1] / QUANT; }
  const ex = (bx - ax) / len, ez = (bz - az) / len, out = (-ez * ((ax + bx) / 2 - cx / n) + ex * ((az + bz) / 2 - cz / n)) > 0 ? 1 : -1;
  const nx = -ez * out, nz = ex * out; // the outward normal: away from the block's middle
  const off = 0.32; // in front of the fascia band of the canopy deck
  return { text: SATOK_SIGN.text, x: (ax + bx) / 2 + nx * off, z: (az + bz) / 2 + nz * off, up: HALL.eave + HALL.deck - 0.2, ex, ez, nx, nz, maxW: SATOK_SIGN.maxW, h: SATOK_SIGN.h };
}
