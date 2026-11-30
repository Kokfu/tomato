// R1 report: how well Open Buildings heights cover and fit the world's footprints (docs/realism/r1/NOTES.md).
//
//   node tools/dev/r1-heights.mts [--data=public/data/kuching] [--out=docs/realism/r1/heights.json]
//
// Reads the chunk files and the fetched raster (tools/extract-map-data/fetch-openbuildings.ts) and reports:
//   1. coverage: the share of footprints with a valid measured height, by footprint source, and why the rest have none;
//   2. the spot check against the OSM-tagged buildings (`height` tags in metres; `building:levels` as storeys), for a
//      few candidate statistics (median, p60, p75, p90 of the built pixels), as mean absolute error;
//   3. the drawn height histogram before (the typed generator's guess, ?heights=0) and after (?heights=1), using the
//      game's own classifier and massing, so the numbers are what the player sees.
// Nothing here invents a reference height: the only references are the OSM tags.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { QUANT, CHUNK_SIZE } from '../../src/world/config.ts';
import { ringArea } from '../generate-world/osm.ts';
import { loadOpenBuildings, measureFootprint, register, ringsToRaster, OB_RULES } from '../generate-world/openbuildings.ts';
import { quantile } from '../geo/raster.ts';
import { typedBuildings } from '../../src/world/arch/buildingType.ts';
import { patchMeasuredHeights, setHeights } from '../../src/world/heights.ts';
import type { ChunkData } from '../../src/world/types.ts';

const arg = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DATA = arg('data', 'public/data/kuching');
const OUT = arg('out', 'docs/realism/r1/heights.json');
const ob = await loadOpenBuildings();
if (!ob) throw new Error('no Open Buildings raster: run tools/extract-map-data/fetch-openbuildings.ts');
const manifest = JSON.parse(readFileSync(`${DATA}/manifest.json`, 'utf8')) as { chunks: string[] };
const chunks: ChunkData[] = manifest.chunks.map((k) => JSON.parse(readFileSync(`${DATA}/chunks/${k}.json`, 'utf8')));

const SRC = ['osm', 'microsoft', 'google'];
const QS = [0.5, 0.6, 0.75, 0.9];
const cov: Record<string, Record<string, number>> = {};
const bump = (s: string, k: string) => { (cov[s] ??= {})[k] = (cov[s][k] ?? 0) + 1; };
interface Ref { id: number; kind: 'height' | 'levels'; tag: number; area: number; values: number[]; cover: number; reason?: string; stored?: number }
const refs: Ref[] = [];
let stored = 0;
const NOREG = process.argv.includes('--noreg');
const items: { b: ChunkData['buildings'][number]; rings: number[][]; area: number }[] = [];
for (const c of chunks) {
  const ox = c.cx * CHUNK_SIZE, oz = c.cz * CHUNK_SIZE;
  for (const b of c.buildings) {
    const rings = b.r.map((r) => { const o: [number, number][] = []; for (let i = 0; i < r.length; i += 2) o.push([ox + r[i] / QUANT, oz + r[i + 1] / QUANT]); return o; });
    items.push({ b, rings: ringsToRaster(ob, rings), area: Math.abs(ringArea(rings[0])) });
  }
}
const t0 = Date.now();
const reg = NOREG ? null : register(ob, items.filter((it) => it.b.lm === undefined).map((it) => ({ src: it.b.s ?? 0, ring: it.rings[0], area: it.area })));
if (reg) console.log(`registration ${((Date.now() - t0) / 1000).toFixed(1)} s, global ${JSON.stringify(reg.global)}, ${reg.cells.length} cells`);
for (const { b, rings, area } of items) {
  const src = SRC[b.s ?? 0];
  bump(src, 'all'); bump('all', 'all');
  if (b.oh !== undefined) stored++;
  if (b.lm !== undefined) { bump(src, 'landmark'); bump('all', 'landmark'); continue; }
  const shift = reg ? reg.shiftOf(b.s ?? 0, rings[0][0], rings[0][1]) : [0, 0] as [number, number];
  const s = measureFootprint(ob, rings, area, shift, true);
  const key = b.hs !== 2 ? 'tagged' : s.h !== null ? 'measured' : s.reason === 'implausible' ? (quantile(s.values ?? [], 0.5) < OB_RULES.MIN_H ? 'implausible-low' : 'implausible-high') : s.reason!;
  bump(src, key); bump('all', key);
  if (b.hs === 0 || b.hs === 1) {
    const tag = b.hs === 0 ? b.h / QUANT : Math.round((b.h / QUANT - 1) / 3.3);
    refs.push({ id: b.id, kind: b.hs === 0 ? 'height' : 'levels', tag, area, values: s.values ?? [], cover: s.cover, reason: s.reason, stored: b.oh });
  }
}

// 2. spot check
const STOREY = 3.3; // the project's own storey height for tagged levels (tools/generate-world/build.ts: levels x 3.3 + 1)
const check: Record<string, unknown> = {};
for (const q of QS) {
  const errH: number[] = [], errL: number[] = [], errLm: number[] = [], biasH: number[] = [], biasL: number[] = [];
  for (const r of refs) {
    if (!r.values.length || r.reason) continue;
    const h = quantile(r.values, q);
    if (r.kind === 'height') { errH.push(Math.abs(h - r.tag)); biasH.push(h - r.tag); }
    else {
      const lv = Math.max(1, Math.round((h - 1) / STOREY));
      errL.push(Math.abs(lv - r.tag)); biasL.push(lv - r.tag); errLm.push(Math.abs(h - (r.tag * STOREY + 1)));
    }
  }
  const mean = (a: number[]) => (a.length ? +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(2) : null);
  check[`q${q}`] = {
    heightTags: { n: errH.length, maeM: mean(errH), biasM: mean(biasH) },
    levelTags: { n: errL.length, maeStoreys: mean(errL), biasStoreys: mean(biasL), maeM_vsLevelsX3_3plus1: mean(errLm), exactStoreys: errL.filter((e) => e === 0).length, withinOne: errL.filter((e) => e <= 1).length },
  };
}
const refsOut = refs.map((r) => ({ id: r.id, kind: r.kind, tag: r.tag, area: Math.round(r.area), cover: +r.cover.toFixed(2), reason: r.reason ?? null, median: r.values.length ? +quantile(r.values, 0.5).toFixed(1) : null, p75: r.values.length ? +quantile(r.values, 0.75).toFixed(1) : null }));

// 3. drawn heights before / after with the game's own code
const BINS = [0, 3, 6, 9, 12, 15, 20, 30, 45, 60, 100, 1000];
const typeOf: Map<number, string>[] = [];
const hist = (on: boolean) => {
  const types = new Map<number, string>();
  typeOf.push(types);
  setHeights(on);
  const counts = new Array(BINS.length - 1).fill(0);
  const storeys = new Map<number, number>();
  let sum = 0, n = 0, max = 0;
  for (const c0 of chunks) {
    const c = structuredClone(c0);
    patchMeasuredHeights(c);
    for (const [id, t] of typedBuildings(c)) {
      types.set(id, t.type);
      const i = BINS.findIndex((b, k) => t.height >= b && t.height < BINS[k + 1]);
      counts[i]++; sum += t.height; n++; max = Math.max(max, t.height);
      storeys.set(t.storeys, (storeys.get(t.storeys) ?? 0) + 1);
    }
  }
  setHeights(null);
  return { bins: BINS.slice(0, -1).map((b, i) => `${b}-${BINS[i + 1] === 1000 ? '' : BINS[i + 1]} m`), counts, meanM: +(sum / n).toFixed(2), maxM: +max.toFixed(1), typed: n,
    storeys: Object.fromEntries([...storeys].sort((a, b) => a[0] - b[0]).map(([k, v]) => [String(k), v])) };
};
const before = hist(false), after = stored ? hist(true) : null;
const typeChange: Record<string, number> = {};
const typeCount = (m: Map<number, string>) => { const o: Record<string, number> = {}; for (const t of m.values()) o[t] = (o[t] ?? 0) + 1; return o; };
if (after) for (const [id, t0] of typeOf[0]) { const t1 = typeOf[1].get(id); if (t1 && t1 !== t0) typeChange[`${t0} -> ${t1}`] = (typeChange[`${t0} -> ${t1}`] ?? 0) + 1; }
const types = { before: typeCount(typeOf[0]), after: after ? typeCount(typeOf[1]) : null, changed: Object.fromEntries(Object.entries(typeChange).sort((a, b) => b[1] - a[1])) };

const report = { rules: OB_RULES, registration: reg ? { global: reg.global, cells: reg.cells } : null, raster: { file: 'data-src/openbuildings/building_height_2023_1m.tif', epsg: ob.raster.epsg, px: [ob.raster.width, ob.raster.height] }, coverage: cov, storedInChunks: stored, spotCheck: check, before, after, types, refs: refsOut };
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(report, null, 1));
console.log(JSON.stringify({ coverage: cov, storedInChunks: stored, spotCheck: check }, null, 1));
console.log('before', JSON.stringify(before));
if (after) console.log('after ', JSON.stringify(after));
console.log('types', JSON.stringify(types));
