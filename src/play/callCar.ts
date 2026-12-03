// Street cars, step 3: "call your car". One of the player's own vehicles is brought to a safe kerb near them. Pure
// (no three.js, no DOM): the places to try come from the parking rule (parked.ts: beside service roads, and a kapcai at
// a residential kerb) and from the kerbs of the nearest mapped carriageway; the game tests each with its own collision
// check (Play.clear: walls, water, other carriageways, steep or roofed ground), nearest first. A vehicle is only ever
// moved to a place that passed, so it can never be lost: with none, it stays where it was.
import { SIZE } from '../life/traffic.ts';
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';
import { DRIVE_TO_KIND, PARK, spotPose } from './parked.ts';
import type { Pose, Spot } from './parked.ts';

/** Metres: the nearest and furthest a called vehicle stands from the player; at most this many places are tested. */
export const CALL = { min: 4, max: 70, tries: 40, kerbStep: 5, kerbReach: 30 };

/** Where a vehicle of `kind` may stand at the rule's places: beside a service road any kind, at a residential kerb a kapcai. */
export function ruleSpots(spots: readonly Spot[], kind: DriveKind): Pose[] {
  return spots.filter((s) => s.service || kind === 'kapcai').map((s) => spotPose(s, kind));
}

/**
 * Poses at both kerbs of a carriageway, along it from the point found nearest the player (`hit`: that point on its
 * centre line, its unit direction and its width), every `kerbStep` metres up to `kerbReach` either way, each just
 * clear of the edge (the rule's kerb gap) and facing along the road on its own side (Malaysia keeps left).
 */
export function kerbPoses(hit: { x: number; z: number; dx: number; dz: number; width: number }, kind: DriveKind): Pose[] {
  const out: Pose[] = [], hw = SIZE[DRIVE_TO_KIND[kind]].hw, off = hit.width / 2 + hw + PARK.kerbGap;
  for (let s = -CALL.kerbReach; s <= CALL.kerbReach; s += CALL.kerbStep) {
    for (const side of [1, -1]) {
      // left of the direction (dx, dz) is (dz, -dx): there the vehicle faces along it, on the other side against it
      const nx = hit.dz * side, nz = -hit.dx * side;
      out.push({ x: hit.x + hit.dx * s + nx * off, z: hit.z + hit.dz * s + nz * off, heading: Math.atan2(hit.dx * side, hit.dz * side) });
    }
  }
  return out;
}

/**
 * The place to bring a vehicle to: of `poses`, the nearest to the player (px, pz) that is between CALL.min and
 * CALL.max metres away and passes `ok` (the game's tests: clear ground, no other vehicle there). At most CALL.tries
 * are tested, nearest first. Null when none passes.
 */
export function chooseSpot(poses: readonly Pose[], px: number, pz: number, ok: (p: Pose) => boolean): Pose | null {
  const near = poses
    .map((p) => ({ p, d: Math.hypot(p.x - px, p.z - pz) }))
    .filter((q) => q.d >= CALL.min && q.d <= CALL.max)
    .sort((a, b) => a.d - b.d);
  for (let i = 0; i < near.length && i < CALL.tries; i++) if (ok(near[i].p)) return near[i].p;
  return null;
}
