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
// east-ban-hock-04: a footpath with a railing, no grass). The second try (round 4) reads the street, not the nearest
// building: see vergeAt. The kerb builder (StreetEdges.ts) and the ground painter (TerrainBuilder.ts) both ask it.
import type { ChunkData, RoadData } from './types.ts';
import { ROAD_TYPES } from './types.ts';
import { CHUNK_SIZE, QUANT } from './config.ts';
import { typedBuildings } from './arch/buildingType.ts';
import { genEnabled } from './district/streetfix.ts';
import { inDistrict } from './district/mainBazaar.ts';
import { padangVerge } from './district/padang.ts';
import { peVergeWidth } from './district/padunganEast.ts';
import { taPaver } from './district/tunkuAbdulRahman.ts';
import { coveredDrain } from './district/malls.ts';
import { saradiseCoveredDrain } from './district/saradise.ts';
import { airportCoveredDrain } from './district/airport.ts';
import { roadsEnabled, roadWidthCm, ROAD_DEEP_TUNNEL, ROAD_LINK } from './roadsFlag.ts';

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
 * Street fix round 4 (`verges`, second try). A road's side has a grass verge where the street is not a town street and
 * nothing stands within `clear` m behind the kerb. A town street: a town building (TOWN.types) with a wall within `town` m
 * of the kerb, on either side, no more than `along` m up or down the road. `width`: the grass painted behind the kerb (it
 * covers the concrete the painter lays beside a main road, ROAD_APRON, and the laterite fringe).
 */
export const VERGE_RULE = { step: 6, town: 38, along: 60, clear: 12, width: 3.6, types: new Set(['trunk', 'primary', 'secondary', 'tertiary']) };
export interface VergeRow { x: number; z: number; dx: number; dz: number; left: boolean; right: boolean }
const vergeCache = new WeakMap<ChunkData, Map<number, VergeRow[] | null>>();
const segD2 = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz, t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2)) : 0;
  return (ax + vx * t - x) ** 2 + (az + vz * t - z) ** 2;
};
const ringWithin = (x: number, z: number, r: number[], d: number): boolean => {
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (segD2(x, z, r[j], r[j + 1], r[i], r[i + 1]) < d * d) return true;
  return false;
};

/** Samples every VERGE_RULE.step m along a main road, with a verge or not on each side; null where the rule never applies. */
export function vergeRows(data: ChunkData, r: RoadData): VergeRow[] | null {
  let m = vergeCache.get(data);
  if (!m) vergeCache.set(data, (m = new Map()));
  const hit = m.get(r.id);
  if (hit !== undefined) return hit;
  const V = VERGE_RULE, ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  let out: VergeRow[] | null = null;
  if (V.types.has(ROAD_TYPES[r.t]) && !(r.f & 3) && !(roadsEnabled() && r.f & (ROAD_DEEP_TUNNEL | ROAD_LINK)) && !coveredDrain(r.id) && !saradiseCoveredDrain(r.id) && !airportCoveredDrain(r.id)) {
    const hw = roadWidthCm(r) / QUANT / 2, reach = V.town + hw, rows: (VergeRow & { s: number; town: boolean })[] = [];
    const town: { r: number[]; b: number[] }[] = [], all: { r: number[]; b: number[] }[] = [], typed = typedBuildings(data);
    const box = (q: number[]) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < q.length; i += 2) { b[0] = Math.min(b[0], q[i]); b[1] = Math.min(b[1], q[i + 1]); b[2] = Math.max(b[2], q[i]); b[3] = Math.max(b[3], q[i + 1]); } return b; };
    for (const b of data.buildings) {
      const q = b.r[0].map((v) => v / QUANT), t = typed.get(b.id);
      const e = { r: q, b: box(q) };
      all.push(e);
      if (t && TOWN.types.has(t.type)) town.push(e);
    }
    let s = 0;
    for (let i = 2; i < r.p.length; i += 2) {
      const ax = r.p[i - 2] / QUANT, az = r.p[i - 1] / QUANT, L = Math.hypot(r.p[i] / QUANT - ax, r.p[i + 1] / QUANT - az);
      if (L < 0.01) continue;
      const dx = (r.p[i] / QUANT - ax) / L, dz = (r.p[i + 1] / QUANT - az) / L, n = Math.max(1, Math.ceil(L / V.step));
      for (let k = 0; k <= n; k++) {
        const x = ax + dx * (L * k) / n, z = az + dz * (L * k) / n;
        const side = (sg: number): boolean => {
          const nx = -dz * sg, nz = dx * sg, kx = x + nx * (hw + 0.08), kz = z + nz * (hw + 0.08), wx = ox + kx, wz = oz + kz;
          if (inDistrict(wx, wz) || padangVerge(wx, wz) || peVergeWidth(wx, wz) > 0 || taPaver(wx, wz)) return false;
          // clear behind the kerb: three discs from the kerb outward, so a house across the road does not count
          for (const d of [2.5, 6, 9.5]) {
            const px = kx + nx * d, pz = kz + nz * d;
            if (all.some((b) => px > b.b[0] - 3 && px < b.b[2] + 3 && pz > b.b[1] - 3 && pz < b.b[3] + 3 && ringWithin(px, pz, b.r, 2.5))) return false;
          }
          return true;
        };
        rows.push({ x, z, dx, dz, left: side(1), right: side(-1), s: s + (L * k) / n, town: town.some((q) => x > q.b[0] - reach && x < q.b[2] + reach && z > q.b[1] - reach && z < q.b[3] + reach && ringWithin(x, z, q.r, reach)) });
      }
      s += L;
    }
    out = rows.map((q) => { const t = rows.some((o) => o.town && Math.abs(o.s - q.s) <= V.along); return { x: q.x, z: q.z, dx: q.dx, dz: q.dz, left: q.left && !t, right: q.right && !t }; });
  }
  m.set(r.id, out);
  return out;
}

/** Whether the side of road `r` at the kerb point (x, z) (chunk-local metres) has a grass verge. */
export function vergeAt(data: ChunkData, r: RoadData, x: number, z: number): boolean {
  const rows = genEnabled('verges') ? vergeRows(data, r) : null;
  if (!rows) return false;
  let best = Infinity, q: VergeRow | null = null;
  for (const o of rows) { const d = (o.x - x) ** 2 + (o.z - z) ** 2; if (d < best) { best = d; q = o; } }
  return !!q && ((x - q.x) * -q.dz + (z - q.z) * q.dx > 0 ? q.left : q.right);
}

/**
 * The streets with a grey slatted railing along the footpath's kerb in the photographs (east-song-thian-cheok-01, -06;
 * east-ban-hock-04). Which stretches have it is APPROXIMATE: drawn wherever these streets have a paved footpath.
 */
const RAILED = /^Jalan (Song Thian Cheok|Ban Hock)$/;
export const isRailedName = (name: string): boolean => RAILED.test(name);
export function railedStreet(data: ChunkData, r: RoadData): boolean {
  return genEnabled('railings') && r.n !== undefined && isRailedName(data.names[r.n] ?? '');
}

/**
 * Kampung house paints with `kampung` on (sRGB hex), from the lane photographs: lilac, pink, teal, yellow, pale green,
 * sky blue and cream plaster or painted boards, and some weathered timber still.
 */
export const KAMPUNG_PAINT = [0xa08cc4, 0xdc9fab, 0x72b3aa, 0xe6d48c, 0xa3c890, 0x93b7d9, 0xeae3d0, 0xd07a62, 0x8b6a4a, 0x9bb5b8, 0xc9a6cf, 0x7d7469];
