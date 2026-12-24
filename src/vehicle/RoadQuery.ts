// Drivable-road lookup on the streamed chunk data. Pure functions (no three.js, no DOM): the same code
// runs in the game and in the Node unit tests that validate the playable road area.
//
// Nothing here invents geometry: a "road" is a mapped OpenStreetMap carriageway exactly as stored in
// the chunk files (polyline, class, width, one-way flag, bridge elevations).
import { CHUNK_SIZE, QUANT } from '../world/config.ts';
import { roadWidthCm, ROAD_DEEP_TUNNEL, roadsEnabled } from '../world/roadsFlag.ts';
import type { ChunkData, RoadData } from '../world/types.ts';
import { ROAD_TYPES } from '../world/types.ts';

/** Road classes a car may use: motorway ... service. Pedestrian streets, footways, paths and piers are not. */
export const DRIVABLE_CLASSES: ReadonlySet<string> = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'service']);

/** Clearance wanted on each side of the car body before a carriageway counts as wide enough (metres). */
export const SIDE_CLEARANCE = 0.4;

export function isDrivable(r: RoadData, carWidth: number): boolean {
  if (roadsEnabled() && (r.f & ROAD_DEEP_TUNNEL) !== 0) return false;
  return DRIVABLE_CLASSES.has(ROAD_TYPES[r.t]) && roadWidthCm(r) / QUANT >= carWidth + 2 * SIDE_CLEARANCE;
}

export interface RoadHit {
  /** OSM way id. */
  id: number;
  name: string | null;
  /** Road class (ROAD_TYPES). */
  type: string;
  /** Carriageway width, metres. */
  width: number;
  /** Distance from the query point to the centre line, metres. */
  dist: number;
  /** Nearest point on the centre line, world metres. */
  x: number; z: number;
  /** Unit direction of the segment, in the way's vertex order (the direction of travel on a one-way). */
  dx: number; dz: number;
  oneWay: boolean;
  bridge: boolean;
}

export type ChunkLookup = (cx: number, cz: number) => ChunkData | undefined;

/**
 * Nearest drivable carriageway to (x, z) within `maxDist` metres of its centre line, searched in the
 * chunks that can contain it. Returns null when there is none (or its data is not loaded).
 */
export function nearestDrivable(dataAt: ChunkLookup, x: number, z: number, carWidth: number, maxDist = 30): RoadHit | null {
  const c0x = Math.floor((x - maxDist) / CHUNK_SIZE), c1x = Math.floor((x + maxDist) / CHUNK_SIZE);
  const c0z = Math.floor((z - maxDist) / CHUNK_SIZE), c1z = Math.floor((z + maxDist) / CHUNK_SIZE);
  let best = maxDist, hit: RoadHit | null = null;
  for (let cz = c0z; cz <= c1z; cz++)
    for (let cx = c0x; cx <= c1x; cx++) {
      const d = dataAt(cx, cz);
      if (!d) continue;
      const lx = (x - cx * CHUNK_SIZE) * QUANT, lz = (z - cz * CHUNK_SIZE) * QUANT, lim = best * QUANT;
      for (const r of d.roads) {
        if (!isDrivable(r, carWidth)) continue;
        const p = r.p;
        for (let i = 2; i < p.length; i += 2) {
          const ax = p[i - 2], az = p[i - 1], vx = p[i] - ax, vz = p[i + 1] - az;
          // Cheap reject on the segment's bounding box before the projection.
          if (lx < Math.min(ax, p[i]) - lim || lx > Math.max(ax, p[i]) + lim || lz < Math.min(az, p[i + 1]) - lim || lz > Math.max(az, p[i + 1]) + lim) continue;
          const l2 = vx * vx + vz * vz;
          if (l2 < 1) continue;
          let t = ((lx - ax) * vx + (lz - az) * vz) / l2;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const qx = ax + vx * t, qz = az + vz * t;
          const dist = Math.hypot(qx - lx, qz - lz) / QUANT;
          if (dist >= best) continue;
          best = dist;
          const l = Math.sqrt(l2);
          hit = {
            id: r.id, name: r.n !== undefined ? d.names[r.n] : null, type: ROAD_TYPES[r.t], width: roadWidthCm(r) / QUANT, dist,
            x: cx * CHUNK_SIZE + qx / QUANT, z: cz * CHUNK_SIZE + qz / QUANT, dx: vx / l, dz: vz / l,
            oneWay: (r.f & 8) !== 0, bridge: (r.f & 1) !== 0,
          };
        }
      }
    }
  return hit;
}

/** N3-M4: one straight piece of a carriageway: world metres, half width, and whether it begins or ends its way here. */
export interface RoadPiece {
  ax: number; az: number; bx: number; bz: number;
  half: number;
  type: string;
  bridge: boolean;
  first: boolean; last: boolean;
  road: RoadData; data: ChunkData;
}

/** N3-M4: the pieces of every drivable carriageway whose surface comes within `r` metres of (x, z). */
export function roadPieces(dataAt: ChunkLookup, x: number, z: number, r: number): RoadPiece[] {
  const out: RoadPiece[] = [];
  // (a road is kept by the chunk it is in, up to its border: a wide one may reach across from the next)
  const pad = r + 12;
  for (let cz = Math.floor((z - pad) / CHUNK_SIZE); cz <= Math.floor((z + pad) / CHUNK_SIZE); cz++)
    for (let cx = Math.floor((x - pad) / CHUNK_SIZE); cx <= Math.floor((x + pad) / CHUNK_SIZE); cx++) {
      const d = dataAt(cx, cz);
      if (!d) continue;
      const ox = cx * CHUNK_SIZE, oz = cz * CHUNK_SIZE;
      for (const road of d.roads) {
        if (!isDrivable(road, 0)) continue;
        const p = road.p, half = roadWidthCm(road) / QUANT / 2, lim = half + r;
        // (a loop drawn as one way, a roundabout, has no ends)
        const loop = p[0] === p[p.length - 2] && p[1] === p[p.length - 1];
        for (let i = 2; i < p.length; i += 2) {
          const ax = ox + p[i - 2] / QUANT, az = oz + p[i - 1] / QUANT, bx = ox + p[i] / QUANT, bz = oz + p[i + 1] / QUANT;
          if (x < Math.min(ax, bx) - lim || x > Math.max(ax, bx) + lim || z < Math.min(az, bz) - lim || z > Math.max(az, bz) + lim) continue;
          if (Math.abs(bx - ax) + Math.abs(bz - az) < 0.01) continue;
          out.push({ ax, az, bx, bz, half, type: ROAD_TYPES[road.t], bridge: (road.f & 3) !== 0, first: i === 2 && !loop, last: i === p.length - 2 && !loop, road, data: d });
        }
      }
    }
  return out;
}

/** Extra distance beyond the mapped half width that still counts as "on the road" (widths are mostly inferred). */
export const ROAD_EDGE_TOLERANCE = 1.0;

export function onRoad(hit: RoadHit | null): boolean {
  return !!hit && hit.dist <= hit.width / 2 + ROAD_EDGE_TOLERANCE;
}
