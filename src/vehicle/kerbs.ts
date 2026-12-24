// N3-M4 (flag `kerbbump`): the kerb and the drain beside a road, felt through the wheels of the driven vehicle.
//
// Pure TypeScript (no three.js, no DOM). No collision boxes: how high the street edge stands under a wheel comes from
// the wheel's distance to the nearest carriageway's edge (RoadQuery.ts `roadPieces`), with the profile that
// StreetEdges.ts draws beside a road of that class: kerb, footpath, drain, lip. Like that drawing it is inferred from
// the class and width: OpenStreetMap maps no kerb or drain. The vehicle only rides over it (VehiclePhysics.ts `ride`):
// it is never an obstacle, never a collision, and changes no speed, so it cannot hurt a vehicle or a load.
import { ROAD_LINK } from '../world/roadsFlag.ts';
import { inDistrict } from '../world/district/mainBazaar.ts';
import { kampungLane } from '../world/roadside.ts';
import { v5Exclusion } from '../v5/geo.ts';
import { roadPieces } from './RoadQuery.ts';
import type { ChunkLookup, RoadPiece } from './RoadQuery.ts';

/**
 * Height of the street edge over the ground at distances beyond the carriageway's edge: [distance, height, ...], metres,
 * straight lines between (the slopes are a tyre rolling up and down a step). Offsets as StreetEdges.ts lays them out
 * (LAYOUT_BIG, LAYOUT_TERTIARY, LAYOUT_SMALL, LAYOUT_KERB).
 */
export const PROFILE = {
  big: [-0.1, 0, 0.06, 0.13, 1.7, 0.118, 1.85, 0, 2.32, 0, 2.45, 0.118, 2.55, 0.118, 2.75, 0],
  tertiary: [-0.1, 0, 0.06, 0.13, 1.55, 0.118, 1.7, 0, 2.17, 0, 2.3, 0.118, 2.4, 0.118, 2.6, 0],
  small: [-0.1, 0, 0.06, 0.07, 0.14, 0.07, 0.28, 0, 0.62, 0, 0.75, 0.058, 0.86, 0.058, 1.0, 0],
  kerb: [-0.1, 0, 0.06, 0.07, 0.16, 0.07, 0.32, 0],
} as const;
type Edge = keyof typeof PROFILE;
/** The furthest any profile reaches from a carriageway's edge, metres. */
export const KERB_REACH = 2.75;

export function profileAt(edge: Edge, d: number): number {
  const p = PROFILE[edge];
  if (d <= p[0] || d >= p[p.length - 2]) return 0;
  let i = 2;
  while (p[i] < d) i += 2;
  return p[i - 1] + ((p[i + 1] - p[i - 1]) * (d - p[i - 2])) / (p[i] - p[i - 2]);
}

const BY_TYPE: Record<string, Edge> = { trunk: 'big', primary: 'big', secondary: 'big', tertiary: 'tertiary', residential: 'small', service: 'kerb' };

/** Pieces are gathered for a circle this wide round the vehicle, and again once it has moved `MOVE` metres. */
const GATHER = 9, MOVE = 4;

export class KerbField {
  private dataAt: ChunkLookup;
  private low: () => boolean;
  private pieces: RoadPiece[] = [];
  private x = Infinity; private z = Infinity;
  /** Times the pieces were gathered (tests). */
  gathered = 0;

  /** `low`: the Low preset draws no kerb beside service roads and slip roads. */
  constructor(dataAt: ChunkLookup, low: () => boolean = () => false) { this.dataAt = dataAt; this.low = low; }

  /** Look at the roads again at the next question (once a second: a chunk may have streamed in). */
  stale(): void { this.x = Infinity; }

  /** Height of the kerb, footpath or drain lip over the ground at a point, metres (0 on a carriageway and away from roads). */
  height(x: number, z: number): number {
    if (Math.abs(x - this.x) > MOVE || Math.abs(z - this.z) > MOVE) {
      this.x = x; this.z = z; this.gathered++;
      this.pieces = roadPieces(this.dataAt, x, z, GATHER);
    }
    let best = KERB_REACH, by: RoadPiece | null = null;
    for (const p of this.pieces) {
      const vx = p.bx - p.ax, vz = p.bz - p.az, t = ((x - p.ax) * vx + (z - p.az) * vz) / (vx * vx + vz * vz);
      const c = t < 0 ? 0 : t > 1 ? 1 : t, d = Math.hypot(p.ax + vx * c - x, p.az + vz * c - z) - p.half;
      // (on any carriageway: no edge here, whatever other road is near: a side street's mouth, a junction)
      if (d <= -0.1) return 0;
      // (past the end of a way there is no kerb across it)
      if ((t < 0 && p.first) || (t > 1 && p.last)) continue;
      if (d < best) { best = d; by = p; }
    }
    if (!by || by.bridge) return 0;
    // (a slip road has a kerb stone only, as a service road)
    const edge = by.road.f & ROAD_LINK ? 'kerb' : BY_TYPE[by.type];
    if (edge === 'kerb' && this.low()) return 0;
    if (kampungLane(by.data, by.road) || (v5Exclusion.active && v5Exclusion.inCorridor(x, z))) return 0;
    return !edge ? 0 : profileAt((edge === 'big' || edge === 'tertiary') && inDistrict(x, z) ? 'small' : edge, best);
  }
}
