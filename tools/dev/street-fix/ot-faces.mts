// Street fix, place 3: the wall faces of a mapped building: index, ends, length, compass direction the face looks,
// whether it is a frontage edge (a.f), the nearest road and how far its centre line is, the ground at its two ends.
// Usage: node tools/dev/street-fix/ot-faces.mts <chunk key> <building id> [...ids]
import { readFileSync } from 'node:fs';
import { HeightMap } from '../../../src/world/HeightMap.ts';

const man = JSON.parse(readFileSync('public/data/kuching/manifest.json', 'utf8')), hb = readFileSync(`public/data/kuching/${man.height.file}`);
const height = new HeightMap(man.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));

const [key, ...ids] = process.argv.slice(2);
const d = JSON.parse(readFileSync(`public/data/kuching/chunks/${key}.json`, 'utf8')), ox = d.cx * 256, oz = d.cz * 256;
const roads: { id: number; w: number; p: number[] }[] = d.roads.map((r: any) => ({ id: r.id, w: (r.rw ?? r.w) / 100, p: r.p.map((v: number, i: number) => (i % 2 ? oz : ox) + v / 100) }));
const dist = (x: number, z: number, p: number[]) => {
  let best = 1e9;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};
for (const id of ids.map(Number)) {
  const b = d.buildings.find((q: any) => q.id === id);
  if (!b) { console.log(id, 'not in', key); continue; }
  const r: number[] = b.r[0].map((v: number, i: number) => (i % 2 ? oz : ox) + v / 100), n = r.length / 2;
  let a2 = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; a2 += r[i * 2] * r[j * 2 + 1] - r[j * 2] * r[i * 2 + 1]; }
  const { r: _r, ...rest } = b;
  let gs = 0; for (let i = 0; i < n; i++) gs += height.sample(r[i * 2], r[i * 2 + 1]) / n;
  console.log(`building ${id} ${JSON.stringify(rest)} area ${(Math.abs(a2) / 2).toFixed(0)} m2, mean ground of the ring ${gs.toFixed(2)}`);
  for (let e = 0; e < n; e++) {
    const j = (e + 1) % n, ax = r[e * 2], az = r[e * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    // outward normal: for a2 > 0 (clockwise in x,z with z down) the outside is (dz, -dx)
    const s = a2 > 0 ? 1 : -1, nx = (s * dz) / len, nz = (-s * dx) / len, mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const looks = ((Math.atan2(nx, -nz) * 180) / Math.PI + 360) % 360;
    let near = { id: 0, d: 1e9, w: 0 };
    for (const q of roads) { const dd = dist(mx + nx * 2, mz + nz * 2, q.p); if (dd < near.d) near = { id: q.id, d: dd, w: q.w }; }
    console.log(`  e${String(e).padStart(2)} (${ax.toFixed(1)},${az.toFixed(1)})->(${bx.toFixed(1)},${bz.toFixed(1)}) len ${len.toFixed(1).padStart(5)} looks ${looks.toFixed(0).padStart(3)}  ${b.a?.f.includes(e) ? 'FRONT' : '     '} road ${near.id} at ${near.d.toFixed(1)} m (w ${near.w}) ground ${height.sample(ax, az).toFixed(2)} -> ${height.sample(bx, bz).toFixed(2)}`);
  }
}
