// Street fix, place 3: what the map has in a box of the old town. Lists the roads (name, class, width, points) and the
// building footprints (id, centre, bounding box, floors, type keys) inside the box, and how the district code treats them.
// Usage: node tools/dev/street-fix/ot-survey.mts <x0> <z0> <x1> <z1> [--roads] [--buildings]
import { readFileSync, readdirSync } from 'node:fs';

const [x0, z0, x1, z1] = process.argv.slice(2, 6).map(Number);
const want = (f: string) => process.argv.includes(f) || (!process.argv.includes('--roads') && !process.argv.includes('--buildings'));
const dir = 'public/data/kuching/chunks';
const seenR = new Set<string>(), seenB = new Set<number>();
for (const f of readdirSync(dir)) {
  const m = /^(-?\d+)_(-?\d+)\.json$/.exec(f);
  if (!m) continue;
  const cx = +m[1], cz = +m[2], ox = cx * 256, oz = cz * 256;
  if (ox > x1 || ox + 256 < x0 || oz > z1 || oz + 256 < z0) continue;
  const d = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
  if (!seenR.size && !seenB.size) console.log('chunk keys:', Object.keys(d).join(' '), '| road keys:', Object.keys(d.roads?.[0] ?? {}).join(' '), '| building keys:', Object.keys(d.buildings?.[0] ?? {}).join(' '));
  if (want('--roads')) for (const r of d.roads ?? []) {
    const p: number[] = r.p ?? r.pts ?? [];
    const pts: string[] = [];
    let inside = false;
    for (let i = 0; i < p.length; i += 2) { const x = ox + p[i] / 100, z = oz + p[i + 1] / 100; if (x >= x0 && x <= x1 && z >= z0 && z <= z1) inside = true; pts.push(`${x.toFixed(0)},${z.toFixed(0)}`); }
    if (!inside) continue;
    const { p: _p, pts: _q, ...rest } = r;
    const key = JSON.stringify(rest) + pts.join(' ');
    if (seenR.has(key)) continue;
    seenR.add(key);
    console.log(`ROAD ${f.replace('.json', '')} ${JSON.stringify(rest)} :: ${pts.join(' ')}`);
  }
  if (want('--buildings')) for (const b of d.buildings ?? []) {
    if (seenB.has(b.id)) continue;
    const r = b.r[0], n = r.length / 2;
    let mx = 0, mz = 0, bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9;
    for (let i = 0; i < n; i++) { const x = ox + r[i * 2] / 100, z = oz + r[i * 2 + 1] / 100; mx += x / n; mz += z / n; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); bz0 = Math.min(bz0, z); bz1 = Math.max(bz1, z); }
    if (mx < x0 || mx > x1 || mz < z0 || mz > z1) continue;
    seenB.add(b.id);
    const { r: _r, ...rest } = b;
    console.log(`BLDG ${f.replace('.json', '')} c=(${mx.toFixed(0)},${mz.toFixed(0)}) box=${(bx1 - bx0).toFixed(0)}x${(bz1 - bz0).toFixed(0)} n=${n} ${JSON.stringify(rest)}`);
  }
}
