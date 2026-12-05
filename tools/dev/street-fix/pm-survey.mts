// Street fix round 2, place 10 (Padang Merdeka): what the chunk data holds round the Padang: named areas, landmark
// models, mapped trees, canopy trees, furniture. node tools/dev/street-fix/pm-survey.mts [x0 x1 z0 z1]
import * as fs from 'node:fs';
import { decodeCanopy } from '../../../src/world/canopy.ts';
import { AREA_KINDS } from '../../../src/world/types.ts';
const [x0, x1, z0, z1] = process.argv.slice(2).map(Number).concat([-260, 60, 60, 330]).slice(0, 4);
const dir = 'public/data/kuching/chunks';
const inBox = (x: number, z: number) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
for (let cx = Math.floor(x0 / 256); cx <= Math.floor(x1 / 256); cx++) for (let cz = Math.floor(z0 / 256); cz <= Math.floor(z1 / 256); cz++) {
  const d = JSON.parse(fs.readFileSync(`${dir}/${cx}_${cz}.json`, 'utf8')), ox = cx * 256, oz = cz * 256;
  console.log(`== chunk ${cx}_${cz}: keys ${Object.keys(d).join(' ')}`);
  for (const a of d.areas ?? []) {
    const p = a.r[0], xs = p.filter((_: number, i: number) => i % 2 === 0).map((v: number) => ox + v / 100), zs = p.filter((_: number, i: number) => i % 2 === 1).map((v: number) => oz + v / 100);
    const mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2;
    if (inBox(mx, mz)) console.log(`  area kind ${AREA_KINDS[a.k]} x ${Math.min(...xs).toFixed(0)}..${Math.max(...xs).toFixed(0)} z ${Math.min(...zs).toFixed(0)}..${Math.max(...zs).toFixed(0)} pts ${xs.length}`);
  }
  for (const n of d.names ?? []) console.log('  name', JSON.stringify(n).slice(0, 160));
  const mapped: string[] = [];
  for (let i = 0; i + 1 < (d.trees ?? []).length; i += 2) { const x = ox + d.trees[i] / 100, z = oz + d.trees[i + 1] / 100; if (inBox(x, z)) mapped.push(`${x.toFixed(0)},${z.toFixed(0)}`); }
  console.log(`  mapped trees in box: ${mapped.length}: ${mapped.join(' ')}`);
  const ct = d.ct ? decodeCanopy(d.ct).filter((t) => inBox(ox + t.x, oz + t.z)) : [];
  console.log(`  canopy trees in box: ${ct.length}; heights ${ct.map((t) => t.h).sort((a, b) => b - a).slice(0, 30).join(' ')}`);
  const b = (d.buildings ?? []).filter((q: { r: number[][] }) => inBox(ox + q.r[0][0] / 100, oz + q.r[0][1] / 100));
  console.log(`  buildings in box: ${b.length}; named: ${b.filter((q: { n?: string }) => q.n).map((q: { n: string; id: number; h: number }) => `${q.n} (${q.id}, h ${q.h})`).join('; ')}`);
}
