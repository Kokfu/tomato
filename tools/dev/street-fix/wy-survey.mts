// Street fix, place 6 (Lebuh Wayang): footprint rings (world metres) of the buildings in a box, and named points of the
// OSM extract converted to world metres. Usage: node tools/dev/street-fix/wy-survey.mts <x0> <z0> <x1> <z1>
import { readFileSync, readdirSync } from 'node:fs';
import { geoToWorld } from '../../../src/world/GeoProjection.ts';

const [x0, z0, x1, z1] = process.argv.slice(2, 6).map(Number);
const dir = 'public/data/kuching/chunks';
const seen = new Set<number>();
for (const f of readdirSync(dir)) {
  const m = /^(-?\d+)_(-?\d+)\.json$/.exec(f);
  if (!m) continue;
  const ox = +m[1] * 256, oz = +m[2] * 256;
  if (ox > x1 || ox + 256 < x0 || oz > z1 || oz + 256 < z0) continue;
  const d = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
  for (const b of d.buildings ?? []) {
    if (seen.has(b.id)) continue;
    const r = b.r[0], n = r.length / 2, pts: string[] = [];
    let mx = 0, mz = 0;
    for (let i = 0; i < n; i++) { const x = ox + r[i * 2] / 100, z = oz + r[i * 2 + 1] / 100; mx += x / n; mz += z / n; pts.push(`${x.toFixed(1)},${z.toFixed(1)}`); }
    if (mx < x0 || mx > x1 || mz < z0 || mz > z1) continue;
    seen.add(b.id);
    console.log(`BLDG ${b.id} h=${b.h / 100} k=${b.k}${b.n !== undefined ? ' "' + d.names[b.n] + '"' : ''} :: ${pts.join(' ')}`);
  }
  for (const t of d.trees ?? []) void t;
}
try {
  const osm = JSON.parse(readFileSync('data-src/osm/kuching.json', 'utf8'));
  for (const e of osm.elements ?? osm) {
    if (e.type !== 'node' || !e.tags) continue;
    const [x, z] = geoToWorld(e.lat, e.lon);
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    console.log(`NODE ${e.id} (${x.toFixed(1)},${z.toFixed(1)}) ${JSON.stringify(e.tags).slice(0, 160)}`);
  }
} catch (e) { console.log('no OSM extract:', (e as Error).message); }
