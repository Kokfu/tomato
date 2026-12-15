// India Street -> Gambier, not the mosque's separate gate and not an indoor access feature.
// The generated footway and its walk corridor already agree; four storefront/body meshes crossed the corridor.
// Verify and derive every aperture from the packed way and passage. No edits to either graph, collision, or terrain.
import { QUANT, CHUNK_SIZE } from '../config.ts';
import type { GeoBuf } from '../Materials.ts';
import type { ChunkData } from '../types.ts';
import { m5Enabled } from './m5.ts';
import { GAMBIER_BLOCK, NORTH_BLOCK, sliceId } from './indiaStreet.ts';
import type { LabelSpec } from '../places/Labels.ts';

export const LORONG_SEMPIT_WAY = 196047762;
const AFFECTED = new Set([GAMBIER_BLOCK, NORTH_BLOCK, sliceId(3), sliceId(4)]);
const HANG = 2.55;
const EPS = 1e-6;
type Plane = readonly [x: number, y: number, z: number, constant: number];
type Point = readonly [x: number, z: number];
interface Aperture {
  // Bounds in chunk-local metres; fast reject before accessing any vertex attributes.
  minX: number; maxX: number; minZ: number; maxZ: number;
  planes: Plane[];
}

export function mosqueLaneApertures(data: ChunkData, sample: (x: number, z: number) => number): Aperture[] {
  if (data.cx !== -1 || data.cz !== -1 || !m5Enabled()) return [];
  // Diagnostic A/B; does not change the packed footway, passage, or true entrances in the map.
  if (new URLSearchParams(globalThis.location?.search).get('lorong') === '0') return [];
  const p = data.roads.find(r => r.id === LORONG_SEMPIT_WAY)?.p;
  if (!p || p.length < 4 || p.length % 2 || !data.pass) return [];
  const pass = new Map<string, number>();
  const key = (ax: number, az: number, bx: number, bz: number) => [ax, az, bx, bz].join('/');
  for (let i = 0; i + 4 < data.pass.length; i += 5) {
    const [x, z, a, b, width] = data.pass.slice(i, i + 5);
    pass.set(key(x, z, a, b), width / QUANT);
    pass.set(key(a, b, x, z), width / QUANT);
  }
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, cuts: Aperture[] = [];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [px, pz, qx, qz] = p.slice(i, i + 4), width = pass.get(key(px, pz, qx, qz));
    // Unknown/changed data: keep baseline artwork rather than cut an unverified passage.
    if (width === undefined || width < 0.55) return [];
    const a: Point = [px / QUANT, pz / QUANT], b: Point = [qx / QUANT, qz / QUANT];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1) return [];
    const tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len, nx = -tz, nz = tx;
    const s = tx * a[0] + tz * a[1], n = nx * a[0] + nz * a[1], half = Math.min(1.1, width - 0.03);
    // Split along terrain so the doorway never rises or sinks on a long segment.
    const pieces = Math.ceil(len / 8);
    for (let j = 0; j < pieces; j++) {
      const lo = (len * j) / pieces, hi = (len * (j + 1)) / pieces;
      const ax = a[0] + tx * lo, az = a[1] + tz * lo, bx = a[0] + tx * hi, bz = a[1] + tz * hi;
      const ya = sample(ax + ox, az + oz), yb = sample(bx + ox, bz + oz);
      const slope = (yb - ya) / (hi - lo), sx = slope * tx, sz = slope * tz, y = ya - sx * ax - sz * az;
      // At corners allow a little longitudinal overlap; the cut remains inside the mapped walk corridor at eye level.
      const start = j === 0 ? 0.12 : 0, end = j === pieces - 1 ? 0.12 : 0;
      cuts.push({
        minX: Math.min(ax, bx) - half - start - end, maxX: Math.max(ax, bx) + half + start + end,
        minZ: Math.min(az, bz) - half - start - end, maxZ: Math.max(az, bz) + half + start + end,
        // Interiors are positive. Retain thresholds/ground; keep upper storeys, roofs and trims.
        planes: [
          [tx, 0, tz, -s - lo + start], [-tx, 0, -tz, s + hi + end],
          [nx, 0, nz, -n + half], [-nx, 0, -nz, n + half],
          [-sx, 1, -sz, -y + 0.04], [sx, -1, sz, y + HANG],
        ],
      });
    }
  }
  return cuts;
}

// Triangle subtraction with vertex interpolation. The existing atlas mapping, material, vertex colouring and winding survive.
type V = [x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number, u: number, v: number];
type Poly = V[];
const score = (p: Plane, v: V) => p[0] * v[0] + p[1] * v[1] + p[2] * v[2] + p[3];
const mix = (a: V, b: V, t: number) => a.map((v, i) => v + (b[i] - v) * t) as V;
function split(poly: Poly, p: Plane): [above: Poly, below: Poly] {
  const above: Poly = [], below: Poly = [];
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i], pa = score(p, a), pb = score(p, b);
    if ((pa >= 0) !== (pb >= 0)) {
      const m = mix(a, b, pa / (pa - pb));
      above.push(m); below.push(m);
    }
    (pb >= 0 ? above : below).push(b);
  }
  return [above, below];
}
function subtract(poly: Poly, aperture: Aperture): Poly[] | null {
  let inside = poly;
  const out: Poly[] = [];
  for (const p of aperture.planes) {
    if (inside.every(v => score(p, v) <= EPS)) return null;
    if (inside.every(v => score(p, v) >= -EPS)) continue;
    const [above, below] = split(inside, p);
    if (below.length >= 3) out.push(below);
    if (above.length < 3) return null;
    inside = above;
  }
  return out;
}
function read(buf: GeoBuf, n: number): V {
  const p = n * 3, u = n * 2;
  return [buf.pos[p], buf.pos[p + 1], buf.pos[p + 2], buf.nor[p], buf.nor[p + 1], buf.nor[p + 2],
    buf.col[p], buf.col[p + 1], buf.col[p + 2], buf.uv[u], buf.uv[u + 1]];
}
function write(buf: GeoBuf, v: V): number {
  const n = buf.count, l = Math.hypot(v[3], v[4], v[5]) || 1;
  buf.pos.push(v[0], v[1], v[2]);
  buf.nor.push(v[3] / l, v[4] / l, v[5] / l);
  buf.col.push(v[6], v[7], v[8]);
  buf.uv.push(v[9], v[10]);
  return n;
}

/** Only called immediately after a known frontage emits its indexed triangles; other buildings remain untouched. */
export function openMosqueLane(id: number, apertures: Aperture[], buf: GeoBuf, mark: number): void {
  if (!apertures.length || !AFFECTED.has(id) || mark === buf.idx.length) return;
  const original = buf.idx.splice(mark);
  for (let i = 0; i < original.length; i += 3) {
    const a0 = original[i], b0 = original[i + 1], c0 = original[i + 2];
    const p = buf.pos, a3 = a0 * 3, b3 = b0 * 3, c3 = c0 * 3;
    const x0 = Math.min(p[a3], p[b3], p[c3]), x1 = Math.max(p[a3], p[b3], p[c3]);
    const z0 = Math.min(p[a3 + 2], p[b3 + 2], p[c3 + 2]), z1 = Math.max(p[a3 + 2], p[b3 + 2], p[c3 + 2]);
    let pieces: Poly[] | null = null, full: Poly | null = null;
    for (const a of apertures) {
      if (x0 >= a.maxX || x1 <= a.minX || z0 >= a.maxZ || z1 <= a.minZ) continue;
      if (pieces === null) pieces = subtract(full ??= [read(buf, a0), read(buf, b0), read(buf, c0)], a);
      else pieces = pieces.flatMap(p => subtract(p, a) ?? [p]);
      if (pieces?.length === 0) break;
    }
    if (pieces === null) { buf.tri(a0, b0, c0); continue; }
    for (const poly of pieces) {
      const indices = poly.map(v => write(buf, v));
      for (let j = 1; j + 1 < indices.length; j++) {
        const a = poly[0], b = poly[j], c = poly[j + 1], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
        const u = c[0] - a[0], v = c[1] - a[1], w = c[2] - a[2];
        if (Math.hypot(y*w-z*v, z*u-x*w, x*v-y*u) > EPS) buf.tri(indices[0], indices[j], indices[j + 1]);
      }
    }
  }
}

/** Small interpretive plates on the in-game mouths, not replicas of real signboards. */
export function mosqueLaneLabels(data: ChunkData, sample: (x: number, z: number) => number): LabelSpec[] {
  const cuts = mosqueLaneApertures(data, sample);
  if (!cuts.length) return [];
  // Face planes from the current India/Gambier shophouse meshes. The Gambier road centre is 8.1 m farther north.
  const plaque = (x: number, z: number, ex: number, ez: number): LabelSpec => {
    const l = Math.hypot(ex, ez), dx = ex / l, dz = ez / l;
    return { text: 'Lorong Sempit', style: 7, x: x - data.cx * CHUNK_SIZE, z: z - data.cz * CHUNK_SIZE,
      y: sample(x, z) + HANG + 0.26, ex: dx, ez: dz, nx: -dz, nz: dx, maxW: 1.45, h: 0.30 };
  };
  return [plaque(-118.25, -131.55, 103, 32.7), plaque(-106.96, -204.28, -140.28, 9.79)];
}
