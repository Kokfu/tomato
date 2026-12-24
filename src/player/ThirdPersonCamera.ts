import * as THREE from 'three';
import type { CollisionWorld } from '../world/CollisionWorld.ts';
import type { CameraSolids } from './cameraSolids.ts';
import type { Input } from './Input.ts';

export const CAMERA = {
  minDist: 1.6,
  maxDist: 14,
  defaultDist: 4.4,
  minPitch: -0.35,
  maxPitch: 1.25,
  /** Height of the look-at pivot above the character's feet. */
  pivot: 1.52,
  eye: 1.62,
  wallMargin: 0.3,
  /** Sideways offset of the pivot (over-the-shoulder framing), metres at the default distance. */
  shoulder: 0.32,
  /** Field of view walking / running (degrees). */
  fov: 60,
  fovRun: 66,
  /** How quickly the pivot catches up with the character (1/s). Higher = stiffer. */
  followRate: 13,
  /** Seconds without look input before the camera starts drifting back behind the character. */
  autoFollowDelay: 1.4,
};

/** N3-M4 (`campull`): the pull-in that never shows the inside of a wall, a column or the character's head. */
export const PULL = {
  /** Half the width swept behind the character, and the room kept before a wall (the near plane's corners), metres. */
  side: 0.36, margin: 0.3,
  /** The shortest boom: closer than the character's own radius to a wall behind it. */
  least: 0.06,
  /** The view may lag this far behind a shortening boom (metres): less than `margin`, so never into the wall. */
  lag: 0.12,
  /** Below `from` metres of boom the camera rises, up to `rise` at `to`: it looks over the character's head. */
  from: 2.0, to: 0.8, rise: 0.36,
  /** The body is hidden nearer than `hide` metres to the middle of the character, shown again from `show`. */
  hide: 0.52, show: 0.62,
};

/** What the camera follows. A future vehicle controller provides the same shape (see docs/VEHICLES.md). */
export interface CameraTarget {
  position: THREE.Vector3;
  /** Facing angle (radians): 0 looks toward +Z, increasing toward +X. */
  heading: number;
  /** Horizontal speed, m/s. */
  speed: number;
  velocity: THREE.Vector3;
}

const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/**
 * Third-person follow camera: orbit by mouse / touch, spring-damped follow with a little
 * look-ahead, over-the-shoulder framing, speed-dependent field of view, gentle auto-centring
 * behind the character while moving, and a swept boom that shortens smoothly at walls and ground.
 * Also provides the first-person view.
 */
/** What the walking camera asks of the collision world. */
export type WalkCameraWorld = Pick<CollisionWorld, 'rayWalls' | 'groundAt'>;

export class ThirdPersonCamera {
  readonly camera: THREE.PerspectiveCamera;
  /** Orbit yaw: the camera looks along (-sin yaw, -cos yaw) on the ground plane. */
  yaw = 0;
  pitch = 0.16;
  distance = CAMERA.defaultDist;
  firstPerson = false;
  /** Set false to keep the yaw exactly where it is put (automated tests, cut-scenes). */
  autoFollow = true;
  private current = CAMERA.defaultDist;
  private pivot = new THREE.Vector3();
  private lead = new THREE.Vector2();
  private world: WalkCameraWorld;
  /** N3-M4 (`campull`, set by main.ts): columns and upper floors to keep out of; null = the camera as it was before. */
  solids: CameraSolids | null = null;
  /** N3-M4: the camera is so close to the character that the body must not be drawn (visibility.ts). */
  close = false;
  private initialised = false;
  private idleLook = 0;
  private fov = CAMERA.fov;
  private side = 1;
  /** Look-at pivot and first-person eye above the feet: per character (setProfile), the adult-man values by default. */
  private pivotH = CAMERA.pivot;
  private eyeH = CAMERA.eye;

  constructor(camera: THREE.PerspectiveCamera, world: WalkCameraWorld) {
    this.camera = camera;
    this.world = world;
  }

  /** Camera heights of the current character (metres above the feet). The pivot eases to its new height. */
  setProfile(p: { pivotHeight: number; eyeHeight: number }): void {
    this.pivotH = p.pivotHeight;
    this.eyeH = p.eyeHeight;
  }

  /** Current pivot and eye heights (tests, diagnostics). */
  get heights(): { pivot: number; eye: number } {
    return { pivot: this.pivotH, eye: this.eyeH };
  }

  /** Jump to the target without easing (after a teleport). */
  snap(): void {
    this.initialised = false;
  }

  update(dt: number, t: CameraTarget, input: Input): void {
    const target = t.position;
    const looking = input.lookYaw !== 0 || input.lookPitch !== 0;
    this.yaw += input.lookYaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch - input.lookPitch, this.firstPerson ? -1.2 : CAMERA.minPitch, CAMERA.maxPitch);
    if (input.zoom) this.distance = THREE.MathUtils.clamp(this.distance * (1 + input.zoom * 0.12), CAMERA.minDist, CAMERA.maxDist);

    // Drift back behind the character when the player is walking and has left the mouse alone.
    this.idleLook = looking ? 0 : this.idleLook + dt;
    if (this.autoFollow && !this.firstPerson && this.idleLook > CAMERA.autoFollowDelay && t.speed > 0.8) {
      // Behind the character: camera looks along the heading, i.e. yaw = heading + PI.
      let d = t.heading + Math.PI - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      // Leave it alone when the character walks toward the camera (deliberate look-back).
      if (Math.abs(d) < 2.0) this.yaw += d * damp(0.9 * Math.min(1, t.speed / 3), dt);
    }

    // Field of view opens up slightly at running speed.
    const wantFov = THREE.MathUtils.lerp(CAMERA.fov, CAMERA.fovRun, THREE.MathUtils.smoothstep(t.speed, 2.2, 5));
    this.fov += (wantFov - this.fov) * damp(4, dt);
    if (Math.abs(this.camera.fov - this.fov) > 0.01) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }

    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    // Unit vector from the pivot to the camera, and the camera's right vector on the ground plane.
    const dx = Math.sin(this.yaw) * cp, dy = sp, dz = Math.cos(this.yaw) * cp;
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);

    if (this.firstPerson) {
      this.camera.position.set(target.x, target.y + this.eyeH, target.z);
      this.camera.lookAt(target.x - dx, target.y + this.eyeH - dy, target.z - dz);
      this.initialised = false;
      this.close = false;
      return;
    }

    // Spring-damped pivot with a small lead in the direction of travel.
    const k = damp(4, dt);
    this.lead.x += (t.velocity.x * 0.12 - this.lead.x) * k;
    this.lead.y += (t.velocity.z * 0.12 - this.lead.y) * k;
    const wx = target.x + this.lead.x, wy = target.y + this.pivotH, wz = target.z + this.lead.y;
    if (!this.initialised || Math.hypot(wx - this.pivot.x, wz - this.pivot.z) > 12) {
      this.pivot.set(wx, wy, wz);
      this.current = this.distance;
      this.initialised = true;
    } else {
      const f = damp(CAMERA.followRate, dt);
      this.pivot.x += (wx - this.pivot.x) * f;
      this.pivot.z += (wz - this.pivot.z) * f;
      this.pivot.y += (wy - this.pivot.y) * damp(9, dt);
    }

    // Shoulder offset shrinks when the boom is short so the character never leaves the frame.
    // ... and gives way in narrow places (five-foot ways, lanes): the camera centres between the walls.
    const clearR = this.world.rayWalls(this.pivot.x, this.pivot.y, this.pivot.z, rx * 1.3, 0, rz * 1.3);
    const clearL = this.world.rayWalls(this.pivot.x, this.pivot.y, this.pivot.z, -rx * 1.3, 0, -rz * 1.3);
    const wantSide = clearR < 1 ? (clearL < 1 ? (clearR - clearL) * 0.5 : -0.6) : 1;
    this.side += (wantSide - this.side) * damp(6, dt);
    const sh = CAMERA.shoulder * this.side * Math.min(1, this.current / CAMERA.defaultDist);
    if (this.solids) { this.pull(dt, target, sh, rx, rz, dx, dy, dz, clearR * 1.3, clearL * 1.3); return; }
    const px = this.pivot.x + rx * sh, py = this.pivot.y, pz = this.pivot.z + rz * sh;

    // Boom length: sweep three rays (centre and both sides) against the walls, then keep clear of the ground.
    let allowed = this.distance;
    const reach = this.distance + CAMERA.wallMargin;
    for (const s of [0, -0.22, 0.22]) {
      const ox = px + rx * s, oz = pz + rz * s;
      const hit = this.world.rayWalls(ox, py, oz, dx * reach, dy * reach, dz * reach);
      if (hit < 1) allowed = Math.min(allowed, Math.max(0.45, hit * reach - CAMERA.wallMargin));
    }
    for (let i = 1; i <= 4; i++) {
      const d = (allowed * i) / 4;
      const gy = py + dy * d;
      const ground = this.world.groundAt(px + dx * d, pz + dz * d, gy).h + 0.28;
      if (gy < ground && dy < 0) {
        allowed = Math.min(allowed, Math.max(0.45, (py - ground) / -dy));
        break;
      }
    }
    // Pull in fast (but not as a one-frame pop), ease back out slowly.
    this.current += (allowed - this.current) * damp(allowed < this.current ? 28 : 4, dt);
    if (this.current > allowed + 0.6) this.current = allowed + 0.6;

    this.camera.position.set(px + dx * this.current, py + dy * this.current, pz + dz * this.current);
    this.camera.lookAt(px, py, pz);
  }

  /**
   * N3-M4 (`campull`): the boom from the pivot, `sh` metres over the shoulder (right free for `freeR`, left for `freeL`),
   * swept as wide as the view's near plane. It is cut before every wall, column and upper floor, whatever the easing says;
   * squeezed short it rises over the character's head, and the body is hidden where it would fill the view.
   */
  private pull(dt: number, target: THREE.Vector3, sh: number, rx: number, rz: number, dx: number, dy: number, dz: number, freeR: number, freeL: number): void {
    const W = this.world, ray = (x: number, y: number, z: number, ax: number, ay: number, az: number) => W.rayWalls(x, y, z, ax, ay, az);
    const py = this.pivot.y;
    // the pivot trails or leads the character: never into a wall, nor round its corner
    let bx = this.pivot.x - target.x, bz = this.pivot.z - target.z;
    const lead = Math.hypot(bx, bz);
    if (lead > 1e-4) {
      const r = (lead + PULL.margin) / lead, keep = Math.max(0, Math.min(1, (ray(target.x, py, target.z, bx * r, 0, bz * r) * r * lead - PULL.margin) / lead));
      bx *= keep; bz *= keep;
    }
    // the shoulder: not into a wall beside
    const room = (free: number) => (free < 1.3 ? Math.max(0, free - PULL.margin) : 1);
    sh = sh > 0 ? Math.min(sh, room(freeR)) : Math.max(sh, -room(freeL));
    const px = target.x + bx + rx * sh, pz = target.z + bz + rz * sh;

    let allowed = this.distance;
    const reach = this.distance + PULL.margin;
    for (const s of [0, -PULL.side, PULL.side]) {
      // (a fan from the pivot: the sides of the view reach their full width at the camera)
      const ax = dx * reach + rx * s, az = dz * reach + rz * s, hit = ray(px, py, pz, ax, dy * reach, az);
      if (hit < 1) allowed = Math.min(allowed, Math.max(PULL.least, hit * reach - PULL.margin));
    }
    for (let i = 1; i <= 4; i++) {
      const d = (allowed * i) / 4, gy = py + dy * d, ground = W.groundAt(px + dx * d, pz + dz * d, gy).h + 0.28;
      if (gy < ground && dy < 0) { allowed = Math.min(allowed, Math.max(PULL.least, (py - ground) / -dy)); break; }
    }
    allowed = Math.max(PULL.least, this.solids!.limit(px, py, pz, dx, dy, dz, allowed, this.current));
    this.current += (allowed - this.current) * damp(allowed < this.current ? 28 : 4, dt);
    if (this.current > allowed + PULL.lag) this.current = allowed + PULL.lag;

    const up = (1 - THREE.MathUtils.smoothstep(this.current, PULL.to, PULL.from)) * PULL.rise;
    let cx = px + dx * this.current, cz = pz + dz * this.current;
    const cy = py + dy * this.current + up;
    // a wall close beside the camera (the boom runs along a frontage): step away from it
    for (const s of [1, -1]) {
      const t = ray(cx, cy, cz, rx * s * PULL.side, 0, rz * s * PULL.side);
      if (t < 1) { const push = (1 - t) * PULL.side; cx -= rx * s * push; cz -= rz * s * push; }
    }
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(cx - dx, cy - dy, cz - dz);
    const gap = Math.hypot(cx - target.x, cz - target.z, Math.max(0, cy - (target.y + this.eyeH + 0.15)));
    this.close = gap < (this.close ? PULL.show : PULL.hide);
  }
}
