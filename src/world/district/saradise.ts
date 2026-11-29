// S3b: Saradise, the commercial centre on Jalan Stutong at Jalan Saradise (pure data and rules: the model builders, the
// collision world, the sign pass, the street edges and the parked-vehicle rule read it). Method: kuching-district;
// references, lot and element tables and the honesty labels in docs/south/s3b/NOTES.md. `?saradise=0` is S2's rendering.
//
// WHAT IS REAL (OpenStreetMap, data of 2026-11-28; tools/dev/s3b-saradise.mts prints it in world metres):
//   The four shop-office blocks as mapped outlines (ways 566860322 "Block A2", 566860321 "Block D1" with
//   building:levels=4, 566860329 and 566860330 to the west), each with a covered back lane mapped along its middle
//   (service=alley, covered=yes: 1000434479, 1000434473, 1000434482, 1000434476) that ends at a vertex of its outline;
//   the commercial plots (landuse=commercial 1584743571, 1584743569, 1584743570), the one-way loop roads round the
//   blocks and the parking aisles (1572430515 in the middle, 830931119, 830931102), Jalan Saradise and Jalan Stutong;
//   about eighty named shops, cafes, banks and bars mapped as points along the block faces, some with their lot and floor
//   in the address ("Lot 28, Block A2, Level 1").
// NO LICENSED PHOTOGRAPH of Saradise was found (Wikimedia Commons, Openverse, Mapillary: one 2018 drive-by on Jalan
//   Stutong, too far and too blurred to use). So every form below is the generic Kuching shop-office of the 2010s
//   (five-foot way under three upper floors, a sign band per lot, pilasters at the lot lines, flat roof with water
//   tanks), and every colour, height and dressing is APPROXIMATE. Names on boards come only from OSM points.
import { CHUNK_SIZE, QUANT } from '../config.ts';
import type { ChunkData } from '../types.ts';
import { getFlags } from '../../flags.ts';
import { ARCADE_DEPTH, edgeOutward, hash3, ringArea2 } from '../arch/frontage.ts';
import { FLOOR_RISE, lotFloor } from './frontLayout.ts';

let override: boolean | null = null;
/** Explicit override (tests). Pass null to follow the URL again. */
export function setSaradise(v: boolean | null): void { override = v; }
export function saradiseEnabled(): boolean { return override !== null ? override : getFlags().saradise; }

/** The four mapped blocks. Paint is APPROXIMATE (no photograph): pale walls, an accent for pilasters and slab bands. */
export interface SaradiseBlock { id: number; name: string; wall: number; accent: number; fascia: number; glass: number; style: 'ribbon' | 'punched' }
export const SARADISE_BLOCKS: SaradiseBlock[] = [
  { id: 566860322, name: 'A2', wall: 0xefebe3, accent: 0x7f858b, fascia: 0x3a3e43, glass: 0x34505a, style: 'ribbon' },
  { id: 566860321, name: 'D1', wall: 0xeadfc8, accent: 0x7d6250, fascia: 0x2f3134, glass: 0x2f4750, style: 'punched' },
  { id: 566860329, name: 'west north', wall: 0xe1e5e3, accent: 0x4f7c84, fascia: 0x2e3438, glass: 0x33505a, style: 'ribbon' },
  { id: 566860330, name: 'west south', wall: 0xf1ede5, accent: 0xa9693f, fascia: 0x35312c, glass: 0x2f4750, style: 'punched' },
];
export const SARADISE_IDS = SARADISE_BLOCKS.map((b) => b.id);
export const saradiseBlock = (id: number): SaradiseBlock | undefined => SARADISE_BLOCKS.find((b) => b.id === id);

/**
 * Storeys (metres above the block's ground datum). D1 is mapped with 4 levels; the other three blocks are the same
 * development and are given 4 too. Ground floor taller (shops), three upper floors, a parapet. S2 drew 12 m and 14.2 m.
 * APPROXIMATE.
 */
export const STOREY = { ground: 4.6, upper: 3.6, uppers: 3, parapet: 1.3, beam: 3.7 };
export const SARADISE_TOP = STOREY.ground + STOREY.upper * STOREY.uppers; // roof slab
export const SARADISE_H = SARADISE_TOP + STOREY.parapet;
/**
 * Lot width: about 8 m. The addresses of the mapped points on Block A2's south face number lots 26-29 about 8.2 m apart
 * (NO26 at x 1909.5, Sublot 27 at 1917.5, Lot 28 at 1926, Lot 29 at 1934); the lots of a face are made equal.
 */
export const LOT_W = 8;
/** How far a Saradise Edge pavilion's canopy reaches out (metres); its fascia carries the board. */
export const EDGE_CANOPY = 1.4;
/** The five-foot way's column (square, metres). Its depth is the old city's ARCADE_DEPTH (2.3 m). */
export const COLUMN = 0.5;
export { ARCADE_DEPTH };

/**
 * Frontage edges of a block outline: the long faces (within 25 degrees of the longest edge and at least 8 m long).
 * The short ends hold the corner lots' side walls and the mouth of the covered back lane. Any ring units.
 */
export function saradiseFronts(r: ArrayLike<number>, unit = QUANT): number[] {
  const n = r.length / 2;
  let bl = 0, ux = 1, uz = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, dx = r[j * 2] - r[i * 2], dz = r[j * 2 + 1] - r[i * 2 + 1], l = Math.hypot(dx, dz);
    if (l > bl) { bl = l; ux = dx / l; uz = dz / l; }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, dx = r[j * 2] - r[i * 2], dz = r[j * 2 + 1] - r[i * 2 + 1], l = Math.hypot(dx, dz);
    if (l >= 8 * unit && Math.abs(dx * ux + dz * uz) / l > Math.cos((25 * Math.PI) / 180)) out.push(i);
  }
  return out;
}

/**
 * Saradise Edge: the machine-detected footprints (Overture) in the middle of the plaza between Blocks A2 and D1, where
 * OSM maps "Common Ground" at "Block 1, Saradise Edge" and "Sri Thai" on "Level 1 of Block 3 Saradise Edge" (Overture
 * adds a "Level 2 of Block 3" and a food court). They are drawn as small flat-roofed food-and-drink blocks with glass
 * fronts under a canopy: 3 storeys from 200 m2, 2 from 100 m2, else one (APPROXIMATE); footprints under 40 m2 (stalls,
 * umbrellas or cars to the detector) are dropped. S2 drew them as houses with hip roofs.
 */
export const EDGE_STOREY = { ground: 3.6, upper: 3.4, parapet: 0.9 };
const footArea = (r: number[]) => Math.abs(ringArea2(r) / 2);
export function edgeStoreys(r: number[]): number { const a = footArea(r); return a >= 200 ? 3 : a >= 100 ? 2 : 1; }
export const EDGE_IDS: number[] = [];
const EDGE_DROP = new Set<number>();
/** True for a Saradise Edge pavilion's footprint id. */
export const isEdgePavilion = (id: number) => EDGE_IDS.includes(id);
export function edgeHeight(r: number[]): number { const n = edgeStoreys(r); return EDGE_STOREY.ground + (n - 1) * EDGE_STOREY.upper + EDGE_STOREY.parapet; }

/** Chunk heights and frontages are set at load (worker patchChunkData) so collision, walkers and models agree. */
export function patchSaradiseData(data: ChunkData): void {
  if (!saradiseEnabled()) return;
  if (data.buildings.some((b) => EDGE_DROP.has(b.id))) data.buildings = data.buildings.filter((b) => !EDGE_DROP.has(b.id));
  for (const b of data.buildings) {
    if (isEdgePavilion(b.id)) { b.h = Math.round(edgeHeight(b.r[0].map((v) => v / QUANT)) * QUANT); b.hs = 1; continue; }
    if (!saradiseBlock(b.id)) continue;
    b.h = Math.round(SARADISE_H * QUANT);
    b.hs = 1; // keep the typed-building generator from substituting its own height
    // the five-foot way along the long faces is walkable (CollisionWorld insets these edges by ARCADE_DEPTH) and the
    // walkers use it; the model replaces the generic building, so no generic shophouse row is drawn from this
    b.a = { c: 1, f: saradiseFronts(b.r[0]), lv: 1 + STOREY.uppers };
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The lot frame of a block (shared by the model, the signs and the collision columns)

export interface Face {
  edge: number;
  /** Start of the edge (chunk-local or world, as given), unit direction, outward normal, length. */
  ax: number; az: number; ex: number; ez: number; nx: number; nz: number; len: number;
  front: boolean;
  /** Lots along the edge (equal widths about LOT_W). */
  lots: number; lotW: number;
}
/** Every edge of the outline as a face. `ring` in metres (chunk-local or world). */
export function blockFaces(ring: ArrayLike<number>, fronts: number[]): Face[] {
  const n = ring.length / 2, a2 = ringArea2(ring), out: Face[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = ring[i * 2], az = ring[i * 2 + 1], dx = ring[j * 2] - ax, dz = ring[j * 2 + 1] - az, len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    const [nx, nz] = edgeOutward(ring, i, a2), lots = Math.max(1, Math.round(len / LOT_W));
    out.push({ edge: i, ax, az, ex: dx / len, ez: dz / len, nx, nz, len, front: fronts.includes(i), lots, lotW: len / lots });
  }
  return out;
}
/**
 * The mouths of the covered back lane: a vertex where two end edges meet (both mapped lanes end at one), else the middle
 * of a single end edge. Same frame as the faces.
 */
export function laneMouths(faces: Face[]): { x: number; z: number; a: Face; b: Face | null }[] {
  const out: { x: number; z: number; a: Face; b: Face | null }[] = [];
  const n = faces.length;
  for (let k = 0; k < n; k++) {
    const f = faces[k], g = faces[(k + 1) % n], prev = faces[(k + n - 1) % n];
    if (f.front) continue;
    if (!g.front && prev.front) out.push({ x: g.ax, z: g.az, a: f, b: g }); // two end edges: the shared vertex
    else if (g.front && prev.front) out.push({ x: f.ax + (f.ex * f.len) / 2, z: f.az + (f.ez * f.len) / 2, a: f, b: null });
  }
  return out;
}
/** Mean terrain under the outline: the ground datum the storeys stand on (as arch/Shophouse.ts rowFrame). */
export function blockGround(ring: ArrayLike<number>, ox: number, oz: number, sample: (x: number, z: number) => number): { g: number; gMin: number } {
  let s = 0, gMin = Infinity;
  for (let i = 0; i < ring.length; i += 2) { const h = sample(ox + ring[i], oz + ring[i + 1]); s += h; gMin = Math.min(gMin, h); }
  return { g: s / (ring.length / 2), gMin };
}

/**
 * The five-foot way's floor of each lot of a frontage face, absolute metres: the old town's rule (district/frontLayout.ts
 * lotFloor: the higher of the ground at the way's outer and inner line, plus a rise), taken at both ends and the middle
 * of the lot so the ground never shows through it. The DEM under the blocks is a surface model that rises by metres
 * where the real buildings stand, so the lots step with it, each lot's storeys standing on its own floor (as rows on
 * the old town's slopes do); the roof stays level. `sample` takes world metres; the face is in the frame (ox, oz) adds to.
 */
export function lotSlabs(f: Face, sample: (x: number, z: number) => number, ox: number, oz: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < f.lots; i++) {
    let h = -Infinity;
    for (const t of [i * f.lotW + 0.6, (i + 0.5) * f.lotW, (i + 1) * f.lotW - 0.6]) h = Math.max(h, lotFloor(sample, ox + f.ax + f.ex * t, oz + f.az + f.ez * t, f.nx, f.nz));
    out.push(h);
  }
  return out;
}
/** A lot's storey datum: its five-foot way floor less the rise (the storeys of STOREY stand on this). */
export const lotDatum = (slab: number) => slab - FLOOR_RISE;
/** The level roof of a block: over its highest lot. */
export function blockRoof(faces: Face[], sample: (x: number, z: number) => number, ox: number, oz: number): number {
  let top = -Infinity;
  for (const f of faces) if (f.front) for (const s of lotSlabs(f, sample, ox, oz)) top = Math.max(top, lotDatum(s) + SARADISE_TOP);
  return top;
}
/**
 * Raised five-foot way floors for the collision world (world metres): the character stands on the drawn paving, not the
 * terrain under it (as district/frontLayout.ts frontFloors does for the old town's rows).
 */
export function saradiseFloors(data: ChunkData, sample: (x: number, z: number) => number): { ring: number[]; h: number }[] {
  if (!saradiseEnabled()) return [];
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, out: { ring: number[]; h: number }[] = [];
  for (const b of data.buildings) {
    if (!saradiseBlock(b.id)) continue;
    const ring = b.r[0].map((v) => v / QUANT);
    for (const f of blockFaces(ring, b.a?.f ?? saradiseFronts(b.r[0]))) {
      if (!f.front) continue;
      const slabs = lotSlabs(f, sample, ox, oz), d = ARCADE_DEPTH + 0.05;
      for (let i = 0; i < f.lots; i++) {
        const x0 = ox + f.ax + f.ex * f.lotW * i, z0 = oz + f.az + f.ez * f.lotW * i, x1 = x0 + f.ex * f.lotW, z1 = z0 + f.ez * f.lotW;
        out.push({ ring: [x0, z0, x1, z1, x1 - f.nx * d, z1 - f.nz * d, x0 - f.nx * d, z0 - f.nz * d], h: slabs[i] });
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Signs: mapped points (OSM only) on the lot of the face they stand at; the floor from the address when it names one

/** Floor named in an address ("Level 1", "1st floor", "2nd Floor"): 0 for the ground floor or none named. */
export function addrFloor(addr: string | undefined): number {
  if (!addr) return 0;
  const m = /level\s*(\d)|(\d)\s*(?:st|nd|rd|th)\s*floor|\b(first|second|third)\s*floor/i.exec(addr);
  if (!m) return 0;
  const words: Record<string, number> = { first: 1, second: 2, third: 3 };
  const n = m[1] ? Number(m[1]) : m[2] ? Number(m[2]) : words[m[3].toLowerCase()];
  return Math.max(0, Math.min(STOREY.uppers, n));
}

const inRingL = (x: number, z: number, r: ArrayLike<number>) => {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
};
/**
 * True when a face stands against another building (a pavilion built up to its neighbour): it gets no canopy and no
 * board. `others` in the face's frame.
 */
export function faceTouches(f: Face, id: number, others: { id: number; ring: number[] }[]): boolean {
  for (const t of [0.25, 0.5, 0.75]) {
    const x = f.ax + f.ex * f.len * t + f.nx * 0.6, z = f.az + f.ez * f.len * t + f.nz * 0.6;
    if (others.some((o) => o.id !== id && (inRingL(x, z, o.ring) || polyDist(x, z, o.ring, true) < 0.6))) return true;
  }
  return false;
}

export interface SaradiseSign { text: string; style: number; x: number; y: number; z: number; ex: number; ez: number; nx: number; nz: number; maxW: number; h: number }
export interface SignPlace { id: string; name: string; src: string; x: number; z: number; b?: number; addr?: string }
/**
 * Boards for the mapped shops of the blocks in this chunk (chunk-local positions). One board per lot and floor: the
 * first mapped point claims it. Ground-floor boards hang on the sign band over the five-foot way; an upper-floor
 * tenant's board sits on its floor's spandrel. Plain lettering in the old city's board colours, no logos.
 */
export function saradiseSigns(data: ChunkData, places: SignPlace[], sample: (x: number, z: number) => number): SaradiseSign[] {
  if (!saradiseEnabled()) return [];
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, out: SaradiseSign[] = [], used = new Set<string>();
  const local = data.buildings.map((q) => ({ id: q.id, ring: q.r[0].map((v) => v / QUANT) }));
  // a pavilion's shops are not associated with it in the places data (machine-detected footprint): each OSM point within
  // 6 m of a pavilion goes to the nearest one, once
  const pavOf = new Map<string, number>();
  for (const p of places) {
    if (p.src !== 'osm' || p.b !== undefined) continue;
    let best = 6, id = 0;
    for (const q of local) if (isEdgePavilion(q.id)) { const d = inRingL(p.x - ox, p.z - oz, q.ring) ? 0 : polyDist(p.x - ox, p.z - oz, q.ring, true); if (d < best) { best = d; id = q.id; } }
    if (id) pavOf.set(p.id, id);
  }
  for (const b of data.buildings) {
    const pav = isEdgePavilion(b.id);
    if (!saradiseBlock(b.id) && !pav) continue;
    const ring = b.r[0].map((v) => v / QUANT);
    const faces = pav ? blockFaces(ring, [...Array(ring.length / 2).keys()]).filter((f) => !faceTouches(f, b.id, local)) : blockFaces(ring, b.a?.f ?? saradiseFronts(b.r[0])).filter((f) => f.front);
    const { g } = blockGround(ring, ox, oz, sample);
    const slabs = new Map(pav ? [] : faces.map((f) => [f, lotSlabs(f, sample, ox, oz)] as const));
    for (const p of places) {
      if (p.src !== 'osm' || !p.name) continue;
      if (pav ? pavOf.get(p.id) !== b.id : p.b !== b.id) continue;
      const px = p.x - ox, pz = p.z - oz;
      let best: Face | null = null, bd = Infinity, bt = 0;
      for (const f of faces) {
        const t = Math.max(0, Math.min(f.len, (px - f.ax) * f.ex + (pz - f.az) * f.ez));
        const d = Math.hypot(f.ax + f.ex * t - px, f.az + f.ez * t - pz);
        if (d < bd) { bd = d; best = f; bt = t; }
      }
      if (!best || bd > 30) continue;
      const lot = Math.min(best.lots - 1, Math.floor(bt / best.lotW)), floor = addrFloor(p.addr), key = `${b.id}:${best.edge}:${lot}:${floor}`;
      if (used.has(key)) continue;
      used.add(key);
      const t = (lot + 0.5) * best.lotW, style = hash3(p.id.length, p.name.charCodeAt(0) | 0, p.name.length * 31 + (p.name.charCodeAt(1) | 0)) % 7;
      const d = pav ? g : lotDatum(slabs.get(best)![lot]);
      const y = pav ? g + EDGE_STOREY.ground - 0.15 : floor === 0 ? d + (STOREY.beam + STOREY.ground) / 2 : d + STOREY.ground + (floor - 1) * STOREY.upper + 0.45;
      if (pav && best.lotW < 3.5) continue;
      const o = pav ? EDGE_CANOPY + 0.06 : floor === 0 ? 0.08 : 0.3;
      out.push({ text: p.name, style, x: best.ax + best.ex * t + best.nx * o, y, z: best.az + best.ez * t + best.nz * o, ex: best.ex, ez: best.ez, nx: best.nx, nz: best.nz, maxW: pav ? Math.min(7, best.len - 1) : best.lotW - (floor === 0 ? 0.9 : 1.6), h: floor === 0 || pav ? 0.62 : 0.5 });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Car parks: rows of bays at right angles to the one-way loop roads and the mapped parking aisles, wherever a bay fits
// inside the commercial plots clear of every road, block and footprint. OSM maps no amenity=parking here; the bays,
// which of them are taken and the cars in them are APPROXIMATE (rule).

export interface SRoad { id: number; t: number; w: number; p: number[] }
const R = (id: number, t: number, w: number, p: number[]): SRoad => ({ id, t, w, p });

/** The three mapped commercial plots (landuse=commercial 1584743571, 1584743569, 1584743570), world metres. */
export const SARADISE_PLOTS = [
  [1850.4, 5790.2, 1948.3, 5787.3, 2039.8, 5793.5, 2044.4, 5800.2, 2034.8, 5875.8, 2019.2, 5947.6, 1995.8, 6014.7, 1955.4, 6012, 1907.5, 6011.4, 1875, 6013, 1867.8, 6010, 1863, 6003.6, 1861.1, 5943.7, 1819.9, 5948.2, 1805.1, 5870.5, 1860.2, 5865, 1850.4, 5790.2],
  [1675.2, 5824.3, 1702.3, 5899.9, 1628.3, 5925.1, 1541.4, 5965.4, 1506.8, 5902.9, 1507.1, 5892.8, 1512.2, 5887.1, 1594.9, 5850.7, 1675.2, 5824.3],
  [1580.2, 6021.3, 1608.3, 6008.4, 1656.6, 5987.1, 1723.3, 5964, 1740.1, 6033.4, 1735.9, 6039.3, 1690.6, 6054.8, 1629, 6081.4, 1580.2, 6021.3],
];
/** The blocks' mapped outlines, world metres (the same ways as the chunk data). */
export const SARADISE_RINGS: Record<number, number[]> = {
  566860322: [1863.4, 5808, 1866.4, 5830.9, 1869.2, 5852.4, 2029.2, 5862.2, 2031.4, 5835.3, 2033.4, 5810.6, 1947.9, 5806.2, 1926.7, 5806.7],
  566860321: [1870.2, 5949, 1871.6, 5976.9, 1872.8, 5998.3, 1994.2, 6001.6, 2000.9, 5977.8, 2007.6, 5953.8],
  566860329: [1669.5, 5840.6, 1598.8, 5864.4, 1520.4, 5901, 1533.4, 5925.8, 1545.3, 5948.5, 1621.2, 5914.9, 1684.6, 5893.3, 1677.1, 5867],
  566860330: [1713.7, 5978.4, 1656, 5995, 1597.8, 6023.4, 1615.5, 6046.5, 1630.5, 6066.2, 1683, 6045, 1727.2, 6028, 1721.2, 6006],
};
/**
 * The roads bays are laid along: the one-way loops round the blocks, Jalan Saradise's frontage loops in the west, and the
 * three mapped parking aisles.
 */
export const BAY_ROADS = [830931114, 566860323, 830931112, 830931111, 830931107, 830931106, 1572430515, 830931119, 566860326, 566860327, 566860328, 830931099, 830931102, 637930961, 830931960, 830931958];
/** Their open drains are covered (slabs end to end, a grate every third), as along a mall frontage. APPROXIMATE. */
export const SARADISE_COVERED_DRAINS: ReadonlySet<number> = new Set(BAY_ROADS);
export function saradiseCoveredDrain(roadId: number): boolean { return SARADISE_COVERED_DRAINS.has(roadId) && saradiseEnabled(); }

/** Bay sizes (metres): width along the road, depth, the gap from the carriageway edge (past the drain or kerb). */
export const SBAY = { w: 2.5, d: 5.0, gapStreet: 0.95, gapAisle: 0.35, taken: 0.68 };
export interface SBay { x: number; z: number; ux: number; uz: number; nx: number; nz: number; d: number; taken: boolean; seed: number; road: number }

const inRing = (x: number, z: number, r: ArrayLike<number>) => {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
};
const segDist = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
};
export const polyDist = (x: number, z: number, p: ArrayLike<number>, closed = false) => {
  let best = Infinity;
  for (let i = 2; i < p.length; i += 2) best = Math.min(best, segDist(x, z, p[i - 2], p[i - 1], p[i], p[i + 1]));
  if (closed && p.length >= 4) best = Math.min(best, segDist(x, z, p[p.length - 2], p[p.length - 1], p[0], p[1]));
  return best;
};
/** Road types a bay keeps clear of: carriageways (primary to service) and footways, not tracks or streams. */
const CLEAR_TYPES = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

/** Do two bays' rectangles (2.5 x 5 m, centre and axes) overlap? Separating axes: the two bays' own axes. */
export function baysOverlap(a: { x: number; z: number; ux: number; uz: number; nx: number; nz: number }, b: { x: number; z: number; ux: number; uz: number; nx: number; nz: number }): boolean {
  const dx = b.x - a.x, dz = b.z - a.z, hu = SBAY.w / 2 - 0.02, hn = SBAY.d / 2 - 0.02;
  for (const [ax, az] of [[a.ux, a.uz], [a.nx, a.nz], [b.ux, b.uz], [b.nx, b.nz]]) {
    const ra = hu * Math.abs(a.ux * ax + a.uz * az) + hn * Math.abs(a.nx * ax + a.nz * az);
    const rb = hu * Math.abs(b.ux * ax + b.uz * az) + hn * Math.abs(b.nx * ax + b.nz * az);
    if (Math.abs(dx * ax + dz * az) > ra + rb) return false;
  }
  return true;
}
let ROAD_BOXES_: { r: SRoad; bb: number[] }[] | null = null;

let allBays: SBay[] | null = null;
/**
 * Every bay (world). Along each bay road, on both sides, a row of 2.5 m bays starts just past the carriageway's edge
 * (past the covered drain of a street, the kerb stone of an aisle). A bay is kept when all of it lies in a commercial
 * plot, clear of every carriageway, footway and back lane (with a margin), every block outline and its five-foot way,
 * the machine-detected footprints of the plaza, and the bays already kept. Same result every time.
 */
export function saradiseBays(): SBay[] {
  if (allBays) return allBays;
  ROAD_BOXES_ ??= SARADISE_ROADS.map((r) => {
    const bb = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < r.p.length; i += 2) { bb[0] = Math.min(bb[0], r.p[i]); bb[1] = Math.min(bb[1], r.p[i + 1]); bb[2] = Math.max(bb[2], r.p[i]); bb[3] = Math.max(bb[3], r.p[i + 1]); }
    return { r, bb };
  });
  const ROAD_BOXES = ROAD_BOXES_;
  const out: SBay[] = [];
  const blocks = Object.values(SARADISE_RINGS);
  for (const id of BAY_ROADS) {
    const road = SARADISE_ROADS.find((r) => r.id === id);
    if (!road) continue;
    const hw = road.w / 2, gap = road.t === 6 ? SBAY.gapAisle : SBAY.gapStreet, D = SBAY.d;
    const near = (bb: number[], x: number, z: number, m: number) => x > bb[0] - m && x < bb[2] + m && z > bb[1] - m && z < bb[3] + m;
    const ok = (x: number, z: number) => SARADISE_PLOTS.some((p) => inRing(x, z, p))
      && blocks.every((r) => !inRing(x, z, r) && polyDist(x, z, r, true) >= 0.6)
      && KEPT_FOOTPRINTS.every((f) => !inRing(x, z, f.r) && polyDist(x, z, f.r, true) >= EDGE_CANOPY + 0.6)
      && ROAD_BOXES.every(({ r, bb }) => !CLEAR_TYPES.has(r.t) || !near(bb, x, z, r.w / 2 + 1.1) || polyDist(x, z, r.p) > r.w / 2 + (r.id === id ? gap - 0.05 : 1.0));
    for (let i = 2; i < road.p.length; i += 2) {
      const ax = road.p[i - 2], az = road.p[i - 1], bx = road.p[i], bz = road.p[i + 1], L = Math.hypot(bx - ax, bz - az);
      if (L < SBAY.w + 1) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      for (const side of [-1, 1]) {
        const nx = -uz * side, nz = ux * side, off = hw + gap + D / 2;
        for (let t = SBAY.w / 2 + 0.5; t <= L - SBAY.w / 2 - 0.5; t += SBAY.w) {
          const x = ax + ux * t + nx * off, z = az + uz * t + nz * off, hw2 = SBAY.w / 2 - 0.05, hd = D / 2;
          // no overlap with a bay already kept (rows meet at corners and fan on bends): a separating-axis test
          if (out.some((q) => Math.hypot(q.x - x, q.z - z) < SBAY.d + 0.5 && baysOverlap(q, { x, z, ux, uz, nx, nz }))) continue;
          if (![[0, 0], [hw2, hd], [hw2, -hd], [-hw2, hd], [-hw2, -hd], [0, hd], [0, -hd]].every(([a, b]) => ok(x + ux * a + nx * b, z + uz * a + nz * b))) continue;
          const seed = hash3(id, i * 2 + (side > 0 ? 1 : 0), Math.round(t * 4));
          out.push({ x, z, ux, uz, nx, nz, d: D, taken: (seed % 1000) / 1000 < SBAY.taken, seed, road: id });
        }
      }
    }
  }
  allBays = out;
  return out;
}

const chunkOf = (x: number, z: number) => `${Math.floor(x / CHUNK_SIZE)}_${Math.floor(z / CHUNK_SIZE)}`;
/** The bays whose centre lies in this chunk (none with `?saradise=0`). */
export function chunkSaradiseBays(data: { cx: number; cz: number }): SBay[] {
  if (!saradiseEnabled()) return [];
  const k = `${data.cx}_${data.cz}`;
  return saradiseBays().filter((b) => chunkOf(b.x, b.z) === k);
}
/**
 * The chunks the car-park builder runs in (those with a bay; a unit test checks the list against saradiseBays). Fixed,
 * so registering the builder at start-up does not lay out the bays (about 50 ms); they are laid out on first use.
 */
export const SARADISE_PARK_CHUNKS = ['5_23', '6_22', '6_23', '7_22', '7_23'];
export const saradiseParkChunkList = (): string[] => [...new Set(saradiseBays().map((b) => chunkOf(b.x, b.z)))].sort();
/** True in a Saradise commercial plot: the takeable parked vehicles (play/parked.ts) leave its kerbs to the bays. */
export function inSaradise(x: number, z: number): boolean {
  // (called for every candidate kerb spot of every chunk: the bounding box of the plots first)
  if (x < 1500 || x > 2050 || z < 5780 || z > 6090) return false;
  return saradiseEnabled() && SARADISE_PLOTS.some((p) => inRing(x, z, p));
}
/** True when (x, z) is within `m` of a parked car's box (lamp posts keep clear of the cars). */
export function nearParkedCar(x: number, z: number, m: number): boolean {
  for (const b of saradiseBays()) {
    if (!b.taken || Math.abs(b.x - x) > 6 || Math.abs(b.z - z) > 6) continue;
    const c = sBayCar(b), dx = x - c.x, dz = z - c.z, a = dx * c.tx + dz * c.tz, s = -dx * c.tz + dz * c.tx;
    if (Math.abs(a) < c.ha + m && Math.abs(s) < c.hb + m) return true;
  }
  return false;
}
/** A parked car's box in a bay (the car mesh of IndiaStreetMesh): nose in or reversed in, toward the back of the bay. */
export function sBayCar(b: SBay): { x: number; z: number; tx: number; tz: number; ha: number; hb: number } {
  const back = b.d / 2 - 2.3, f = b.seed & 1 ? 1 : -1;
  return { x: b.x + b.nx * back, z: b.z + b.nz * back, tx: b.nx * f, tz: b.nz * f, ha: 2.15, hb: 0.88 };
}

/**
 * Blocking boxes for the collision world: parked cars, and the five-foot way's columns at the lot lines of the blocks
 * in this chunk (the way itself is walkable: patchSaradiseData sets its frontage edges).
 */
export function saradiseObstacles(data: ChunkData): { ring: number[]; h: number }[] {
  if (!saradiseEnabled()) return [];
  const out: { ring: number[]; h: number }[] = [];
  const rect = (x: number, z: number, tx: number, tz: number, ha: number, hb: number) => {
    const r: number[] = [];
    for (const [a, b] of [[-ha, -hb], [ha, -hb], [ha, hb], [-ha, hb]]) r.push(x + tx * a - tz * b, z + tz * a + tx * b);
    return r;
  };
  for (const b of chunkSaradiseBays(data)) if (b.taken) { const c = sBayCar(b); out.push({ ring: rect(c.x, c.z, c.tx, c.tz, c.ha - 0.1, c.hb), h: 1.4 }); }
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  for (const b of data.buildings) {
    if (!saradiseBlock(b.id)) continue;
    const ring = b.r[0].map((v, i) => v / QUANT + (i % 2 ? oz : ox));
    for (const c of columnSpots(blockFaces(ring, b.a?.f ?? saradiseFronts(b.r[0])))) out.push({ ring: rect(c.x, c.z, c.ex, c.ez, COLUMN / 2, COLUMN / 2), h: STOREY.beam });
  }
  return out;
}
/** The five-foot way's columns: one at every lot line of a frontage, on its outer line (same frame as the faces). */
export function columnSpots(faces: Face[]): { x: number; z: number; ex: number; ez: number }[] {
  const out: { x: number; z: number; ex: number; ez: number }[] = [];
  for (const f of faces) {
    if (!f.front) continue;
    for (let k = 0; k <= f.lots; k++) {
      const t = Math.max(COLUMN / 2, Math.min(f.len - COLUMN / 2, k * f.lotW)), o = -COLUMN / 2 - 0.02;
      out.push({ x: f.ax + f.ex * t + f.nx * o, z: f.az + f.ez * t + f.nz * o, ex: f.ex, ez: f.ez });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Mapped geometry round the plots (tools/dev/s3b-saradise.mts --ts): roads with the width and type the chunk data draws
// them with (t = ROAD_TYPES index: 2 primary, 3 secondary, 4 tertiary, 5 residential or unclassified, 6 service,
// 8 footway, 12 track), and the machine-detected footprints (Overture) inside the plots.

export const SARADISE_ROADS: SRoad[] = [
  R(172050417, 5, 6, [1178.8,5935.1,1190.1,5933.1,1295.6,5893.4,1355.9,5870.8,1433.3,5841.7,1452.6,5834,1500.2,5814.4]), // residential BDC Lorong E2
  R(172050487, 5, 6, [1741.9,5705.4,1730.7,5710,1719.7,5719.8,1703.7,5739,1642.8,5780.2,1506.6,5832.5]), // residential
  R(172050503, 5, 6, [1440.5,5602.1,1448.4,5622,1472,5681.5,1493.6,5745,1492.1,5765.1,1493.3,5785.5,1500.2,5814.4,1506.6,5832.5,1513.1,5846.5]), // residential BDC Lorong D
  R(462720683, 5, 6, [1515.5,5777.5,1608.3,5742.5,1609.6,5740.1,1609.8,5737.5,1608.3,5725.8,1602.9,5713.6,1596.7,5703.1]), // residential BDC Lorong C3A
  R(566860325, 4, 7, [1625.7,6106,1612.7,6091.5,1590.7,6062.5,1576.7,6041.6,1571.3,6033.5,1525.9,5971.7,1509.9,5943.3,1490.9,5899.1]), // tertiary Lorong Saradise 6
  R(566860328, 5, 6, [1543.1,5961,1525.6,5929.8,1510.9,5903.7,1509.7,5899.9,1510.2,5896,1512.1,5892.7,1515.3,5890.3,1596,5854.4,1674.6,5827.8]), // unclassified Jalan Saradise
  R(830931957, 5, 6, [1525.9,5971.7,1543.1,5961]), // unclassified Jalan Saradise
  R(834046276, 2, 6.75, [1756.3,5784.2,1727.9,5791,1677.6,5805.1,1652.7,5812.5,1616.6,5825.4,1509.4,5864,1495.2,5870.6,1478.3,5878.5,1470,5882.3,1423.4,5904.1,1366.9,5928.3,1340.4,5939,1322.2,5944.8,1212.7,5961.8,1141.9,5970.2,970.9,5993,903.3,6002,855.2,6002.6,642,6006.7]), // primary Jalan Stutong
  R(837135977, 4, 5.25, [1495.2,5870.6,1490.7,5875.1,1489.2,5880.1,1488.6,5883.6,1489.4,5890.2,1490.9,5899.1]), // tertiary
  R(837135978, 4, 5.25, [1490.9,5899.1,1482.4,5888,1479.6,5885.1,1475.1,5882.9,1470,5882.3]), // tertiary
  R(996200649, 5, 6, [1590.7,6062.5,1561.5,6082,1538.7,6100.7,1513.2,6148.9,1492.2,6202.8,1481.3,6243.1,1479.8,6259.5,1478.6,6281.9]), // residential
  R(996254349, 2, 6.75, [770,5992.6,826.2,5992,908.7,5988,1180.4,5955,1203.8,5952.3,1320.1,5932.9,1344.3,5924.8,1513.1,5846.5,1616,5809.7,1673.2,5792.8,1722.7,5780.7,1754.2,5774]), // primary Jalan Stutong
  R(1000434481, 6, 4, [1525.6,5929.8,1533.4,5925.8]), // service alley
  R(1000434482, 6, 4, [1533.4,5925.8,1613.9,5890.6,1677.1,5867]), // service alley
  R(1196660610, 5, 6, [1501.6,5975.4,1434.4,5975.7,1431.9,5975.9,1429.4,5976.6,1428.3,5977,1425.1,5978.4,1422.1,5980.2,1421.1,5980.9,1419.3,5982.4,1418,5984.5,1379,6067,1359,6105.6,1340.2,6155.2]), // residential
  R(1196660611, 5, 6, [1506,6066.7,1379,6067]), // residential
  R(1545507586, 5, 6, [1576.7,6041.6,1543.1,6065.5,1537.3,6068.5,1524.4,6069.4,1506,6066.7]), // residential
  R(1545507587, 5, 6, [1506,6066.7,1524.5,6064.1,1532.9,6061,1541.6,6055.4,1571.3,6033.5]), // residential
  R(566860314, 3, 6, [1764.9,5782.3,1768,5794.2,1771.2,5806.8]), // secondary Jalan Saradise
  R(566860315, 3, 6, [1800.1,6027.7,1787.1,5951.2,1782.2,5915.1,1763,5812.6]), // secondary Jalan Saradise
  R(566860316, 3, 8, [1808.6,6049.9,1804.2,6048.2,1800.6,6045.1,1798.2,6041,1797.3,6036.4,1798,6031.8,1800.1,6027.7,1803.1,6024.7,1806.9,6022.8,1811,6022,1815.2,6022.5,1819.1,6024.2,1822,6026.3,1824,6029.3,1825.3,6032.5,1825.7,6037.3,1824.5,6041.9,1821.8,6045.9,1818,6048.7,1813.4,6050.1,1808.6,6049.9]), // secondary
  R(566860317, 4, 7, [1856.5,6026.6,1878.8,6026.3,1897.7,6027.7,1923.9,6032.1,1956.4,6040.7,1977.6,6047.2,1995.1,6053]), // tertiary Jalan Saradise
  R(566860318, 4, 7, [1995.1,6053,2011.7,6016.6,2018.5,5999.7,2021.6,5988.1,2033.2,5946.1,2049.6,5872.8,2062.7,5787.5]), // tertiary Lorong Saradise 1
  R(566860319, 5, 6, [1814.4,5906.9,1808.2,5873,1806.6,5866.1,1796.4,5820.5]), // unclassified
  R(566860320, 5, 6, [1993.6,6010.8,1990.3,6011.4,1952,6009.2,1907.7,6008.5,1876.7,6010.1,1873,6009.6,1869.8,6007.8,1867.6,6004.9,1866.6,6001.3,1865.2,5977.3,1863.7,5940.7]), // residential
  R(566860323, 5, 6, [1808.2,5873,1863.5,5867.3,1940.3,5866.2,1979.7,5866.7,2032.3,5871.3]), // unclassified
  R(566860324, 4, 7, [1765.5,6051.6,1732.8,6067.2,1703.2,6085.2,1664.3,6120,1656.8,6127.8,1649.5,6136,1640.1,6152.6,1628.2,6177.5,1621,6206.9,1619.7,6229.5,1625,6271.6,1652.7,6362.2,1657.5,6377.8,1701.1,6520]), // tertiary Jalan Saradise
  R(566860326, 5, 6, [1543.1,5961,1626,5922.4,1698.3,5897.4,1751.9,5882.8]), // unclassified Jalan Saradise
  R(566860327, 5, 6, [1764.3,5955.8,1720.7,5967.9,1657.9,5989.3,1584.2,6022.1,1571.3,6033.5]), // unclassified Jalan Saradise
  R(637895050, 4, 5.25, [2094.6,5752.4,2081.2,5757.3,2076.9,5760.9,2070.4,5767.4,2065.7,5775.7,2062.7,5787.5]), // tertiary
  R(637895051, 4, 5.25, [2062.7,5787.5,2062.2,5775.5,2059.8,5767.4,2055.8,5758.5,2047.2,5750.1,2032.5,5742.2]), // tertiary
  R(637930961, 5, 6, [1674.6,5827.8,1686.7,5863.3,1695.3,5888.6,1698.3,5897.4]), // unclassified Jalan Saradise
  R(637930963, 5, 6, [1787.1,5951.2,1764.3,5955.8]), // unclassified Jalan Saradise
  R(641524984, 12, 3, [1813.4,6050.1,1822.7,6111.5,1822.9,6114.8,1822.6,6117.9,1822,6120.7,1820.6,6123,1818.8,6124.6,1736.4,6170.2,1683.3,6200.4,1664.2,6212,1619.7,6229.5]), // track
  R(752923368, 2, 6.75, [2449,5729.4,2423.6,5735.7,2368.9,5749.2,2339.2,5755.4,2327.1,5757.9,2282.3,5765.2,2254.6,5769.1,2240,5769.8,2228.6,5770.1,2189.2,5766.5,2150.2,5760.9,2094.6,5752.4,2032.5,5742.2,1993.3,5736.8,1954.6,5735.1,1934.4,5737.3,1910.9,5742.3,1869,5753.6,1790.4,5776.6,1764.9,5782.3]), // primary Jalan Stutong
  R(830931099, 5, 6, [1584.2,6022.1,1607.3,6050.9,1629.1,6077.8,1676.3,6057.6,1692.9,6050.9,1732.1,6037.5,1735,6035.8,1737,6033.1,1738,6029.9,1737.7,6026.6,1730.7,6002.4,1720.7,5967.9]), // unclassified Jalan Saradise
  R(830931100, 5, 6, [1712,5816.3,1727.1,5812.6,1730,5812.5,1733.9,5812.6,1736.6,5814.8,1738.8,5818.2,1743.3,5832.9]), // unclassified Jalan Saradise
  R(830931101, 5, 6, [1758.7,5919.1,1782.2,5915.1]), // unclassified Jalan Saradise
  R(830931102, 6, 4, [1676.3,6057.6,1680.3,6068.8,1680.6,6070.6,1680.2,6072.4,1679.2,6074,1677.6,6075,1644.3,6089.6,1642.2,6090,1640.2,6089.6,1638.5,6088.3,1629.1,6077.8]), // service parking_aisle
  R(830931103, 5, 6, [1612.7,6091.5,1629.1,6077.8]), // unclassified Jalan Saradise
  R(830931104, 4, 5.25, [1822,6026.3,1856.5,6026.6]), // tertiary
  R(830931105, 4, 5.25, [1856.5,6026.6,1843.5,6030.4,1833.5,6035.2,1824.5,6041.9]), // tertiary
  R(830931106, 5, 6, [1821.4,5945,1814.4,5906.9]), // unclassified
  R(830931107, 5, 6, [2016.9,5943.7,1982.4,5940.2,1980.6,5940.2,1922.6,5938.7,1908.9,5938.3,1863.7,5940.7,1821.4,5945]), // unclassified
  R(830931108, 5, 6, [2011.7,6016.6,1993.6,6010.8]), // residential
  R(830931109, 5, 6, [2033.2,5946.1,2016.9,5943.7]), // unclassified
  R(830931110, 5, 6, [2032.3,5871.3,2049.6,5872.8]), // unclassified
  R(830931111, 5, 6, [2032.3,5871.3,2016.9,5943.7]), // unclassified
  R(830931112, 5, 6, [1863.5,5867.3,1859,5831.5,1854.5,5793]), // unclassified
  R(830931113, 5, 6, [1813.2,5796.7,1805,5808.3,1796.4,5820.5]), // unclassified
  R(830931114, 5, 6, [1813.2,5796.7,1854.5,5793,1947.5,5790.8,2036.3,5796.5,2038.2,5797,2039.8,5798.2,2040.8,5800,2040.9,5802,2036.7,5835.7,2032.3,5871.3]), // unclassified
  R(830931115, 5, 6, [1796.4,5820.5,1793.4,5805.6,1793.4,5803.6,1794.2,5801.8,1795.6,5800.4,1797.4,5799.7,1813.2,5796.7]), // unclassified
  R(830931116, 5, 6, [1791.4,5912,1814.4,5906.9]), // unclassified
  R(830931117, 5, 6, [1821.4,5945,1798.8,5951.7]), // unclassified
  R(830931118, 5, 6, [2016.9,5943.7,2005.3,5978.1,1995.1,6008.2,1993.6,6010.8]), // residential
  R(830931119, 6, 4, [1990.3,6011.4,1984.8,6023.9,1984.1,6024.9,1983.1,6025.5,1981.8,6025.7,1954.4,6023.9,1953,6023.5,1952,6022.3,1951.6,6020.9,1952,6009.2]), // service parking_aisle
  R(830931958, 5, 6, [1743.3,5832.9,1751.9,5882.8,1758.7,5919.1,1764.3,5955.8]), // unclassified Jalan Saradise
  R(830931959, 5, 6, [1743.3,5832.9,1734.9,5826.1,1728.4,5821.7,1720.5,5818.6,1712,5816.3]), // unclassified Jalan Saradise
  R(830931960, 5, 6, [1584.2,6022.1,1578.3,6013.4,1543.1,5961]), // unclassified Jalan Saradise
  R(830931961, 4, 5.25, [1765.5,6051.6,1798,6031.8]), // tertiary
  R(830931962, 4, 5.25, [1804.2,6048.2,1765.5,6051.6]), // tertiary
  R(833565942, 2, 6.75, [1722.7,5780.7,1740.6,5767.6,1744.8,5763.9,1746.8,5761,1749.1,5753.8]), // primary_link
  R(833565943, 2, 6.75, [1790.4,5776.6,1778.5,5790.4,1777.5,5792.6,1771.2,5806.8]), // primary_link
  R(833565944, 2, 6.75, [1763,5812.6,1757,5805.2,1752.3,5800.5,1743.9,5795.6,1737.5,5793,1727.9,5791]), // primary_link
  R(836845214, 6, 4, [1995.1,6053,2004.6,6066.9]), // service
  R(837135975, 4, 5.25, [1649.5,6136,1625.7,6106]), // tertiary
  R(837135976, 4, 5.25, [1625.7,6106,1636.2,6111.9,1649.7,6118.6,1654.1,6118.8,1664.3,6120]), // tertiary
  R(931171100, 8, 2.2, [1777.5,5792.6,1786.8,5796.2,1788.3,5802.9,1794.2,5801.8]), // footway
  R(931171101, 8, 2.2, [1733.9,5812.6,1740.9,5803.1,1749,5803.8,1752.3,5800.5]), // footway
  R(931171102, 8, 2.2, [1752.3,5800.5,1754.5,5797.5,1759.1,5796.3,1768,5794.2,1774.9,5792.3,1777.5,5792.6]), // footway
  R(1000434471, 6, 4, [2000.9,5977.8,2005.3,5978.1]), // service alley
  R(1000434472, 6, 4, [1865.2,5977.3,1871.6,5976.9]), // service alley
  R(1000434473, 6, 4, [1871.6,5976.9,1939.7,5975.1,2000.9,5977.8]), // service alley
  R(1000434474, 6, 4, [1721.2,6006,1730.7,6002.4]), // service alley
  R(1000434475, 6, 4, [1607.3,6050.9,1615.5,6046.5]), // service alley
  R(1000434476, 6, 4, [1615.5,6046.5,1668.5,6023.2,1721.2,6006]), // service alley
  R(1000434477, 6, 4, [2031.4,5835.3,2036.7,5835.7]), // service alley
  R(1000434478, 6, 4, [1859,5831.5,1866.4,5830.9]), // service alley
  R(1000434479, 6, 4, [1866.4,5830.9,1950.9,5829.2,2031.4,5835.3]), // service alley
  R(1000434480, 6, 4, [1677.1,5867,1686.7,5863.3]), // service alley
  R(1016483666, 3, 6, [1756.3,5784.2,1754.2,5774]), // secondary BDC Lorong C
  R(1016483667, 5, 6, [1746.5,5726.9,1751.2,5736.6,1762.4,5772.2]), // unclassified BDC Lorong C
  R(1207347068, 2, 6.75, [1764.9,5782.3,1756.3,5784.2]), // primary Jalan Stutong
  R(1207347069, 3, 6, [1762.4,5772.2,1764.9,5782.3]), // secondary BDC Lorong C
  R(1207347070, 2, 6.75, [1762.4,5772.2,1926.3,5726.7,1941.5,5724.5,1954.4,5724.5,1991.4,5725.1]), // primary Jalan Stutong
  R(1207347071, 2, 6.75, [1754.2,5774,1762.4,5772.2]), // primary Jalan Stutong
  R(1207347072, 5, 6, [1754.2,5774,1749.1,5753.8]), // unclassified BDC Lorong C
  R(1207347075, 3, 6, [1763,5812.6,1759.1,5796.3,1756.3,5784.2]), // secondary Jalan Saradise
  R(1207347079, 3, 6, [1771.2,5806.8,1791.4,5912,1798.8,5951.7,1802.5,5977,1812.3,6011.7,1819.1,6024.2]), // secondary Jalan Saradise
  R(1239778275, 5, 6, [1674.6,5827.8,1712,5816.3]), // unclassified Jalan Saradise
  R(1493295345, 6, 4, [2021.6,5988.1,2038.8,5993.9,2041.3,5993.9,2044.3,5993.8,2046.3,5993,2048.8,5991.6,2050.7,5987.9,2074.2,5863.6]), // service
  R(1572430515, 6, 4, [1922.6,5938.7,1922.6,5929.4,1921.2,5922.4,1920.8,5915.4,1927.7,5914.1,1944.4,5913.8,1956.4,5913.9,1967.1,5909.3,1974.1,5908.9,1978.6,5911.4,1980.7,5920.9,1980.6,5940.2]), // service
];

export const PLAZA_FOOTPRINTS: { id: number; h: number; r: number[] }[] = [
  { id: 4750573047725464, h: 3.5, r: [1846.1,5880.3,1846.6,5883.9,1852.1,5883.2,1851.7,5879.7] },
  { id: 4521383644465525, h: 8, r: [1919.6,5906.6,1924.4,5892.6,1907.5,5886.8,1902.7,5900.9] },
  { id: 4521775001847137, h: 6.5, r: [1897.4,5924.3,1902.9,5925.5,1904.7,5917.2,1899.1,5916.1] },
  { id: 4582690583028051, h: 3.5, r: [1905.3,5923.9,1909.2,5924.4,1909.6,5920.6,1905.8,5920.2] },
  { id: 4611744708388433, h: 3.5, r: [1905.1,5930.7,1913.1,5930.2,1912.8,5925.7,1904.8,5926.2] },
  { id: 4663223411534531, h: 3.5, r: [1897.1,5929.9,1904.3,5929.6,1904.2,5926.9,1896.9,5927.2] },
  { id: 4669997345701243, h: 8, r: [1891.2,5922.3,1893,5917.2,1898.2,5918.9,1901.3,5910,1887.3,5905.2,1886.3,5908,1882.3,5906.6,1878.4,5918] },
  { id: 4677070743243487, h: 6.5, r: [1902.7,5897.7,1907.3,5884,1898.2,5880.9,1893.6,5894.6] },
  { id: 4695391558644028, h: 8, r: [1877.8,5919.8,1882.4,5906.2,1872.1,5902.6,1873,5899.9,1853.4,5893.2,1849,5906.2,1854.3,5908,1852.2,5914.1,1862.6,5917.7,1863.5,5915] },
  { id: 4697702996881342, h: 3.5, r: [1906.8,5919.6,1910.2,5919.5,1910,5915.7,1906.7,5915.8] },
  { id: 4713142097440761, h: 3.5, r: [1889.6,5890.6,1894.5,5891.8,1895.9,5886.2,1890.9,5885] },
  { id: 4724757162190951, h: 6.5, r: [1916.3,5916.5,1919.6,5906.6,1913.5,5904.5,1912.5,5907.4,1906,5905.2,1903.6,5912.2] },
  { id: 4783893326583482, h: 6.5, r: [1963.9,5930.2,1964,5925.6,1946.7,5925.1,1946.5,5929.7] },
];

for (const f of PLAZA_FOOTPRINTS) if (footArea(f.r) >= 40) EDGE_IDS.push(f.id); else EDGE_DROP.add(f.id);
/** The kept footprints (bays keep clear of these; the dropped ones are gone from the chunk data). */
const KEPT_FOOTPRINTS = PLAZA_FOOTPRINTS.filter((f) => !EDGE_DROP.has(f.id));
