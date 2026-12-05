// Street fix, place 8 (Jalan Gambier): the mapped roads (centre lines in world metres, width, name) and the street
// furniture of a box, to stand the game cameras on the road and to see what the chunk draws there.
// Usage: node tools/dev/street-fix/gb-survey.mts <x0> <z0> <x1> <z1>
import { readFileSync, readdirSync } from 'node:fs';
import { FURN, ROAD_TYPES } from '../../../src/world/types.ts';

const [x0, z0, x1, z1] = process.argv.slice(2, 6).map(Number);
const dir = 'public/data/kuching/chunks';
const furnName = Object.fromEntries(Object.entries(FURN).map(([k, v]) => [v, k]));
for (const f of readdirSync(dir)) {
  const m = /^(-?\d+)_(-?\d+)\.json$/.exec(f);
  if (!m) continue;
  const ox = +m[1] * 256, oz = +m[2] * 256;
  if (ox > x1 || ox + 256 < x0 || oz > z1 || oz + 256 < z0) continue;
  const d = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
  for (const r of d.roads ?? []) {
    const pts: string[] = [];
    let inside = false;
    for (let i = 0; i < r.p.length; i += 2) { const x = ox + r.p[i] / 100, z = oz + r.p[i + 1] / 100; if (x >= x0 && x <= x1 && z >= z0 && z <= z1) inside = true; pts.push(`${x.toFixed(1)},${z.toFixed(1)}`); }
    if (!inside) continue;
    console.log(`ROAD ${f.replace('.json', '')} ${r.id} ${ROAD_TYPES[r.t]} w=${r.w / 100}${r.n !== undefined ? ' "' + d.names[r.n] + '"' : ''}${r.o ? ' oneway' : ''} :: ${pts.join(' ')}`);
  }
  const fu = d.furn ?? [];
  for (let i = 0; i < fu.length; i += 5) {
    const x = ox + fu[i + 1] / 100, z = oz + fu[i + 2] / 100;
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    console.log(`FURN ${furnName[fu[i]] ?? fu[i]} (${x.toFixed(1)},${z.toFixed(1)}) a=${fu[i + 3]} extra=${fu[i + 4]}`);
  }
  for (const a of d.areas ?? []) {
    const r = a.r?.[0] ?? a.p; if (!r) continue;
    let mx = 0, mz = 0; const n = r.length / 2;
    for (let i = 0; i < n; i++) { mx += (ox + r[i * 2] / 100) / n; mz += (oz + r[i * 2 + 1] / 100) / n; }
    if (mx < x0 || mx > x1 || mz < z0 || mz > z1) continue;
    console.log(`AREA ${f.replace('.json', '')} ${JSON.stringify({ ...a, r: undefined, p: undefined })} centre ${mx.toFixed(1)},${mz.toFixed(1)} n=${n}`);
  }
}
