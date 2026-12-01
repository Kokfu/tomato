// R2: the hand-built places that keep their own planting. Pure (used by build-canopy.ts and the tests).
//
// The first R2 build read the canopy everywhere it was observed, so places whose views were composed with the earlier
// planting got worse in the blind review: the measured 12-16 m trees beside Jalan Gambier hid the DUN and the Darul
// Hana bridge, and the avenues at The Spring, Saradise and Plaza Merdeka vanished (little or nothing stood there in
// the 2019 imagery). In these places no canopy is read and the earlier planting stays: their cells are marked in `cm`
// like unobserved ones. The extents are chosen by hand, not mapped.
import { pointInRing } from '../../src/world/CollisionWorld.ts';
import { SPRING_PARKS, SPRING_WALK } from '../../src/world/district/malls.ts';
import { SARADISE_PLOTS } from '../../src/world/district/saradise.ts';

export const KEEP_RULES = {
  /** The lawn between Jalan Gambier and the river, west of the paved walk: [x0, z0, x1, z1] in world metres. */
  gambierLawn: [-272, -272, 48, -196] as const,
  /** Metres round the Waterfront's paved walk, The Spring's car parks and walk, Saradise's plots, Plaza Merdeka's door. */
  walk: 40, spring: 90, saradise: 80, plaza: 48,
};

export interface KeepZone {
  name: string;
  /** Rings or open lines, flat [x, z, ...] in world metres. */
  lines: ArrayLike<number>[];
  closed: boolean;
  /** Metres kept round the lines; the inside of a closed ring is kept too. */
  r: number;
}

/** The zones, given the paved walk's runs and Plaza Merdeka's entrance (both come from the chunk data). */
export function keepZones(walks: number[][], plaza: number[][]): KeepZone[] {
  const [x0, z0, x1, z1] = KEEP_RULES.gambierLawn;
  return [
    { name: 'waterfront', lines: [[x0, z0, x1, z0, x1, z1, x0, z1]], closed: true, r: 0 },
    { name: 'waterfront', lines: walks, closed: false, r: KEEP_RULES.walk },
    { name: 'plaza-merdeka', lines: plaza.map((p) => [p[0], p[1], p[0], p[1]]), closed: false, r: KEEP_RULES.plaza },
    { name: 'the-spring', lines: [...SPRING_PARKS.map((p) => p.ring), SPRING_WALK], closed: true, r: KEEP_RULES.spring },
    { name: 'saradise', lines: SARADISE_PLOTS, closed: true, r: KEEP_RULES.saradise },
  ];
}

const distance = (p: ArrayLike<number>, x: number, z: number, closed: boolean): number => {
  let best = Infinity;
  const m = p.length / 2;
  for (let k = 0; k < (closed ? m : m - 1); k++) {
    const ax = p[k * 2], az = p[k * 2 + 1], j = (k + 1) % m, dx = p[j * 2] - ax, dz = p[j * 2 + 1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};

/** The name of the hand-built place that keeps its planting at a point, or null. */
export function keptPlace(zones: readonly KeepZone[], x: number, z: number): string | null {
  for (const zone of zones) {
    for (const line of zone.lines) {
      if ((zone.closed && pointInRing(x, z, line as number[])) || (zone.r > 0 && distance(line, x, z, zone.closed) <= zone.r)) return zone.name;
    }
  }
  return null;
}
