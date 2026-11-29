// S2: eye-level views of the new south and of comparable places in the old map, placed by one rule so the pairs are
// fair: the camera stands on a named road near a point, 1.2 m in from the road's right edge, at eye height, and looks
// along the road (`along`) or at a point (`at`, e.g. a roundabout's or a signal junction's centre).
// Usage: node tools/dev/s2-views.mts > tools/dev/s2-views.json
import { readFileSync, readdirSync } from 'node:fs';
import { CHUNK_SIZE, QUANT } from '../../src/world/config.ts';
import type { ChunkData } from '../../src/world/types.ts';

const DIR = 'public/data/kuching/chunks';
const chunks = new Map<string, ChunkData>();
for (const f of readdirSync(DIR)) chunks.set(f.replace('.json', ''), JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')));

/** Nearest point on a road named `name` (any piece) to (x, z): point, unit direction, road width (m). */
function onRoad(name: string, x: number, z: number) {
  let best: { d: number; px: number; pz: number; ux: number; uz: number; w: number } | null = null;
  const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
    const c = chunks.get(`${cx + dx}_${cz + dz}`);
    if (!c) continue;
    const ox = c.cx * CHUNK_SIZE, oz = c.cz * CHUNK_SIZE;
    for (const r of c.roads) {
      if (r.n === undefined || c.names[r.n] !== name) continue;
      for (let i = 2; i < r.p.length; i += 2) {
        const ax = ox + r.p[i - 2] / QUANT, az = oz + r.p[i - 1] / QUANT, bx = ox + r.p[i] / QUANT, bz = oz + r.p[i + 1] / QUANT;
        const vx = bx - ax, vz = bz - az, l = Math.hypot(vx, vz);
        if (l < 1) continue;
        const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (l * l)));
        const px = ax + vx * t, pz = az + vz * t, d = Math.hypot(px - x, pz - z);
        if (!best || d < best.d) best = { d, px, pz, ux: vx / l, uz: vz / l, w: r.w / QUANT };
      }
    }
  }
  if (!best) throw new Error(`no road ${name} near ${x}, ${z}`);
  return best;
}
const yawOf = (dx: number, dz: number) => +Math.atan2(-dx, -dz).toFixed(3);

interface Spec { name: string; road: string; x: number; z: number; along?: 1 | -1; at?: [number, number]; pitch?: number }
function view(s: Spec) {
  const r = onRoad(s.road, s.x, s.z);
  let fx = r.ux * (s.along ?? 1), fz = r.uz * (s.along ?? 1);
  if (s.at) { const l = Math.hypot(s.at[0] - r.px, s.at[1] - r.pz); fx = (s.at[0] - r.px) / l; fz = (s.at[1] - r.pz) / l; }
  // keep left (Malaysia): stand 1.2 m in from the left edge of the direction of view, i.e. on the near-side lane edge
  const side = Math.max(0, r.w / 2 - 1.2), lx = -fz, lz = fx; // (−fz, fx) is the left of (fx, fz) in x-east, z-south
  return { name: s.name, x: +(r.px + lx * side).toFixed(1), z: +(r.pz + lz * side).toFixed(1), yaw: yawOf(fx, fz), pitch: s.pitch ?? 0.05, fp: true, wait: 3000, road: s.road, snapM: +r.d.toFixed(1) };
}

const specs: Spec[] = (JSON.parse(readFileSync(new URL('./s2-views.spec.json', import.meta.url), 'utf8')) as Spec[]);
console.log(JSON.stringify(specs.map(view), null, 1));
