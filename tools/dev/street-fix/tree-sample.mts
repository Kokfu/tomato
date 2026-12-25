// Street fix round 4, item 6 (trees): judged cameras, drawn by lot so nobody picks the views that suit. Each stands in
// a lane at eye height, `from`..`to` metres from a tree of the wanted form, and looks at it; at most one camera a chunk,
// and none whose line of sight crosses a building.
// (`city`: the old town's own trees, flag `citytrees`, all in a few chunks: there cameras stand at least 25 m apart instead)
// Usage: node tools/dev/street-fix/tree-sample.mts <rain|palm|royal|city> <count> <seed> [from] [to] [aim: share of the tree's height]
//   (prints views for tools/dev/shots.ts)
import { readFileSync, readdirSync } from 'node:fs';
import { setTrees } from '../../../src/world/trees.ts';
import { setLeaves } from '../../../src/world/leaves.ts';
import { cityTrees, setCityTrees } from '../../../src/world/district/cityTrees.ts';
import { setM5 } from '../../../src/world/district/m5.ts';
import { setCanopy } from '../../../src/world/canopy.ts';
import { TREE, treeSites, treeTop } from '../../../src/world/VegetationBuilder.ts';
import { ROAD_STYLE, ROAD_TYPES } from '../../../src/world/types.ts';
import type { ChunkData } from '../../../src/world/types.ts';
import type { BuildContext } from '../../../src/world/ChunkManager.ts';

const [form, count, seed, from = 14, to = 30, aim = 0.62] = [process.argv[2] as 'rain' | 'palm' | 'royal', ...process.argv.slice(3).map(Number)] as [keyof typeof TREE, number, number, number?, number?, number?];
const dir = 'public/data/kuching/chunks/', SIZE = 256, Q = 100;
let a = seed >>> 0;
const rand = (): number => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
setTrees(true); setCanopy(true); if (process.argv[2] === 'city') { setLeaves(true); setCityTrees(true); setM5(true); }
const ctx = { quality: { name: 'low', treeDensity: 1 }, collision: { insideStructure: () => false, insideBuilding: () => false, inWater: () => false }, height: { sample: () => 0 } } as unknown as BuildContext;
const crosses = (ax: number, az: number, bx: number, bz: number, ring: number[]): boolean => {
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const cx = ring[j] / Q, cz = ring[j + 1] / Q, dx = ring[i] / Q, dz = ring[i + 1] / Q;
    const s = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
    if (s(ax, az, bx, bz, cx, cz) * s(ax, az, bx, bz, dx, dz) < 0 && s(cx, cz, dx, dz, ax, az) * s(cx, cz, dx, dz, bx, bz) < 0) return true;
  }
  return false;
};
const all: { x: number; z: number; yaw: number; pitch: number; key: string }[] = [];
for (const f of readdirSync(dir).filter((n) => /^-?\d+_-?\d+\.json$/.test(n)).sort()) {
  const j = JSON.parse(readFileSync(dir + f, 'utf8')) as ChunkData, here: typeof all = [];
  const city = (form as string) === 'city';
  const trees = city ? cityTrees(j).map((t) => ({ x: t.x, z: t.z, kind: t.palm ? TREE.palm : TREE.rain, a: 0.5, b: 0.5, top: t.top })) : treeSites(j, ctx).filter((t) => t.kind === TREE[form]);
  if (!trees.length) continue;
  for (const r of j.roads) {
    if (ROAD_STYLE[ROAD_TYPES[r.t]].group < 1 || ROAD_TYPES[r.t] === 'rail' || r.f & 3) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const x = (r.p[i] + r.p[i + 2]) / 2 / Q, z = (r.p[i + 1] + r.p[i + 3]) / 2 / Q;
      if (x < 4 || z < 4 || x > SIZE - 4 || z > SIZE - 4) continue;
      for (const t of trees) {
        const d = Math.hypot(t.x - x, t.z - z);
        if (d < from || d > to || j.buildings.some((b) => crosses(x, z, t.x, t.z, b.r[0]))) continue;
        // a little off centre, as a driver sees it
        const yaw = Math.atan2(-(t.x - x), -(t.z - z)) + (rand() - 0.5) * 0.3;
        here.push({ x: j.cx * SIZE + x, z: j.cz * SIZE + z, yaw, pitch: Math.atan2(treeTop(t) * aim - 1.3, d), key: f.replace('.json', '') });
      }
    }
  }
  if (city) { while (here.length) { const v = here.splice(Math.floor(rand() * here.length), 1)[0]; if (all.every((o) => Math.hypot(o.x - v.x, o.z - v.z) > 25)) all.push({ ...v, key: `${v.key}-${all.length}` }); } continue; }
  if (here.length) all.push(here[Math.floor(rand() * here.length)]);
}
const out: string[] = [];
while (out.length < count && all.length) { const v = all.splice(Math.floor(rand() * all.length), 1)[0]; out.push(` ${JSON.stringify({ name: `${form}-${v.key}`, cam: { x: +v.x.toFixed(2), z: +v.z.toFixed(2), eye: 1.3, yaw: +v.yaw.toFixed(4), pitch: +Math.min(0.6, v.pitch).toFixed(3), fov: 62 }, wait: 2000 })}`); }
console.log(out.join(',\n'));
console.error(`${all.length + out.length} chunks with a ${form} in reach`);
