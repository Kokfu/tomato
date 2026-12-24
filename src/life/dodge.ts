// N3-M4 (flag `dodge`): walkers and the player's vehicle. People step aside for a vehicle coming at them, run from one
// that is speeding, look round at a horn (and clear its way), and are never inside the vehicle's body. Nobody is hurt.
//
// Pure TypeScript (no three.js, no DOM). A walker keeps its route (walkers.ts); a dodge is an offset from the point of
// the route where it was when it noticed: out to a clear place, a look at the vehicle, and back again.

/** The player's vehicle: centre, unit facing, velocity (m/s) and half sizes (m). */
export interface Threat { x: number; z: number; hx: number; hz: number; vx: number; vz: number; halfLen: number; halfWid: number }

/** A walker's dodge: the offset from its route now, the offset it makes for, and how. */
export interface Dodge {
  ox: number; oz: number;
  tx: number; tz: number;
  run: boolean;
  /** Seconds still to stand and look once there (counted from the last time it was in danger). */
  hold: number;
  /** Seconds until another place is looked for. */
  retry: number;
  /** What it looks at while it stands. */
  lx: number; lz: number;
  /** On the way back to the route. */
  back: boolean;
  /** The way a standing figure faced before. */
  face: number;
  /** N3-M1: seconds the vehicle has stood on the way back. */
  kept?: number;
}

export const DODGE = {
  /** Below this the vehicle is parking or waiting: nobody moves (m/s). */
  creep: 0.8,
  /** From here on people run instead of stepping aside (m/s; 30 km/h). */
  speeding: 8.4,
  /** How far ahead in time they notice it, and at least how far ahead of its nose (s, m). */
  notice: 1.7, noticeFast: 2.8, least: 2.5,
  /** Room beside the body that feels too close, and the room they make (m). */
  near: 0.5, nearFast: 0.85, room: 1.0, roomFast: 2.4,
  /** Pace aside and running, and how quickly they get to it (m/s, m/s²). */
  step: 1.9, run: 4.4, accel: 9,
  /** Standing and looking afterwards (s). */
  hold: 0.9, holdFast: 2.2,
  /** Another place is looked for this often while the danger lasts (s): each look tests a few points for walls. */
  retry: 0.35,
  /** The horn: how far ahead it is heard, and how long people look round (m, s). */
  horn: 14, look: 1.4,
  /** Nobody is nearer to the body than this (m): the radius of a person. */
  body: 0.3,
};

/** Where a point is as seen along a direction (ux, uz): metres ahead, and to its left. */
export function along(x: number, z: number, fromX: number, fromZ: number, ux: number, uz: number): { ahead: number; left: number } {
  const dx = x - fromX, dz = z - fromZ;
  return { ahead: dx * ux + dz * uz, left: dx * uz - dz * ux };
}

/** How wide the vehicle sweeps when it moves along (ux, uz), half (it may be sliding or reversing in a bend). */
const sweep = (t: Threat, ux: number, uz: number): { half: number; nose: number } => {
  const c = Math.abs(t.hx * ux + t.hz * uz), s = Math.abs(t.hx * uz - t.hz * ux);
  return { half: t.halfWid * c + t.halfLen * s, nose: t.halfLen * c + t.halfWid * s };
};

/** Is someone at (x, z) in the vehicle's way? Null when not; else which way it goes, whether to run, and where they are. */
export function inTheWay(x: number, z: number, t: Threat): { run: boolean; ux: number; uz: number; left: number; half: number } | null {
  const v = Math.hypot(t.vx, t.vz);
  if (v < DODGE.creep) return null;
  const ux = t.vx / v, uz = t.vz / v, run = v >= DODGE.speeding, { ahead, left } = along(x, z, t.x, t.z, ux, uz), { half, nose } = sweep(t, ux, uz);
  if (ahead < -nose || ahead > nose + Math.max(DODGE.least, v * (run ? DODGE.noticeFast : DODGE.notice))) return null;
  return Math.abs(left) < half + (run ? DODGE.nearFast : DODGE.near) ? { run, ux, uz, left, half } : null;
}

/**
 * Places to go to from (x, z), best first, as offsets from there: out of the way on the near side, less far, on the
 * other side, and (in a lane with walls on both sides) along the way ahead of the vehicle.
 */
export function waysOut(left: number, half: number, run: boolean, ux: number, uz: number): [number, number][] {
  const side = left < 0 ? -1 : 1, room = half + (run ? DODGE.roomFast : DODGE.room), tight = half + DODGE.body + 0.15;
  const out: [number, number][] = [];
  const to = (l: number, a = 0) => out.push([uz * (l - left) + ux * a, -ux * (l - left) + uz * a]);
  to(side * room); to(side * Math.max(tight, Math.abs(left))); to(-side * room); to(-side * tight); to(left, run ? 9 : 4);
  return out;
}

/** The shortest way out of the vehicle's body for someone at (x, z), as an offset to its sides first (null: not in it). */
export function outOfBody(x: number, z: number, t: Threat): [number, number][] | null {
  const { ahead, left } = along(x, z, t.x, t.z, t.hx, t.hz), a = t.halfLen + DODGE.body, b = t.halfWid + DODGE.body;
  if (Math.abs(ahead) >= a || Math.abs(left) >= b) return null;
  const s = left < 0 ? -1 : 1, e = ahead < 0 ? -1 : 1, by = (l: number, f: number): [number, number] => [t.hz * l + t.hx * f, -t.hx * l + t.hz * f];
  return [by(s * b - left, 0), by(0, e * a - ahead), by(-s * b - left, 0)];
}
