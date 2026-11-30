// R1 diagnostic: is the Open Buildings raster aligned with the footprints, and which footprints does it miss?
//   node tools/dev/r1-offset.mts
// 1. For mapped (OSM) footprints of 100-1000 m2, the share of built pixels (>= 1.5 m) inside them, with the footprints
//    shifted by -4..4 m east and north in the raster's CRS: the best shift should be (0, 0).
// 2. The share of footprints Open Buildings sees no building under, by source and footprint size.
import { readFileSync } from 'node:fs';
import { QUANT, CHUNK_SIZE } from '../../src/world/config.ts';
import { worldToGeo } from '../../src/world/GeoProjection.ts';
import { ringArea } from '../generate-world/osm.ts';
import { loadOpenBuildings, measureFootprint, ringsToRaster } from '../generate-world/openbuildings.ts';
import { lonLatToUtm, sampleRing } from '../geo/raster.ts';
import type { ChunkData } from '../../src/world/types.ts';

const ob = (await loadOpenBuildings())!;
const SRC = Number(process.argv.find((a) => a.startsWith('--src='))?.slice(6) ?? 0);
const HALF = process.argv.find((a) => a.startsWith('--half='))?.slice(7); // n = north of the river origin, s = south
const manifest = JSON.parse(readFileSync('public/data/kuching/manifest.json', 'utf8')) as { chunks: string[] };
const osm: number[][] = [];
const bySize: Record<string, [number, number]> = {};
let k = 0;
for (const key of manifest.chunks) {
  const c = JSON.parse(readFileSync(`public/data/kuching/chunks/${key}.json`, 'utf8')) as ChunkData;
  const ox = c.cx * CHUNK_SIZE, oz = c.cz * CHUNK_SIZE;
  for (const b of c.buildings) {
    const ring: [number, number][] = [];
    for (let i = 0; i < b.r[0].length; i += 2) ring.push([ox + b.r[0][i] / QUANT, oz + b.r[0][i + 1] / QUANT]);
    const area = Math.abs(ringArea(ring));
    const s = measureFootprint(ob, ringsToRaster(ob, [ring]), area, [0, 0]);
    const sz = area < 50 ? '<50' : area < 100 ? '50-100' : area < 200 ? '100-200' : area < 500 ? '200-500' : '500+';
    const key2 = `${['osm', 'ms', 'google'][b.s ?? 0]} ${sz}`;
    const e = (bySize[key2] ??= [0, 0]); e[0]++; if (s.reason === 'unbuilt') e[1]++;
    if ((b.s ?? 0) === SRC && area >= 100 && area <= 1000 && (!HALF || (HALF === 'n') === (oz < -1500)) && k++ % 3 === 0) {
      const u: number[] = [];
      for (const [x, z] of ring) { const [la, lo] = worldToGeo(x, z); u.push(...lonLatToUtm(la, lo, ob.zone)); }
      osm.push(u);
    }
  }
}
console.log('unbuilt share by source and size:');
for (const [k2, [n, u]] of Object.entries(bySize).sort()) console.log(`  ${k2.padEnd(16)} ${String(n).padStart(6)}  unbuilt ${(100 * u / n).toFixed(1)} %`);
console.log(`offset search over ${osm.length} OSM footprints (mean built share; rows = north shift, cols = east shift):`);
const R = Number(process.argv.find((a) => a.startsWith('--range='))?.slice(8) ?? 4), STEP = Number(process.argv.find((a) => a.startsWith('--step='))?.slice(7) ?? 1);
const CX = Number(process.argv.find((a) => a.startsWith('--cx='))?.slice(5) ?? 0), CY = Number(process.argv.find((a) => a.startsWith('--cy='))?.slice(5) ?? 0);
console.log(`cols: east shift ${CX - R}..${CX + R} step ${STEP}`);
for (let dy = CY + R; dy >= CY - R; dy -= STEP) {
  let line = `${String(dy).padStart(3)} `;
  for (let dx = CX - R; dx <= CX + R; dx += STEP) {
    let sum = 0;
    for (const u of osm) {
      const sh = u.map((v, i) => v + (i % 2 ? dy : dx));
      const s = sampleRing(ob.raster, sh, { inset: 0 });
      sum += s.values.length ? s.values.filter((v) => v >= 1.5).length / s.values.length : 0;
    }
    line += ` ${(sum / osm.length).toFixed(3)}`;
  }
  console.log(line);
}
