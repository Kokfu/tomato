// S3a: The Spring Shopping Mall all round and Vivacity Megamall (pure data and rules: the model builders, the collision
// world, the sign pass and the parked-vehicle rule read it). Method: kuching-district; references, lot tables and the
// honesty labels in docs/south/s3a/NOTES.md. `?malls=0` is S2's rendering of both.
//
// WHAT IS REAL (OpenStreetMap, data of 2026-11-28; Overpass 2026-11-29 for the barrier and parking-entrance nodes):
//   The Spring: the outline (way 166091377, building=retail, building:levels=4), its two surface car parks
//   (234064156 "The Spring Open Car Park", 234064168 "The Spring Premium Car Park", amenity=parking) and the service ways
//   through them, the lift gates (nodes 2406872432 fee=yes, 9221140968, 7814203774, 11187500543), the parking entrances on
//   its outline (nodes 2771900711 and 2771904117 on edge 3, 2771919443 at vertex 13), the basement ramp (way 1409703002,
//   layer -1), the footway from the bus stop and footbridge on Jalan Simpang Tiga (1323740758) and three bus stops there.
//   Vivacity Megamall: the outline (way 249608123, shop=mall, addr:street Jalan Wan Alwi, no height or levels), its
//   multi-storey car-park entrance (node 4352141866) and underground one (node 7787978617) with its lift gate
//   (12113946904), the two basement ramps (ways 1456849747, 1497560639, layer -1), Jalan Wan Alwi.
// VERIFIED FORM (licensed photographs, docs/south/s3a/NOTES.md):
//   The Spring's west face over the premium car park ("The Spring Shopping Mall Kuching.jpg", TheSpringKuching, 2025,
//   CC BY-SA 4.0, taken from the footbridge over Jalan Simpang Tiga): the name high at the face's north end, the tenant
//   boards on three bands (names below), a white canopy over the ground floor, a fee barrier with a white sail canopy at the
//   car-park entrance, dark louvred boxes with white railings along the car park's edge, trees.
//   Vivacity ("Vivacity Megamall at Jalan Wan Alwi, Kuching.jpg", Cerevisae, 2023, CC BY-SA 4.0, from the corner of
//   Jalan Wan Alwi and Lorong Wan Alwi 5): a podium clad in pink-brown stone panels with stacked tenant boards, a wall of
//   yellow, black, grey and orange cubes (the name on a band across it), a glazed atrium, palms along the frontage, and
//   white condominium towers with grey bands on the podium (OSM's description: "The Jazz Suites @ VIVACITY", 672 units).
// APPROXIMATE: every height but the Spring's storey count (photo proportions), the towers' footprints, heights and places,
//   the bays (a grid fitted to the mapped aisles), which bays are taken, the sails, booths and vents, where each board hangs.
import { CHUNK_SIZE, QUANT } from '../config.ts';
import type { ChunkData } from '../types.ts';
import { getFlags } from '../../flags.ts';
import { hash3 } from '../arch/frontage.ts';
import { placesEnabled } from './places3.ts';

let override: boolean | null = null;
/** Explicit override (tests). Pass null to follow the URL again. */
export function setMalls(v: boolean | null): void { override = v; }
export function mallsEnabled(): boolean { return override !== null ? override : getFlags().malls; }
/** The Spring all round builds on N3-M2's frontage, so it needs `places` too. */
export function springAllRound(): boolean { return mallsEnabled() && placesEnabled(); }

/**
 * S3a fix: the roads of The Spring's own frontage (Persiaran Spring, ways 1237952410 and 1237952402, the two slip roads
 * from Jalan Simpang Tiga, 838287818 / 838287819, and Jalan Simpang Tiga's east carriageway along the mall's car parks,
 * 1570540876 / 1570540875; chunks 5_9, 5_10, 6_9, 6_10) get a covered drain: concrete slabs end to end with a steel
 * grate every third slab (StreetEdges), not the open monsoon drain of a public street, which read edge-on as a black
 * tear across the foreground of tour view 16. Approximate: OSM maps no drain; covered drains are the norm along mall
 * frontages in Kuching.
 */
export const SPRING_COVERED_DRAINS: ReadonlySet<number> = new Set([1237952410, 1237952402, 838287818, 838287819, 1570540876, 1570540875]);
export function coveredDrain(roadId: number): boolean { return SPRING_COVERED_DRAINS.has(roadId) && springAllRound(); }

export const VIVACITY_ID = 249608123;
/** The Spring's OSM way (the same as district/theSpring.ts SPRING_ID; repeated here to keep the modules acyclic). */
export const SPRING_WAY = 166091377;

/**
 * The Spring's storeys (metres above the floor of the mall): 4 levels (OSM), the ground floor taller; roof and parapet.
 * The total (20.1 m) comes from the photograph's proportions (the face is 83.6 m long, mapped); S2's generator gave
 * 14.2 m (3.55 m a level). APPROXIMATE.
 */
export const SPRING_S3A = { floors: [0, 5.4, 10.0, 14.6], roof: 19.2, parapet: 0.9 };
/** Vivacity: podium roof, towers (APPROXIMATE, photograph). */
export const VIVACITY = { podium: 24, parapet: 1.1, groundBand: 5.2, storey: 3.1 };

/** Chunk heights are corrected at load (worker patchChunkData) so collision, minimap and models agree. Centimetres. */
export function patchMallsData(data: ChunkData): void {
  if (!mallsEnabled()) return;
  for (const b of data.buildings) {
    if (b.id === SPRING_WAY && placesEnabled()) b.h = Math.round((SPRING_S3A.roof + SPRING_S3A.parapet) * 100);
    else if (b.id === VIVACITY_ID) b.h = Math.round((VIVACITY.podium + VIVACITY.parapet) * 100);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Car parks (world metres, from tools/dev/s3a-malls.mts; raw output in docs/south/s3a/raw/malls-world.txt)

export interface Aisle { id: number; p: number[]; w: number }
export interface CarPark {
  id: number;
  ring: number[];
  /** Mapped service ways with a point inside the ring (cars never stand on them). */
  aisles: Aisle[];
  /** The two mapped aisles the bay grid is fitted to: the first gives direction and phase, the second the module. */
  grid: [number, number];
  /** Share of bays taken. */
  taken: number;
}
const A = (id: number, p: number[], w = 4): Aisle => ({ id, p, w });
export const SPRING_PARKS: CarPark[] = [
  {
    id: 234064156, // The Spring Open Car Park
    ring: [1334.4, 2420, 1361.8, 2471.6, 1369.8, 2479.6, 1456.9, 2436.9, 1447.5, 2419.1, 1430.2, 2425.1, 1420.6, 2401, 1399.4, 2408.8, 1391.1, 2389.8],
    aisles: [
      A(646953796, [1411, 2405.1, 1416.4, 2402.4, 1426.3, 2398.4, 1445.4, 2390.5, 1454.1, 2387.7, 1456.4, 2387, 1459.6, 2388.3, 1462.9, 2390.2]),
      A(646953797, [1386.6, 2395.7, 1389.3, 2399.3, 1394.7, 2407.3, 1396.4, 2411, 1411, 2405.1]),
      A(646953798, [1339.8, 2419.9, 1343.8, 2416.5, 1382.7, 2395.8, 1386.6, 2395.7]),
      A(646953799, [1369, 2471.6, 1365.1, 2468.6, 1339.5, 2423.6, 1339.8, 2419.9]),
      A(646953800, [1473.6, 2423.2, 1460.1, 2428.1, 1457.1, 2429.2, 1434.4, 2440.8, 1374.4, 2469.8, 1369, 2471.6]),
    ],
    grid: [646953800, 646953798],
    taken: 0.7,
  },
  {
    id: 234064168, // The Spring Premium Car Park
    ring: [1375.3, 2507.5, 1429.9, 2614.2, 1467.4, 2598.1, 1462.2, 2587.6, 1450.6, 2593.3, 1439.5, 2571, 1447.8, 2567, 1410.6, 2492.1],
    aisles: [
      A(232328861, [1391.6, 2480.4, 1396.5, 2490.7, 1433, 2565.5, 1449.2, 2599.1, 1436.3, 2605.2, 1434.2, 2605.3, 1432.5, 2604.1, 1383.4, 2501.6, 1376.7, 2488.4], 5),
      A(1409703002, [1433, 2565.5, 1443.9, 2571.9, 1455.6, 2596, 1449.2, 2599.1], 5),
    ],
    grid: [232328861, 232328861],
    taken: 0.78,
  },
];
/** The Spring's mapped outline (world metres), so no bay touches the mall. */
const SPRING_RING = [1547.4, 2622.9, 1591.8, 2601.1, 1589.7, 2596.9, 1606.4, 2588.7, 1613.7, 2585.1, 1628.8, 2577.8, 1599.4, 2518.1, 1609.5, 2513.5, 1613.3, 2511.3, 1602.6, 2489.6, 1597.3, 2491.8, 1592.9, 2494.3, 1563, 2433.7, 1535.4, 2447.1, 1515.6, 2456.7, 1511.5, 2448.4, 1487.8, 2459.9, 1485, 2454.4, 1481.3, 2456.2, 1477.6, 2448.7, 1449.8, 2462.3, 1452, 2466.6, 1412.5, 2485.9, 1414.6, 2490.2, 1410.6, 2492.1, 1447.8, 2567, 1439.5, 2571, 1450.6, 2593.3, 1462.2, 2587.6, 1467.4, 2598.1, 1521.7, 2571.4];

/** Lift gates (mapped nodes), with the booth on the driver's side where a fee is mapped or the photograph shows one. */
export interface Gate { id: number; x: number; z: number; booth: boolean }
export const SPRING_GATES: Gate[] = [
  { id: 2406872432, x: 1396.5, z: 2490.7, booth: true }, // premium car park, in (fee=yes; the photograph's barrier)
  { id: 9221140968, x: 1383.4, z: 2501.6, booth: true }, // premium car park, out
  { id: 7814203774, x: 1460.1, z: 2428.1, booth: true }, // open car park
  { id: 11187500543, x: 1570.9, z: 2439.5, booth: false }, // the service way to the north parking entrance
];
/** Bay sizes (metres): width along the aisle, the aisle's clear width; depth = what the module leaves. */
export const BAY = { w: 2.5, aisle: 6, minDepth: 4.6, maxDepth: 5.4, inset: 0.4, gateClear: 7 };

export interface Bay {
  /** Centre (world), unit vector along the aisle, unit vector from the aisle into the bay, depth, taken, seed. */
  x: number; z: number; ux: number; uz: number; nx: number; nz: number; d: number; taken: boolean; seed: number;
}

const inRing = (x: number, z: number, r: ArrayLike<number>) => {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
};
const segDist = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
};
export const lineDist = (x: number, z: number, p: ArrayLike<number>, closed = false) => {
  let best = Infinity;
  for (let i = 2; i < p.length; i += 2) best = Math.min(best, segDist(x, z, p[i - 2], p[i - 1], p[i], p[i + 1]));
  if (closed && p.length >= 4) best = Math.min(best, segDist(x, z, p[p.length - 2], p[p.length - 1], p[0], p[1]));
  return best;
};
/** The longest segment of a polyline: start, unit direction. */
const longest = (p: number[]) => {
  let bi = 2, bl = 0;
  for (let i = 2; i < p.length; i += 2) { const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); if (l > bl) { bl = l; bi = i; } }
  const ux = (p[bi] - p[bi - 2]) / bl, uz = (p[bi + 1] - p[bi - 1]) / bl;
  return { x: p[bi - 2], z: p[bi - 1], ux, uz, mx: (p[bi - 2] + p[bi]) / 2, mz: (p[bi - 1] + p[bi + 1]) / 2 };
};

let allBays: Bay[] | null = null;
/**
 * Every bay of the two car parks (world). The grid follows the mapped aisles: rows of bays at right angles on both
 * sides of aisles spaced a whole number of modules apart, so that both mapped aisles fall on grid aisles (the open car
 * park's two long aisles are 61 m apart: four modules of 15.3 m; the premium car park's loop has its two legs 16.6 m
 * apart: one module). A bay is kept when it lies inside the mapped car park, clear of every mapped service way, the mall,
 * and the lift gates. Same result every time.
 */
export function springBays(): Bay[] {
  if (allBays) return allBays;
  const out: Bay[] = [];
  for (const park of SPRING_PARKS) {
    const ga = park.aisles.find((a) => a.id === park.grid[0])!, gb = park.aisles.find((a) => a.id === park.grid[1])!;
    const s0 = longest(ga.p), ux = s0.ux, uz = s0.uz, vx = -uz, vz = ux;
    const V = (x: number, z: number) => (x - s0.x) * vx + (z - s0.z) * vz, U = (x: number, z: number) => (x - s0.x) * ux + (z - s0.z) * uz;
    // the module: the other mapped aisle's offset over a whole number of modules (the loop's second leg when both are one way)
    let span = 0;
    if (gb !== ga) { const s1 = longest(gb.p); span = Math.abs(V(s1.mx, s1.mz)); }
    else for (let i = 2; i < ga.p.length; i += 2) span = Math.max(span, Math.abs(V((ga.p[i] + ga.p[i - 2]) / 2, (ga.p[i + 1] + ga.p[i - 1]) / 2)));
    const S = span / Math.max(1, Math.round(span / 15.5)), D = Math.min(BAY.maxDepth, Math.max(BAY.minDepth, (S - BAY.aisle) / 2));
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let i = 0; i < park.ring.length; i += 2) { const u = U(park.ring[i], park.ring[i + 1]), v = V(park.ring[i], park.ring[i + 1]); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const ok = (x: number, z: number) => inRing(x, z, park.ring) && lineDist(x, z, park.ring, true) >= BAY.inset && !inRing(x, z, SPRING_RING) && lineDist(x, z, SPRING_RING, true) >= 1
      && park.aisles.every((a) => lineDist(x, z, a.p) > a.w / 2 + 0.25) && SPRING_GATES.every((g) => Math.hypot(g.x - x, g.z - z) > BAY.gateClear)
      && lineDist(x, z, [...SPRING_VENTS.from, ...SPRING_VENTS.to]) >= SPRING_VENTS.inset + SPRING_VENTS.d / 2 + 0.4; // (the vents and railing)
    for (let k = Math.floor(v0 / S) - 1; k * S <= v1 + S; k++) for (const side of [-1, 1]) {
      const vc = k * S + side * (BAY.aisle / 2 + D / 2);
      for (let j = Math.floor(u0 / BAY.w); j * BAY.w < u1; j++) {
        const uc = (j + 0.5) * BAY.w, x = s0.x + ux * uc + vx * vc, z = s0.z + uz * uc + vz * vc;
        const nx = vx * side, nz = vz * side, hw = BAY.w / 2 - 0.05, hd = D / 2;
        if (![[0, 0], [hw, hd], [hw, -hd], [-hw, hd], [-hw, -hd]].every(([a, b]) => ok(x + ux * a + nx * b, z + uz * a + nz * b))) continue;
        const seed = hash3(park.id, k * 2 + (side > 0 ? 1 : 0), j);
        out.push({ x, z, ux, uz, nx, nz, d: D, taken: (seed % 1000) / 1000 < park.taken, seed });
      }
    }
  }
  allBays = out;
  return out;
}

/** The bays whose centre lies in this chunk (none with `?malls=0`). */
export function chunkBays(data: { cx: number; cz: number }): Bay[] {
  if (!springAllRound()) return [];
  const x0 = data.cx * CHUNK_SIZE, z0 = data.cz * CHUNK_SIZE;
  return springBays().filter((b) => b.x >= x0 && b.x < x0 + CHUNK_SIZE && b.z >= z0 && b.z < z0 + CHUNK_SIZE);
}

/** The chunks the car-park builder runs in (those with a bay, a gate or a vent). */
export const SPRING_PARK_CHUNKS = ['5_9', '5_10', '6_9'];

/** True when a world point lies in one of the mall car parks (the parked-vehicle rule leaves their aisles alone). */
export function inMallCarPark(x: number, z: number): boolean {
  return springAllRound() && SPRING_PARKS.some((p) => inRing(x, z, p.ring));
}

/** A parked car's box in a bay: centre, unit forward, half length and half width (the car mesh in IndiaStreetMesh). */
export function bayCar(b: Bay): { x: number; z: number; tx: number; tz: number; ha: number; hb: number; h: number } {
  // nose in or reversed in, pushed a little to the back of the bay
  const back = b.d / 2 - 2.25, f = b.seed & 1 ? 1 : -1;
  return { x: b.x + b.nx * back, z: b.z + b.nz * back, tx: b.nx * f, tz: b.nz * f, ha: 2.15, hb: 0.88, h: 1.5 };
}

/**
 * Vents and railing along the premium car park's road edge (its first ring edge): dark louvred boxes every `step` m with
 * white railings between them (the photograph's right half). Place approximate.
 */
export const SPRING_VENTS = { from: [1375.3, 2507.5], to: [1429.9, 2614.2], step: 13.5, inset: 1.3, w: 2.6, d: 1.4, h: 1.9 };
export function springVents(): { x: number; z: number; ux: number; uz: number; nx: number; nz: number }[] {
  const [ax, az] = SPRING_VENTS.from, [bx, bz] = SPRING_VENTS.to, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
  // inward: toward the car park's middle
  const [cx, cz] = [1420, 2560], s = (cx - ax) * -uz + (cz - az) * ux > 0 ? 1 : -1, nx = -uz * s, nz = ux * s;
  const out = [];
  for (let t = 9; t < L - 6; t += SPRING_VENTS.step) out.push({ x: ax + ux * t + nx * SPRING_VENTS.inset, z: az + uz * t + nz * SPRING_VENTS.inset, ux, uz, nx, nz });
  return out;
}

/** The covered walkway from the footway's end (way 1323740758) to the north-west entrance: sail posts, world metres. */
export const SPRING_WALK = [1372.3, 2482.6, 1404.3, 2467.5, 1408.9, 2476.4];

/**
 * Blocking boxes for the collision world: [ring, height above the ground]. The Spring's car parks: parked cars, vents,
 * booths; Vivacity: the porte-cochere's columns and the underground ramp's side walls (palms and kapcai stay walkable).
 */
export function mallObstacles(data: ChunkData): { ring: number[]; h: number }[] {
  if (!mallsEnabled()) return [];
  const out: { ring: number[]; h: number }[] = [];
  const rect = (x: number, z: number, tx: number, tz: number, ha: number, hb: number) => {
    const r: number[] = [];
    for (const [a, b] of [[-ha, -hb], [ha, -hb], [ha, hb], [-ha, hb]]) r.push(x + tx * a - tz * b, z + tz * a + tx * b);
    return r;
  };
  for (const b of chunkBays(data)) if (b.taken) { const c = bayCar(b); out.push({ ring: rect(c.x, c.z, c.tx, c.tz, c.ha - 0.1, c.hb), h: 1.4 }); }
  const x0 = data.cx * CHUNK_SIZE, z0 = data.cz * CHUNK_SIZE, here = (x: number, z: number) => x >= x0 && x < x0 + CHUNK_SIZE && z >= z0 && z < z0 + CHUNK_SIZE;
  if (springAllRound()) {
    for (const v of springVents()) if (here(v.x, v.z)) out.push({ ring: rect(v.x, v.z, v.ux, v.uz, SPRING_VENTS.w / 2, SPRING_VENTS.d / 2), h: SPRING_VENTS.h });
    for (const g of gateFrames(data)) if (g.booth) out.push({ ring: rect(g.bx, g.bz, 1, 0, BOOTH.half, BOOTH.half), h: BOOTH.h });
  }
  for (const c of vivacityColumns(data)) out.push({ ring: rect(c[0], c[1], 1, 0, 0.32, 0.32), h: 6 });
  for (const p of VIVACITY_PORTALS) if (p.ramp && here(p.x, p.z)) for (const a of [-p.half - 0.15, p.half + 0.15]) {
    const [cx, cz] = [p.x + p.tx * a + p.nx * 4, p.z + p.tz * a + p.nz * 4];
    out.push({ ring: rect(cx, cz, p.nx, p.nz, 5, 0.15), h: 1.1 });
  }
  return out;
}

/** A lift gate's booth (metres): half size, height. */
export const BOOTH = { half: 0.86, h: 2.35 };
/**
 * The gates of this chunk with the way they stand across: the nearest carriageway's direction and half width, and the
 * booth's centre on the driver's (right) side (left-hand traffic). World metres.
 */
export function gateFrames(data: ChunkData): { x: number; z: number; dx: number; dz: number; hw: number; booth: boolean; bx: number; bz: number }[] {
  if (!springAllRound()) return [];
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, SERVICE = 6, out = [];
  for (const gt of SPRING_GATES) {
    if (!(gt.x >= ox && gt.x < ox + CHUNK_SIZE && gt.z >= oz && gt.z < oz + CHUNK_SIZE)) continue;
    let best = Infinity, dx = 1, dz = 0, hw = 2;
    for (const r of data.roads) {
      if (r.t > SERVICE) continue; // carriageways only (no footways, streams, rails)
      for (let i = 2; i < r.p.length; i += 2) {
        const ax = ox + r.p[i - 2] / QUANT, az = oz + r.p[i - 1] / QUANT, bx = ox + r.p[i] / QUANT, bz = oz + r.p[i + 1] / QUANT;
        const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
        if (l2 < 1e-4) continue;
        const t = Math.max(0, Math.min(1, ((gt.x - ax) * ex + (gt.z - az) * ez) / l2)), d = Math.hypot(ax + ex * t - gt.x, az + ez * t - gt.z);
        if (d < best) { best = d; const l = Math.sqrt(l2); dx = ex / l; dz = ez / l; hw = r.w / QUANT / 2; }
      }
    }
    const rx = -dz, rz = dx;
    out.push({ x: gt.x, z: gt.z, dx, dz, hw, booth: gt.booth, bx: gt.x + rx * (hw + 2.1), bz: gt.z + rz * (hw + 2.1) });
  }
  return out;
}

/**
 * Vivacity's porte-cochere over the drop-off at the atrium (ring edge 8): half width, depth (it spans the mapped frontage
 * lane, way 437401703), and its columns (world), those standing clear of every carriageway of the chunk. APPROXIMATE.
 */
export const VIVACITY_PORTE = { edge: 8, half: 10, depth: 12.5, rows: [1.2, 11.9] };
export function vivacityColumns(data: ChunkData): [number, number][] {
  if (!mallsEnabled()) return [];
  const e = ringEdge(data, VIVACITY_ID, VIVACITY_PORTE.edge);
  if (!e || e.len < 20) return [];
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, c = e.len / 2, out: [number, number][] = [];
  for (const t of [c - VIVACITY_PORTE.half + 1, c + VIVACITY_PORTE.half - 1]) for (const o of VIVACITY_PORTE.rows) {
    const x = e.ax + e.ex * t + e.nx * o, z = e.az + e.ez * t + e.nz * o;
    const clear = data.roads.every((r) => r.t > 6 || lineDist(x - ox, z - oz, r.p.map((v) => v / QUANT)) > r.w / QUANT / 2 + 0.8);
    if (clear) out.push([x, z]);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Signs

export interface MallSign { text: string; style: number; x: number; z: number; up: number; ex: number; ez: number; nx: number; nz: number; maxW: number; h: number }
/** Board styles (src/world/places/Labels.ts SIGN_STYLES), added for S3a. */
export const MALL_STYLE = { silverRed: 10, red: 11, yellowRed: 12, blue: 13, stone: 14, teal: 15, darkRed: 16, silverDark: 17 } as const;

/**
 * Names on The Spring's west face, as the photograph shows them: three bands, metres along edge 24 from its north end
 * (camera geometry fitted to the photograph, see NOTES; APPROXIMATE), height above the floor. No logos: plain lettering.
 */
export const SPRING_WEST_SIGNS: { text: string; t: number; up: number; style: number; maxW: number; h: number }[] = [
  { text: 'THE Spring', t: 11, up: 16.9, style: 8, maxW: 22, h: 5.4 },
  { text: 'H&M', t: 33, up: 16.9, style: MALL_STYLE.silverRed, maxW: 6, h: 3.0 },
  { text: 'TA KIONG', t: 47.5, up: 16.9, style: MALL_STYLE.silverRed, maxW: 9, h: 2.4 },
  { text: 'MUJI', t: 62, up: 16.9, style: MALL_STYLE.darkRed, maxW: 6, h: 2.2 },
  { text: 'UNIQLO', t: 33, up: 12.3, style: MALL_STYLE.red, maxW: 6, h: 3.4 },
  { text: 'GSC', t: 47.5, up: 12.3, style: MALL_STYLE.silverDark, maxW: 6, h: 2.6 },
  { text: 'PADINI', t: 62, up: 12.3, style: MALL_STYLE.silverDark, maxW: 7, h: 2.2 },
  { text: 'TOYS"R"US', t: 70, up: 7.7, style: 1, maxW: 11, h: 2.4 },
];
/** Edge 24 of the mapped ring: the west face over the premium car park (83.6 m). */
export const SPRING_WEST_EDGE = 24;
/** North-west entrance on edge 21 (6 m from its west end), where the covered walk from the bus stop arrives. */
export const SPRING_NW = { edge: 21, fromEnd: 7, half: 4.5 };
/** Car-park portals on the outline: edge, metres along it (centre), half width, height. */
export const SPRING_PORTALS = [
  { edge: 3, t: 4.05, half: 3.4, h: 3.3 }, // between the two parking-entrance nodes 2771900711 / 2771904117
  { edge: 12, t: 27, half: 3.2, h: 3.3 }, // at node 2771919443 (vertex 13), the lift gate 11187500543 in front
];
export { SPRING_RING };

/** Any edge of a mapped building's ring in world metres: middle, unit direction, outward normal, length, start. */
export function ringEdge(data: ChunkData, id: number, e: number): { x: number; z: number; ex: number; ez: number; nx: number; nz: number; len: number; ax: number; az: number } | null {
  const b = data.buildings.find((q) => q.id === id);
  if (!b) return null;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, r = b.r[0], n = r.length / 2;
  if (e >= n) return null;
  const j = (e + 1) % n;
  const ax = ox + r[e * 2] / QUANT, az = oz + r[e * 2 + 1] / QUANT, bx = ox + r[j * 2] / QUANT, bz = oz + r[j * 2 + 1] / QUANT;
  const len = Math.hypot(bx - ax, bz - az), ex = (bx - ax) / len, ez = (bz - az) / len;
  let a2 = 0;
  for (let i = 0, k = n - 1; i < n; k = i, i++) a2 += r[k * 2] * r[i * 2 + 1] - r[i * 2] * r[k * 2 + 1];
  const s = a2 > 0 ? -1 : 1;
  return { x: (ax + bx) / 2, z: (az + bz) / 2, ex, ez, nx: -ez * s, nz: ex * s, len, ax, az };
}

// ---------------------------------------------------------------------------------------------------------------------
// Vivacity Megamall

/**
 * Which treatment a podium face gets, by where its middle lies (world metres) and which way it faces. The frontage on
 * Jalan Wan Alwi (the north faces, z < 3480) as the photograph shows it from the corner of Lorong Wan Alwi 5, west to east:
 * the wall of cubes (x < 2690), stone with the stacked boards (to 2740), the glazed atrium (to 2790), stone. The west end
 * and the back carry car-park decks (the mapped multi-storey entrance is on the west end). Extents APPROXIMATE.
 */
export type VivacityPart = 'cubes' | 'boards' | 'atrium' | 'stone' | 'west' | 'back';
export function vivacityPart(x: number, z: number, nx: number, nz: number): VivacityPart {
  if (z < 3480 && (nz < -0.3 || Math.abs(nx) > 0.7)) return x < 2690 ? 'cubes' : x < 2740 ? 'boards' : x < 2790 ? 'atrium' : 'stone';
  if (x < 2600 && nx < -0.3) return 'west';
  if (x > 2950 && nx > 0.5) return 'stone';
  return 'back';
}

/** The condominium towers on the podium (world centre, length along the mall, width, storeys above it). APPROXIMATE. */
export const VIVACITY_TOWERS = [
  { x: 2704, z: 3494, l: 36, w: 17, floors: 18 },
  { x: 2768, z: 3497, l: 34, w: 17, floors: 17 },
  { x: 2838, z: 3500, l: 34, w: 17, floors: 16 },
  { x: 2904, z: 3503, l: 30, w: 17, floors: 14 },
];

/**
 * Car-park mouths (world): centre, unit vector across the mouth, unit vector `n` (out of the wall for a mouth in a face;
 * into the ramp, the way a car drives, for a ramp), half width, height. From the mapped nodes and ramps.
 */
export const VIVACITY_PORTALS = [
  { x: 2553.9, z: 3520.6, tx: 0.06, tz: -0.998, nx: -0.998, nz: -0.06, half: 3.6, h: 3.2, ramp: false }, // multi-storey, node 4352141866 (west end)
  { x: 2964.6, z: 3523.0, tx: -0.044, tz: 0.999, nx: 0.999, nz: 0.044, half: 2.6, h: 3.2, ramp: false }, // ramp 1497560639 in (east face)
  { x: 2965.6, z: 3494.0, tx: -0.044, tz: 0.999, nx: 0.999, nz: 0.044, half: 2.6, h: 3.2, ramp: false }, // ramp 1497560639 out
  { x: 2871.0, z: 3462.0, tx: 1, tz: 0, nx: 0, nz: 1, half: 2.8, h: 3, ramp: true }, // underground, node 7787978617, gate 12113946904
];

/** Boards on the frontage, as the photograph shows them: ring edge, metres along it, height, style. APPROXIMATE places. */
export const VIVACITY_SIGNS: { edge: number; text: string; t: number; up: number; style: number; maxW: number; h: number }[] = [
  { edge: 2, text: 'VIVACITY   VIVACITY', t: 21, up: 19.2, style: MALL_STYLE.teal, maxW: 34, h: 2.6 },
  { edge: 4, text: 'VIVACITY', t: 15.5, up: 19.2, style: MALL_STYLE.teal, maxW: 26, h: 2.6 },
  { edge: 6, text: 'PARKSON 百盛', t: 25, up: 20.4, style: MALL_STYLE.stone, maxW: 26, h: 3.8 },
  { edge: 6, text: 'EVERRISE', t: 30, up: 15.8, style: MALL_STYLE.stone, maxW: 12, h: 2.3 },
  { edge: 6, text: 'UNIQLO', t: 34, up: 11.6, style: MALL_STYLE.red, maxW: 6, h: 3.0 },
  { edge: 6, text: 'MR.D.I.Y.', t: 20, up: 11.4, style: MALL_STYLE.yellowRed, maxW: 9, h: 2.4 },
  { edge: 8, text: 'SPORTS DIRECT', t: 21, up: 10.4, style: MALL_STYLE.blue, maxW: 18, h: 2.4 },
];
export function vivacitySigns(data: ChunkData): MallSign[] {
  if (!mallsEnabled()) return [];
  const out: MallSign[] = [];
  for (const s of VIVACITY_SIGNS) {
    const e = ringEdge(data, VIVACITY_ID, s.edge);
    if (!e) continue;
    out.push({ text: s.text, style: s.style, x: e.ax + e.ex * s.t + e.nx * 0.12, z: e.az + e.ez * s.t + e.nz * 0.12, up: s.up, ex: e.ex, ez: e.ez, nx: e.nx, nz: e.nz, maxW: s.maxW, h: s.h });
  }
  return out;
}
