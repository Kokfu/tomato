// MAP-REALISM-03 phase 2 (docs/realism/map3/REFERENCE.md): street frontage for generic shophouse blocks and terrace
// rows, inside bounded experiment areas, with `?realmap` on.
//
// A mapped footprint in Padungan is often a whole row of connected shophouses (or two rows back to back); a terrace
// footprint is a row of houses. The typed generator drew each as one box with one paint. Here, on the walls that face
// a drivable street, the row is cut into lots (Kuching shophouse lots are about 4.5-6 m wide; terrace units about
// 6-7 m): each lot gets its own paint, window style and parapet height, party-wall pilasters mark the lots, and one
// continuous canopy at the ground-storey head (the covered walk's constant height) hangs over the walk outside the
// footprint, above head height, as far as the measured room to the carriageway allows.
//
// VISUAL ONLY: the footprint, the collider (CollisionWorld uses the footprint, as before), the drive and walk graphs
// and the road geometry are not touched. Nothing is recessed into the footprint (a five-foot way there would be a walk
// the collider does not let anyone enter). Every choice is deterministic from the building id, edge and lot.
// What is measured: the outline, which walls face a street, the distance to the carriageway. What is inferred: lot
// widths, paint, window style, parapet heights, canopy depth beyond the measured clearance.
import type { ChunkData } from '../types.ts';
import { ROAD_STYLE, ROAD_TYPES } from '../types.ts';
import { QUANT } from '../config.ts';
import { roadWidthCm } from '../roadsFlag.ts';
import { edgeOutward, projectOnSegment, ringArea2 } from './frontage.ts';
import { realMapEnabled } from '../landcover.ts';

/** Experiment areas (world metres). Phase 2: one Padungan shophouse group and the terrace block beside it. */
export const FRONTAGE_AREAS = [
  { id: 'padungan-p2', x0: 1150, z0: 600, x1: 1340, z1: 840 },
] as const;

export const FRONTAGE = {
  /** Target lot width (m) of a shophouse row and of a terrace row. */
  shopLot: 5.2, terraceUnit: 6.6,
  /** A wall faces a street when a drivable carriageway's edge lies within this distance (m) in front of it. */
  reach: 14,
  /** Street fix 5 (`shoprows`): a shop row also faces a street across its own parking forecourt, up to this far (m). */
  farReach: 26,
  /** Walls closer than this to any carriageway edge stay plain (nothing may stand proud over a lane). */
  minRoom: 0.3,
  /** Canopy: least clear height above the walk (m) and depth limits; it stops this far short of the carriageway. */
  minClear: 2.7, maxDepth: 2.2, minDepth: 0.9, kerbGap: 0.6,
  /** Pilaster (party wall) width and how far it stands proud of the wall (m). */
  pilaster: 0.34, proud: 0.12,
  /** Fire walls of a terrace stand this far above the roof (m). */
  fireWall: 0.32,
};

export function inFrontageExperiment(x: number, z: number): boolean {
  if (!realMapEnabled()) return false;
  return FRONTAGE_AREAS.some((a) => x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1);
}

/** Drivable carriageway centre lines near a chunk, world metres, with half widths: the chunk's own roads and its
 * neighbours' (EdgeContext, whole metres, no widths: the class default is used). */
interface Lane { p: number[]; half: number; street: boolean; bridge: boolean; service?: boolean; x0: number; z0: number; x1: number; z1: number }
const laneCache = new WeakMap<ChunkData, Lane[]>();
function carriageways(data: ChunkData, ox: number, oz: number): Lane[] {
  const hit = laneCache.get(data);
  if (hit) return hit;
  const out: Lane[] = [];
  for (const r of data.roads) {
    const type = ROAD_TYPES[r.t], st = ROAD_STYLE[type];
    if (st.group < 1 || r.f & 2) continue; // not a footway; no tunnels (a bridge is kept for the far rule only: `bridge`)
    out.push({ p: r.p.map((v, i) => (i % 2 ? oz : ox) + v / QUANT), half: roadWidthCm(r) / QUANT / 2, street: true, bridge: (r.f & 1) !== 0, service: type === 'service' } as Lane); // OSM often maps estate and shophouse-block streets as `service`
  }
  // neighbouring chunks (EdgeContext, whole metres, no widths: a class default)
  for (const l of data.ctx?.m ?? []) out.push({ p: l.map((v, i) => (i % 2 ? oz : ox) + v), half: 3.5, street: true } as Lane);
  for (const l of data.ctx?.d ?? []) out.push({ p: l.map((v, i) => (i % 2 ? oz : ox) + v), half: 2.5, street: true } as Lane);
  // one entry per segment, with its bounding box grown by the half width, so a wall only looks at the few near it
  const segs: Lane[] = [];
  for (const r of out) for (let k = 0; k + 3 < r.p.length; k += 2) {
    const p = r.p.slice(k, k + 4);
    segs.push({ p, half: r.half, street: r.street, bridge: !!r.bridge, service: !!r.service, x0: Math.min(p[0], p[2]) - r.half, x1: Math.max(p[0], p[2]) + r.half, z0: Math.min(p[1], p[3]) - r.half, z1: Math.max(p[1], p[3]) + r.half });
  }
  laneCache.set(data, segs);
  return segs;
}

/**
 * Street-facing edges of a footprint ring (chunk-local metres): edge index (from vertex i to i + 1) -> room (m)
 * between the wall and the nearest carriageway edge in front of it. Edges under 4 m, and edges whose street is not
 * roughly parallel, are left out.
 */
/**
 * (street fix round 3, `aprons`) `aisle`, when given, receives the walls whose first carriageway in front (on every
 * probe) is a `service` way running along the wall within APRON_AISLE m: the aisle of the car park in front of a row
 * (west-satok-east-02, south-penrissen-01), which the map draws as a service road against the five-foot way. The value
 * is the aisle's width (m), the narrowest the probes met (round 4: the bays stop inside it).
 */
export const APRON_AISLE = 6;
export function streetFrontage(ring: number[], data: ChunkData, ox: number, oz: number, reach: number = FRONTAGE.reach, aisle?: Map<number, number>): Map<number, number> {
  const roads = carriageways(data, ox, oz), far = reach > FRONTAGE.reach, n = ring.length / 2, a2 = ringArea2(ring), out = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = ring[i * 2], az = ring[i * 2 + 1], bx = ring[j * 2], bz = ring[j * 2 + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 4) continue;
    const [nx, nz] = edgeOutward(ring, i, a2), dx = (bx - ax) / len, dz = (bz - az) / len;
    // the segments whose box meets the strip the probes march through
    const R = reach, wx = [ox + ax, ox + bx, ox + ax + nx * R, ox + bx + nx * R], wz = [oz + az, oz + bz, oz + az + nz * R, oz + bz + nz * R];
    const sx0 = Math.min(...wx), sx1 = Math.max(...wx), sz0 = Math.min(...wz), sz1 = Math.max(...wz);
    // (street fix 5: with the far reach a bridge approach counts as a street too; the phase-2 rule skips bridges)
    const near = roads.filter((r) => (far || !r.bridge) && r.x1 >= sx0 && r.x0 <= sx1 && r.z1 >= sz0 && r.z0 <= sz1);
    if (!near.length) continue;
    let street = Infinity, room = Infinity, aisles = 0, across = Infinity;
    // three probes along the wall, each marching straight out (0.25 m steps) until it enters a carriageway: the first
    // carriageway of any kind limits the canopy (room); the frontage needs a street running along the wall
    for (const f of [0.25, 0.5, 0.75]) {
      const px = ox + ax + (bx - ax) * f, pz = oz + az + (bz - az) * f;
      march: for (let t = 0; t <= reach; t += 0.25) {
        const qx = px + nx * t, qz = pz + nz * t;
        for (const r of near) {
          if (qx < r.x0 || qx > r.x1 || qz < r.z0 || qz > r.z1) continue;
          const [, d] = projectOnSegment(qx, qz, r.p[0], r.p[1], r.p[2], r.p[3]);
          if (d > r.half) continue;
          room = Math.min(room, t);
          const sx = r.p[2] - r.p[0], sz = r.p[3] - r.p[1], sl = Math.hypot(sx, sz);
          if (r.street && sl > 0.5 && Math.abs((sx * dx + sz * dz) / sl) >= 0.8) { street = Math.min(street, t); if (r.service && t <= APRON_AISLE) { aisles++; across = Math.min(across, r.half * 2); } }
          break march;
        }
      }
    }
    // (far rule: a wall the map puts on a carriageway is still painted lot by lot; with no room it gets no canopy)
    if (street <= reach && (far || room >= FRONTAGE.minRoom)) { out.set(i, room); if (aisle && aisles === 3) aisle.set(i, across); }
  }
  return out;
}

/** Lots along a wall of length `len`: their count and width. */
export function lotsAlong(len: number, target: number): { count: number; width: number } {
  const count = Math.max(1, Math.round(len / target));
  return { count, width: len / count };
}

/** Canopy depth over a walk with `room` metres to the carriageway edge (0: no canopy). */
export function canopyDepth(room: number): number {
  const d = Math.min(FRONTAGE.maxDepth, room - FRONTAGE.kerbGap);
  return d >= FRONTAGE.minDepth ? d : 0;
}
