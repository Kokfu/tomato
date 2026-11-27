// N3-M2: how often the generic building type changes between two near-identical neighbours, across a chunk border and
// inside a chunk, with night 2's chunk-local rules (`places` off) and with the edge context (`places` on).
// Usage: node tools/dev/type-flips.ts [--list=<n>] [--out=<file.json>]
// A pair = two untagged footprints (building=yes or machine-detected) whose centres are at most 25 m apart and whose
// areas differ by at most 1.6x. A "flip" is a pair whose types differ. Inside a chunk that rate is the rules' own
// variety (size, shape, distances); across a border it should be no higher.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { CHUNK_SIZE, DATA_ROOT } from '../../src/world/config.ts';
import type { ChunkData } from '../../src/world/types.ts';
import { BUILDING_KINDS } from '../../src/world/types.ts';
import { typedBuildings } from '../../src/world/arch/buildingType.ts';
import { setPlaces } from '../../src/world/district/places3.ts';

const opt = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const DIR = `public/${DATA_ROOT}/chunks`;
const files = readdirSync(DIR);
const load = () => files.map((f) => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')) as ChunkData);

interface B { id: number; chunk: string; x: number; z: number; area: number; type: string; rule: string }
function typesWith(on: boolean): Map<number, B> {
  setPlaces(on);
  const out = new Map<number, B>();
  for (const d of load()) {
    const t = typedBuildings(d);
    for (const b of d.buildings) {
      if (b.lm !== undefined || b.a || (b.k !== 0 && BUILDING_KINDS[b.k] !== 'house')) continue; // untagged or "house" only
      const r = t.get(b.id);
      if (!r) continue;
      out.set(b.id, { id: b.id, chunk: `${d.cx}_${d.cz}`, x: d.cx * CHUNK_SIZE + r.fp.cx, z: d.cz * CHUNK_SIZE + r.fp.cz, area: r.fp.area, type: r.type, rule: r.rule });
    }
  }
  setPlaces(null);
  return out;
}
const off = typesWith(false), on = typesWith(true);

// neighbour pairs on a 25 m grid
const grid = new Map<string, B[]>();
for (const b of off.values()) { const k = `${Math.floor(b.x / 25)},${Math.floor(b.z / 25)}`; (grid.get(k) ?? grid.set(k, []).get(k)!).push(b); }
const pairs: [number, number, boolean][] = [];
for (const b of off.values()) {
  const gx = Math.floor(b.x / 25), gz = Math.floor(b.z / 25);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const c of grid.get(`${gx + dx},${gz + dz}`) ?? []) {
    if (c.id <= b.id || Math.hypot(c.x - b.x, c.z - b.z) > 25 || Math.max(c.area, b.area) / Math.min(c.area, b.area) > 1.6) continue;
    pairs.push([b.id, c.id, b.chunk !== c.chunk]);
  }
}
const rate = (m: Map<number, B>, across: boolean) => {
  const ps = pairs.filter((p) => p[2] === across), f = ps.filter(([a, b]) => m.get(a)!.type !== m.get(b)!.type);
  return { pairs: ps.length, flips: f.length, pct: +((f.length / ps.length) * 100).toFixed(2), list: f };
};
const res = { off: { inside: rate(off, false), across: rate(off, true) }, on: { inside: rate(on, false), across: rate(on, true) } };
let changed = 0;
const byChange = new Map<string, number>();
for (const [id, b] of off) { const a = on.get(id)!; if (a.type !== b.type) { changed++; const k = `${b.type} -> ${a.type}`; byChange.set(k, (byChange.get(k) ?? 0) + 1); } }
const summary = {
  footprints: off.size, changedByContext: changed, changes: Object.fromEntries([...byChange].sort((a, b) => b[1] - a[1])),
  off: { inside: { ...res.off.inside, list: undefined }, across: { ...res.off.across, list: undefined } },
  on: { inside: { ...res.on.inside, list: undefined }, across: { ...res.on.across, list: undefined } },
};
console.log(JSON.stringify(summary, null, 1));
const n = +(opt('list') ?? 0);
if (n) {
  // the across-border flips that the context removes, biggest footprints first
  const fixed = res.off.across.list.filter(([a, b]) => on.get(a)!.type === on.get(b)!.type)
    .sort((p, q) => off.get(q[0])!.area + off.get(q[1])!.area - off.get(p[0])!.area - off.get(p[1])!.area).slice(0, n);
  for (const [a, b] of fixed) {
    const A = off.get(a)!, Bb = off.get(b)!;
    console.log(`fixed: ${A.chunk} ${A.type} (${A.rule}) | ${Bb.chunk} ${Bb.type} (${Bb.rule}) -> ${on.get(a)!.type} at (${((A.x + Bb.x) / 2).toFixed(0)}, ${((A.z + Bb.z) / 2).toFixed(0)})`);
  }
}
// --tour=<views.json>: the border pairs of differing type that each frozen tour camera can see (within 250 m, inside a
// 70 degree cone ahead), with the night-2 rules and with the context; "no chunk-border flip shows in the tour" is 0 / 0
const tourFile = opt('tour');
const seen: Record<string, { off: number; on: number }> = {};
if (tourFile) {
  const views = JSON.parse(readFileSync(tourFile, 'utf8')) as { name: string; x: number; z: number; yaw: number }[];
  for (const v of views) {
    const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
    const sees = ([a, b]: [number, number, boolean]) => [off.get(a)!, off.get(b)!].some((p) => {
      const dx = p.x - v.x, dz = p.z - v.z, d = Math.hypot(dx, dz);
      return d < 250 && (dx * fx + dz * fz) / d > Math.cos((35 * Math.PI) / 180);
    });
    seen[v.name] = { off: res.off.across.list.filter(sees).length, on: res.on.across.list.filter(sees).length };
  }
  console.log('tour (border pairs of differing type in view, night 2 rules / with context):', JSON.stringify(seen));
}
if (opt('out')) writeFileSync(opt('out')!, JSON.stringify({ ...summary, tour: tourFile ? seen : undefined }, null, 1));
