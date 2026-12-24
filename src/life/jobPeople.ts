// N3-M1 (flag `jobpeople`): the person at a job's pick-up and drop-off. Someone waits at the kerb by the place where the
// GPS ends; a passenger walks to the vehicle and gets in, and gets out at the end; a parcel, an order or a load is handed
// over and taken. Only seen: the job's own rules (src/play/missions.ts), its time and its pay do not know about them.
//
// Pure TypeScript (no three.js, no DOM). A waiting person is a standing walker of a small `Walkers` of its own, so that
// they make way for the player's vehicle as every walker does (dodge.ts); one who walks up is moved here.
import { Walkers } from './walkers.ts';
import type { Walker } from './walkers.ts';
import { outOfBody } from './dodge.ts';
import type { Threat } from './dodge.ts';
import { rng } from './traffic.ts';

export interface JobPeopleHost {
  ground(x: number, z: number, y: number): number;
  clear(x: number, z: number, y: number): boolean;
  /** The nearest carriageway: metres to its middle, and its width (null: none near). */
  road(x: number, z: number): { dist: number; width: number } | null;
}
/** Where the job goes: the roadside stop, the place itself, how many people and who (`look`: their figure and clothes). */
export interface JobSpot { key: string; stop: { x: number; z: number }; place: { x: number; z: number }; wait: number; look: number }
/** The player: on foot, or at the wheel of `car`. */
export interface JobPlayer { x: number; z: number; driving: boolean; car: Threat | null }

/** Seen from this far (m); people who are done leave beyond GONE. */
const NEAR = 150, GONE = 45;
/** They come up to a vehicle that is nearly standing within this distance (m, m/s). */
const COME = 13, SLOW = 3;
/** Paces (m/s) and the time of handing over (s). */
const PACE = 2.1, BACK = 1.3, HAND = 1.1;
const NONE = { want: 0, rMin: 0, rMax: 1, far: 1e6 };

interface Mover {
  w: Walker;
  /** `in`: to the vehicle, and into it. `hand`: to the player, and back. `out`: from the vehicle to the kerb, and on. */
  how: 'in' | 'hand' | 'out';
  /** Where they go when they are not on their way to the player. */
  to: [number, number][];
  back: boolean; pause: number; time: number;
}

export class JobPeople {
  /** Everyone to draw, and to brake for. */
  readonly list: Walker[] = [];
  private host: JobPeopleHost;
  private crowd: Walkers;
  private movers: Mover[] = [];
  private spot: JobSpot | null = null;
  private placed = false;
  private home: { x: number; z: number } | null = null;
  private nextId = -1000;
  private look = 0;

  constructor(host: JobPeopleHost, dodging = true) {
    this.host = host;
    this.crowd = new Walkers({ chunk: () => ({}) as never, ground: (x, z, y) => host.ground(x, z, y), clear: (x, z, y) => host.clear(x, z, y) }, rng(77));
    this.crowd.dodging = dodging;
  }

  /** The job's next place (null: none). Called as often as wanted: a place already set is kept. */
  goal(s: JobSpot | null): void {
    if (s?.key === this.spot?.key) return;
    this.spot = s; this.placed = false; this.home = null; this.look = 0;
    this.crowd.list.length = 0;
  }

  /**
   * The place is reached: those who wait get in (`in`) or hand over and take (`hand`); `out`: someone gets out here.
   * `y` is the height of the player's feet or vehicle (a drop-off can be on a deck above the ground).
   */
  done(how: 'in' | 'hand' | 'out', p: JobPlayer, y: number): void {
    if (how === 'out') this.alight(p, y);
    // (the first hands over; a second passenger gets in too)
    else for (const w of this.crowd.list) this.movers.push({ w, how, to: [[w.x, w.z]], back: false, pause: HAND, time: 0 });
    this.clear();
  }

  /** The job is given up: nobody waits any more; a passenger aboard (`out`) gets out. */
  cancel(out: boolean, p: JobPlayer, y: number, look = 0): void {
    if (out) { this.spot = { key: 'cancelled', stop: { x: p.x, z: p.z }, place: { x: p.x, z: p.z }, wait: 0, look }; this.home = null; this.alight(p, y); }
    this.clear();
  }

  private clear(): void { this.spot = null; this.placed = false; this.home = null; this.crowd.list.length = 0; }

  private figure(x: number, z: number, y: number, heading: number, look: number): Walker {
    return {
      id: this.nextId--, pts: new Float32Array([x, z]), cum: new Float32Array([0]), len: 0, s: 0, dir: 1, pace: 0, v: 0, wait: 0,
      stand: true, arcade: false, x, y, z, gy: y, heading, phase: 0, look, height: 1.56 + (look % 5) * 0.05, dead: false,
    };
  }

  private onRoad(x: number, z: number): boolean { const r = this.host.road(x, z); return !!r && r.dist < r.width / 2 + 0.35; }

  /**
   * The first free place off the carriageway from the stop towards the place; to the other sides when there is none. In a
   * lane that fills the space between its walls: at its edge, as far from its middle as the walls allow.
   */
  kerb(stop: { x: number; z: number }, place: { x: number; z: number }, y = 1e3): { x: number; z: number } | null {
    const dx = place.x - stop.x, dz = place.z - stop.z, base = Math.hypot(dx, dz) > 0.5 ? Math.atan2(dx, dz) : 0;
    let edge: { x: number; z: number } | null = null, off = 0.8;
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.2, -2.2, Math.PI]) {
      const sx = Math.sin(base + turn), sz = Math.cos(base + turn);
      for (let d = 1.5; d <= 13; d += 0.5) {
        const x = stop.x + sx * d, z = stop.z + sz * d;
        const clear = this.host.clear(x, z, this.host.ground(x, z, y) + 0.6);
        if (this.onRoad(x, z)) {
          const far = this.host.road(x, z)!.dist;
          if (clear && far > off + 0.05) { off = far; edge = { x, z }; }
          continue;
        }
        if (clear) return { x, z };
        break; // (a wall: another way)
      }
    }
    return edge;
  }

  /** Beside the vehicle, on the side of (x, z), by its rear door. */
  private door(c: Threat, x: number, z: number): [number, number] {
    const side = (x - c.x) * c.hz - (z - c.z) * c.hx < 0 ? -1 : 1, l = side * (c.halfWid + 0.42), a = -0.2 * c.halfLen;
    return [c.x + c.hz * l + c.hx * a, c.z - c.hx * l + c.hz * a];
  }

  private alight(p: JobPlayer, y: number): void {
    const s = this.spot;
    if (!s || !p.car) return;
    const home = this.home ?? this.kerb({ x: p.x, z: p.z }, s.place, y);
    if (!home) return;
    let at = this.door(p.car, home.x, home.z);
    if (!this.host.clear(at[0], at[1], y + 0.6)) {
      const c = p.car, over = this.door(c, 2 * c.x - home.x, 2 * c.z - home.z);
      if (this.host.clear(over[0], over[1], y + 0.6)) at = over;
    }
    const to: [number, number][] = [[home.x, home.z]], d = Math.hypot(s.place.x - home.x, s.place.z - home.z);
    // (and on towards the door of the place, as far as the way is free)
    for (let k = 1; k <= 6 && k < d; k++) {
      const x = home.x + ((s.place.x - home.x) / d) * k, z = home.z + ((s.place.z - home.z) / d) * k;
      if (this.onRoad(x, z) || !this.host.clear(x, z, this.host.ground(x, z, y) + 0.6)) break;
      to[1] = [x, z];
    }
    const w = this.figure(at[0], at[1], this.host.ground(at[0], at[1], y + 0.4), Math.atan2(home.x - at[0], home.z - at[1]), s.look);
    this.movers.push({ w, how: 'out', to, back: true, pause: 0, time: 0 });
  }

  update(dt: number, p: JobPlayer): void {
    const s = this.spot, waiting = this.crowd.list, car = p.car, v = p.driving && car ? Math.hypot(car.vx, car.vz) : 0;
    if (s && s.wait > 0) {
      const near = Math.hypot(s.stop.x - p.x, s.stop.z - p.z);
      // (looked for twice a second until the ground there is loaded: its road first, so that nobody is put on it)
      if (!this.placed && near < NEAR && (this.look -= dt) <= 0) {
        this.look = 0.5;
        const k = this.home = this.host.road(s.stop.x, s.stop.z) ? this.kerb(s.stop, s.place) : null;
        this.placed = !!k;
        if (k) for (let i = 0; i < s.wait; i++) {
          // (a second passenger stands beside the first)
          const h = Math.atan2(s.stop.x - k.x, s.stop.z - k.z), x = k.x + Math.cos(h) * 0.8 * i, z = k.z - Math.sin(h) * 0.8 * i, y = this.host.ground(x, z, 1e3);
          if (i && (this.onRoad(x, z) || !this.host.clear(x, z, y + 0.6))) break;
          waiting.push(this.figure(x, z, y, h, s.look + i));
        }
      } else if (this.placed && near > NEAR * 1.3) { this.placed = false; waiting.length = 0; }
    }
    this.crowd.update(dt, p.x, p.z, NONE, 1e9, 1e9, false, car);
    // those who wait look at the player who comes
    for (const w of waiting) if (!w.dodge && Math.hypot(p.x - w.x, p.z - w.z) < 30) turn(w, Math.atan2(p.x - w.x, p.z - w.z), dt * 2.5);
    for (let i = this.movers.length - 1; i >= 0; i--) if (!this.move(this.movers[i], dt, p, v)) this.movers.splice(i, 1);
    this.list.length = 0;
    for (const w of waiting) this.list.push(w);
    for (const m of this.movers) this.list.push(m.w);
  }

  /** One step of someone on their way. False when they are gone. */
  private move(m: Mover, dt: number, p: JobPlayer, v: number): boolean {
    const w = m.w, far = Math.hypot(p.x - w.x, p.z - w.z);
    m.time += dt;
    let goal: [number, number];
    if (!m.back) {
      goal = p.driving && p.car ? this.door(p.car, w.x, w.z) : [p.x + ((w.x - p.x) / (far || 1)) * 0.9, p.z + ((w.z - p.z) / (far || 1)) * 0.9];
      const left = Math.hypot(goal[0] - w.x, goal[1] - w.z), there = left < 0.12;
      // the vehicle is off: whoever was getting in is in; whoever handed something over goes back
      if (v > SLOW || far > COME + 6 || m.time > 12) { if (m.how === 'in') return false; m.back = true; }
      else if (there) {
        if (m.how === 'in') return false;
        w.v = 0; turn(w, Math.atan2(p.x - w.x, p.z - w.z), dt * 3);
        if ((m.pause -= dt) <= 0) m.back = true;
        return true;
      }
    } else goal = m.to[0];
    if (m.back) {
      goal = m.to[0];
      if (Math.hypot(goal[0] - w.x, goal[1] - w.z) < 0.12) {
        if (m.to.length > 1) { m.to.shift(); return true; }
        // (they stay where they are until the player has gone)
        w.v = 0;
        return far < GONE;
      }
      if (far > GONE * 2) return false;
    }
    const dx = goal[0] - w.x, dz = goal[1] - w.z, d = Math.hypot(dx, dz) || 1;
    w.v = Math.min(m.back ? BACK : PACE, w.v + 4 * dt, Math.sqrt(8 * d) + 0.05);
    const step = Math.min(d, w.v * dt);
    turn(w, Math.atan2(dx, dz), dt * 3);
    w.x += (dx / d) * step; w.z += (dz / d) * step; w.phase = (w.phase + step / 1.4) % 1;
    // round the vehicle, never through it
    if (p.car) { const out = outOfBody(w.x, w.z, p.car); if (out) { w.x += out[0][0]; w.z += out[0][1]; } }
    w.gy = this.host.ground(w.x, w.z, w.y + 0.4);
    w.y += (w.gy - w.y) * Math.min(1, dt * 14);
    return true;
  }
}

/** Turn towards a bearing, `k` radians at most. */
function turn(w: Walker, to: number, k: number): void {
  const d = Math.atan2(Math.sin(to - w.heading), Math.cos(to - w.heading));
  w.heading += Math.abs(d) < k ? d : Math.sign(d) * k;
}
