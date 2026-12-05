// Street fix round 2, place 10: the edge of Padang Merdeka (Jalan Barrack, Jalan Tun Abang Haji Openg, Jalan McDougall).
// Pure (no three.js): the tree builder and the unit tests read the same rule.
//
// VERIFIED (docs/research/street-photos/02-old-town-core.md sections 10 and 11; oldtown-khoo-barrack-04, -06,
// oldtown-padang-merdeka-06, -07, -09, -10; Mapillary, CC BY-SA 4.0): the Padang is an open lawn ringed by very large
// rain trees. Each has a bole a metre thick, long dark limbs, and a crown 25 to 30 m across that reaches over the road.
// Before, the game drew what the canopy height map measures there (crowns of up to 21 m) as about 230 separate
// round-headed trees of 4 to 6 m radius: a plantation, not a ring of giants.
// The rule: inside PADANG, the tallest measured crown tops become rain trees, each taking in every measured top within
// reach of it (they are the lobes of its own crown), drawn as wide as what it took in.
// VERIFIED: that crowns stand where the height map (Meta / WRI, 2019 imagery) shows them, and their heights.
// APPROXIMATE: which tops belong to one tree, where its trunk stands (drawn under the highest top), its spread.
import { crownRadius } from '../canopy.ts';
import { streetFixEnabled } from './streetfix.ts';

/** The Padang, the roads round it and their verges, world metres. */
export const PADANG = { x0: -215, x1: 35, z0: 25, z1: 300 } as const;
/**
 * `min`: a top at least this high seeds a rain tree; `reach`: it takes in the tops within this distance; `rMin`,
 * `rMax`: the drawn crown radius; `under`: lower tops this close to a trunk are left out too (they stand under it).
 */
export const PADANG_RAIN = { min: 11, reach: 13, rMin: 9.5, rMax: 15, under: 16 } as const;

let pmOff: boolean | null = null;
/** `?pmfix=0` is a diagnostic (not a flag): it leaves this place out and keeps the rest of the street fix. */
export function pmEnabled(): boolean {
  if (pmOff === null) pmOff = /[?&]pmfix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !pmOff;
}
/** Tests and tools: leave place 10 out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setPadangFixOff(v: boolean | null): void { pmOff = v; }

/**
 * The lawn as OpenStreetMap maps it (the park polygon of chunks -1_0 and -1_1 joined), world metres.
 * VERIFIED outline (OpenStreetMap contributors, ODbL).
 */
export const PADANG_LAWN: readonly (readonly [number, number])[] = [
  [-172.9, 236.5], [-138.5, 130.7], [-87.9, 44.0], [-82.9, 42.6], [-9.8, 74.5], [-4.0, 84.4], [-3.5, 96.1], [-9.2, 106.9],
  [-106.5, 256.0], [-117.5, 272.9], [-133.1, 277.0], [-144.4, 273.4], [-153.0, 268.0], [-161.6, 261.9], [-166.2, 256.0], [-170.0, 251.1],
];
/** How far from the lawn's mapped outline a kerb still counts as the Padang's own (the mapped gap is up to 5.5 m). */
export const PADANG_VERGE_REACH = 7.5;

/** Distance from a point to the lawn's outline (0 inside it). */
export function lawnDistance(wx: number, wz: number): number {
  let inside = false, best = Infinity;
  for (let i = 0, j = PADANG_LAWN.length - 1; i < PADANG_LAWN.length; j = i++) {
    const [ax, az] = PADANG_LAWN[j], [bx, bz] = PADANG_LAWN[i];
    if ((az > wz) !== (bz > wz) && wx < ax + ((wz - az) / (bz - az)) * (bx - ax)) inside = !inside;
    const vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((wx - ax) * vx + (wz - az) * vz) / (vx * vx + vz * vz)));
    best = Math.min(best, Math.hypot(wx - ax - vx * t, wz - az - vz * t));
  }
  return inside ? 0 : best;
}

/**
 * Is this kerb the Padang's own? VERIFIED (oldtown-khoo-barrack-04, -05, -06, oldtown-padang-merdeka-07, -09, -10): on
 * the Padang's side of the roads round it there is no paved footpath along the kerb and no open drain: a kerb painted
 * in black and white blocks, then grass, with the rain trees standing in it two or three metres back.
 */
export const padangVerge = (wx: number, wz: number): boolean => pmEnabled() && inPadang(wx, wz) && lawnDistance(wx, wz) <= PADANG_VERGE_REACH;

/** How wide the grass is behind the Padang's kerb at this point of it: back to the lawn's mapped edge, in half metres. */
export const padangVergeWidth = (wx: number, wz: number): number => Math.min(7, Math.ceil((lawnDistance(wx, wz) + 0.8) * 2) / 2);

/**
 * Is this street lamp one of the Padang's? VERIFIED form (oldtown-padang-merdeka-07, -10): dark green posts with two
 * arms. APPROXIMATE: which of the generated lamps are of that kind (every lamp within 16 m of the lawn), their height.
 */
export const padangLamp = (wx: number, wz: number): boolean => pmEnabled() && inPadang(wx, wz) && lawnDistance(wx, wz) <= 16;

export const inPadang = (wx: number, wz: number): boolean => wx >= PADANG.x0 && wx <= PADANG.x1 && wz >= PADANG.z0 && wz <= PADANG.z1;

/** Does the chunk reach into the Padang's box? */
export const chunkInPadang = (cx: number, cz: number, chunk = 256): boolean =>
  (cx + 1) * chunk > PADANG.x0 && cx * chunk < PADANG.x1 && (cz + 1) * chunk > PADANG.z0 && cz * chunk < PADANG.z1;

export interface PadangTree { x: number; z: number; h: number; r: number }
/**
 * The Padang's rain trees among a chunk's measured crown tops (`all`: chunk-local metres, as stored). Returns the trees
 * (chunk-local) and, for every stored top, whether it was taken into one (`taken[i]`): those are not drawn on their own.
 * The whole stored list is read, so every preset draws the same giants.
 */
export function padangRainTrees(all: readonly { x: number; z: number; h: number }[], cx: number, cz: number, chunk = 256): { trees: PadangTree[]; taken: boolean[] } {
  const taken = all.map(() => false), trees: PadangTree[] = [], ox = cx * chunk, oz = cz * chunk;
  const inside = all.map((t) => inPadang(ox + t.x, oz + t.z));
  const order = all.map((_, i) => i).filter((i) => inside[i] && all[i].h >= PADANG_RAIN.min).sort((a, b) => all[b].h - all[a].h || a - b);
  for (const i of order) {
    if (taken[i]) continue;
    const seed = all[i];
    let far = 0;
    for (let j = 0; j < all.length; j++) {
      if (taken[j] || !inside[j]) continue;
      const d = Math.hypot(all[j].x - seed.x, all[j].z - seed.z);
      // its own lobes (any height within reach), and whatever lower tree stands under its spread
      if (d <= PADANG_RAIN.reach || (d <= PADANG_RAIN.under && all[j].h < PADANG_RAIN.min)) {
        taken[j] = true;
        if (d <= PADANG_RAIN.reach) far = Math.max(far, d + crownRadius(all[j].h) * 0.8);
      }
    }
    trees.push({ x: seed.x, z: seed.z, h: seed.h, r: Math.max(PADANG_RAIN.rMin, Math.min(PADANG_RAIN.rMax, far)) });
  }
  return { trees, taken };
}
