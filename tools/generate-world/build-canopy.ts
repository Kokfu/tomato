// R2 canopy pass: runs after build-context.ts and annotates the generated chunk files in place with the trees found in
// the Meta / WRI High Resolution Canopy Height Map v2 (tools/extract-map-data/fetch-canopy.ts; CC BY 4.0).
//
// Per chunk it writes `ct` (crowns: position and measured height, src/world/canopy.ts), `cs` (the thinning factor, only
// when the cap bit) and `cm` (the 16 m cells that keep the previous planting, because the source did not observe them
// or a hand-built place keeps its own; only when there are any). The game uses them
// only with `?canopy` on; nothing else in a chunk file changes. Steps:
//   1. Co-registration. The raster does not sit on the mapped city: west of a seam in its imagery it lies about 2 m west
//      and 4 m north of the footprints and roads, east of it it fits (tools/dev/r2-offset.mts). The two shifts are the
//      ones that put the least canopy on footprints and carriageways, each estimated on its own side; every chunk takes
//      the one that puts less canopy on its own city, outliers following their neighbours.
//   2. A 1 m height grid per chunk (with a margin), read through that shift; unobserved pixels count as no canopy.
//   3. Where no trunk may stand: roads, footprints (further from landmarks and hand-built blocks), water, pier decks,
//      pitches, roundabout islands and medians (planted by rule since N2-M2 / S1), the hand-built places, mapped trees.
//      Round four hand-built places no canopy is read at all and the previous planting stays (canopy-keep.ts).
//   4. Crowns (canopy.ts findCrowns), capped per chunk.
// The pass is idempotent. It does not touch jobs.json, the drive graph or the places.
// Usage: node tools/generate-world/build-canopy.ts [--dry] [--cap=N] [--report=docs/realism/r2/canopy.json]
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { CHUNK_SIZE, DATA_ROOT, QUANT } from '../../src/world/config.ts';
import { worldToGeo } from '../../src/world/GeoProjection.ts';
import { ROAD_STYLE, ROAD_TYPES, AREA_KINDS, type ChunkData } from '../../src/world/types.ts';
import { roadWidthCm, setRoads, ROAD_DEEP_TUNNEL } from '../../src/world/roadsFlag.ts';
import { pointInRing } from '../../src/world/CollisionWorld.ts';
import { CANOPY_CELL, encodeCanopy, encodeCells } from '../../src/world/canopy.ts';
import { HAND_BUILT } from '../../src/world/heights.ts';
import { inDistrict } from '../../src/world/district/mainBazaar.ts';
import { promenadeWalk } from '../../src/world/district/promenade.ts';
import { setM5 } from '../../src/world/district/m5.ts';
import { plazaEntrance } from '../../src/world/district/plazaMerdeka.ts';
import { SPRING_PARKS, SPRING_WALK } from '../../src/world/district/malls.ts';
import { SARADISE_PLOTS } from '../../src/world/district/saradise.ts';
import { MARKET_RING } from '../../src/world/district/satok.ts';
import { AERODROME, CAR_PARK } from '../../src/world/district/airportData.ts';
import { lonLatToMercator, readGeoTiff, samplePoint } from '../geo/raster.ts';
import { CANOPY_RULES, Mask, findCrowns, spacing } from './canopy.ts';
import { KEEP_RULES, keepZones, keptPlace } from './canopy-keep.ts';

export const BUILD_RULES = {
  /** Most crowns a chunk stores (the High preset draws all of them, the others a share: VegetationBuilder.ts). */
  cap: 320,
  /** Margin of the height grid round a chunk (metres), so crowns keep their distance across the border. */
  margin: 12,
  /** The imagery seam (web mercator x): the two shifts are estimated west of the first and east of the second. */
  seam: [12285000, 12286000] as [number, number],
  shiftSearch: 8,
  /** Clearances (metres): carriageway edge, footway edge, footprint, landmark / hand-built footprint, water. */
  road: 1.2, path: 0.4, building: 1.5, handBuilt: 6, water: 1,
};

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const cap = Number(args.find((a) => a.startsWith('--cap='))?.slice(6) ?? BUILD_RULES.cap);
const reportPath = args.find((a) => a.startsWith('--report='))?.slice(9) ?? 'docs/realism/r2/canopy.json';
const RASTER = 'data-src/canopy/canopy_height_v2.tif', MASK = 'data-src/canopy/canopy_mask_v2.tif';
const DIR = `public/${DATA_ROOT}/chunks`;
const ATTRIBUTION = 'Canopy heights (tree positions and heights): Meta and World Resources Institute, High Resolution Canopy Height Maps v2, CC BY 4.0';

if (!existsSync(RASTER) || !existsSync(MASK)) {
  console.log(`canopy raster not found (${RASTER}): chunk files keep no canopy trees. Fetch with tools/extract-map-data/fetch-canopy.ts.`);
  process.exit(0);
}
const t0 = Date.now();
setRoads(true);
setM5(true);
const ras = await readGeoTiff(RASTER), seen = await readGeoTiff(MASK);
const meta = existsSync('data-src/canopy/canopy.meta.json') ? JSON.parse(readFileSync('data-src/canopy/canopy.meta.json', 'utf8')) : {};

const chunks = new Map<string, ChunkData>();
for (const f of readdirSync(DIR)) {
  const d = JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')) as ChunkData;
  delete d.ct; delete d.cm; delete d.cs;
  chunks.set(`${d.cx}_${d.cz}`, d);
}
const keys = [...chunks.keys()].sort();

const merc = (x: number, z: number): [number, number] => { const [la, lo] = worldToGeo(x, z); return lonLatToMercator(la, lo); };
const worldRing = (d: ChunkData, r: number[]): number[] => r.map((v, i) => (i % 2 ? d.cz : d.cx) * CHUNK_SIZE + v / QUANT);
const carriageway = (t: number) => ROAD_STYLE[ROAD_TYPES[t]].group >= 1;

// ---- 1. co-registration ----------------------------------------------------------------------------------------

/** Mercator points of a chunk's drawn city: a 3 m grid inside its footprints and across its carriageways. */
function cityPoints(d: ChunkData): number[] {
  const out: number[] = [];
  const push = (x: number, z: number) => { const p = merc(x, z); if (samplePoint(seen, p[0], p[1]) === 1) out.push(p[0], p[1]); };
  for (const b of d.buildings) {
    const r = worldRing(d, b.r[0]);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
    for (let z = z0 + 1; z < z1; z += 3) for (let x = x0 + 1; x < x1; x += 3) if (pointInRing(x, z, r)) push(x, z);
  }
  for (const rd of d.roads) {
    if (rd.f & 3 || !carriageway(rd.t)) continue;
    const w = roadWidthCm(rd) / QUANT, p = worldRing(d, rd.p);
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      for (let s = 1.5; s < len; s += 3) for (let o = -w / 2 + 1; o < w / 2; o += 3) push(p[i] + (dx * s) / len - (dz * o) / len, p[i + 1] + (dz * s) / len + (dx * o) / len);
    }
  }
  return out;
}
/** Canopy points under a shift [east, north] applied to the vectors. */
const onCity = (pts: number[], [e, n]: [number, number], step = 1): number => {
  let c = 0;
  for (let i = 0; i < pts.length; i += 2 * step) if ((samplePoint(ras, pts[i] + e, pts[i + 1] + n) ?? 0) >= CANOPY_RULES.minHeight) c++;
  return c;
};
const points = new Map<string, number[]>(keys.map((k) => [k, cityPoints(chunks.get(k)!)]));
const centreX = (d: ChunkData) => merc((d.cx + 0.5) * CHUNK_SIZE, (d.cz + 0.5) * CHUNK_SIZE)[0];
function regionShift(inRegion: (x: number) => boolean): { shift: [number, number]; points: number; at0: number; atBest: number } {
  const pts: number[] = [];
  for (const k of keys) if (inRegion(centreX(chunks.get(k)!))) { const p = points.get(k)!; for (let i = 0; i < p.length; i += 8) pts.push(p[i], p[i + 1]); }
  const R = BUILD_RULES.shiftSearch;
  let best: [number, number] = [0, 0], bestN = onCity(pts, [0, 0]);
  const at0 = bestN;
  for (let n = -R; n <= R; n++) for (let e = -R; e <= R; e++) { const c = onCity(pts, [e, n]); if (c < bestN) { bestN = c; best = [e, n]; } }
  return { shift: best, points: pts.length / 2, at0: at0 / (pts.length / 2), atBest: bestN / (pts.length / 2) };
}
const west = regionShift((x) => x < BUILD_RULES.seam[0]), east = regionShift((x) => x >= BUILD_RULES.seam[1]);
console.log(`shifts (m east, north): west ${west.shift} (canopy on city ${(100 * west.at0).toFixed(2)} % -> ${(100 * west.atBest).toFixed(2)} %), east ${east.shift} (${(100 * east.at0).toFixed(2)} % -> ${(100 * east.atBest).toFixed(2)} %)`);
const own = new Map<string, number>(); // 0 west, 1 east
for (const k of keys) {
  const x = centreX(chunks.get(k)!), p = points.get(k)!;
  let side = x < (BUILD_RULES.seam[0] + BUILD_RULES.seam[1]) / 2 ? 0 : 1;
  // within 750 m of the seam the chunk's own city decides
  if (x > BUILD_RULES.seam[0] - 750 && x < BUILD_RULES.seam[1] + 750 && p.length >= 600) {
    const w = onCity(p, west.shift), e = onCity(p, east.shift);
    if (Math.abs(w - e) > 0.1 * Math.max(w, e) && Math.max(w, e) >= 20) side = w < e ? 0 : 1;
  }
  own.set(k, side);
}
const side = new Map(own);
for (const k of keys) {
  const d = chunks.get(k)!;
  let other = 0, all = 0;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const s = own.get(`${d.cx + dx}_${d.cz + dz}`);
    if ((dx || dz) && s !== undefined) { all++; if (s !== own.get(k)) other++; }
  }
  if (all >= 5 && other >= all - 1) side.set(k, 1 - own.get(k)!);
}

// ---- 2-4. one chunk at a time ----------------------------------------------------------------------------------

const M = BUILD_RULES.margin, N = CHUNK_SIZE + 2 * M;
const plazaSpots: number[][] = [];
for (const d of chunks.values()) { const e = plazaEntrance(d); if (e) plazaSpots.push([e.x, e.z]); }
// The 16 m cells (the chunks' own grid, in world metres) of the hand-built places that keep their planting.
const keep = keepZones([...chunks.values()].flatMap((d) => promenadeWalk(d).map((run) => run.flatMap((a) => [a.x, a.z]))), plazaSpots);
const keptCells = new Map<string, string | null>();
/** The hand-built place whose cell holds a world point, or null. */
const kept = (x: number, z: number): string | null => {
  const gx = Math.floor(x / CANOPY_CELL), gz = Math.floor(z / CANOPY_CELL), key = `${gx}_${gz}`;
  let v = keptCells.get(key);
  if (v === undefined) keptCells.set(key, (v = keptPlace(keep, (gx + 0.5) * CANOPY_CELL, (gz + 0.5) * CANOPY_CELL)));
  return v;
};
const placeRings: [number[], number][] = [...SPRING_PARKS.map((p): [number[], number] => [p.ring, 1]), [SPRING_WALK, 0.5], ...SARADISE_PLOTS.map((p): [number[], number] => [p, 0]), [CAR_PARK.r, 1], [MARKET_RING, 1], [AERODROME, 0]];
const ringBox = (r: number[]) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); } return [x0, z0, x1, z1]; };
const placeBoxes = placeRings.map(([r]) => ringBox(r));

function exclusions(d: ChunkData, mask: Mask): void {
  const x1 = mask.x0 + N, z1 = mask.z0 + N;
  const near = (b: number[], r: number) => b[0] - r < x1 && b[2] + r > mask.x0 && b[1] - r < z1 && b[3] + r > mask.z0;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = chunks.get(`${d.cx + dx}_${d.cz + dz}`);
    if (!c) continue;
    for (const b of c.buildings) {
      const rings = b.r.map((r) => worldRing(c, r)), clear = b.lm !== undefined || HAND_BUILT.has(b.id) ? BUILD_RULES.handBuilt : BUILD_RULES.building;
      if (near(ringBox(rings[0]), clear)) mask.polygon(rings, clear);
    }
    for (const r of c.roads) {
      if (r.f & ROAD_DEEP_TUNNEL) continue;
      const half = roadWidthCm(r) / QUANT / 2 + (carriageway(r.t) ? BUILD_RULES.road : BUILD_RULES.path), p = worldRing(c, r.p);
      if (near(ringBox(p), half)) mask.line(p, half);
    }
    for (const poly of c.water) { const rings = poly.map((r) => worldRing(c, r)); if (near(ringBox(rings[0]), 1)) mask.polygon(rings, BUILD_RULES.water); }
    for (const deck of c.pdecks) { const r = worldRing(c, deck.r); if (near(ringBox(r), 1)) mask.polygon([r], 0.5); }
    for (const a of c.areas) if (AREA_KINDS[a.k] === 'pitch') { const rings = a.r.map((r) => worldRing(c, r)); if (near(ringBox(rings[0]), 0)) mask.polygon(rings, 0); }
    for (const poly of [...(c.rbi ?? []), ...(c.med ?? [])]) { const rings = poly.map((r) => worldRing(c, r)); if (near(ringBox(rings[0]), 1)) mask.polygon(rings, 0.5); }
    for (let i = 0; i < c.trees.length; i += 2) { const p = worldRing(c, [c.trees[i], c.trees[i + 1]]); if (near([p[0], p[1], p[0], p[1]], 3.5)) mask.line([...p, ...p], 3.5); }
    // the Waterfront's paved walk (landward of the railing)
    for (const run of promenadeWalk(c)) for (let i = 0; i + 1 < run.length; i++) {
      const a = run[i], b = run[i + 1], w = Math.max(a.w, b.w);
      if (w > 0 && near([Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)], w + 1)) mask.line([a.x, a.z, b.x, b.z], w + 1);
    }
  }
  placeRings.forEach(([r, m], i) => { if (near(placeBoxes[i], m)) mask.polygon([r], m); });
  for (const p of plazaSpots) if (near([p[0], p[1], p[0], p[1]], 12)) mask.line([...p, ...p], 12);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (mask.allowed[j * N + i] && inDistrict(mask.x0 + i + 0.5, mask.z0 + j + 0.5)) mask.allowed[j * N + i] = 0;
}

const stats = {
  chunks: 0, withTrees: 0, trees: 0, uncapped: 0, thinned: 0, maxSpread: 1, cellsUnseen: 0, chunksUnseen: 0, chunksKept: 0, keptByPlace: {} as Record<string, number>,
  perChunk: [] as number[], heights: new Array(64).fill(0) as number[], eastChunks: 0,
};
const content = createHash('sha256');
let totalBytes = 0, maxBytes = 0, addedBytes = 0;
const seamMap: Record<string, number> = {};
for (const k of keys) {
  const d = chunks.get(k)!, shift = side.get(k) ? east.shift : west.shift;
  seamMap[k] = side.get(k)!;
  const ox = d.cx * CHUNK_SIZE, oz = d.cz * CHUNK_SIZE, x0 = ox - M, z0 = oz - M;
  // the projection is linear to well under a pixel across one chunk: interpolate between the corners
  const c00 = merc(x0, z0), c10 = merc(x0 + N, z0), c01 = merc(x0, z0 + N), c11 = merc(x0 + N, z0 + N);
  const h = new Uint8Array(N * N), cellN = CHUNK_SIZE / CANOPY_CELL, unseen = new Uint16Array(cellN * cellN);
  for (let j = 0; j < N; j++) {
    const v = (j + 0.5) / N;
    const ax = c00[0] + (c01[0] - c00[0]) * v, ay = c00[1] + (c01[1] - c00[1]) * v, bx = c10[0] + (c11[0] - c10[0]) * v, by = c10[1] + (c11[1] - c10[1]) * v;
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N, mx = ax + (bx - ax) * u + shift[0], my = ay + (by - ay) * u + shift[1];
      const observed = samplePoint(seen, mx, my) === 1;
      if (observed && !kept(x0 + i + 0.5, z0 + j + 0.5)) h[j * N + i] = Math.min(63, samplePoint(ras, mx, my) ?? 0);
      else if (!observed && i >= M && i < M + CHUNK_SIZE && j >= M && j < M + CHUNK_SIZE) unseen[(((j - M) / CANOPY_CELL) | 0) * cellN + (((i - M) / CANOPY_CELL) | 0)]++;
    }
  }
  const mask = new Mask(N, x0, z0);
  exclusions(d, mask);
  const found = findCrowns({ n: N, h, allowed: mask.allowed }, M, M + CHUNK_SIZE, cap, [x0, z0]);
  d.ct = encodeCanopy(found.crowns.map((t) => ({ x: Math.min(CHUNK_SIZE - 0.5, t.i + 0.5 - M), z: Math.min(CHUNK_SIZE - 0.5, t.j + 0.5 - M), h: t.h })));
  if (found.spread > 1) d.cs = Math.round(found.spread * 100) / 100;
  // `cm`: the cells that keep the previous planting, because the source observed nothing there or a hand-built place does
  const blind = Array.from(unseen, (v) => v > (CANOPY_CELL * CANOPY_CELL) / 2);
  const place = blind.map((_, c) => kept(ox + ((c % cellN) + 0.5) * CANOPY_CELL, oz + (((c / cellN) | 0) + 0.5) * CANOPY_CELL));
  const cm = encodeCells(blind.map((b, c) => b || place[c] !== null));
  if (cm) d.cm = cm;
  if (blind.some(Boolean)) { stats.chunksUnseen++; stats.cellsUnseen += blind.filter(Boolean).length; }
  if (place.some((p) => p !== null)) stats.chunksKept++;
  for (const p of place) if (p !== null) stats.keptByPlace[p] = (stats.keptByPlace[p] ?? 0) + 1;
  stats.chunks++;
  if (found.crowns.length) stats.withTrees++;
  stats.trees += found.crowns.length; stats.uncapped += found.candidates;
  if (found.spread > 1) { stats.thinned++; stats.maxSpread = Math.max(stats.maxSpread, found.spread); }
  stats.perChunk.push(found.crowns.length);
  stats.eastChunks += side.get(k)!;
  for (const t of found.crowns) stats.heights[t.h]++;
  const text = JSON.stringify(d);
  if (!dry) writeFileSync(`${DIR}/${k}.json`, text);
  content.update(k).update(text);
  totalBytes += text.length; maxBytes = Math.max(maxBytes, text.length);
  addedBytes += d.ct.length + 8 + (d.cm ? d.cm.length + 8 : 0) + (d.cs ? 10 : 0);
}

const manifestPath = `public/${DATA_ROOT}/manifest.json`;
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
// Same hash recipe as build-context.ts (the content of every chunk and signals.json), so the `?v=` data version changes.
content.update(readFileSync(`public/${DATA_ROOT}/signals.json`, 'utf8'));
manifest.hash = createHash('sha256')
  .update(JSON.stringify({ osm: manifest.osmTimestamp, overture: manifest.overtureRelease ?? null, stats: manifest.stats, totalBytes, maxBytes, content: content.digest('hex') }))
  .digest('hex')
  .slice(0, 10);
if (Array.isArray(manifest.attribution) && !manifest.attribution.includes(ATTRIBUTION)) manifest.attribution.push(ATTRIBUTION);
if (!dry) writeFileSync(manifestPath, JSON.stringify(manifest));

const q = (f: number) => [...stats.perChunk].sort((a, b) => a - b)[Math.floor(f * (stats.perChunk.length - 1))];
const report = {
  source: meta.source, licence: meta.licence, attribution: meta.attribution, imageryDates: meta.imageryDates, fetchedAt: meta.fetchedAt,
  rules: { ...BUILD_RULES, cap, crowns: CANOPY_RULES, spacingAt: Object.fromEntries([3, 6, 10, 15, 20, 30].map((v) => [v, +spacing(v).toFixed(2)])) },
  registration: { west, east, eastChunks: stats.eastChunks, chunks: stats.chunks, note: 'raster minus map, metres east / north in EPSG:3857' },
  trees: { total: stats.trees, beforeCap: stats.uncapped, chunksWithTrees: stats.withTrees, chunksThinned: stats.thinned, maxSpread: +stats.maxSpread.toFixed(2), perChunk: { median: q(0.5), p90: q(0.9), p99: q(0.99), max: q(1) }, byHeightMetres: stats.heights },
  unobserved: { chunks: stats.chunksUnseen, cells16m: stats.cellsUnseen, share: +(stats.cellsUnseen / (stats.chunks * 256)).toFixed(4) },
  handBuiltPlanting: { rules: KEEP_RULES, chunks: stats.chunksKept, cells16mByPlace: stats.keptByPlace },
  bytes: { chunkJson: totalBytes, added: addedBytes, addedShare: +(addedBytes / (totalBytes - addedBytes)).toFixed(4), maxChunk: maxBytes },
  seam: seamMap, hash: manifest.hash,
};
if (!dry) { mkdirSync(dirname(reportPath), { recursive: true }); writeFileSync(reportPath, JSON.stringify(report)); }
const { seam, trees, ...short } = report;
console.log(JSON.stringify({ ...short, trees: { ...trees, byHeightMetres: undefined } }, null, 1));
console.log(`heights: ${[[3, 6], [6, 9], [9, 12], [12, 15], [15, 20], [20, 30], [30, 64]].map(([a, b]) => `${a}-${b} m ${stats.heights.slice(a, b).reduce((s, v) => s + v, 0)}`).join(', ')}`);
// the seam as a picture: one character a chunk, north at the top
const xs = keys.map((k) => chunks.get(k)!.cx), zs = keys.map((k) => chunks.get(k)!.cz);
for (let z = Math.min(...zs); z <= Math.max(...zs); z += 2) {
  let line = '';
  for (let x = Math.min(...xs); x <= Math.max(...xs); x++) line += seamMap[`${x}_${z}`] === undefined ? ' ' : seamMap[`${x}_${z}`] ? 'E' : '.';
  console.log(line);
}
console.log(`canopy done in ${((Date.now() - t0) / 1000).toFixed(1)} s${dry ? ' (dry run: nothing written)' : ''}`);
