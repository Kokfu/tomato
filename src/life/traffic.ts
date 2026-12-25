// N1-M6 part B: ambient traffic on the mapped carriageways (drive-graph.json).
//
// Pure TypeScript (no three.js, no DOM): the game and the Node unit tests run this same code. Vehicles exist only in a
// ring round the player. Each follows the centre line of a mapped carriageway, offset to the LEFT of its direction
// of travel (Malaysia drives on the left), never enters a one-way street against its direction, stops at mapped
// traffic signals and gives way at junctions, and brakes for whatever stands in its path: another vehicle, a walker
// or the player.
//
// Everything about the traffic itself is invented (docs/LIMITATIONS.md): which vehicles, how many, their speeds, the
// signal timing and the priority rules (the larger road class goes first). Only the roads, their one-way flags and
// the signal positions are mapped.
import { EDGE_BRIDGE, EDGE_TUNNEL, EDGE_ROUNDABOUT } from '../ui/Router.ts';
import type { RouteGraph } from '../ui/Router.ts';
import { SIGNAL_TIMING, junctionSignalAt, signalPhaseGroup } from '../world/signalsFlag.ts';

/**
 * Vehicle kinds: three cars of the parked-car kit and the kapcai (underbone motorbike) with its rider; N1-M7 adds the
 * taxi (the saloon with a roof sign) and the pickup. E14 adds the lorry: never in the traffic (no budget gives it a share),
 * only an owned one standing parked (LifeRender builds its mesh the first time one is drawn).
 */
export const KIND = { hatch: 0, saloon: 1, suv: 2, kapcai: 3, taxi: 4, pickup: 5, lorry: 6 } as const;
export const KINDS = 7;
/** Half length and half width by kind, metres. */
export const SIZE: readonly { half: number; hw: number }[] = [{ half: 1.95, hw: 0.87 }, { half: 2.2, hw: 0.86 }, { half: 2.15, hw: 0.91 }, { half: 0.95, hw: 0.36 }, { half: 2.2, hw: 0.86 }, { half: 2.65, hw: 0.93 }, { half: 3.3, hw: 1.02 }];

export interface SignalSpec {
  /** Shared physical junction ID so all nodes and 3D signal poles of one junction cycle on one clock. */
  jctId: number;
  /** Reference bearing in radians (approaches within 45 deg of +-refAngle form group 0; cross-approaches form group 1). */
  refAngle: number;
  /** Bearing of the crossing corridor in radians; approaches nearer it than `refAngle` form group 1. */
  crossAngle?: number;
}

export interface TrafficHost {
  /** Height of the surface under a vehicle whose wheels are at height y (bridge decks included). */
  ground(x: number, z: number, y: number): number;
  /** True where the ground and collision round (x, z) are loaded. */
  loaded(x: number, z: number): boolean;
  /** Mapped carriageway width at this point, or null when it is not known (yet). */
  width(x: number, z: number): number | null;
  /** N3-M1 (`takecars`): how far left of a carriageway's centre line (x, z) the parked cars at its kerb begin, metres; null = none stand in the lane. */
  rowLeft?(x: number, z: number): number | null;
  /** A mapped traffic signal stands at this junction; null = its data is not loaded yet. */
  signal(x: number, z: number): boolean | null;
  /** N2-M3: shared physical junction spec at (x, z), `false` if unsignalized, or `null` if not loaded yet. */
  signalSpec?(x: number, z: number): SignalSpec | false | null;
  /** Streets kept free of ambient traffic, by name (optional). */
  closed?(name: string | undefined): boolean;
  /**
   * N2-M3 road rules (default true; `?signals=0` turns them off for night 1's traffic): entry arms give way to traffic
   * already on a roundabout, cars keep left on 6.2 m+ one-way roads, and more traffic is spawned on the larger roads.
   */
  roadRules?: boolean;
}

/** Something a vehicle must not drive into: a walker or the player (on foot or in the car). */
export interface Obstacle { x: number; z: number; r: number; vx: number; vz: number }

const BODY: readonly number[] = [1, -1], LONG_BODY: readonly number[] = [SIZE[KIND.lorry].half - 1, 0, 1 - SIZE[KIND.lorry].half];
/**
 * The player's vehicle as the traffic sees it: circles of 1 m radius at these places along it (m from its middle). Two for
 * the cars; E14: three for the lorry, out to its bumpers, or drivers would pull up 0.4 m from it and cut across its tail.
 */
export const bodyCircles = (halfLen: number): readonly number[] => (halfLen > SIZE[KIND.pickup].half + 0.1 ? LONG_BODY : BODY);

/** One stretch of a trip: an edge of the graph, travelled a -> b (`fwd`) or b -> a, `off` metres left of its centre line. */
interface Leg { e: number; fwd: boolean; off: number; len: number }

export interface Vehicle {
  id: number;
  kind: number;
  /** Index into the paint list of the renderer. */
  tint: number;
  prev: Leg | null;
  cur: Leg;
  next: Leg | null;
  /** Metres travelled along `cur`. */
  s: number;
  /** Speed, m/s, and this driver's share of the road's speed. */
  v: number;
  pace: number;
  x: number; y: number; z: number;
  /** Direction of travel as an angle about +Y: the vehicle faces (sin, cos). */
  heading: number;
  pitch: number;
  /** The ground height and slope last looked up (the body eases to them). */
  gy: number;
  gp: number;
  braking: boolean;
  /** The speed limit it last worked out, and the seconds since (it looks at the road ten times a second). */
  cap: number;
  since: number;
  /** Why it is not at its free speed (for tests and the debug hook). E7: 'hold', waiting at the end of a closed street. */
  why: '' | 'follow' | 'signal' | 'yield' | 'turn' | 'hold';
  /** Seconds standing behind a vehicle that is itself blocked; seconds left of ignoring vehicles after such a deadlock. */
  stuck: number;
  ghost: number;
  /** The vehicles of that deadlock: the only ones a ghost drives through (it still brakes for every other one). */
  through: number[];
  /** The vehicle it brakes for (0 = none), and seconds spent waiting to be let into a junction. */
  blocker: number;
  waited: number;
  /** Seconds standing behind something that is not a vehicle; seconds left of edging past it after a long wait. */
  held: number;
  past: number;
  /** The junction it has been let into, until it is 6 m beyond it. */
  holds: number;
  dead: boolean;
  /** N1-M7: seconds left of standing still after the player ran into it; seconds until its driver sounds the horn (-1 = no). */
  halt: number;
  horn: number;
}

const SPEED: Record<string, number> = { motorway: 13, trunk: 12.5, primary: 12, secondary: 11, tertiary: 10, residential: 7.5 };
const DEFAULT_WIDTH: Record<string, number> = { motorway: 11, trunk: 10, primary: 9, secondary: 8, tertiary: 7, residential: 6 };
const POOL_WEIGHT: Record<string, number> = { motorway: 2.2, trunk: 2.2, primary: 1.8, secondary: 1.4, tertiary: 1.1, residential: 0.9 };
const MAIN: readonly string[] = ['motorway', 'trunk', 'primary'];
/**
 * N3-M1 (`FillOptions.busy`): by a main road (one passes within `BUSY_NEAR` metres of the player) the same number of
 * vehicles is kept in a smaller ring, and a vehicle is this much likelier to appear on that road than the weights above say.
 */
const BUSY_WEIGHT = 4, BUSY_NEAR = 70;
/** Comfortable braking, braking behind a leader, hardest braking, acceleration (m/s2). */
const B_EASY = 2.6, B_FOLLOW = 3.5, B_MAX = 7, ACCEL = 1.8;
/** Signal cycle, seconds: each of the two directions has 15 s green and 2 s amber, with 1 s of red for all between. */
export const SIGNAL = SIGNAL_TIMING; // (one definition, shared with the signal heads' shader: src/world/signalsFlag.ts)
/** N3-M1: gap kept to a row of parked cars, metres. The lane steps sideways where the centre line bends: 0.16 m still clipped a car there by 0.09. */
const ROW_GAP = 0.35;
/** Radius of the curve driven through a junction, metres. */
const CORNER = 6;
const SAMPLE = [0.8, 2.5, 4.5, 7, 10, 14, 19, 25];
/** Seconds between two looks at the road by one driver (speed and position are advanced every frame). */
const THINK = 0.1;

/** Small seeded generator (mulberry32): the same traffic for the same seed and steps. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Holder { id: number; from: number; to: number; t: number }
const P = { x: 0, z: 0, tx: 0, tz: 1 }, Q0 = { x: 0, z: 0, tx: 0, tz: 1 }, Q2 = { x: 0, z: 0, tx: 0, tz: 1 };
type Pt = typeof P;

export interface FillOptions {
  /** Vehicles wanted round the focus. */
  want: number;
  /** New vehicles appear between these distances from the focus; they are removed beyond `far`. */
  rMin: number; rMax: number; far: number;
  /** Relative share of each kind (KIND order). */
  kinds: readonly number[];
  /** Number of paints to choose from. */
  tints: number;
  /** N3-M1 (flag `busyroads`): by a main road, `rMax` and `far` are this share of what they are elsewhere (absent: never). */
  busy?: number;
}

export class Traffic {
  readonly g: RouteGraph;
  readonly host: TrafficHost;
  readonly vehicles: Vehicle[] = [];
  /** 1 where ambient traffic may drive: a public carriageway (not a service road, not a covered way) that leads on. */
  readonly ok: Uint8Array;
  /** Per direction of each edge (edge * 2 for a -> b, + 1 for b -> a): 1 where a vehicle may travel that way. */
  readonly good: Uint8Array;
  private nOk: Uint8Array;
  /** 1 where at least one active roundabout ring edge (`EDGE_ROUNDABOUT`) meets at this node. */
  readonly nRoundabout: Uint8Array;
  private nRef: Int32Array;
  private nBest: Uint8Array;
  private nBestEdge: Int32Array;
  private nSecond: Uint8Array;
  time = 0;
  /** Tilt each vehicle to the slope under it (two more ground samples per vehicle per frame; off on the Low preset). */
  pitch = true;
  private step = 0;
  private swept = 0;
  private frame = 0;
  private rand: () => number;
  private nextId = 1;
  private cums: (Float32Array | undefined)[] = [];
  private widths = new Map<number, number>();
  private sigSpecs = new Map<number, SignalSpec | false>();
  private holders = new Map<number, Holder[]>();
  private mx: Float32Array;
  private mz: Float32Array;
  private pool: number[] = [];
  private poolCum: number[] = [];
  private poolTotal = 0;
  /** N2-M3 road rules on (`TrafficHost.roadRules`). */
  private readonly rules: boolean;
  private poolAt: [number, number, number] = [Infinity, Infinity, 0];
  /** N3-M1: the main roads by the player ('' for one without a name; null: none, or `busy` is off), and where that was looked up. */
  private busyNear: Set<string> | null = null;
  private busyAt: [number, number] = [Infinity, Infinity];
  private mains: number[] | null = null;
  private bends: (number[] | undefined)[] = [];
  private fx = new Float64Array(SAMPLE.length + 1);
  private fz = new Float64Array(SAMPLE.length + 1);
  private fd = new Float64Array(SAMPLE.length + 1);
  /**
   * E7 closures (`close` / `open`): per edge, how many closures keep traffic off it; per node, how many closures touch
   * it (a closed street's junctions are closed too: no vehicle crosses the course). Null until the first closure.
   */
  private shutE: Uint16Array | null = null;
  private shutN: Uint16Array | null = null;
  private readonly closures = new Map<string, readonly number[]>();
  /** E7: vehicle updates that found a vehicle on a closed edge (it stays 0: tests read it). */
  intrusions = 0;

  constructor(g: RouteGraph, host: TrafficHost, seed = 20261126) {
    this.g = g; this.host = host; this.rand = rng(seed); this.rules = host.roadRules !== false;
    const E = g.edgeCount, ok = (this.ok = new Uint8Array(E));
    const deg = new Int32Array(g.nodeCount);
    for (let e = 0; e < E; e++) {
      if (SPEED[g.typeOf(e)] === undefined || (g.eflags[e] & EDGE_TUNNEL) !== 0 || host.closed?.(g.nameOf(e))) continue;
      ok[e] = 1; deg[g.ea[e]]++; deg[g.eb[e]]++;
    }
    // Streets that only lead to a dead end are left to the player: a vehicle would have to turn round in them.
    const queue: number[] = [];
    for (let n = 0; n < g.nodeCount; n++) if (deg[n] === 1) queue.push(n);
    while (queue.length) {
      const n = queue.pop()!;
      if (deg[n] !== 1) continue;
      for (const e of g.edgesAt(n)) {
        if (!ok[e]) continue;
        ok[e] = 0; deg[n]--;
        const o = g.ea[e] === n ? g.eb[e] : g.ea[e];
        if (--deg[o] === 1) queue.push(o);
      }
    }
    // The same for one-way streets: a direction of travel is used only if some other street can be entered at its end.
    const good = (this.good = new Uint8Array(E * 2));
    for (let e = 0; e < E; e++) if (ok[e]) { good[e * 2] = 1; if (!g.isOneWay(e)) good[e * 2 + 1] = 1; }
    for (let changed = true; changed; ) {
      changed = false;
      for (let arc = 0; arc < E * 2; arc++) {
        if (!good[arc]) continue;
        const e = arc >> 1, n = arc & 1 ? g.ea[e] : g.eb[e];
        let on = false;
        for (const o of g.edgesAt(n)) if (o !== e && good[o * 2 + (g.ea[o] === n ? 0 : 1)]) { on = true; break; }
        if (!on) { good[arc] = 0; changed = true; }
      }
    }
    for (let e = 0; e < E; e++) ok[e] = good[e * 2] | good[e * 2 + 1];
    // per junction: how many streets with traffic meet there, the first of them (the reference direction of a signal),
    // and the two largest road classes among them (the smaller the index, the larger the road)
    const N = g.nodeCount;
    this.nOk = new Uint8Array(N); this.nRoundabout = new Uint8Array(N); this.nRef = new Int32Array(N).fill(-1);
    this.nBest = new Uint8Array(N).fill(99); this.nBestEdge = new Int32Array(N).fill(-1); this.nSecond = new Uint8Array(N).fill(99);
    for (let n = 0; n < N; n++) for (const e of g.edgesAt(n)) {
      if (!ok[e]) continue;
      this.nOk[n]++;
      if ((g.eflags[e] & EDGE_ROUNDABOUT) && this.rules) this.nRoundabout[n] = 1;
      if (this.nRef[n] < 0) this.nRef[n] = e;
      const r = g.etype[e];
      if (r < this.nBest[n]) { this.nSecond[n] = this.nBest[n]; this.nBest[n] = r; this.nBestEdge[n] = e; } else if (r < this.nSecond[n]) this.nSecond[n] = r;
    }
    this.mx = new Float32Array(E); this.mz = new Float32Array(E);
    for (let e = 0; e < E; e++) { if (!ok[e]) continue; this.along(e, true, g.elen[e] / 2, P); this.mx[e] = P.x; this.mz[e] = P.z; }
  }

  // ---- geometry ---------------------------------------------------------------------------------------------

  private cum(e: number): Float32Array {
    let c = this.cums[e];
    if (!c) {
      const p = this.g.epts[e];
      c = new Float32Array(p.length / 2);
      for (let i = 2; i < p.length; i += 2) c[i / 2] = c[i / 2 - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      this.cums[e] = c;
    }
    return c;
  }

  /** Point and unit direction of travel `s` metres along an edge (beyond its ends: straight on). */
  private along(e: number, fwd: boolean, s: number, out: Pt): void {
    const p = this.g.epts[e], c = this.cum(e), n = c.length, len = c[n - 1];
    const sa = fwd ? s : len - s;
    let i = 1;
    while (i < n - 1 && c[i] < sa) i++;
    const l = c[i] - c[i - 1] || 1, t = (sa - c[i - 1]) / l;
    const ax = p[i * 2 - 2], az = p[i * 2 - 1], dx = (p[i * 2] - ax) / l, dz = (p[i * 2 + 1] - az) / l;
    out.x = ax + dx * l * t; out.z = az + dz * l * t;
    out.tx = fwd ? dx : -dx; out.tz = fwd ? dz : -dz;
  }

  /** The same, on the lane: `off` metres to the left of the direction of travel. */
  private lane(leg: Leg, s: number, out: Pt): void {
    this.along(leg.e, leg.fwd, s, out);
    out.x += out.tz * leg.off; out.z -= out.tx * leg.off;
  }

  private corner(a: Leg, b: Leg): number { return Math.min(CORNER, 0.45 * a.len, 0.45 * b.len); }

  /** Point `u` metres past the junction between two legs (negative: before it), rounding the corner between the lanes. */
  private pair(a: Leg, b: Leg, u: number, out: Pt): void {
    const R = this.corner(a, b);
    if (u <= -R) return this.lane(a, a.len + u, out);
    if (u >= R) return this.lane(b, u, out);
    this.lane(a, a.len - R, Q0); this.lane(b, R, Q2);
    const cross = Q0.tx * Q2.tz - Q0.tz * Q2.tx;
    let cx = (Q0.x + Q2.x) / 2, cz = (Q0.z + Q2.z) / 2;
    if (Math.abs(cross) > 0.2) {
      const k = Math.max(0, Math.min(2.5 * R, ((Q2.x - Q0.x) * Q2.tz - (Q2.z - Q0.z) * Q2.tx) / cross));
      cx = Q0.x + Q0.tx * k; cz = Q0.z + Q0.tz * k;
    }
    const t = (u + R) / (2 * R), m = 1 - t;
    out.x = m * m * Q0.x + 2 * m * t * cx + t * t * Q2.x;
    out.z = m * m * Q0.z + 2 * m * t * cz + t * t * Q2.z;
    let tx = m * (cx - Q0.x) + t * (Q2.x - cx), tz = m * (cz - Q0.z) + t * (Q2.z - cz);
    const l = Math.hypot(tx, tz);
    if (l < 1e-6) { tx = Q2.tx; tz = Q2.tz; } else { tx /= l; tz /= l; }
    out.tx = tx; out.tz = tz;
  }

  /** Where a vehicle is (or will be) `ds` metres further along its path. */
  pathPoint(v: Vehicle, ds: number, out: Pt): void {
    const s = v.s + ds, c = v.cur;
    if (v.next && c.len - s < this.corner(c, v.next)) return this.pair(c, v.next, s - c.len, out);
    if (v.prev && s < this.corner(v.prev, c)) return this.pair(v.prev, c, s, out);
    this.lane(c, s, out);
  }

  // ---- the road -----------------------------------------------------------------------------------------------

  private width(e: number): number {
    let w = this.widths.get(e);
    if (w === undefined) {
      const m = this.host.width(this.mx[e], this.mz[e]);
      w = m ?? DEFAULT_WIDTH[this.g.typeOf(e)] ?? 6;
      if (m !== null) this.widths.set(e, w);
    }
    return w;
  }

  /** How far left of the centre line this kind keeps on an edge. */
  laneOffset(e: number, kind: number): number {
    const off = this.laneOff(e, kind), row = this.host.rowLeft?.(this.mx[e], this.mz[e]) ?? null;
    // (N3-M1: past a row of parked cars, clear of their doors: they stand in the street's own lane, which was driven through them)
    return row === null ? off : Math.min(off, row - SIZE[kind].hw - ROW_GAP);
  }

  private laneOff(e: number, kind: number): number {
    const w = this.width(e), bike = kind === KIND.kapcai;
    if (this.g.isOneWay(e)) {
      if (!this.rules) return w >= 7.5 ? w / 4 + (bike ? 0.7 : 0) : bike ? Math.max(0, Math.min(0.8, w / 2 - 0.9)) : 0; // night 1
      return w >= 6.2 ? Math.min(2.5, w / 4) + (bike ? 0.65 : 0) : bike ? Math.max(0, Math.min(0.8, w / 2 - 0.9)) : 0;
    }
    const off = Math.min(2.3, Math.max(w / 4, Math.min(1.15, w / 2 - 0.95)));
    return bike ? off + Math.max(0, Math.min(0.7, w / 2 - off - 0.6)) : off;
  }

  private leg(e: number, fwd: boolean, kind: number): Leg { return { e, fwd, off: this.laneOffset(e, kind), len: this.g.elen[e] }; }
  private endNode(l: Leg): number { return l.fwd ? this.g.eb[l.e] : this.g.ea[l.e]; }

  /** May a vehicle at node `n` enter edge `e`? */
  private enterable(e: number, n: number): boolean { return this.good[e * 2 + (this.g.ea[e] === n ? 0 : 1)] === 1; }

  /** Pick the next edge at the end of a leg: mostly straight on and onto the larger road, never back the way it came. */
  private choose(l: Leg, kind: number): Leg | null {
    const g = this.g, n = this.endNode(l);
    this.along(l.e, l.fwd, l.len, P);
    const tx = P.tx, tz = P.tz;
    let total = 0;
    const opts: [number, boolean, number][] = [];
    const shutE = this.shutE, shutN = this.shutN;
    for (const e of g.edgesAt(n)) {
      if (e === l.e || !this.enterable(e, n)) continue;
      // (E7: never onto a closed street; a street that ends at a closed junction only where nothing else leads on)
      if (shutE && shutE[e]) continue;
      const fwd = g.ea[e] === n;
      this.along(e, fwd, 0, P);
      const straight = (1 + tx * P.tx + tz * P.tz) / 2;
      const w = (SPEED[g.typeOf(e)] - 4) * (0.2 + 0.8 * straight * straight) * (shutN && shutN[fwd ? g.eb[e] : g.ea[e]] ? 0.02 : 1);
      opts.push([e, fwd, w]); total += w;
    }
    if (!opts.length) return null;
    let r = this.rand() * total;
    for (const [e, fwd, w] of opts) { if ((r -= w) <= 0) return this.leg(e, fwd, kind); }
    const o = opts[opts.length - 1];
    return this.leg(o[0], o[1], kind);
  }

  private specOf(n: number): SignalSpec | false | null {
    let s = this.sigSpecs.get(n);
    if (s !== undefined) return s;
    if (this.host.signalSpec) {
      const spec = this.host.signalSpec(this.g.nx[n], this.g.nz[n]);
      if (spec === null) return null;
      this.sigSpecs.set(n, spec);
      return spec;
    }
    const m = this.host.signal(this.g.nx[n], this.g.nz[n]);
    if (m === null) return null;
    if (!m) { this.sigSpecs.set(n, false); return false; }
    const ref = this.nRef[n];
    let refAngle = 0;
    if (ref >= 0) { this.along(ref, this.g.ea[ref] === n, 0, P); refAngle = Math.atan2(P.tx, P.tz); }
    s = { jctId: n, refAngle };
    this.sigSpecs.set(n, s);
    return s;
  }

  private isSignal(n: number): boolean {
    return !!this.specOf(n);
  }

  /** 'green' | 'amber' | 'red' for traffic arriving at signal node `n` along edge `e`. */
  signalState(n: number, e: number): 'green' | 'amber' | 'red' {
    const spec = this.specOf(n);
    if (!spec) { this.redFor = 0; return 'green'; }
    this.along(e, this.g.ea[e] === n, 0, P);
    const group = signalPhaseGroup(Math.atan2(P.tx, P.tz), spec.refAngle, spec.crossAngle);
    const { state, redFor } = junctionSignalAt(this.time, spec.jctId, group);
    this.redFor = redFor;
    return state;
  }
  /** Seconds the signal last asked about (signalState) has been red; 0 while it is green or amber. */
  redFor = 0;

  /**
   * E8a (fines): the light for traffic arriving at node `n` along edge `e`: its aspect, seconds it has been red, and its
   * junction (every node of one junction's box shares it); null where `n` has no signal (or its data has not loaded).
   */
  signalAt(n: number, e: number): { state: 'green' | 'amber' | 'red'; redFor: number; jct: number } | null {
    const spec = this.specOf(n);
    if (!spec) return null;
    const state = this.signalState(n, e);
    return { state, redFor: this.redFor, jct: spec.jctId };
  }

  /** Arc-length distance (m) along the clockwise roundabout ring from circulating vehicle `w` to `targetNode`, or Infinity. */
  private ringDistToNode(w: Vehicle, targetNode: number): number {
    const g = this.g;
    if (!(g.eflags[w.cur.e] & EDGE_ROUNDABOUT)) return Infinity;
    if (w.prev && (g.eflags[w.prev.e] & EDGE_ROUNDABOUT) && this.endNode(w.prev) === targetNode && w.s < 6.5) return 0;
    let node = this.endNode(w.cur), dist = w.cur.len - w.s;
    if (node === targetNode) return dist;
    for (let hop = 0; hop < 4 && dist < 48; hop++) {
      let nextEdge = -1;
      for (const e of g.edgesAt(node)) {
        if ((g.eflags[e] & EDGE_ROUNDABOUT) && g.ea[e] === node) { nextEdge = e; break; }
      }
      if (nextEdge < 0) break;
      dist += g.elen[nextEdge];
      node = g.eb[nextEdge];
      if (node === targetNode) return dist;
    }
    return Infinity;
  }


  /** Sharp bends of an edge's own shape: [metres from node a, ...]. */
  private bendsOf(e: number): number[] {
    let b = this.bends[e];
    if (!b) {
      b = [];
      const p = this.g.epts[e], c = this.cum(e);
      for (let i = 1; i < c.length - 1; i++) {
        const ax = p[i * 2] - p[i * 2 - 2], az = p[i * 2 + 1] - p[i * 2 - 1], bx = p[i * 2 + 2] - p[i * 2], bz = p[i * 2 + 3] - p[i * 2 + 1];
        const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
        if (la > 0.5 && lb > 0.5 && (ax * bx + az * bz) / (la * lb) < 0.86) b.push(c[i]);
      }
      this.bends[e] = b;
    }
    return b;
  }

  // ---- the vehicles -------------------------------------------------------------------------------------------

  private conflict(a: Holder, from: number, to: number): boolean {
    if (a.from === from) return false; // the same approach: one behind the other
    return !(a.to === from && a.from === to); // straight through against each other does not cross
  }

  /** Speed limit set by the junction ahead, and why. */
  private junction(v: Vehicle, limit: number): number {
    const c = v.cur, d = c.len - v.s, n = this.endNode(c);
    v.why = '';
    if (d > 70) return limit;
    // E7: a closed junction ahead, or the way on closed: wait well short of it (the front clear of the closed street)
    if (this.shutN) {
      if (v.next && this.shutE![v.next.e]) v.next = this.choose(c, v.kind) ?? v.next;
      if (this.shutN[n] || (v.next && this.shutE![v.next.e])) {
        const room = d - Math.min(9, c.len * 0.45);
        if (room >= -0.6) {
          v.why = 'hold';
          return Math.min(limit, room <= 0.3 ? 0 : Math.sqrt(2 * B_EASY * (room - 0.3)));
        }
      }
    }
    let cap = limit;
    // the corner itself
    if (v.next) {
      this.along(c.e, c.fwd, c.len, P);
      const tx = P.tx, tz = P.tz;
      this.along(v.next.e, v.next.fwd, 0, P);
      const cos = tx * P.tx + tz * P.tz;
      if (cos < 0.9) {
        const turn = cos < 0.5 ? 4.2 : 6.5, k = Math.sqrt(turn * turn + 2 * B_EASY * Math.max(0, d - 6));
        if (k < cap) { cap = k; v.why = 'turn'; }
      }
    } else {
      const k = Math.sqrt(2 * B_EASY * Math.max(0, d - 4));
      if (k < cap) { cap = k; v.why = 'turn'; }
    }
    const g = this.g;
    const startN = c.fwd ? g.ea[c.e] : g.eb[c.e];
    const startSpec = this.specOf(startN), endSpec = this.specOf(n);
    // N2-M3 junction boxes (signals.json): every node of one junction shares its signal. A vehicle stops at the first
    // node it reaches, even where that node is only a split of the road (two edges), and never again inside the box.
    const boxes = !!this.host.signalSpec;
    const inBox = boxes && !!startSpec && !!endSpec && startSpec.jctId === endSpec.jctId;
    const entering = !!endSpec && !inBox && (boxes || this.nOk[n] >= 3);
    const onRing = (g.eflags[c.e] & EDGE_ROUNDABOUT) !== 0;
    const atRb = this.nRoundabout[n] === 1;
    // The signal at the end of a short next street: there is no room to stop for it once on that street.
    if (v.next && v.next.len < 45) {
      const nl = v.next, n2 = this.endNode(nl), n2Spec = this.specOf(n2);
      if (n2Spec && (boxes || this.nOk[n2] >= 3) && (!endSpec || endSpec.jctId !== n2Spec.jctId)) {
        const room2 = d + nl.len - Math.min(7, nl.len * 0.4), st = this.signalState(n2, nl.e);
        if (st === 'red' || (st === 'amber' && room2 > (v.v * v.v) / (2 * 3.2))) {
          const k = room2 <= 0.3 ? 0 : Math.sqrt(2 * B_EASY * (room2 - 0.3));
          if (k < cap) { cap = k; v.why = 'signal'; }
        }
      }
    }
    if (this.nOk[n] < 3 && !atRb && !entering) return cap;
    const line = Math.min(7, c.len * 0.4), room = d - line;
    if (room < -0.6 || v.holds === n) return cap; // already in the junction: clear it
    let stop: '' | 'signal' | 'yield' = '';
    const to = v.next ? v.next.e : -1;
    if (endSpec) {
      // (inside the box the signal already let this vehicle in: clear the junction, as at night 1's signal nodes)
      if (entering) {
        const st = this.signalState(n, c.e);
        if (st === 'red' || (st === 'amber' && room > (v.v * v.v) / (2 * 3.2))) stop = 'signal';
      }
    } else if (atRb) {
      // N2-M3 roundabout priority: vehicles already circulating on the ring have right-of-way; entry arms give way.
      const held = this.holders.get(n);
      const patience = v.waited > 20 ? 0 : v.waited > 8 ? 0.45 : 1;
      if (!onRing) {
        if (room < 18) cap = Math.min(cap, Math.sqrt(14 + 2 * B_EASY * Math.max(0, room)));
        if (held) for (const h of held) if (h.id !== v.id && this.time - h.t < 12 * patience && this.conflict(h, c.e, to)) stop = 'yield';
        if (!stop && patience > 0) {
          for (const w of this.vehicles) {
            if (w === v || w.dead) continue;
            const rd = this.ringDistToNode(w, n);
            if (rd < Math.max(30, w.v * 4.8) * patience && (w.v > 0.4 || rd < 10)) { stop = 'yield'; break; }
          }
        }
      } else if (held) {
        // Only yield on the ring if another vehicle has already physically entered `n` within the last 3 s.
        for (const h of held) if (h.id !== v.id && this.time - h.t < 3 && this.conflict(h, c.e, to)) stop = 'yield';
      }
    } else {
      const rank = g.etype[c.e];
      const best = this.nBestEdge[n] === c.e ? this.nSecond[n] : this.nBest[n];
      const held = this.holders.get(n);
      // (a driver who has waited long takes a smaller gap, and after 20 s edges out: the others brake for it)
      const patience = v.waited > 20 ? 0 : v.waited > 8 ? 0.4 : 1;
      if (held) for (const h of held) if (h.id !== v.id && this.time - h.t < 12 * patience && this.conflict(h, c.e, to)) stop = 'yield';
      if (!stop && rank > best && patience > 0) {
        // from the smaller road: wait for a gap in everything that is coming
        if (room < 14) cap = Math.min(cap, Math.sqrt(16 + 2 * B_EASY * Math.max(0, room)));
        for (const w of this.vehicles) {
          if (w === v || w.dead || w.cur.e === c.e || this.endNode(w.cur) !== n) continue;
          const dw = w.cur.len - w.s;
          if (dw < Math.max(26, w.v * 5) * patience && (w.v > 0.6 || w.holds === n) && this.g.etype[w.cur.e] < rank) { stop = 'yield'; break; }
        }
      }
    }
    if (stop) {
      const k = room <= 0.3 ? 0 : Math.sqrt(2 * B_EASY * (room - 0.3));
      if (k < cap) { cap = k; v.why = stop; }
    } else if (room < Math.max(2, v.v * 1.6) && !this.isSignal(n)) {
      // let in: the junction is this vehicle's until it has left it
      this.release(v); // (a short street: the junction behind may still be held)
      let held = this.holders.get(n);
      if (!held) this.holders.set(n, (held = []));
      held.push({ id: v.id, from: c.e, to, t: this.time });
      v.holds = n;
    }
    return cap;
  }

  private release(v: Vehicle): void {
    if (v.holds < 0) return;
    const held = this.holders.get(v.holds);
    if (held) {
      const i = held.findIndex((h) => h.id === v.id);
      if (i >= 0) held.splice(i, 1);
      if (!held.length) this.holders.delete(v.holds);
    }
    v.holds = -1;
  }

  /** Speed limit set by whatever is in the path ahead. */
  private follow(v: Vehicle, limit: number, obstacles: readonly Obstacle[]): number {
    const half = SIZE[v.kind].half, hw = SIZE[v.kind].hw, look = half + 4 + v.v * 2.4;
    // the path ahead as a polyline from the front bumper
    const px = this.fx, pz = this.fz, pd = this.fd;
    let n = 0;
    for (let i = -1; i < SAMPLE.length; i++) {
      const d = half + (i < 0 ? 0 : SAMPLE[i]);
      this.pathPoint(v, d, P);
      px[n] = P.x; pz[n] = P.z; pd[n++] = d;
      if (d > look) break;
    }
    /** Distance along the path at which a circle (x, z, r) is met, or Infinity. */
    const meet = (x: number, z: number, r: number): number => {
      for (let i = 1; i < n; i++) {
        const ax = px[i - 1], az = pz[i - 1], vx = px[i] - ax, vz = pz[i] - az, l2 = vx * vx + vz * vz;
        if (l2 < 1e-6) continue;
        const t = ((x - ax) * vx + (z - az) * vz) / l2;
        if (t <= 0 && i === 1) continue; // beside or behind the front bumper
        const c = t < 0 ? 0 : t > 1 ? 1 : t, dx = x - ax - vx * c, dz = z - az - vz * c;
        if (dx * dx + dz * dz < r * r) return pd[i - 1] + (pd[i] - pd[i - 1]) * c;
      }
      return Infinity;
    };
    const hx = Math.sin(v.heading), hz = Math.cos(v.heading), reach = look + 8;
    let gap = Infinity, lead = 0;
    v.blocker = 0;
    for (const w of this.vehicles) {
      if (w === v || w.dead || (v.ghost > 0 && v.through.includes(w.id)) || Math.abs(w.x - v.x) > reach || Math.abs(w.z - v.z) > reach) continue;
      const wh = SIZE[w.kind], r = wh.hw + hw * 0.6 + 0.15, wx = Math.sin(w.heading), wz = Math.cos(w.heading);
      // a vehicle is long: its middle and both ends
      let d = Infinity;
      for (let k = -0.7; k < 0.8; k += 0.7) d = Math.min(d, meet(w.x + wx * wh.half * k, w.z + wz * wh.half * k, r));
      const g = d - half - wh.half * 0.3 - 1.3;
      if (g < gap) { gap = g; v.blocker = w.id; lead = w.v * Math.max(0, wx * hx + wz * hz); }
    }
    let other = false;
    if (v.past <= 0) for (const o of obstacles) {
      if (Math.abs(o.x - v.x) > reach || Math.abs(o.z - v.z) > reach) continue;
      const g = meet(o.x, o.z, o.r + hw + 0.2) - half - o.r - 1.3;
      if (g < gap) { gap = g; v.blocker = 0; other = true; lead = Math.max(0, o.vx * hx + o.vz * hz); }
    }
    // (something left standing in the road, a parked car or a player who will not move: after 12 s the driver edges past)
    const before = v.held;
    v.held = other && v.v < 0.15 ? v.held + this.step : 0;
    // (N1-M7: a driver kept waiting by the player sounds the horn after five seconds)
    if (before <= 5 && v.held > 5 && this.onHorn) this.onHorn(v);
    if (v.held > 12) { v.held = 0; v.past = 5; }
    if (gap === Infinity) return v.past > 0 ? Math.min(limit, 3) : limit;
    return Math.min(limit, gap <= 0 ? 0 : Math.sqrt(lead * lead + 2 * B_FOLLOW * gap));
  }

  private place(v: Vehicle, dt: number, snap: boolean): void {
    this.pathPoint(v, 0, P);
    v.x = P.x; v.z = P.z;
    const target = Math.atan2(P.tx, P.tz), h = this.host;
    if (snap) { v.heading = target; v.y = v.gy = h.ground(v.x, v.z, v.y); v.pitch = v.gp = 0; return; }
    // the body turns toward the direction of its lane (which steps sideways at each bend of the centre line)
    v.heading += Math.atan2(Math.sin(target - v.heading), Math.cos(target - v.heading)) * Math.min(1, dt * 10);
    // The ground is the dear part on a phone: it is looked up every second frame (every fourth without pitch), each
    // vehicle in its turn, and the body eases to it.
    if ((this.frame + v.id) % (this.pitch ? 2 : 4) === 0) {
      v.gy = h.ground(v.x, v.z, v.y + 0.5);
      if (this.pitch) {
        const sx = Math.sin(v.heading) * 1.25, sz = Math.cos(v.heading) * 1.25;
        v.gp = Math.atan2(h.ground(v.x + sx, v.z + sz, v.y + 0.9) - h.ground(v.x - sx, v.z - sz, v.y + 0.9), 2.5);
      }
    }
    const k = Math.min(1, dt * 12);
    v.y += (v.gy - v.y) * k;
    v.pitch += (v.gp - v.pitch) * k;
  }

  /** N3-M1: the names of the main roads that pass within BUSY_NEAR of (x, z) ('' for one without a name), or null. */
  private mainRoadNear(x: number, z: number): Set<string> | null {
    const g = this.g, out = new Set<string>();
    if (!this.mains) { this.mains = []; for (let e = 0; e < g.edgeCount; e++) if (this.ok[e] && MAIN.includes(g.typeOf(e))) this.mains.push(e); }
    for (const e of this.mains) {
      const p = g.epts[e], reach = BUSY_NEAR + g.elen[e]; // (its middle is no farther from any of its points than its length)
      if (Math.abs(this.mx[e] - x) > reach || Math.abs(this.mz[e] - z) > reach) continue;
      for (let i = 2; i < p.length; i += 2) {
        const ax = p[i - 2], az = p[i - 1], vx = p[i] - ax, vz = p[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
        if (Math.hypot(ax + vx * t - x, az + vz * t - z) < BUSY_NEAR) { out.add(g.nameOf(e) ?? ''); break; }
      }
    }
    return out.size ? out : null;
  }

  /** Put one vehicle on the road near the focus. Returns it, or null when no free place was found. */
  spawn(fx: number, fz: number, o: FillOptions, rMin = o.rMin): Vehicle | null {
    const g = this.g;
    if (Math.hypot(fx - this.poolAt[0], fz - this.poolAt[1]) > 40 || this.poolAt[2] !== o.rMax) {
      this.poolAt = [fx, fz, o.rMax];
      this.pool = [];
      this.poolCum = [];
      this.poolTotal = 0;
      const r = o.rMax + 60, busy = this.busyNear;
      for (let e = 0; e < g.edgeCount; e++) {
        if (this.ok[e] && g.elen[e] >= 18 && !(g.eflags[e] & EDGE_BRIDGE) && Math.abs(this.mx[e] - fx) < r && Math.abs(this.mz[e] - fz) < r) {
          this.pool.push(e);
          let w = this.rules ? (POOL_WEIGHT[g.typeOf(e)] ?? 1) * (0.6 + 0.01 * Math.min(g.elen[e], 90)) : 1; // night 1: every edge alike
          if (busy && MAIN.includes(g.typeOf(e)) && busy.has(g.nameOf(e) ?? '')) w *= BUSY_WEIGHT;
          this.poolTotal += w;
          this.poolCum.push(this.poolTotal);
        }
      }
    }
    if (!this.pool.length) return null;
    let total = 0;
    for (const k of o.kinds) total += k;
    for (let attempt = 0; attempt < 6; attempt++) {
      const target = this.rand() * this.poolTotal;
      let lo = 0, hi = this.poolCum.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (this.poolCum[mid] < target) lo = mid + 1; else hi = mid;
      }
      const e = this.pool[lo], len = g.elen[e];
      if (this.shutE && this.shutE[e]) continue; // (E7: nothing appears on a closed street)
      const fwd = !this.good[e * 2 + 1] || (this.good[e * 2] === 1 && this.rand() < 0.5), s = 8 + this.rand() * (len - 16);
      let kind = 0, r = this.rand() * total;
      for (; kind < o.kinds.length - 1; kind++) if ((r -= o.kinds[kind]) <= 0) break;
      const cur = this.leg(e, fwd, kind);
      this.lane(cur, s, P);
      const x = P.x, z = P.z, d = Math.hypot(x - fx, z - fz);
      if (d < rMin || d > o.rMax || !this.host.loaded(x, z)) continue;
      if (this.vehicles.some((w) => Math.hypot(w.x - x, w.z - z) < 16)) continue;
      const v: Vehicle = {
        id: this.nextId++, kind, tint: Math.floor(this.rand() * o.tints), prev: null, cur, next: this.choose(cur, kind), s,
        v: 0, pace: 0.82 + this.rand() * 0.3, x, y: -1e6, z, heading: 0, pitch: 0, gy: 0, gp: 0, braking: false, why: '', stuck: 0, ghost: 0, through: [], blocker: 0, waited: 0, held: 0, past: 0, holds: -1, dead: false, cap: 0, since: this.rand() * THINK, halt: 0, horn: -1,
      };
      // (it appears already moving, but never too fast to stop at the junction ahead)
      v.v = v.cap = Math.min((SPEED[g.typeOf(e)] ?? 8) * v.pace * 0.7, Math.sqrt(2 * B_EASY * Math.max(0, len - s - Math.min(7, len * 0.4) - 1)));
      this.place(v, 0, true);
      this.vehicles.push(v);
      return v;
    }
    return null;
  }

  /**
   * Advance the traffic by dt seconds round the focus. `obstacles` are the walkers and the player. `fresh` fills the
   * ring from close by (the first fill, and after the player has been moved somewhere else).
   */
  update(dt: number, fx: number, fz: number, o: FillOptions, obstacles: readonly Obstacle[] = [], fresh = false): void {
    this.time += dt; this.frame++;
    if (o.busy) {
      if (Math.hypot(fx - this.busyAt[0], fz - this.busyAt[1]) > 25) { this.busyAt = [fx, fz]; this.busyNear = this.mainRoadNear(fx, fz); }
      if (this.busyNear) o = { ...o, rMax: Math.max(o.rMin + 30, o.rMax * o.busy), far: o.far * o.busy };
    }
    const g = this.g, list = this.vehicles;
    for (const v of list) {
      if (v.ghost > 0) v.ghost -= dt;
      if (v.past > 0) v.past -= dt;
      v.since += dt;
      if (v.since >= THINK) {
        this.step = v.since; v.since = 0;
        const type = g.typeOf(v.cur.e), free = (SPEED[type] ?? 8) * v.pace * (v.kind === KIND.kapcai ? 1.06 : 1);
        let cap = free;
        // bends of the street itself
        const bends = this.bendsOf(v.cur.e), sa = v.cur.fwd ? v.s : v.cur.len - v.s;
        for (const b of bends) {
          const ahead = v.cur.fwd ? b - sa : sa - b;
          if (ahead > -2 && ahead < 30) cap = Math.min(cap, Math.sqrt(25 + 2 * B_EASY * Math.max(0, ahead - 3)));
        }
        cap = this.junction(v, cap);
        const f = this.follow(v, cap, obstacles);
        if (f < cap) { cap = f; v.why = 'follow'; }
        v.cap = cap;
        // A deadlock is broken by letting one vehicle through: only a real one, where the chain of who waits for whom
        // comes back to this vehicle (a queue at a red light or behind a parked car is not a deadlock).
        // S1: only one vehicle of the ring is let through, and only through the ring: it still brakes for the others
        // (two vehicles merged side by side at a red light were both let through, into the one waiting at the line).
        let ring: Vehicle[] | null = null;
        if (v.v < 0.15 && v.why === 'follow' && v.blocker) {
          const chain: Vehicle[] = [];
          let w = list.find((q) => q.id === v.blocker);
          for (let hop = 0; hop < 6 && w && w.v < 0.15 && w.why === 'follow' && w.blocker; hop++) {
            chain.push(w);
            if (w.blocker === v.id) { ring = chain; break; }
            const next = w.blocker;
            w = list.find((q) => q.id === next);
          }
        }
        if (ring) {
          v.stuck += this.step;
          if (v.stuck > 8) {
            v.stuck = 0; v.ghost = 3.5; v.through = ring.map((w) => w.id);
            for (const w of ring) w.stuck = 0;
          }
        } else v.stuck = 0;
      }
      // N1-M7: run into by the player: it stands for a moment, its driver hoots, then it drives on past whatever is in the way
      if (v.halt > 0) {
        v.halt -= dt;
        if (v.horn >= 0 && (v.horn -= dt) < 0) { v.horn = -1; this.onHorn?.(v); }
        if (v.halt <= 0) { v.past = Math.max(v.past, 6); v.held = 0; }
      }
      const cap = v.halt > 0 ? 0 : v.cap;
      v.braking = cap < v.v - 0.25 || (cap < 0.3 && v.v < 0.3);
      if (cap > v.v) v.v = Math.min(cap, v.v + ACCEL * (v.kind === KIND.kapcai ? 1.35 : 1) * dt);
      else v.v = Math.max(cap, v.v - B_MAX * dt);
      v.waited = v.v < 0.3 && v.why === 'yield' ? v.waited + dt : v.v > 2 ? 0 : v.waited;
      v.s += v.v * dt;
      if (v.s >= v.cur.len) {
        // (E7: the last resort: one that reached a closed street after all leaves the traffic, it never drives onto it)
        if (!v.next || (this.shutE && this.shutE[v.next.e])) { v.dead = true; continue; }
        v.s -= v.cur.len;
        v.prev = v.cur; v.cur = v.next; v.next = this.choose(v.cur, v.kind);
      }
      if (v.holds >= 0 && v.prev && this.endNode(v.prev) === v.holds && v.s > 6) this.release(v);
      this.place(v, dt, false);
      if (this.shutE && this.shutE[v.cur.e]) this.intrusions++;
      // (whether it is still wanted is looked at every eighth frame, each vehicle in its turn)
      if (((this.frame + v.id) & 7) === 0 && (Math.hypot(v.x - fx, v.z - fz) > o.far || !this.host.loaded(v.x, v.z))) v.dead = true;
    }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].dead) { this.release(list[i]); list.splice(i, 1); }
    // stale permissions (their holder left the map some other way): swept once a second
    if (this.holders.size && this.time - this.swept > 1) {
      this.swept = this.time;
      for (const [n, held] of this.holders) { const keep = held.filter((h) => this.time - h.t < 12); if (keep.length) this.holders.set(n, keep); else this.holders.delete(n); }
    }
    const tries = fresh ? o.want * 3 : 2;
    for (let i = 0; i < tries && list.length < o.want; i++) this.spawn(fx, fz, o, fresh ? Math.min(o.rMin, 24) : o.rMin);
  }

  /** N1-M7: called when an ambient driver sounds the horn (the game plays it from where the vehicle is). */
  onHorn: ((v: Vehicle) => void) | null = null;

  /**
   * N1-M7: the player's vehicle ran into this one at `speed` m/s (closing). It stops and stands for a few seconds, its
   * driver hoots after a moment, and then it drives on.
   */
  bump(v: Vehicle, speed: number): void {
    if (v.halt > 0) return;
    v.halt = 2 + Math.min(3, speed * 0.4);
    v.horn = 0.35;
    v.v = 0;
  }

  /**
   * N1-M7: the player sounds the horn at (x, z), facing (hx, hz). Drivers standing behind the player's vehicle or person
   * within 30 m ahead stop waiting and edge past. Returns how many reacted.
   */
  honk(x: number, z: number, hx: number, hz: number): number {
    let n = 0;
    for (const v of this.vehicles) {
      const dx = v.x - x, dz = v.z - z, d = Math.hypot(dx, dz);
      if (d > 30 || d < 0.5 || (dx * hx + dz * hz) / d < 0.5) continue;
      if (v.v < 0.5 && v.held > 0.5 && v.past <= 0) { v.past = 5; v.held = 0; n++; }
    }
    return n;
  }

  /**
   * Street cars: this vehicle leaves the traffic now (a friendly driver has lent it to the player, who drives it from
   * where it stands). Its junction permission is given back; the ring is refilled by the usual spawning. False when it
   * is not (or no longer) in the traffic.
   */
  remove(v: Vehicle): boolean {
    const i = this.vehicles.indexOf(v);
    if (i < 0) return false;
    this.release(v);
    v.dead = true;
    this.vehicles.splice(i, 1);
    return true;
  }

  // ---- closures (E7 time trials; E12 event streets) ----------------------------------------------------------------

  /**
   * E7: keep the traffic off these edges (drive-graph edge indices) until `open(id)`. Their junctions close with them:
   * a vehicle bound for one waits at the end of its street, short of the junction, and goes on once it opens (or turns
   * off earlier, if its street leads elsewhere). Vehicles already on a closed edge leave the traffic at once. Closures
   * add up (two may share an edge); closing an id again replaces its edges. Returns how many vehicles were removed.
   */
  close(id: string, edges: readonly number[]): number {
    if (this.closures.has(id)) this.open(id);
    const g = this.g;
    const se = (this.shutE ??= new Uint16Array(g.edgeCount)), sn = (this.shutN ??= new Uint16Array(g.nodeCount));
    const list = [...new Set(edges.filter((e) => e >= 0 && e < g.edgeCount))];
    this.closures.set(id, list);
    for (const e of list) { se[e]++; sn[g.ea[e]]++; sn[g.eb[e]]++; }
    let removed = 0;
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (se[v.cur.e]) { this.release(v); v.dead = true; this.vehicles.splice(i, 1); removed++; }
      else if (v.next && se[v.next.e]) v.next = this.choose(v.cur, v.kind) ?? v.next;
    }
    return removed;
  }

  /** E7: lift a closure (unknown ids are ignored). With none left, the traffic runs exactly as without closures. */
  open(id: string): void {
    const list = this.closures.get(id);
    if (!list || !this.shutE || !this.shutN) return;
    this.closures.delete(id);
    const g = this.g;
    for (const e of list) { this.shutE[e]--; this.shutN[g.ea[e]]--; this.shutN[g.eb[e]]--; }
    if (!this.closures.size) { this.shutE = null; this.shutN = null; }
  }

  /** E7: is this edge closed to the traffic now? */
  isClosed(e: number): boolean { return !!this.shutE && this.shutE[e] > 0; }
  /** E7: the ids of the closures in force. */
  get closed(): string[] { return [...this.closures.keys()]; }

  /** A new budget: remove the kinds that are no longer drawn and whatever is over the number wanted. */
  trim(kinds: readonly number[], max: number): void {
    const list = this.vehicles;
    for (let i = list.length - 1; i >= 0; i--) if (!(kinds[list[i].kind] > 0) || i >= max) { this.release(list[i]); list.splice(i, 1); }
  }

  clear(): void {
    this.vehicles.length = 0;
    this.holders.clear();
  }
}
