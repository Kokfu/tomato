// N3-M4 (flag `campull`): what the cameras behind the player keep out of besides the collision world's walls: the
// street-edge columns of the ordinary shophouse rows (they block nobody's walk, so the collision world has none) and
// the upper floor that stands over every five-foot way. Read from the chunk data the rows are drawn from
// (src/world/arch/Shophouse.ts addShophouseRow). Pure TypeScript (no three.js, no DOM); nothing here blocks a walker or a vehicle.
import { CHUNK_SIZE, QUANT } from '../world/config.ts';
import type { ChunkData } from '../world/types.ts';
import { ARCADE_DEPTH, edgeOutward, ringArea2, unitsAlong } from '../world/arch/frontage.ts';
import { isDistrictRow } from '../world/district/mainBazaar.ts';
import { mayHaveShopfront } from '../world/landmarks/protect.ts';
import { v5Exclusion } from '../v5/geo.ts';

/** A column: its middle, its foot and head. */
export interface Column { x: number; z: number; y0: number; y1: number; of: number }
/** The upper floor over a five-foot way: the street-face line (ax, az)-(bx, bz), the way in (nx, nz), its underside and top. */
export interface Overhang { ax: number; az: number; bx: number; bz: number; nx: number; nz: number; y0: number; y1: number; of: number }

/** As drawn (Shophouse.ts SHOP): the columns' width and the underside of the beam over the walkway, metres. */
export const ROW = { column: 0.36, beam: 3.0 };
/**
 * Room kept from a column's middle: inside `near` the camera would show its inside (half the column's diagonal and the
 * near plane's reach); the pull-in begins at `soft` metres beside it, so that it glides instead of jumping.
 */
export const COLUMN_ROOM = { near: 0.5, soft: 0.85 };
/** Room kept under and before an upper floor, metres. */
const UNDER = 0.25;

const cache = new WeakMap<ChunkData, { columns: Column[]; overhangs: Overhang[] }>();

/** The columns and upper floors of a chunk's shophouse rows, world metres (worked out once per chunk). */
export function rowSolids(data: ChunkData, sample: (x: number, z: number) => number): { columns: Column[]; overhangs: Overhang[] } {
  let c = cache.get(data);
  if (c) return c;
  c = { columns: [], overhangs: [] };
  cache.set(data, c);
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  for (const b of data.buildings) {
    if (!b.a?.f.length || b.lm !== undefined || !mayHaveShopfront(b)) continue;
    const r = b.r[0].map((v, i) => (i % 2 ? oz : ox) + v / QUANT), n = r.length / 2, a2 = ringArea2(r);
    let ground = 0;
    for (let i = 0; i < n; i++) ground += sample(r[i * 2], r[i * 2 + 1]) / n;
    const district = isDistrictRow(b, ox, oz), y1 = ground + ROW.beam;
    for (const e of b.a.f) {
      if (e < 0 || e >= n) continue;
      const j = (e + 1) % n, ax = r[e * 2], az = r[e * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1], len = Math.hypot(bx - ax, bz - az);
      if (len < 0.5) continue;
      const [ux, uz] = edgeOutward(r, e, a2);
      c.overhangs.push({ ax, az, bx, bz, nx: -ux, nz: -uz, y0: y1, y1: ground + b.h / QUANT, of: b.id });
      if (district) continue; // (the district rows' piers are in the collision world)
      const { n: units } = unitsAlong(len), half = ROW.column / 2;
      for (let u = 0; u <= units; u++) {
        const s = u === 0 ? half : u === units ? len - half : (len * u) / units, t = s / len;
        c.columns.push({ x: ax + (bx - ax) * t - ux * half, z: az + (bz - az) * t - uz * half, y0: ground - 0.5, y1, of: b.id });
      }
    }
  }
  return c;
}

/** Where along a segment (0..1) it enters the space of an upper floor (1: it does not, or it begins in it). */
export function enterOverhang(o: Overhang, px: number, py: number, pz: number, dx: number, dy: number, dz: number): number {
  const len = Math.hypot(o.bx - o.ax, o.bz - o.az), ux = (o.bx - o.ax) / len, uz = (o.bz - o.az) / len;
  let t0 = 0, t1 = 1;
  const slab = (p: number, d: number, lo: number, hi: number): boolean => {
    if (Math.abs(d) < 1e-9) return p > lo && p < hi;
    const a = (lo - p) / d, b = (hi - p) / d;
    t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    return t0 < t1;
  };
  const qx = px - o.ax, qz = pz - o.az;
  if (!slab(qx * ux + qz * uz, dx * ux + dz * uz, 0, len)) return 1;
  if (!slab(qx * o.nx + qz * o.nz, dx * o.nx + dz * o.nz, -UNDER, ARCADE_DEPTH)) return 1;
  if (!slab(py, dy, o.y0 - UNDER, o.y1)) return 1;
  return t0 > 0 ? t0 : 1;
}

const smooth = (v: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Boom length allowed by one column, for a boom from (px, py, pz) along the unit direction (dx, dy, dz) that would be
 * `want` long and is `now` long: a camera already past the column stays past it while there is room; any other stops
 * short of it, sooner the more squarely the column stands in the way.
 */
export function pastColumn(c: Column, px: number, py: number, pz: number, dx: number, dy: number, dz: number, want: number, now: number): number {
  const flat = Math.hypot(dx, dz);
  if (flat < 0.05) return want;
  const ux = dx / flat, uz = dz / flat, qx = c.x - px, qz = c.z - pz, a = qx * ux + qz * uz, q = Math.abs(qx * uz - qz * ux);
  const near = (a - COLUMN_ROOM.near) / flat, far = (a + COLUMN_ROOM.near) / flat;
  // (beside the boom, behind the player, already round the player, over the column's head)
  if (q >= COLUMN_ROOM.soft || want <= near || a <= 0 || py + dy * near > c.y1 + UNDER || py + dy * near < c.y0) return want;
  if (now >= far - 0.02 && want >= far) return want;
  const stop = Math.max(0, near);
  return stop + (want - stop) * smooth(q, COLUMN_ROOM.near, COLUMN_ROOM.soft);
}

export class CameraSolids {
  private dataAt: (cx: number, cz: number) => ChunkData | undefined;
  private sample: (x: number, z: number) => number;
  private columns: Column[] = [];
  private overhangs: Overhang[] = [];
  private x = Infinity; private z = Infinity; private r = 0; private age = 0;

  constructor(dataAt: (cx: number, cz: number) => ChunkData | undefined, sample: (x: number, z: number) => number) { this.dataAt = dataAt; this.sample = sample; }

  /** What stands within reach is gathered again after 3 m, for a longer boom, and once a second (chunks stream in). */
  private gather(x: number, z: number, reach: number): void {
    if (Math.abs(x - this.x) < 3 && Math.abs(z - this.z) < 3 && reach <= this.r && ++this.age < 60) return;
    this.x = x; this.z = z; this.r = reach + 1; this.age = 0;
    this.columns.length = this.overhangs.length = 0;
    const R = this.r + 6;
    // (a row is kept by one chunk but may reach into the next)
    for (let cz = Math.floor((z - R - 40) / CHUNK_SIZE); cz <= Math.floor((z + R + 40) / CHUNK_SIZE); cz++)
      for (let cx = Math.floor((x - R - 40) / CHUNK_SIZE); cx <= Math.floor((x + R + 40) / CHUNK_SIZE); cx++) {
        const d = this.dataAt(cx, cz);
        if (!d) continue;
        const s = rowSolids(d, this.sample), v5 = (id: number) => v5Exclusion.active && v5Exclusion.ids.has(id); // (a V5 section draws, and blocks, its own)
        for (const c of s.columns) if (Math.abs(c.x - x) < R && Math.abs(c.z - z) < R && !v5(c.of)) this.columns.push(c);
        for (const o of s.overhangs) if (Math.min(o.ax, o.bx) < x + R && Math.max(o.ax, o.bx) > x - R && Math.min(o.az, o.bz) < z + R && Math.max(o.az, o.bz) > z - R && !v5(o.of)) this.overhangs.push(o);
      }
  }

  /** The boom's length out of every column and upper floor: at most `want`; `now` is its length at present. */
  limit(px: number, py: number, pz: number, dx: number, dy: number, dz: number, want: number, now: number): number {
    this.gather(px, pz, want);
    let out = want;
    for (const o of this.overhangs) { const t = enterOverhang(o, px, py, pz, dx * want, dy * want, dz * want); if (t < 1) out = Math.min(out, Math.max(0, t * want - 0.1)); }
    // (the columns last, and twice: a boom cut short by one thing may end at a column it would have passed)
    for (let k = 0; k < 2; k++) for (const c of this.columns) out = Math.min(out, pastColumn(c, px, py, pz, dx, dy, dz, out, now));
    return out;
  }
}
