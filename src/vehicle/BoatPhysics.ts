// E9 (PLAN_ECONOMY.md): the tambang on the river, a kinematic boat with no physics engine, in the style of
// VehiclePhysics.ts: an outboard pushes it along its axis, the water holds it back, the tiller turns it (better with way
// on), and it drifts sideways a little in a turn. The mapped water is its whole world: every part of the hull must stay
// over the water, clear of walls (buildings on stilts, bridge piers, moored boats) and under no low deck (piers and
// boardwalks on their piles, the riverside steps, low footbridges), so the banks are walls it slides along. Pure TypeScript (no
// three.js, no DOM): unit-tested under Node with a stub river.
//
// Conventions as VehiclePhysics: heading 0 looks toward +Z and increases toward +X; forward = (sin h, cos h), the left
// side is (cos h, -sin h).
import { WATER_LEVEL } from '../world/config.ts';
import type { Controls } from './VehiclePhysics.ts';

/** Size and handling of a boat (metres, m/s, m/s^2, rad/s). */
export interface BoatSpec {
  halfLen: number; halfWid: number;
  /** Height of the canopy's ridge above the water. */
  height: number;
  /**
   * Least clearance under a deck the boat passes beneath (metres above the water): piers and boardwalks (about 2 m)
   * stand on piles and block it; Darul Hana Bridge's span (14 m) does not.
   */
  headroom: number;
  maxSpeed: number; maxReverse: number;
  /** Outboard push ahead and astern, and astern against way on (the "brake"). */
  thrust: number; astern: number; stop: number;
  /** Water resistance: linear (1/s) and quadratic (1/m) parts, and the extra with the throttle closed. */
  drag: number; dragQ: number; idle: number;
  /** Yaw rate at full tiller with way on, the share of it at a standstill, how fast the yaw follows the tiller (1/s). */
  turn: number; turnSlow: number; turnRate: number;
  /** How fast sideways drift is damped (1/s). */
  slip: number;
  maxSubstep: number;
}

/**
 * The tambang: a narrow timber boat about 7.4 m long (the moored boats of the waterfront dressing are the same size),
 * a small outboard at the stern. Invented to feel calm: about 16 km/h flat out, a long glide with the throttle closed.
 */
export const TAMBANG: BoatSpec = {
  halfLen: 3.7, halfWid: 0.82, height: 1.9, headroom: 4.5,
  maxSpeed: 4.6, maxReverse: 1.6,
  thrust: 1.25, astern: 0.8, stop: 1.9,
  drag: 0.05, dragQ: 0.02, idle: 0.12,
  turn: 0.42, turnSlow: 0.3, turnRate: 2.2,
  slip: 1.6,
  maxSubstep: 1 / 60,
};

/** What the boat needs from the world (CollisionWorld + ChunkManager in the game). */
export interface BoatEnv {
  /** Collision data for this position is in memory. */
  loaded(x: number, z: number): boolean;
  /** Map data exists for this position (inside the prepared area). */
  hasData(x: number, z: number): boolean;
  water(x: number, z: number): boolean;
  /** Lowest deck over the point (CollisionWorld.overhead), Infinity when none. */
  overhead(x: number, z: number): number;
  /** Deepest overlap of the hull's box with the blocking outlines (CollisionWorld.boxContact). */
  boxContact(x: number, z: number, fx: number, fz: number, halfLen: number, halfWid: number, y: number): { px: number; pz: number; cx: number; cz: number } | null;
}

/** Why the hull cannot be somewhere ('' = it can). `bank`: a part of it would be over dry ground. */
export type BoatBlock = '' | 'bank' | 'deck' | 'wall' | 'loading' | 'edge';

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** Probe points of the hull, (u along forward, v toward the left) in halves of its length and width. */
const PROBES: readonly [number, number][] = [[0, 0], [1, 0], [-1, 0], [0.7, 1], [0.7, -1], [-0.8, 1], [-0.8, -1], [0, 1], [0, -1], [0.35, 1], [0.35, -1], [-0.4, 1], [-0.4, -1]];

export class BoatBody {
  x = 0; y = WATER_LEVEL; z = 0;
  heading = 0;
  /** Speed along the hull (negative astern) and sideways drift toward the left, m/s. */
  vf = 0;
  vl = 0;
  yawRate = 0;
  /** Bow-up pitch and left-side-up roll (rad): the wake of speed changes and turns, and the swell. */
  pitch = 0;
  roll = 0;
  /** The outboard is pushing astern against way on, or the boat is going astern (for a lamp or a sound). */
  braking = false;
  reverseGear = false;
  /** Why the last step could not move as asked ('' = it moved freely). */
  blocked: BoatBlock = '';
  /** Closing speed of the last bump into a bank or a wall this update (m/s), 0 if none. */
  impact = 0;
  /** Metres moved since the page was loaded. */
  odometer = 0;
  readonly spec: BoatSpec;
  private env: BoatEnv;
  private time = 0;
  private accel = 0;

  constructor(env: BoatEnv, spec: BoatSpec = TAMBANG) {
    this.env = env;
    this.spec = spec;
  }

  get speed(): number { return Math.hypot(this.vf, this.vl); }
  get kmh(): number { return Math.abs(this.vf) * 3.6; }
  /** World velocity (x, z). */
  get vx(): number { const s = Math.sin(this.heading), c = Math.cos(this.heading); return s * this.vf + c * this.vl; }
  get vz(): number { const s = Math.sin(this.heading), c = Math.cos(this.heading); return c * this.vf - s * this.vl; }

  /** Moor the boat at a pose, at rest. */
  place(x: number, z: number, heading: number): void {
    this.x = x; this.z = z; this.heading = heading;
    this.vf = this.vl = this.yawRate = this.accel = this.pitch = this.roll = 0;
    this.y = WATER_LEVEL;
    this.braking = this.reverseGear = false;
    this.blocked = '';
    this.impact = 0;
  }

  /** Why the hull cannot lie at this pose ('' = it can), grown by `pad` metres all round. */
  check(x: number, z: number, heading: number, pad = 0): BoatBlock {
    const s = Math.sin(heading), c = Math.cos(heading), a = this.spec.halfLen + pad, b = this.spec.halfWid + pad, env = this.env;
    // (the bow and the stern taper: their probes sit on the centre line, the sides' a little in from the ends)
    for (const [pu, pv] of PROBES) {
      const u = pu * a, v = pv * b, px = x + s * u + c * v, pz = z + c * u - s * v;
      if (!env.loaded(px, pz)) return env.hasData(px, pz) ? 'loading' : 'edge';
      if (!env.water(px, pz)) return 'bank';
      if (env.overhead(px, pz) < WATER_LEVEL + this.spec.headroom) return 'deck';
    }
    if (env.boxContact(x, z, s, c, a * 0.92, b, WATER_LEVEL)) return 'wall';
    return '';
  }

  /** True when the hull can lie at this pose. */
  canLie(x: number, z: number, heading: number, pad = 0): boolean {
    return this.check(x, z, heading, pad) === '';
  }

  /** Advance by dt seconds (sub-stepped; frame-rate independent). */
  update(dt: number, controls: Controls): void {
    this.blocked = '';
    this.impact = 0;
    let remaining = Math.min(dt, 0.25);
    const atRest = this.vf === 0 && Math.abs(this.vl) < 1e-3 && this.yawRate === 0 && controls.throttle === 0 && controls.steer === 0;
    // (a boat at rest still bobs: one step over the whole frame)
    const steps = atRest ? 1 : Math.max(1, Math.ceil(remaining / this.spec.maxSubstep - 1e-9));
    const h = remaining / steps;
    for (let i = 0; i < steps; i++) { this.step(h, controls); remaining -= h; }
  }

  private step(dt: number, ctl: Controls): void {
    const C = this.spec, vf0 = this.vf;
    this.time += dt;

    // --- the outboard and the water
    const th = clamp(ctl.throttle, -1, 1);
    let push = 0;
    this.braking = false;
    if (th > 0) {
      if (this.vf < -0.2) { push = C.stop * th; this.braking = true; }
      else push = C.thrust * th * Math.max(0, 1 - (this.vf / C.maxSpeed) ** 2);
    } else if (th < 0) {
      if (this.vf > 0.2) { push = C.stop * th; this.braking = true; }
      else push = C.astern * th * Math.max(0, 1 - (this.vf / -C.maxReverse) ** 2);
    }
    // (the handbrake key: hard astern while there is way on ahead)
    if (ctl.handbrake && this.vf > 0.2) { push -= C.stop; this.braking = true; }
    this.reverseGear = this.vf < -0.2 || (th < 0 && this.vf <= 0.2);
    let vf = this.vf + push * dt;
    const resist = (C.drag * Math.abs(vf) + C.dragQ * vf * vf + (th === 0 ? C.idle : 0)) * dt;
    vf = Math.abs(vf) <= resist ? 0 : vf - Math.sign(vf) * resist;
    if (th === 0 && !ctl.handbrake && Math.abs(vf) < 0.03) vf = 0;

    // --- the tiller: a turn needs water flowing past the outboard; at a standstill the thrust of the outboard alone
    // turns the boat, slowly (and only with the throttle open)
    const way = clamp(Math.abs(vf) / 2, 0, 1), slow = th !== 0 ? C.turnSlow : C.turnSlow * 0.3;
    const want = -clamp(ctl.steer, -1, 1) * C.turn * (slow + (1 - slow) * way) * (vf < -0.2 ? -1 : 1);
    this.yawRate += (want - this.yawRate) * Math.min(1, C.turnRate * dt);
    if (Math.abs(this.yawRate) < 1e-4 && ctl.steer === 0) this.yawRate = 0;

    // World velocity before the turn, re-expressed in the turned hull frame: what does not follow the bow is drift.
    const h0 = this.heading;
    let s = Math.sin(h0), co = Math.cos(h0);
    let wx = s * vf + co * this.vl, wz = co * vf - s * this.vl;
    let heading = h0 + this.yawRate * dt;
    // (a turn that would swing the bow or the stern onto the bank does not happen)
    if (heading !== h0 && this.check(this.x, this.z, heading) !== '' && this.check(this.x, this.z, h0) === '') { heading = h0; this.yawRate = 0; }
    s = Math.sin(heading); co = Math.cos(heading);
    vf = wx * s + wz * co;
    let vl = (wx * co - wz * s) * Math.exp(-C.slip * dt);
    wx = s * vf + co * vl; wz = co * vf - s * vl;

    // --- move: freely, or sliding along the bank (one axis at a time), or not at all
    let nx = this.x + wx * dt, nz = this.z + wz * dt;
    const why = this.check(nx, nz, heading);
    if (why) {
      this.blocked = why;
      const alongX = this.check(this.x + wx * dt, this.z, heading) === '', alongZ = this.check(this.x, this.z + wz * dt, heading) === '';
      // (the closing speed is the part of the velocity that the bank took away)
      const before = Math.hypot(wx, wz);
      if (alongX && (!alongZ || Math.abs(wx) >= Math.abs(wz))) { nz = this.z; wz = 0; }
      else if (alongZ) { nx = this.x; wx = 0; }
      else { nx = this.x; nz = this.z; wx = -wx * 0.15; wz = -wz * 0.15; }
      // scraping along a bank costs way
      wx *= 0.985; wz *= 0.985;
      this.impact = Math.max(this.impact, before - Math.hypot(wx, wz));
      vf = wx * s + wz * co;
      vl = wx * co - wz * s;
    }
    this.odometer += Math.hypot(nx - this.x, nz - this.z);
    this.x = nx; this.z = nz; this.heading = heading;
    this.vf = vf; this.vl = vl;

    // --- the hull on the water: a slow swell, the bow lifting under power and dipping as it slows, a lean in turns
    const k = Math.min(1, dt * 4);
    this.accel += ((vf - vf0) / dt - this.accel) * k;
    const t = this.time;
    this.y = WATER_LEVEL + 0.035 * Math.sin(t * 1.7) + 0.02 * Math.sin(t * 2.9 + 1.1);
    this.pitch += (clamp(this.accel * 0.03 + Math.abs(vf) * 0.006, -0.05, 0.06) + 0.012 * Math.sin(t * 1.3 + 0.4) - this.pitch) * k;
    this.roll += (clamp(vf * this.yawRate * 0.09, -0.07, 0.07) + 0.016 * Math.sin(t * 1.1 + 2.0) - this.roll) * k;
  }
}
