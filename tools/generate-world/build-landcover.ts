// MAP-REALISM-03 phase 1: measured land cover into the chunk files (`lc`, src/world/landcover.ts).
//
// Inputs (all offline, prepared once):
//   data-src/sentinel2/s2_world.{bin,json}  cloud-free Sentinel-2 L2A composite in the world frame, 10 m
//                                           (tools/extract-map-data/fetch-sentinel2.ts; Copernicus, free and open)
//   data-src/canopy/canopy_{height,mask}_v2.tif  Meta / WRI canopy height map v2, 1.2 m (fetch-canopy.ts; CC BY 4.0)
//   the chunk files' building footprints (OSM ODbL, Overture) for "no bare earth under a roof"
// Every value is computed from world coordinates on ONE node grid (8 m, nodes on the chunk corners), so the edge nodes
// of two neighbouring chunks are the same samples and the painted ground is continuous across chunk borders. Only `lc`
// is written; geometry, roads, navigation and collision data are untouched. Idempotent.
//
// Usage: node tools/generate-world/build-landcover.ts [--chunks=cx0,cz0,cx1,cz1 | --all] [--dry]
//          [--report=docs/realism/map3/landcover.json] [--png=<dir>]
//   --chunks: the inclusive chunk rectangle that gets `lc` (every other chunk loses it). Default: LC_AREA (landcover.ts).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { CHUNK_SIZE, DATA_ROOT, QUANT } from '../../src/world/config.ts';
import { worldToGeo } from '../../src/world/GeoProjection.ts';
import { AREA_KINDS, type ChunkData } from '../../src/world/types.ts';
import { pointInRing } from '../../src/world/CollisionWorld.ts';
import { LC_AREA, LC_NODES, LC_STEP, classOf, encodeLandCover, quantNode, type LandCoverClass, type LandCoverNode } from '../../src/world/landcover.ts';
import { lonLatToMercator, readGeoTiff, type Raster } from '../geo/raster.ts';
import { writePngRgb } from '../geo/png.ts';
import { keepZones, keptPlace } from './canopy-keep.ts';
import { promenadeWalk } from '../../src/world/district/promenade.ts';
import { plazaEntrance } from '../../src/world/district/plazaMerdeka.ts';
import { setM5 } from '../../src/world/district/m5.ts';


export const LC_RULES = {
  /** NDVI of bare paving or roof (vegetation 0) and of a full lawn or wood (vegetation 1): linear unmixing endpoints. */
  ndvi0: 0.15, ndvi1: 0.75,
  /** Canopy at least this tall (m) counts as tree crown. */
  treeH: 5,
  /** Half side (m) of the square of canopy pixels read round a node. */
  treeR: 4.2,
  /** Water: NDWI (green - nir) / (green + nir) above this, or NIR reflectance below `waterNir` with NDVI below 0.05. */
  ndwi: 0.05, waterNir: 0.06,
  /** Bare earth: red / green above `redGreen0` (none) .. `redGreen1` (full), NDVI below `bareNdvi`. */
  redGreen0: 1.08, redGreen1: 1.35, bareNdvi: 0.35,
  /** Bare earth fades out where footprints cover this share of the node's square (red roofs are not red earth). */
  roofCut: 0.35,
  /** Below this footprint share a low-NDVI node is unexplained (unmapped roofs or paving); its open ground counts as
   * about `unknownVeg` vegetated (on residential or unmapped land only). */
  explained: 0.1, unknownVeg: 0.62,
};

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const all = args.includes('--all');
const rect = (args.find((a) => a.startsWith('--chunks='))?.slice(9).split(',').map(Number) ?? [...LC_AREA]) as number[];
const reportPath = args.find((a) => a.startsWith('--report='))?.slice(9) ?? 'docs/realism/map3/landcover.json';
const pngDir = args.find((a) => a.startsWith('--png='))?.slice(6);
const DIR = `public/${DATA_ROOT}/chunks`;
const S2 = 'data-src/sentinel2/s2_world';
const CHM = 'data-src/canopy/canopy_height_v2.tif', CHM_MASK = 'data-src/canopy/canopy_mask_v2.tif';
for (const f of [`${S2}.json`, `${S2}.bin`, CHM, CHM_MASK]) if (!existsSync(f)) { console.error(`missing ${f}`); process.exit(1); }

const meta = JSON.parse(readFileSync(`${S2}.json`, 'utf8'));
const s2 = new Uint16Array(readFileSync(`${S2}.bin`).buffer.slice(0));
const chm = await readGeoTiff(CHM), seen = await readGeoTiff(CHM_MASK);

// ---- samplers ------------------------------------------------------------------------------------------------------
/** Sentinel-2 reflectances (0..1) [blue, green, red, nir] at world (x, z), bilinear; null where unseen. */
function s2At(x: number, z: number): [number, number, number, number] | null {
  const fx = (x - meta.x0) / meta.res - 0.5, fz = (z - meta.z0) / meta.res - 0.5;
  const i = Math.max(0, Math.min(meta.width - 2, Math.floor(fx))), j = Math.max(0, Math.min(meta.height - 2, Math.floor(fz)));
  const tx = fx - i, tz = fz - j, W = meta.width;
  const out: [number, number, number, number] = [0, 0, 0, 0];
  for (let b = 0; b < 4; b++) {
    const row = (jj: number) => (jj * 4 + b) * W;
    const a = s2[row(j) + i], c = s2[row(j) + i + 1], d = s2[row(j + 1) + i], e = s2[row(j + 1) + i + 1];
    if (!a || !c || !d || !e) return null;
    out[b] = ((a * (1 - tx) + c * tx) * (1 - tz) + (d * (1 - tx) + e * tx) * tz) / 10000;
  }
  return out;
}
const pix = (r: Raster, mx: number, my: number): number | null => {
  const c = Math.floor((mx - r.x0) / r.res), w = Math.floor((r.y1 - my) / r.res);
  if (c < 0 || w < 0 || c >= r.width || w >= r.height) return null;
  const v = r.data[w * r.width + c];
  return v === r.nodata ? null : v;
};
/** Share of observed canopy pixels at least LC_RULES.treeH tall in the node's square; null if mostly unobserved. */
function treeShare(x: number, z: number): number | null {
  const [la, lo] = worldToGeo(x, z), [mx, my] = lonLatToMercator(la, lo), k = 1 / Math.cos((la * Math.PI) / 180);
  let n = 0, on = 0, blind = 0;
  for (let dz = -LC_RULES.treeR; dz <= LC_RULES.treeR + 1e-6; dz += 1.2) for (let dx = -LC_RULES.treeR; dx <= LC_RULES.treeR + 1e-6; dx += 1.2) {
    const px = mx + dx * k, py = my - dz * k;
    if (pix(seen, px, py) !== 1) { blind++; continue; }
    n++;
    if ((pix(chm, px, py) ?? 0) >= LC_RULES.treeH) on++;
  }
  return n >= blind ? on / Math.max(1, n) : null;
}

// ---- footprints (world metres), bucketed by 32 m cells --------------------------------------------------------------
const chunks = new Map<string, ChunkData>();
for (const f of readdirSync(DIR)) {
  const d = JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')) as ChunkData;
  chunks.set(`${d.cx}_${d.cz}`, d);
}
const BK = 32, buckets = new Map<string, number[][]>();
for (const d of chunks.values()) for (const b of d.buildings) {
  const r = b.r[0].map((v, i) => (i % 2 ? d.cz : d.cx) * CHUNK_SIZE + v / QUANT);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
  for (let bz = Math.floor(z0 / BK); bz <= Math.floor(z1 / BK); bz++) for (let bx = Math.floor(x0 / BK); bx <= Math.floor(x1 / BK); bx++) {
    const key = `${bx}_${bz}`, l = buckets.get(key);
    if (l) l.push(r); else buckets.set(key, [r]);
  }
}
// The hand-built places keep their own ground, as they keep their own planting (canopy-keep.ts): their nodes are
// written as "keep" (the water bit), so the painter leaves the earlier paint there.
setM5(true);
const plazaSpots: number[][] = [];
for (const d of chunks.values()) { const e = plazaEntrance(d); if (e) plazaSpots.push([e.x, e.z]); }
const keep = keepZones([...chunks.values()].flatMap((d) => promenadeWalk(d).map((run) => run.flatMap((a) => [a.x, a.z]))), plazaSpots);
const underRoof = (x: number, z: number) => (buckets.get(`${Math.floor(x / BK)}_${Math.floor(z / BK)}`) ?? []).some((r) => pointInRing(x, z, r));
/** Share of the node's 10 m square (one Sentinel-2 pixel) under mapped footprints. */
function roofShare(x: number, z: number): number {
  let n = 0, on = 0;
  for (let dz = -4.5; dz <= 4.5; dz += 1.5) for (let dx = -4.5; dx <= 4.5; dx += 1.5) { n++; if (underRoof(x + dx, z + dz)) on++; }
  return on / n;
}

/** True where the land use is residential or unmapped (where unexplained built-up signal is mostly unmapped houses). */
function homeGround(x: number, z: number): boolean {
  const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE), d = chunks.get(`${cx}_${cz}`);
  if (!d) return true;
  const lx = (x - cx * CHUNK_SIZE) * QUANT, lz = (z - cz * CHUNK_SIZE) * QUANT;
  for (const a of d.areas) {
    if (!pointInRing(lx, lz, a.r[0]) || a.r.slice(1).some((h) => pointInRing(lx, lz, h))) continue;
    return AREA_KINDS[a.k] === 'residential';
  }
  return true;
}

// ---- the node model ------------------------------------------------------------------------------------------------
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
interface NodeSample { node: LandCoverNode; rgb: [number, number, number] | null }
const cache = new Map<string, NodeSample>();
/** One world node (x, z multiples of LC_STEP). Memoised, so a node on a chunk edge is computed once and shared. */
function sampleNode(x: number, z: number): NodeSample {
  const key = `${x},${z}`, hit = cache.get(key);
  if (hit) return hit;
  const s = s2At(x, z);
  let out: NodeSample;
  if (!s || keptPlace(keep, x, z)) out = { node: quantNode(0, 0, 0, true), rgb: null }; // unseen or hand-built: keep the old paint
  else {
    const [b, g, r, n] = s;
    const ndvi = (n - r) / Math.max(1e-4, n + r), ndwi = (g - n) / Math.max(1e-4, g + n);
    const water = ndwi > LC_RULES.ndwi || (n < LC_RULES.waterNir && ndvi < 0.05);
    const roofs = roofShare(x, z);
    // the pixel's vegetation share, then the share of its OPEN ground (the ground the painter paints): roofs in a
    // 10 m pixel count as non-vegetation, so a kampung's yards are greener than its pixels' average
    const vegPixel = clamp01((ndvi - LC_RULES.ndvi0) / (LC_RULES.ndvi1 - LC_RULES.ndvi0));
    let veg = clamp01(vegPixel / Math.max(0.4, 1 - roofs));
    // A built-up signal that no mapped footprint explains is UNKNOWN cover, not proof of paving: in the kampungs it is
    // mostly unmapped houses. Such open ground is painted half vegetated (yards, verges) instead of as a bare plain.
    // Mapped car parks, plazas and roads are painted over it anyway.
    // Only on residential or unmapped land: a commercial forecourt or a plaza with no roofs is paving.
    if (roofs < LC_RULES.explained && veg < LC_RULES.unknownVeg && homeGround(x, z)) veg = LC_RULES.unknownVeg + (veg - LC_RULES.unknownVeg) * 0.4;
    const measured = treeShare(x, z);
    // where the canopy map saw nothing, only a very green node counts as wooded (a guess, kept small)
    const tree = measured ?? (veg > 0.85 ? 0.5 * (veg - 0.85) / 0.15 : 0);
    const bare = clamp01((r / Math.max(1e-4, g) - LC_RULES.redGreen0) / (LC_RULES.redGreen1 - LC_RULES.redGreen0))
      * clamp01((LC_RULES.bareNdvi - ndvi) / 0.12) * clamp01(1 - roofs / LC_RULES.roofCut);
    out = { node: quantNode(veg, tree, water ? 0 : bare, water), rgb: [r, g, b] };
  }
  cache.set(key, out);
  return out;
}

// ---- chunks ----------------------------------------------------------------------------------------------------------
const inPilot = (cx: number, cz: number) => all || (cx >= rect[0] && cz >= rect[1] && cx <= rect[2] && cz <= rect[3]);
const classes: LandCoverClass[] = ['water', 'woodland', 'sparse', 'grass', 'bare', 'built'];
const stats = { chunks: 0, nodes: 0, byClass: Object.fromEntries(classes.map((c) => [c, 0])) as Record<LandCoverClass, number>, rgbSum: Object.fromEntries(classes.map((c) => [c, [0, 0, 0, 0]])) as Record<LandCoverClass, number[]>, addedBytes: 0, changed: 0 };
const content = createHash('sha256');
let totalBytes = 0, maxBytes = 0;
const t0 = Date.now();
const keys = [...chunks.keys()].sort();
for (const k of keys) {
  const d = chunks.get(k)!;
  const before = JSON.stringify(d);
  delete d.lc;
  if (inPilot(d.cx, d.cz)) {
    const nodes: LandCoverNode[] = [];
    for (let j = 0; j < LC_NODES; j++) for (let i = 0; i < LC_NODES; i++) {
      const s = sampleNode(d.cx * CHUNK_SIZE + i * LC_STEP, d.cz * CHUNK_SIZE + j * LC_STEP);
      nodes.push(s.node);
      // class statistics over each chunk's own nodes (the last row and column belong to the neighbours)
      if (i < LC_NODES - 1 && j < LC_NODES - 1) {
        const c = classOf(s.node);
        stats.byClass[c]++; stats.nodes++;
        if (s.rgb) { const a = stats.rgbSum[c]; a[0] += s.rgb[0]; a[1] += s.rgb[1]; a[2] += s.rgb[2]; a[3]++; }
      }
    }
    d.lc = encodeLandCover(nodes);
    stats.chunks++;
    stats.addedBytes += d.lc.length + 8;
  }
  const text = JSON.stringify(d);
  if (text !== before) { stats.changed++; if (!dry) writeFileSync(`${DIR}/${k}.json`, text); }
  content.update(k).update(text);
  totalBytes += text.length; maxBytes = Math.max(maxBytes, text.length);
}

const manifestPath = `public/${DATA_ROOT}/manifest.json`;
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
// Same hash recipe as build-context.ts / build-canopy.ts, so the `?v=` data version changes with the content.
content.update(readFileSync(`public/${DATA_ROOT}/signals.json`, 'utf8'));
manifest.hash = createHash('sha256')
  .update(JSON.stringify({ osm: manifest.osmTimestamp, overture: manifest.overtureRelease ?? null, stats: manifest.stats, totalBytes, maxBytes, content: content.digest('hex') }))
  .digest('hex').slice(0, 10);
const ATTRIBUTION = `Land cover: ${meta.attribution} (Sentinel-2 L2A via Element 84 Earth Search, AWS Open Data)`;
if (Array.isArray(manifest.attribution)) {
  manifest.attribution = manifest.attribution.filter((a: string) => !a.startsWith('Land cover: Contains modified Copernicus'));
  if (stats.chunks) manifest.attribution.push(ATTRIBUTION);
}
if (!dry) writeFileSync(manifestPath, JSON.stringify(manifest));

const toSrgb = (v: number) => Math.round(255 * Math.pow(clamp01(v * 3.2), 1 / 2.2));
const report = {
  source: meta.source, attribution: meta.attribution, scenes: meta.scenes, rules: LC_RULES,
  area: all ? 'all chunks' : `chunks x ${rect[0]}..${rect[2]}, z ${rect[1]}..${rect[3]}`,
  chunks: stats.chunks, nodes: stats.nodes, changedFiles: stats.changed, addedBytes: stats.addedBytes, perChunkBytes: stats.chunks ? Math.round(stats.addedBytes / stats.chunks) : 0,
  classShare: Object.fromEntries(classes.map((c) => [c, +(stats.byClass[c] / Math.max(1, stats.nodes)).toFixed(4)])),
  // mean Sentinel-2 true colour of each class (reflectance x 3.2, gamma 2.2: a display stretch, the same for every class)
  s2MeanSrgb: Object.fromEntries(classes.map((c) => { const a = stats.rgbSum[c]; return [c, a[3] ? a.slice(0, 3).map((v) => toSrgb(v / a[3])) : null]; })),
  manifestHash: manifest.hash, ms: Date.now() - t0,
};
if (!dry) { mkdirSync(dirname(reportPath), { recursive: true }); writeFileSync(reportPath, JSON.stringify(report, null, 1)); }
console.log(JSON.stringify(report, null, 1));

// ---- previews: Sentinel-2 true colour and the classes, 2 m a pixel over the processed rectangle ----------------------
if (pngDir && !all) {
  mkdirSync(pngDir, { recursive: true });
  const X0 = rect[0] * CHUNK_SIZE, Z0 = rect[1] * CHUNK_SIZE, W = ((rect[2] - rect[0] + 1) * CHUNK_SIZE) / 2, H = ((rect[3] - rect[1] + 1) * CHUNK_SIZE) / 2;
  const rgb = new Uint8Array(W * H * 3), cls = new Uint8Array(W * H * 3);
  const CC: Record<LandCoverClass, number[]> = { water: [40, 70, 120], woodland: [30, 90, 30], sparse: [110, 160, 70], grass: [170, 210, 90], bare: [190, 110, 60], built: [150, 150, 150] };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = X0 + i * 2 + 1, z = Z0 + j * 2 + 1, s = s2At(x, z), p = (j * W + i) * 3;
    if (s) { rgb[p] = toSrgb(s[2]); rgb[p + 1] = toSrgb(s[1]); rgb[p + 2] = toSrgb(s[0]); }
    const nx = Math.round(x / LC_STEP) * LC_STEP, nz = Math.round(z / LC_STEP) * LC_STEP;
    const c = CC[classOf(sampleNode(nx, nz).node)];
    cls[p] = c[0]; cls[p + 1] = c[1]; cls[p + 2] = c[2];
    if ((x % CHUNK_SIZE + CHUNK_SIZE) % CHUNK_SIZE < 2 || (z % CHUNK_SIZE + CHUNK_SIZE) % CHUNK_SIZE < 2) for (const a of [rgb, cls]) { a[p] = 255; a[p + 1] = 255; a[p + 2] = 0; }
  }
  writePngRgb(`${pngDir}/s2-truecolour.png`, rgb, W, H);
  writePngRgb(`${pngDir}/landcover-classes.png`, cls, W, H);
  console.log(`previews in ${pngDir}`);
}
