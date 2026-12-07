// Street fix round 2: what the chunk data holds within a radius of a point: buildings (id, source, kind, name, height,
// storeys, hero-row edges, the middle of the footprint, its bearing and distance from the point, its size), areas and
// mapped trees. With road-survey.mts (the roads) this is the survey of a small place before it is drawn.
// Usage: node tools/dev/street-fix/near-survey.mts <x> <z> [radius=60]
import { existsSync, readFileSync } from 'node:fs';
import { AREA_KINDS, BUILDING_KINDS } from '../../../src/world/types.ts';

const [x, z] = [+process.argv[2], +process.argv[3]], R = +(process.argv[4] ?? 60);
const cx = Math.floor(x / 256), cz = Math.floor(z / 256);
const rows: { d: number; s: string }[] = [];
for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
  const f = `public/data/kuching/chunks/${cx + dx}_${cz + dz}.json`;
  if (!existsSync(f)) continue;
  const d = JSON.parse(readFileSync(f, 'utf8')), ox = d.cx * 256, oz = d.cz * 256;
  const box = (p: number[]) => {
    const xs = p.filter((_, i) => i % 2 === 0).map((v) => ox + v / 100), zs = p.filter((_, i) => i % 2 === 1).map((v) => oz + v / 100);
    return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), mx: xs.reduce((a, b) => a + b, 0) / xs.length, mz: zs.reduce((a, b) => a + b, 0) / zs.length, n: xs.length };
  };
  const where = (mx: number, mz: number) => `${Math.hypot(mx - x, mz - z).toFixed(0).padStart(3)} m at ${(((Math.atan2(mx - x, -(mz - z)) * 180) / Math.PI + 360) % 360).toFixed(0).padStart(3)} deg`;
  for (const b of d.buildings ?? []) {
    const q = box(b.r[0]), dist = Math.hypot(q.mx - x, q.mz - z);
    if (dist > R) continue;
    rows.push({ d: dist, s: `building ${String(b.id).padEnd(17)} src ${b.s ?? 0} ${String(BUILDING_KINDS[b.k]).padEnd(11)} h ${(b.h / 100).toFixed(1).padStart(5)}${b.oh ? ` (measured ${(b.oh / 100).toFixed(1)})` : ''} hs ${b.hs} ${b.l ? `levels ${b.l} ` : ''}${b.a ? `row edges [${b.a.f}] ` : ''}${b.n ? `"${b.n}" ` : ''}mid ${q.mx.toFixed(1)}, ${q.mz.toFixed(1)}  ${where(q.mx, q.mz)}  ${(q.x1 - q.x0).toFixed(0)} x ${(q.z1 - q.z0).toFixed(0)} m, ${q.n} pts  chunk ${d.cx}_${d.cz}` });
  }
  for (const a of d.areas ?? []) {
    const q = box(a.r[0]), dist = Math.hypot(q.mx - x, q.mz - z);
    if (dist <= R + 30) rows.push({ d: dist, s: `area ${AREA_KINDS[a.k]} mid ${q.mx.toFixed(1)}, ${q.mz.toFixed(1)}  ${where(q.mx, q.mz)}  ${(q.x1 - q.x0).toFixed(0)} x ${(q.z1 - q.z0).toFixed(0)} m, ${q.n} pts  chunk ${d.cx}_${d.cz}` });
  }
  for (let i = 0; i + 1 < (d.trees ?? []).length; i += 2) {
    const tx = ox + d.trees[i] / 100, tz = oz + d.trees[i + 1] / 100, dist = Math.hypot(tx - x, tz - z);
    if (dist <= R) rows.push({ d: dist, s: `mapped tree ${tx.toFixed(1)}, ${tz.toFixed(1)}  ${where(tx, tz)}` });
  }
}
rows.sort((a, b) => a.d - b.d);
console.log(`point ${x}, ${z} (chunk ${cx}_${cz}), radius ${R} m: ${rows.length} things`);
for (const r of rows) console.log(r.s);
