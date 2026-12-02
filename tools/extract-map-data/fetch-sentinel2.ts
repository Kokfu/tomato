// MAP-REALISM-03: a cloud-free Sentinel-2 L2A surface-reflectance composite of the prepared area, in the game's world
// frame, for the land-cover pass (tools/generate-world/build-landcover.ts).
//
// Source: Copernicus Sentinel-2 Level-2A, as Cloud-Optimised GeoTIFFs on AWS Open Data (Element 84 Earth Search STAC,
// collection `sentinel-2-l2a`, no account or key). Licence: Copernicus data are free and open ("Contains modified
// Copernicus Sentinel data <year>"), see docs/GEOGRAPHIC_SOURCES.md.
//
// Steps:
//   1. STAC search: the scenes of MGRS tile 49NDB from FROM_DATE on with less than MAX_CLOUD % cloud, one item per date.
//   2. For each scene, HTTP range reads of the 10 m bands blue (B02), green (B03), red (B04), nir (B08) and the 20 m
//      scene classification (SCL) over the area plus a margin, in the tile's own UTM 49N grid (all scenes share it).
//      Processing baseline 04.00 and later adds 1000 to every value unless Earth Search already removed it.
//   3. Per pixel, the median of the scenes whose SCL says vegetation, not vegetated, water, or unclassified (no cloud,
//      cirrus, cloud shadow, saturation or no data). A pixel no scene saw clearly keeps 0 (= unknown).
//   4. Bilinear resampling of the composite into the world frame (x east, z south, metres from the origin) on a 10 m
//      grid. Written to data-src/sentinel2/: s2_world.bin (uint16 reflectance x 10000, band-interleaved by row: for
//      each row the blue, green, red, nir runs) and s2_world.json (grid, scenes, attribution).
//
// Usage: node tools/extract-map-data/fetch-sentinel2.ts [--force] [--max=10]
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fromUrl } from 'geotiff';
import { CHUNK_SIZE } from '../../src/world/config.ts';
import { worldToGeo } from '../../src/world/GeoProjection.ts';
import { lonLatToUtm } from '../geo/raster.ts';

const STAC = 'https://earth-search.aws.element84.com/v1/search';
const OUT_DIR = 'data-src/sentinel2';
const TILE = '49NDB';
const FROM_DATE = '2023-01-01';
const MAX_CLOUD = 30;
const RES = 10; // world grid spacing (m)
const MARGIN = 96; // metres round the chunk grid
const BANDS = ['blue', 'green', 'red', 'nir'] as const;
/** SCL classes a clear pixel may have: 4 vegetation, 5 not vegetated, 6 water, 7 unclassified. */
const CLEAR = new Set([4, 5, 6, 7]);

const args = process.argv.slice(2);
const maxScenes = Number(args.find((a) => a.startsWith('--max='))?.slice(6) ?? 10);
if (existsSync(`${OUT_DIR}/s2_world.json`) && !args.includes('--force')) {
  console.log(`${OUT_DIR}/s2_world.json exists; use --force to refetch.`);
  process.exit(0);
}

// World extent: the chunk grid of the manifest.
const manifest = JSON.parse((await import('node:fs')).readFileSync('public/data/kuching/manifest.json', 'utf8'));
let cx0 = Infinity, cx1 = -Infinity, cz0 = Infinity, cz1 = -Infinity;
for (const c of manifest.chunks as (string | { cx: number; cz: number })[]) {
  const [cx, cz] = typeof c === 'string' ? c.split('_').map(Number) : [c.cx, c.cz];
  cx0 = Math.min(cx0, cx); cx1 = Math.max(cx1, cx); cz0 = Math.min(cz0, cz); cz1 = Math.max(cz1, cz);
}
const X0 = cx0 * CHUNK_SIZE - MARGIN, X1 = (cx1 + 1) * CHUNK_SIZE + MARGIN, Z0 = cz0 * CHUNK_SIZE - MARGIN, Z1 = (cz1 + 1) * CHUNK_SIZE + MARGIN;
const W = Math.ceil((X1 - X0) / RES), H = Math.ceil((Z1 - Z0) / RES);
const utm = (x: number, z: number) => { const [la, lo] = worldToGeo(x, z); return lonLatToUtm(la, lo, 49); };
let minE = Infinity, maxE = -Infinity, minN = Infinity, maxN = -Infinity;
for (const [x, z] of [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1]]) {
  const [e, n] = utm(x, z);
  minE = Math.min(minE, e); maxE = Math.max(maxE, e); minN = Math.min(minN, n); maxN = Math.max(maxN, n);
}
console.log(`world x ${X0}..${X1}, z ${Z0}..${Z1} -> ${W} x ${H} at ${RES} m; UTM ${minE.toFixed(0)}..${maxE.toFixed(0)} E, ${minN.toFixed(0)}..${maxN.toFixed(0)} N`);

// ---- 1. scenes ----------------------------------------------------------------------------------------------------
interface Item { id: string; properties: Record<string, any>; assets: Record<string, { href: string }> }
const [la0, lo0] = worldToGeo(X0, Z1), [la1, lo1] = worldToGeo(X1, Z0);
const res = await fetch(STAC, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    collections: ['sentinel-2-l2a'], bbox: [lo0, la0, lo1, la1], datetime: `${FROM_DATE}T00:00:00Z/..`,
    query: { 'eo:cloud_cover': { lt: MAX_CLOUD }, 'grid:code': { eq: `MGRS-${TILE}` } }, limit: 100,
    sortby: [{ field: 'properties.eo:cloud_cover', direction: 'asc' }],
  }),
});
const found = ((await res.json()).features ?? []) as Item[];
const byDate = new Map<string, Item>();
for (const f of found) {
  const d = String(f.properties.datetime).slice(0, 10);
  const prev = byDate.get(d);
  // one item per date: prefer the reprocessed one (offset already removed), then the latest processing baseline
  const score = (i: Item) => (i.properties['earthsearch:boa_offset_applied'] ? 100 : 0) + Number(i.properties['s2:processing_baseline'] ?? 0);
  if (!prev || score(f) > score(prev)) byDate.set(d, f);
}
const scenes = [...byDate.values()].sort((a, b) => a.properties['eo:cloud_cover'] - b.properties['eo:cloud_cover']).slice(0, maxScenes);
console.log(`${found.length} items, ${byDate.size} dates; using ${scenes.length}:`, scenes.map((s) => `${s.id} (${s.properties['eo:cloud_cover'].toFixed(1)} %)`).join(', '));

// ---- 2. windows ---------------------------------------------------------------------------------------------------
let grid: { ox: number; oy: number; c0: number; r0: number; w: number; h: number } | null = null;
const stacks: Uint16Array[][] = BANDS.map(() => []);
const clear: Uint8Array[] = [];
for (const s of scenes) {
  const offset = Number(s.properties['s2:processing_baseline'] ?? 0) >= 4 && !s.properties['earthsearch:boa_offset_applied'] ? 1000 : 0;
  const bands: Uint16Array[] = [];
  for (const b of BANDS) {
    const img = await (await fromUrl(s.assets[b].href)).getImage();
    const [ox, oy] = img.getOrigin(), [rx, ry] = img.getResolution();
    if (!grid) {
      const c0 = Math.floor((minE - ox) / rx), c1 = Math.ceil((maxE - ox) / rx), r0 = Math.floor((maxN - oy) / ry), r1 = Math.ceil((minN - oy) / ry);
      grid = { ox, oy, c0, r0, w: c1 - c0, h: r1 - r0 };
    }
    if (Math.abs(ox - grid.ox) > 0.01 || Math.abs(oy - grid.oy) > 0.01 || Math.abs(rx - 10) > 1e-6) throw new Error(`${s.id} ${b}: grid differs`);
    const ras = (await img.readRasters({ window: [grid.c0, grid.r0, grid.c0 + grid.w, grid.r0 + grid.h], interleave: false })) as unknown as Uint16Array[];
    const v = ras[0], out = new Uint16Array(v.length);
    for (let i = 0; i < v.length; i++) out[i] = v[i] > offset ? v[i] - offset : 0;
    bands.push(out);
  }
  const sclImg = await (await fromUrl(s.assets.scl.href)).getImage();
  const [sox, soy] = sclImg.getOrigin();
  const g = grid!;
  const sc0 = Math.floor((g.ox + g.c0 * 10 - sox) / 20), sr0 = Math.floor((soy - (g.oy - g.r0 * 10)) / 20);
  const sw = Math.ceil(g.w / 2) + 2, sh = Math.ceil(g.h / 2) + 2;
  const scl = ((await sclImg.readRasters({ window: [sc0, sr0, sc0 + sw, sr0 + sh], interleave: false })) as unknown as Uint8Array[])[0];
  const ok = new Uint8Array(g.w * g.h);
  let n = 0;
  for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) {
    const e = g.ox + (g.c0 + c + 0.5) * 10, nn = g.oy - (g.r0 + r + 0.5) * 10;
    const scol = Math.floor((e - sox) / 20) - sc0, srow = Math.floor((soy - nn) / 20) - sr0;
    const cls = scl[srow * sw + scol];
    if (CLEAR.has(cls) && bands[0][r * g.w + c] > 0) { ok[r * g.w + c] = 1; n++; }
  }
  bands.forEach((b, i) => stacks[i].push(b));
  clear.push(ok);
  console.log(`${s.id}: offset ${offset}, clear ${((100 * n) / (g.w * g.h)).toFixed(1)} %`);
}
const g = grid!;

// ---- 3. median ----------------------------------------------------------------------------------------------------
const comp = BANDS.map(() => new Uint16Array(g.w * g.h));
const counts = new Uint8Array(g.w * g.h);
const vals: number[][] = BANDS.map(() => []);
for (let i = 0; i < g.w * g.h; i++) {
  vals.forEach((v) => (v.length = 0));
  // order the clear scenes by NIR brightness and take the middle one for every band, so a pixel's bands come from the
  // same date (a per-band median mixes dates and shifts the colour of mixed pixels)
  const idx: number[] = [];
  for (let s = 0; s < scenes.length; s++) if (clear[s][i]) idx.push(s);
  counts[i] = idx.length;
  if (!idx.length) continue;
  idx.sort((a, b) => stacks[2][a][i] + stacks[1][a][i] - (stacks[2][b][i] + stacks[1][b][i]));
  const m = idx[(idx.length - 1) >> 1];
  for (let b = 0; b < BANDS.length; b++) comp[b][i] = stacks[b][m][i];
}
let seen = 0;
for (const c of counts) if (c) seen++;
console.log(`composite: ${((100 * seen) / counts.length).toFixed(2)} % of pixels seen clear at least once`);

// ---- 4. world frame -----------------------------------------------------------------------------------------------
const out = new Uint16Array(W * H * 4);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const [e, n] = utm(X0 + (i + 0.5) * RES, Z0 + (j + 0.5) * RES);
  const fc = (e - g.ox) / 10 - g.c0 - 0.5, fr = (g.oy - n) / 10 - g.r0 - 0.5;
  const c = Math.max(0, Math.min(g.w - 2, Math.floor(fc))), r = Math.max(0, Math.min(g.h - 2, Math.floor(fr)));
  const tx = fc - c, ty = fr - r;
  const k = [r * g.w + c, r * g.w + c + 1, (r + 1) * g.w + c, (r + 1) * g.w + c + 1];
  const wts = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty];
  for (let b = 0; b < 4; b++) {
    let v = 0, wsum = 0;
    for (let q = 0; q < 4; q++) if (counts[k[q]]) { v += comp[b][k[q]] * wts[q]; wsum += wts[q]; }
    out[(j * 4 + b) * W + i] = wsum > 0.01 ? Math.round(v / wsum) : 0;
  }
}
mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(`${OUT_DIR}/s2_world.bin`, Buffer.from(out.buffer));
const year = (s: Item) => String(s.properties.datetime).slice(0, 4);
const years = [...new Set(scenes.map(year))].sort();
writeFileSync(`${OUT_DIR}/s2_world.json`, JSON.stringify({
  source: 'Copernicus Sentinel-2 Level-2A surface reflectance (Element 84 Earth Search, AWS Open Data)',
  attribution: `Contains modified Copernicus Sentinel data ${years.join(', ')}`,
  licence: 'Copernicus Sentinel data terms (free, full and open; attribution required)',
  tile: TILE, method: 'per-pixel median scene (by red+green) of the SCL-clear scenes',
  frame: 'world: x east, z south, metres from 1.5585 N 110.3445 E (src/world/GeoProjection.ts)',
  x0: X0, z0: Z0, res: RES, width: W, height: H, bands: BANDS, layout: 'uint16 LE, per row: blue run, green run, red run, nir run; reflectance x 10000; 0 = unseen',
  seenPct: +((100 * seen) / counts.length).toFixed(2),
  scenes: scenes.map((s) => ({ id: s.id, date: String(s.properties.datetime).slice(0, 10), cloud: +s.properties['eo:cloud_cover'].toFixed(2), baseline: s.properties['s2:processing_baseline'] })),
  fetchedAt: new Date().toISOString(),
}, null, 1));
console.log(`wrote ${OUT_DIR}/s2_world.bin (${((W * H * 8) / 1e6).toFixed(1)} MB)`);
