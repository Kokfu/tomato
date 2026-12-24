// Street fix round 4 (`verges`): judged cameras for the grass verges. A seeded draw over the main-road stretches where
// vergeRows gives a verge, one camera a chunk, so nobody picks the views that suit. Each stands in the lane next to
// the verge at eye height and looks along the road.
// With the prefix `rail` it draws from the streets with a railing instead (up to four cameras a chunk).
// Usage: node tools/dev/street-fix/verge-sample.mts <count> <seed> [name prefix]   (prints views for tools/dev/shots.ts)
import { readFileSync, readdirSync } from 'node:fs';
import { isRailedName, vergeRows } from '../../../src/world/roadside.ts';
const [count, seed, prefix = 'verge'] = [+process.argv[2], +process.argv[3], process.argv[4]], rail = prefix === 'rail';
const dir = 'public/data/kuching/chunks/', SIZE = 256;
let a = seed >>> 0;
const rand = (): number => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const all: { x: number; z: number; yaw: number; key: string }[] = [];
for (const f of readdirSync(dir).filter((n) => /^-?\d+_-?\d+\.json$/.test(n)).sort()) {
  const j = JSON.parse(readFileSync(dir + f, 'utf8')), here: typeof all = [];
  for (const r of j.roads) {
    if (rail && !isRailedName(j.names[r.n] ?? '')) continue;
    const rows = vergeRows(j, r) ?? [];
    // eight samples in a row (about 45 m) with a verge on the left as one looks along the road
    for (let i = 0; i + 8 < rows.length; i++) for (const sg of [1, -1]) {
      const run = rows.slice(i, i + 9);
      if (!rail && !run.every((q) => (sg > 0 ? q.right : q.left))) continue;
      const q = sg > 0 ? run[1] : run[7], dx = q.dx * sg, dz = q.dz * sg;
      here.push({ x: j.cx * SIZE + q.x, z: j.cz * SIZE + q.z, yaw: Math.atan2(-dx, -dz), key: f.replace('.json', '') });
    }
  }
  for (let n = rail ? 4 : 1; n > 0 && here.length; n--) all.push(here.splice(Math.floor(rand() * here.length), 1)[0]);
}
const out: string[] = [];
while (out.length < count && all.length) { const v = all.splice(Math.floor(rand() * all.length), 1)[0]; out.push(` ${JSON.stringify({ name: `${prefix}-${v.key}${rail ? `-${out.length}` : ''}`, cam: { x: +v.x.toFixed(2), z: +v.z.toFixed(2), eye: 1.3, yaw: +v.yaw.toFixed(4), pitch: 0.02, fov: 62 }, wait: 2500 })}`); }
console.log(out.join(',\n'));
