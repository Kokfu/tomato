// Street fix round 3: what stands beside a road, read from the typed buildings (arch/buildingType.ts). Pure (no
// three.js), cached per chunk; safe under node and in a worker.
//
// `kampung`: the lanes of Kuching's kampungs (north-kampung-lorong-merdeka-01 to -05, -10) have no kerb, no footpath
// and no drain: the lane's surface meets the ground, and the houses, many of them brightly painted, stand at its edge.
// The generator gave every residential street the town's small drain and a concrete apron. The map names no kampung
// (no "Kampung ..." street near Lorong Merdeka), so a kampung lane is INFERRED: a lane among small houses (typed kampung,
// or a house or terrace on a footprint under KAMPUNG_LANE.area m²) with no town building near, close to the river or
// a stream (Kuching's kampungs line the Sarawak River and its creeks; the tamans stand back on drier ground). The
// houses of Kampung Lorong Merdeka stand in a regular grid, so their angles tell nothing. See kampungAt.
//
// `verges`: a town street (shop rows, offices, a mall) keeps its paved footpath (east-song-thian-cheok-01, -06,
// east-ban-hock-04: a footpath with a railing, no grass). See townAt.
import type { ChunkData, RoadData } from './types.ts';
import { ROAD_TYPES } from './types.ts';
import { QUANT } from './config.ts';
import { typedBuildings } from './arch/buildingType.ts';
import { genEnabled } from './district/streetfix.ts';

/**
 * Kampung lane test: within `r` m of a point, at least `min` small houses and at least `share` of the buildings there
 * (sheds aside), no town building within TOWN.r, and the mapped water's edge within `water` m (the chunk's shore lines
 * and those of its context, which reach 100 m past its edges).
 */
export const KAMPUNG_LANE = { r: 35, min: 4, share: 0.75, area: 260, water: 150 };
/** Town street test: a shop row, office block, mall, old colonial building or school within `r` m. */
export const TOWN = { r: 30, types: new Set(['shophouse', 'midrise', 'mall', 'colonial', 'warehouse']) };

interface Side { k: number[]; o: number[]; shore: number[][]; town: number[]; lanes: Map<number, boolean>; townCells: Map<number, boolean> }
const cache = new WeakMap<ChunkData, Side>();

function side(data: ChunkData): Side {
  let c = cache.get(data);
  if (c) return c;
  const k: number[] = [], o: number[] = [], town: number[] = [];
  const shore = [...data.shore.map((l) => l.map((v) => v / QUANT)), ...(data.ctx?.s ?? [])]; // (the context is in metres)
  for (const t of typedBuildings(data).values()) {
    if (t.type === 'open_roof' || t.type === 'shed') continue;
    if (t.type === 'kampung' || ((t.type === 'house' || t.type === 'terrace') && t.fp.area < KAMPUNG_LANE.area)) k.push(t.fp.cx, t.fp.cz);
    else o.push(t.fp.cx, t.fp.cz);
    if (TOWN.types.has(t.type)) town.push(t.fp.cx, t.fp.cz);
  }
  c = { k, o, shore, town, lanes: new Map(), townCells: new Map() };
  cache.set(data, c);
  return c;
}

/** True where a point (chunk-local metres) lies among kampung houses (see the header). */
export function kampungAt(data: ChunkData, x: number, z: number): boolean {
  const { k, o, shore } = side(data), r2 = KAMPUNG_LANE.r * KAMPUNG_LANE.r;
  let nk = 0, no = 0;
  for (let i = 0; i < k.length; i += 2) if ((k[i] - x) ** 2 + (k[i + 1] - z) ** 2 < r2) nk++;
  if (nk < KAMPUNG_LANE.min) return false;
  for (let i = 0; i < o.length; i += 2) if ((o[i] - x) ** 2 + (o[i + 1] - z) ** 2 < r2) no++;
  if (nk / (nk + no) < KAMPUNG_LANE.share || townAt(data, x, z)) return false;
  const w2 = KAMPUNG_LANE.water * KAMPUNG_LANE.water;
  for (const l of shore) for (let i = 0; i + 1 < l.length; i += 2) if ((l[i] - x) ** 2 + (l[i + 1] - z) ** 2 < w2) return true;
  return false;
}

/**
 * Whether a road of the chunk is drawn as a kampung lane (`?kampung=0`: never): a residential or service lane, not a
 * bridge or tunnel, with most of its sample points (its vertices) among kampung houses.
 */
export function kampungLane(data: ChunkData, r: RoadData): boolean {
  if (!genEnabled('kampung')) return false;
  const type = ROAD_TYPES[r.t];
  if ((type !== 'residential' && type !== 'service') || r.f & 3) return false;
  const c = side(data);
  const hit = c.lanes.get(r.id);
  if (hit !== undefined) return hit;
  let yes = 0, n = 0;
  for (let i = 0; i + 1 < r.p.length; i += 2) { n++; if (kampungAt(data, r.p[i] / QUANT, r.p[i + 1] / QUANT)) yes++; }
  const out = n > 0 && yes * 2 > n;
  c.lanes.set(r.id, out);
  return out;
}

/**
 * Whether a typed building is painted as a kampung house (`?kampung=0`: never): typed kampung, or a small house or
 * terrace (under KAMPUNG_LANE.area m²) standing among kampung houses (kampungAt).
 */
export function kampungHouse(data: ChunkData, t: { type: string; fp: { area: number; cx: number; cz: number } }): boolean {
  if (!genEnabled('kampung')) return false;
  if (t.type === 'kampung') return true;
  return (t.type === 'house' || t.type === 'terrace') && t.fp.area < KAMPUNG_LANE.area && kampungAt(data, t.fp.cx, t.fp.cz);
}

/** True where a town building (TOWN.types) stands within TOWN.r m of a point (chunk-local metres; 4 m cells, cached). */
export function townAt(data: ChunkData, x: number, z: number): boolean {
  const c = side(data), gx = Math.floor(x / 4), gz = Math.floor(z / 4), key = (gx + 512) * 1024 + (gz + 512);
  const hit = c.townCells.get(key);
  if (hit !== undefined) return hit;
  const px = gx * 4 + 2, pz = gz * 4 + 2, r2 = TOWN.r * TOWN.r;
  let out = false;
  for (let i = 0; i < c.town.length && !out; i += 2) out = (c.town[i] - px) ** 2 + (c.town[i + 1] - pz) ** 2 < r2;
  c.townCells.set(key, out);
  return out;
}

/**
 * Kampung house paints with `kampung` on (sRGB hex), from the lane photographs: lilac, pink, teal, yellow, pale green,
 * sky blue and cream plaster or painted boards, and some weathered timber still.
 */
export const KAMPUNG_PAINT = [0xa08cc4, 0xdc9fab, 0x72b3aa, 0xe6d48c, 0xa3c890, 0x93b7d9, 0xeae3d0, 0xd07a62, 0x8b6a4a, 0x9bb5b8, 0xc9a6cf, 0x7d7469];
