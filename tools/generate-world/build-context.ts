// N3-M2 context pass: runs after build-signals.ts and annotates the generated chunk files in place.
//
//  1. Edge context (`ChunkData.ctx`). The building-type rules (src/world/arch/buildingType.ts) measure the distance to
//     the nearest main road, street and river bank, and look for a "Kampung ..." road. Chunk files clip every line at
//     the chunk's edge, so a building near the edge used to miss the road just across it, and rows of houses flipped
//     type at chunk borders. Each chunk now carries the neighbouring chunks' lines that lie within EDGE_MARGIN of it,
//     in its own local frame. Mapped geometry only; nothing is inferred here.
//  2. Landmark forecourts (`BuildingData.cl`). A machine-detected (Overture) footprint that lies within a protected
//     landmark's clear margin is marked with the landmark id; with `?places=1` it is not drawn (district/places3.ts).
//     Only machine-detected footprints are ever marked: OpenStreetMap buildings are mapped by people and stay.
//
// The pass is idempotent: it removes its own fields and recomputes them from the chunk files on every run.
// It does not touch jobs.json, the drive graph or the places: no building, road or position changes.
// Usage: node tools/generate-world/build-context.ts
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { CHUNK_SIZE, QUANT, DATA_ROOT } from '../../src/world/config.ts';
import type { ChunkData, EdgeContext } from '../../src/world/types.ts';
import { DRIVE, EDGE_MARGIN, KAMPUNG_NAME, MAJOR } from '../../src/world/arch/buildingType.ts';

const DIR = `public/${DATA_ROOT}/chunks`;
const S = CHUNK_SIZE * QUANT;

/**
 * Protected landmarks whose forecourt is kept clear of machine-detected footprints: the landmark's building id and the
 * clear margin round its mapped outline (metres). City Mosque (way 233622270): two Google Open Buildings outlines stood
 * as small houses 7-10 m in front of its entrance canopy (N2-M2 critique, view 08); the photographs (Wee Hong, CC BY-SA
 * 4.0; Mx. Granger, CC0) show an open forecourt and lawn there.
 */
export const LANDMARK_CLEAR: { building: number; id: string; margin: number }[] = [
  { building: 233622270, id: 'kuching-mosque', margin: 16 },
];

const chunks = new Map<string, ChunkData>();
for (const f of readdirSync(DIR)) {
  const d = JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')) as ChunkData;
  delete d.ctx;
  for (const b of d.buildings) delete b.cl;
  chunks.set(`${d.cx}_${d.cz}`, d);
}

// ---- 1. edge context --------------------------------------------------------------------------------------------

/** Distance (cm) from segment a-b to the square [0, S]^2, 0 when they touch. */
function segSquareDist(ax: number, az: number, bx: number, bz: number): number {
  const inside = (x: number, z: number) => x >= 0 && x <= S && z >= 0 && z <= S;
  if (inside(ax, az) || inside(bx, bz)) return 0;
  let best = Infinity;
  // segment against the four edges, and the four corners against the segment
  const pts: [number, number][] = [[0, 0], [S, 0], [S, S], [0, S]];
  const dSeg = (px: number, pz: number, x0: number, z0: number, x1: number, z1: number) => {
    const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / l2)) : 0;
    return Math.hypot(px - x0 - dx * t, pz - z0 - dz * t);
  };
  for (const [px, pz] of pts) best = Math.min(best, dSeg(px, pz, ax, az, bx, bz));
  for (const p of [[ax, az], [bx, bz]]) {
    const cx = Math.max(0, Math.min(S, p[0])), cz = Math.max(0, Math.min(S, p[1]));
    best = Math.min(best, Math.hypot(p[0] - cx, p[1] - cz));
  }
  // a crossing segment with both ends outside
  const cross = (x0: number, z0: number, x1: number, z1: number) => {
    const d = (bx - ax) * (z1 - z0) - (bz - az) * (x1 - x0);
    if (d === 0) return false;
    const t = ((x0 - ax) * (z1 - z0) - (z0 - az) * (x1 - x0)) / d, u = ((x0 - ax) * (bz - az) - (z0 - az) * (bx - ax)) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  };
  if (cross(0, 0, S, 0) || cross(S, 0, S, S) || cross(S, S, 0, S) || cross(0, S, 0, 0)) return 0;
  return best;
}

/** The runs of a polyline (already shifted into the target frame) whose segments come within `margin` cm of the square. */
function keepNear(p: number[], margin: number, out: number[][]): void {
  let run: number[] | null = null;
  for (let i = 2; i < p.length; i += 2) {
    const near = segSquareDist(p[i - 2], p[i - 1], p[i], p[i + 1]) <= margin;
    if (near) {
      if (!run) { run = [p[i - 2], p[i - 1]]; out.push(run); }
      run.push(p[i], p[i + 1]);
    } else run = null;
  }
}

const stats = { chunks: 0, withCtx: 0, lines: { m: 0, d: 0, s: 0, k: 0 }, points: 0, cleared: [] as { landmark: string; id: number; chunk: string; dist: number }[] };
for (const d of chunks.values()) {
  stats.chunks++;
  const ctx: EdgeContext = { m: [], d: [], s: [], k: [] };
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dz) continue;
    const n = chunks.get(`${d.cx + dx}_${d.cz + dz}`);
    if (!n) continue;
    const sx = dx * S, sz = dz * S;
    const shift = (p: number[]) => p.map((v, i) => v + (i % 2 ? sz : sx));
    for (const r of n.roads) {
      const p = shift(r.p);
      if (r.n !== undefined && KAMPUNG_NAME.test(n.names[r.n] ?? '')) keepNear(p, EDGE_MARGIN.kampung * QUANT, ctx.k);
      if (r.f & 2) continue;
      if (MAJOR.has(r.t)) keepNear(p, EDGE_MARGIN.major * QUANT, ctx.m);
      else if (DRIVE.has(r.t)) keepNear(p, EDGE_MARGIN.drive * QUANT, ctx.d); // `m` counts as drivable too (runtime)
    }
    for (const line of n.shore) keepNear(shift(line), EDGE_MARGIN.shore * QUANT, ctx.s);
  }
  if (ctx.m.length + ctx.d.length + ctx.s.length + ctx.k.length) {
    // whole metres: the rules compare distances of 30 m and more, and centimetres would double the bytes
    for (const k of ['m', 'd', 's', 'k'] as const) ctx[k] = ctx[k].map((l) => l.map((v) => Math.round(v / QUANT)));
    d.ctx = ctx;
    stats.withCtx++;
    for (const k of ['m', 'd', 's', 'k'] as const) { stats.lines[k] += ctx[k].length; for (const l of ctx[k]) stats.points += l.length / 2; }
  }
}

// ---- 2. landmark forecourts -------------------------------------------------------------------------------------

/** World-metre ring of a building in chunk d. */
const worldRing = (d: ChunkData, r: number[]) => r.map((v, i) => (i % 2 ? d.cz : d.cx) * CHUNK_SIZE + v / QUANT);
function ringDist(a: number[], b: number[]): number {
  const inRing = (x: number, z: number, r: number[]) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  if (inRing(a[0], a[1], b) || inRing(b[0], b[1], a)) return 0;
  let best = Infinity;
  const pd = (px: number, pz: number, r: number[]) => {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const x0 = r[j], z0 = r[j + 1], dx = r[i] - x0, dz = r[i + 1] - z0, l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / l2)) : 0;
      best = Math.min(best, Math.hypot(px - x0 - dx * t, pz - z0 - dz * t));
    }
  };
  for (let i = 0; i < a.length; i += 2) pd(a[i], a[i + 1], b);
  for (let i = 0; i < b.length; i += 2) pd(b[i], b[i + 1], a);
  return best;
}
for (const L of LANDMARK_CLEAR) {
  let site: number[] | null = null, home: ChunkData | null = null;
  for (const d of chunks.values()) { const b = d.buildings.find((q) => q.id === L.building); if (b) { site = worldRing(d, b.r[0]); home = d; break; } }
  if (!site || !home) { console.warn(`context: landmark building ${L.building} not found`); continue; }
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const d = chunks.get(`${home.cx + dx}_${home.cz + dz}`);
    if (!d) continue;
    for (const b of d.buildings) {
      if (!b.s || b.lm !== undefined) continue;
      const dist = ringDist(worldRing(d, b.r[0]), site);
      if (dist > L.margin) continue;
      b.cl = L.id;
      stats.cleared.push({ landmark: L.id, id: b.id, chunk: `${d.cx}_${d.cz}`, dist: +dist.toFixed(1) });
    }
  }
}

// ---- write, and the data hash ----------------------------------------------------------------------------------

let totalBytes = 0, maxBytes = 0, ctxBytes = 0;
const content = createHash('sha256');
for (const key of [...chunks.keys()].sort()) {
  const d = chunks.get(key)!;
  const text = JSON.stringify(d);
  writeFileSync(`${DIR}/${d.cx}_${d.cz}.json`, text);
  content.update(key).update(text);
  totalBytes += text.length;
  maxBytes = Math.max(maxBytes, text.length);
  if (d.ctx) ctxBytes += JSON.stringify(d.ctx).length + 7;
}
// Same hash recipe as build-signals.ts (the content of every chunk and signals.json), so the `?v=` data version changes.
content.update(readFileSync(`public/${DATA_ROOT}/signals.json`, 'utf8'));
const manifestPath = `public/${DATA_ROOT}/manifest.json`;
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
manifest.hash = createHash('sha256')
  .update(JSON.stringify({ osm: manifest.osmTimestamp, overture: manifest.overtureRelease ?? null, stats: manifest.stats, totalBytes, maxBytes, content: content.digest('hex') }))
  .digest('hex')
  .slice(0, 10);
writeFileSync(manifestPath, JSON.stringify(manifest));
console.log('context:', JSON.stringify({ ...stats, chunkAvgKiB: +(totalBytes / chunks.size / 1024).toFixed(2), ctxAvgKiB: +(ctxBytes / chunks.size / 1024).toFixed(2), hash: manifest.hash }));
