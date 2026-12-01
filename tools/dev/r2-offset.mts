// R2 diagnostic: is the canopy raster aligned with the mapped city? (the method of r1-offset.mts)
//   node tools/dev/r2-offset.mts [--range=8] [--step=1]
// Each row of a table is a north shift, each column an east shift, applied to the vectors before they read the raster
// (observed pixels only; metres in the raster CRS):
//   1. footprints (100-1000 m2, per source): mean share of canopy pixels (>= 3 m) inside; the right shift MINIMISES it;
//   2. road centrelines (points every 4 m, bridges and tunnels left out): share of canopy; minimum again;
//   3. mapped OSM trees (natural=tree, in the chunk files): mean canopy height within 1 m; the right shift MAXIMISES it.
import { readFileSync } from 'node:fs';
import { CHUNK_SIZE, QUANT } from '../../src/world/config.ts';
import { worldToGeo } from '../../src/world/GeoProjection.ts';
import { ringArea } from '../generate-world/osm.ts';
import { pointInRing } from '../../src/world/CollisionWorld.ts';
import { ROAD_STYLE, ROAD_TYPES } from '../../src/world/types.ts';
import { roadWidthCm } from '../../src/world/roadsFlag.ts';
import type { ChunkData } from '../../src/world/types.ts';
import { lonLatToMercator, readGeoTiff, samplePoint, sampleRing } from '../geo/raster.ts';

const opt = (k: string, d: number) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d);
const R = opt('range', 8), STEP = opt('step', 1), MIN_H = 3;
const ras = await readGeoTiff('data-src/canopy/canopy_height_v2.tif');
const mask = await readGeoTiff('data-src/canopy/canopy_mask_v2.tif');
const merc = (x: number, z: number): [number, number] => { const [la, lo] = worldToGeo(x, z); return lonLatToMercator(la, lo); };
const manifest = JSON.parse(readFileSync('public/data/kuching/manifest.json', 'utf8')) as { chunks: string[] };
const rings: number[][][] = [[], [], []], road: number[] = [], trees: number[] = [];
const count = [0, 0, 0];
let metres = 0;
for (const key of manifest.chunks) {
  const c = JSON.parse(readFileSync(`public/data/kuching/chunks/${key}.json`, 'utf8')) as ChunkData;
  const ox = c.cx * CHUNK_SIZE, oz = c.cz * CHUNK_SIZE;
  for (const b of c.buildings) {
    const ring: [number, number][] = [];
    for (let i = 0; i < b.r[0].length; i += 2) ring.push([ox + b.r[0][i] / QUANT, oz + b.r[0][i + 1] / QUANT]);
    const area = Math.abs(ringArea(ring)), s = b.s ?? 0;
    if (area < 100 || area > 1000 || count[s]++ % 5) continue;
    const u = ring.flatMap(([x, z]) => merc(x, z));
    if (samplePoint(mask, u[0], u[1]) !== 1) continue;
    rings[s].push(u);
  }
  for (const r of c.roads) {
    if (r.f & 3) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const ax = ox + r.p[i] / QUANT, az = oz + r.p[i + 1] / QUANT, dx = ox + r.p[i + 2] / QUANT - ax, dz = oz + r.p[i + 3] / QUANT - az, len = Math.hypot(dx, dz);
      for (let d = 0; d < len; d += 4) {
        if (metres++ % 5) continue;
        const p = merc(ax + (dx * d) / len, az + (dz * d) / len);
        if (samplePoint(mask, p[0], p[1]) === 1) road.push(...p);
      }
    }
  }
  for (let i = 0; i < c.trees.length; i += 2) trees.push(...merc(ox + c.trees[i] / QUANT, oz + c.trees[i + 1] / QUANT));
}
/** Points of the drawn city (observed pixels only): a 2 m grid inside footprints, and across every carriageway. */
function cityPoints(): number[] {
  const out: number[] = [];
  const push = (x: number, z: number) => { const p = merc(x, z); if (samplePoint(mask, p[0], p[1]) === 1) out.push(p[0], p[1]); };
  for (const key of manifest.chunks) {
    const c = JSON.parse(readFileSync(`public/data/kuching/chunks/${key}.json`, 'utf8')) as ChunkData;
    const ox = c.cx * CHUNK_SIZE, oz = c.cz * CHUNK_SIZE;
    for (const b of c.buildings) {
      const r = b.r[0].map((v, i) => (i % 2 ? oz : ox) + v / QUANT);
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
      for (let z = z0 + 1; z < z1; z += 3) for (let x = x0 + 1; x < x1; x += 3) if (pointInRing(x, z, r)) push(x, z);
    }
    for (const rd of c.roads) {
      if (rd.f & 3 || ROAD_STYLE[ROAD_TYPES[rd.t]].group < 1) continue;
      const w = roadWidthCm(rd) / QUANT;
      for (let i = 0; i + 3 < rd.p.length; i += 2) {
        const ax = ox + rd.p[i] / QUANT, az = oz + rd.p[i + 1] / QUANT, dx = ox + rd.p[i + 2] / QUANT - ax, dz = oz + rd.p[i + 3] / QUANT - az, len = Math.hypot(dx, dz);
        if (len < 0.01) continue;
        for (let d = 1.5; d < len; d += 3) for (let o = -w / 2 + 1; o < w / 2; o += 3) push(ax + (dx * d) / len - (dz * o) / len, az + (dz * d) / len + (dx * o) / len);
      }
    }
  }
  return out;
}
function table(title: string, n: number, score: (dx: number, dy: number) => number, best: 'min' | 'max'): void {
  console.log(`${title} (n ${n}); cols: east shift ${-R}..${R} step ${STEP}`);
  let pick = { v: best === 'min' ? Infinity : -Infinity, dx: 0, dy: 0 };
  for (let dy = R; dy >= -R; dy -= STEP) {
    let line = `${String(dy).padStart(3)} `;
    for (let dx = -R; dx <= R; dx += STEP) {
      const v = score(dx, dy);
      if (best === 'min' ? v < pick.v : v > pick.v) pick = { v, dx, dy };
      line += ` ${v.toFixed(3)}`;
    }
    console.log(line);
  }
  console.log(`  best (${best}) ${pick.v.toFixed(4)} at east ${pick.dx}, north ${pick.dy}; at (0, 0) ${score(0, 0).toFixed(4)}\n`);
}
for (const [s, name] of ['OSM', 'Microsoft', 'Google'].entries()) {
  table(`canopy share inside ${name} footprints`, rings[s].length, (dx, dy) => {
    let sum = 0;
    for (const u of rings[s]) {
      const v = sampleRing(ras, u.map((q, i) => q + (i % 2 ? dy : dx))).values;
      sum += v.length ? v.filter((h) => h >= MIN_H).length / v.length : 0;
    }
    return sum / rings[s].length;
  }, 'min');
}
table('canopy share on road centrelines', road.length / 2, (dx, dy) => {
  let n = 0;
  for (let i = 0; i < road.length; i += 2) n += (samplePoint(ras, road[i] + dx, road[i + 1] + dy) ?? 0) >= MIN_H ? 1 : 0;
  return n / (road.length / 2);
}, 'min');
// 4. By block (--blocks[=metres]): all footprints and carriageways together, counted in area: the canopy that would
//    land on the drawn city. This is the objective build-canopy.ts uses (it keeps trees off both).
const blocksArg = process.argv.find((a) => a.startsWith('--blocks'));
if (blocksArg) {
  const BLOCK = Number(blocksArg.split('=')[1] ?? 1000);
  const city = cityPoints(), strip = process.argv.includes('--strips'); // --strips: whole columns, to find a seam
  const groups = new Map<string, number[]>();
  for (let i = 0; i < city.length; i += 2) {
    const k = `${Math.floor(city[i] / BLOCK)},${strip ? 0 : Math.floor(city[i + 1] / BLOCK)}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(city[i], city[i + 1]);
  }
  const grid = new Map<string, string>();
  for (const [k, g] of groups) {
    if (g.length < 4000) continue;
    let best = [Infinity, 0, 0], zero = 0;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      let n = 0;
      for (let i = 0; i < g.length; i += 2) n += (samplePoint(ras, g[i] + dx, g[i + 1] + dy) ?? 0) >= MIN_H ? 1 : 0;
      if (n < best[0]) best = [n, dx, dy];
      if (!dx && !dy) zero = n;
    }
    grid.set(k, `${best[1]},${best[2]} (${(1 - best[0] / zero).toFixed(2)})`);
  }
  const xs = [...new Set([...grid.keys()].map((k) => +k.split(',')[0]))].sort((a, b) => a - b);
  const ys = [...new Set([...grid.keys()].map((k) => +k.split(',')[1]))].sort((a, b) => b - a);
  console.log(`best shift (east,north) per ${BLOCK} m block, and the share of canopy-on-city it removes; columns west to east`);
  console.log(`${''.padEnd(5)} ${xs.map((x) => String(x).padEnd(13)).join('')}`);
  for (const y of ys) console.log(`${String(y).padEnd(5)} ${xs.map((x) => (grid.get(`${x},${y}`) ?? '-').padEnd(13)).join('')}`);
  process.exit(0);
}
table('mean canopy height at mapped trees', trees.length / 2, (dx, dy) => {
  let sum = 0;
  for (let i = 0; i < trees.length; i += 2) {
    let m = 0;
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) m = Math.max(m, samplePoint(ras, trees[i] + dx + a, trees[i + 1] + dy + b) ?? 0);
    sum += m;
  }
  return sum / (trees.length / 2);
}, 'max');
