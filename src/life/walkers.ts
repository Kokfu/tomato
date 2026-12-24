// N1-M6 part B: people on the footpaths and five-foot ways of the whole city.
//
// Pure TypeScript (no three.js, no DOM). A walker exists only near the player. Each one is given a short route when it
// appears and walks it to and fro, pausing at the ends; some just stand. Routes come from the loaded chunk data:
//   - the footpath beside a mapped carriageway (N1-M4 lays it kerb + 1.6 m beside the larger roads; beside a small
//     street people walk on the verge behind the drain),
//   - a mapped pedestrian street, footway or path,
//   - the five-foot way behind a shophouse frontage (the edges the streetscape pass marked as street fronts).
// A route is kept only where a standing person is clear of walls, piers, parked cars and water, so nobody walks
// through a building. Who walks where is invented; nothing here is surveyed (docs/LIMITATIONS.md).
import { CHUNK_SIZE, QUANT } from '../world/config.ts';
import { ROAD_TYPES } from '../world/types.ts';
import type { ChunkData, RoadData } from '../world/types.ts';
import { ARCADE_DEPTH, edgeOutward } from '../world/arch/frontage.ts';
import { DODGE, along, inTheWay, outOfBody, waysOut } from './dodge.ts';
import type { Dodge, Threat } from './dodge.ts';
import { LANE_STEP, LEDGE, arcadeLane, indiaLanes } from './lanes.ts';

export interface WalkerHost {
  /** Loaded chunk data, or undefined. */
  chunk(cx: number, cz: number): ChunkData | undefined;
  /** Height of the walkable surface under feet at height y. */
  ground(x: number, z: number, y: number): number;
  /** True where a standing person is on loaded ground, outside every wall, pier, parked vehicle and the water. */
  clear(x: number, z: number, y: number): boolean;
  /**
   * N3-M1 (`peopled`): how a person standing at (x, z), feet at height y, is seen from the player's place at (fx, fz):
   * behind a wall, or in the open, and whether the camera is turned to them.
   */
  view?(fx: number, fz: number, x: number, z: number, y: number): { open: boolean; onScreen: boolean };
}

export interface Walker {
  id: number;
  /** Route [x, z, ...], the distance of each point from the first, and its length. */
  pts: Float32Array;
  cum: Float32Array;
  len: number;
  s: number;
  dir: 1 | -1;
  /** Walking pace and speed now, m/s. */
  pace: number;
  v: number;
  wait: number;
  /** A standing figure (never walks). */
  stand: boolean;
  /** On a five-foot way. */
  arcade: boolean;
  x: number; y: number; z: number;
  /** The ground height last looked up (the walker eases to it). */
  gy: number;
  heading: number;
  /** Walk cycle, 0..1. */
  phase: number;
  /** Seed of the clothes, and body height in metres. */
  look: number;
  height: number;
  dead: boolean;
  /** N3-M1: how many looks in a row found it far out of the player's sight (it leaves, and another comes where people are seen). */
  unseen?: number;
  /** N3-M4: out of its route, for the player's vehicle or a horn (dodge.ts). */
  dodge?: Dodge | null;
}

export interface WalkOptions {
  want: number;
  rMin: number; rMax: number; far: number;
}

/** Lateral position of a walker beside a road of this class, metres beyond the carriageway edge (null: nobody walks it). */
const BESIDE: Record<string, number | null> = {
  motorway: null, trunk: 0.95, primary: 0.95, secondary: 0.95, tertiary: 0.88, residential: 1.45, service: 0.5,
  stream: null, rail: null,
};
const STEP = 2, MIN_RUN = 9, MAX_RUN = 70, TURN = 4.5, ACCEL = 2.2, STRIDE = 1.45;
/**
 * N3-M1: the same number of walkers, where the player sees them. Of the places for a new one, only these shares are taken:
 * behind a wall (more of them ahead, where the player is about to come round the corner), and behind the camera. Nobody
 * appears in plain view nearer than POP metres, or this share of their ring when that is less.
 */
const HIDDEN_SHARE = 0.2, HIDDEN_AHEAD = 0.5, BACK_SHARE = 0.35, POP = 45, POP_RING = 0.5;
/** N3-M1: how many of the walkers along a shop front keep to the street's side of its columns, and those routes' keys. */
const LEDGE_SHARE = 0.4, LEDGE_KEY = -500_000;
/** N3-M1: so much of a long front's ledge is looked at for a walk, somewhere along it (m): one route is worked out in one frame. */
const LEDGE_RUN = 45;
/** N3-M1: so long someone who stepped aside waits for a vehicle that stands on their way back (s). */
const KEPT = 2;
/** N3-M1: a carriageway this far to the right of a road's right-hand edge makes that edge a median (m; the first: the route is on one itself). */
const MEDIAN = [0, 3, 6, 9, 12];
/** N3-M1: how many routes of a chunk are drawn, to take the one nearest the place asked for. */
const DRAWS = 5;
/** N3-M1: above 1, more of the walkers are wanted near the player than at the edge of their ring. */
const NEARER = 1.7;
/**
 * N3-M1: a walker is looked for every LOOK frames, and leaves, never in view, to come again elsewhere: after LOOKS_AHEAD
 * looks in a row behind a wall more than AHEAD metres ahead; after LOOKS_BACK behind the camera, more than BACK metres off,
 * or more than BACK_WALL when a wall hides it too.
 */
const LOOK = 64, LOOKS_AHEAD = 8, AHEAD = 45, LOOKS_BACK = 2, BACK = 28, BACK_WALL = 20;
/** N3-M1: how many of the walkers of a chunk with walks laid by hand take one, and the keys these are remembered by. */
const LANE_SHARE = 0.45, LANE_KEY = -1_000_000;
/** Points of one route that are tested against the collision world (the first 190 m of a long street). */
const MAX_SAMPLES = 96;

/** Per chunk: the roads and street fronts people may walk along, and the routes already worked out (null: none there). */
interface ChunkLists { roads: number[]; fronts: [number, number][]; runs: Map<number, Float32Array | null>; /** N3-M1: walks laid by hand (lanes.ts). */ lanes: number[][] }

/** Longest stretch of consecutive `true`, as [first, last] indices (or null). */
function longestRun(ok: boolean[]): [number, number] | null {
  let best: [number, number] | null = null, a = -1;
  for (let i = 0; i <= ok.length; i++) {
    if (i < ok.length && ok[i]) { if (a < 0) a = i; continue; }
    if (a >= 0 && (!best || i - 1 - a > best[1] - best[0])) best = [a, i - 1];
    a = -1;
  }
  return best;
}

/** Distance from (x, z) to the segment a-b. */
function segDist(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(ax + vx * t - x, az + vz * t - z);
}

/** Distance from (x, z), world metres, to a road's line (in the chunk's units: only compared). */
function roadDist(data: ChunkData, r: RoadData, x: number, z: number): number {
  const lx = (x - data.cx * CHUNK_SIZE) * QUANT, lz = (z - data.cz * CHUNK_SIZE) * QUANT, p = r.p;
  let best = Infinity;
  for (let i = 2; i < p.length; i += 2) best = Math.min(best, segDist(lx, lz, p[i - 2], p[i - 1], p[i], p[i + 1]));
  return best;
}

/** Index of the point of [x, z, ...] nearest to (x, z). */
function nearestPoint(pts: Float32Array, x: number, z: number): number {
  let k = 0, best = Infinity;
  for (let i = 0; i < pts.length; i += 2) { const q = Math.hypot(pts[i] - x, pts[i + 1] - z); if (q < best) { best = q; k = i / 2; } }
  return k;
}

/** Turn a walker toward a bearing at TURN rad/s; returns what is left to turn. */
function turnTo(w: Walker, target: number, dt: number): number {
  const dy = Math.atan2(Math.sin(target - w.heading), Math.cos(target - w.heading)), by = Math.max(-TURN * dt, Math.min(TURN * dt, dy));
  w.heading += by;
  return dy - by;
}

export class Walkers {
  readonly host: WalkerHost;
  readonly list: Walker[] = [];
  private rand: () => number;
  private nextId = 1;
  /** Routes worked out so far (a counter: the dear step is rationed per frame). */
  built = 0;
  private frame = 0;
  private lists = new WeakMap<ChunkData, ChunkLists>();
  /** N3-M4 (flag `dodge`, set by Life): walkers make way for the player's vehicle and look round at its horn. */
  dodging = false;
  /** N3-M1 (flag `people`, set by Life before the first walker): people step round what stands in a five-foot way, and walk India Street. */
  peopled = false;

  constructor(host: WalkerHost, rand: () => number) { this.host = host; this.rand = rand; }

  private listsOf(data: ChunkData): ChunkLists {
    let l = this.lists.get(data);
    if (!l) {
      l = { roads: [], fronts: [], runs: new Map(), lanes: this.peopled ? indiaLanes(data.cx, data.cz) : [] };
      data.roads.forEach((r, i) => { if (BESIDE[ROAD_TYPES[r.t]] !== null && !(r.f & 3) && r.p.length >= 4) l!.roads.push(i); });
      data.buildings.forEach((b, i) => { if (b.lm === undefined && b.a?.f.length) for (const e of b.a.f) l!.fronts.push([i, e]); });
      this.lists.set(data, l);
    }
    return l;
  }

  /** Resample a polyline every STEP metres and keep its longest clear stretch. */
  private clearRun(line: number[]): Float32Array | null {
    const pts: number[] = [];
    for (let i = 2; i < line.length; i += 2) {
      const ax = line[i - 2], az = line[i - 1], dx = line[i] - ax, dz = line[i + 1] - az, l = Math.hypot(dx, dz), n = Math.max(1, Math.round(l / STEP));
      for (let k = i === 2 ? 0 : 1; k <= n; k++) pts.push(ax + (dx * k) / n, az + (dz * k) / n);
    }
    const n = Math.min(MAX_SAMPLES, pts.length / 2);
    if (n < 2) return null;
    const ok: boolean[] = [];
    for (let i = 0; i < n; i++) { const x = pts[i * 2], z = pts[i * 2 + 1]; ok.push(this.host.clear(x, z, this.host.ground(x, z, -1e6) + 0.6)); }
    const run = longestRun(ok);
    if (!run || (run[1] - run[0]) * STEP < MIN_RUN) return null;
    return Float32Array.from(pts.slice(run[0] * 2, run[1] * 2 + 2));
  }

  /**
   * A route of this chunk, worked out once and remembered with the chunk's data (testing a route against the collision
   * world is the dear part; a place with no room for a walker is not tried again every frame).
   */
  private run(lists: ChunkLists, key: number, make: () => Float32Array | null): Float32Array | null {
    let r = lists.runs.get(key);
    if (r === undefined) { r = make(); lists.runs.set(key, r); this.built++; }
    return r;
  }

  /** The footpath on one side of a road (or a line along a footway), world metres. `side` is 1 = left of the vertex order, -1 = right. */
  private roadRoute(data: ChunkData, r: RoadData, side: 1 | -1): Float32Array | null {
    const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, type = ROAD_TYPES[r.t], hw = r.w / QUANT / 2;
    const beside = BESIDE[type];
    const lat = side * (beside === undefined ? Math.max(0, hw - 0.6) * 0.7 : hw + (beside ?? 0));
    const p = r.p, n = p.length / 2, line: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      const dx = p[b * 2] - p[a * 2], dz = p[b * 2 + 1] - p[a * 2 + 1], l = Math.hypot(dx, dz) || 1;
      // left of the vertex order is (dz, -dx)
      line.push(ox + p[i * 2] / QUANT + (dz / l) * lat, oz + p[i * 2 + 1] / QUANT - (dx / l) * lat);
    }
    return this.clearRun(line);
  }

  /** The middle of the five-foot way behind one street-front edge of a shophouse block. */
  private arcadeRoute(data: ChunkData, bi: number, edge: number, ledge = false): Float32Array | null {
    const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, r = data.buildings[bi].r[0], n = r.length / 2;
    if (edge < 0 || edge >= n) return null;
    const j = (edge + 1) % n, [nx, nz] = edgeOutward(r, edge);
    const ax = ox + r[edge * 2] / QUANT, az = oz + r[edge * 2 + 1] / QUANT, bx = ox + r[j * 2] / QUANT, bz = oz + r[j * 2 + 1] / QUANT;
    const l = Math.hypot(bx - ax, bz - az), d = ARCADE_DEPTH * 0.5;
    if (l < MIN_RUN + 2) return null;
    const ux = (bx - ax) / l, uz = (bz - az) / l;
    if (this.peopled) {
      // (the ledge in front of the columns only where it is not the carriageway)
      const roads = ledge ? this.roadsBy(data, [ax, az, bx, bz], 2) : [];
      const len = ledge ? Math.min(l, LEDGE_RUN) : l, from = len < l ? this.rand() * (l - len) : 0;
      const lane = arcadeLane(ax + ux * from, az + uz * from, ux, uz, nx, nz, len, (x, z) => this.host.clear(x, z, this.host.ground(x, z, -1e6) + 0.6)
        && !(ledge && this.onCarriageway(data, x, z, roads)), MIN_RUN, ledge ? LEDGE : undefined);
      return lane && Float32Array.from(lane);
    }
    return this.clearRun([ax + ux - nx * d, az + uz - nz * d, bx - ux - nx * d, bz - uz - nz * d]);
  }

  /** One of `n` routes at random; N3-M1: of a few drawn, the one that passes nearest to the place asked for. */
  private pick(n: number, dist: (i: number) => number): number {
    let k = Math.floor(this.rand() * n);
    if (!this.peopled) return k;
    for (let j = 1, d = dist(k); j < DRAWS; j++) { const i = Math.floor(this.rand() * n), q = dist(i); if (q < d) { d = q; k = i; } }
    return k;
  }

  private frontDist(data: ChunkData, [bi, e]: [number, number], x: number, z: number): number {
    const r = data.buildings[bi].r[0], j = (e + 1) % (r.length / 2);
    return segDist((x - data.cx * CHUNK_SIZE) * QUANT, (z - data.cz * CHUNK_SIZE) * QUANT, r[e * 2], r[e * 2 + 1], r[j * 2], r[j * 2 + 1]);
  }

  /** Put one walker near the focus. Returns it, or null when no route was found this time. */
  spawn(fx: number, fz: number, o: WalkOptions, rMin = o.rMin, fresh = false): Walker | null {
    const a = this.rand() * Math.PI * 2, near = this.rand(), d = rMin + (this.peopled ? near ** NEARER : near) * (o.rMax - rMin);
    const tx = fx + Math.cos(a) * d, tz = fz + Math.sin(a) * d;
    const data = this.host.chunk(Math.floor(tx / CHUNK_SIZE), Math.floor(tz / CHUNK_SIZE));
    if (!data) return null;
    const lists = this.listsOf(data);
    let pts: Float32Array | null = null, arcade = false, ledge = false;
    if (lists.lanes.length && this.rand() < LANE_SHARE) {
      const k = Math.floor(this.rand() * lists.lanes.length);
      pts = this.run(lists, LANE_KEY - k, () => this.clearRun(lists.lanes[k]));
    } else if (lists.fronts.length && this.rand() < 0.5) {
      const k = this.pick(lists.fronts.length, (i) => this.frontDist(data, lists.fronts[i], tx, tz)), [bi, e] = lists.fronts[k];
      ledge = this.peopled && this.rand() < LEDGE_SHARE;
      pts = this.run(lists, ledge ? LEDGE_KEY - k : -1 - k, () => this.arcadeRoute(data, bi, e, ledge)); arcade = !ledge;
    } else if (lists.roads.length) {
      const i = lists.roads[this.pick(lists.roads.length, (k) => roadDist(data, data.roads[lists.roads[k]], tx, tz))], r = data.roads[i];
      // (on a one-way main road the other carriageway is on the right: the footpath is on the left)
      const lone = r.f & 8 && r.t <= 4, side = lone && !this.peopled ? 1 : this.rand() < 0.5 ? 1 : -1;
      pts = this.run(lists, i * 2 + (side > 0 ? 0 : 1), () => {
        const p = this.roadRoute(data, r, side);
        // (N3-M1: a one-way main road with no other carriageway beside it, as Main Bazaar, has a footpath on its right too)
        return p && lone && side < 0 ? this.offRoad(data, p) : p;
      });
    }
    if (!pts) return null;
    // a long route is walked in part: at most MAX_RUN metres of it
    const max = Math.floor(MAX_RUN / ((arcade || ledge) && this.peopled ? LANE_STEP : STEP));
    if (pts.length / 2 - 1 > max) {
      const over = pts.length / 2 - 1 - max;
      let a = Math.floor(this.rand() * over);
      // (N3-M1: the part that passes the place asked for)
      if (this.peopled) a = Math.max(0, Math.min(over, nearestPoint(pts, tx, tz) - Math.floor(this.rand() * max)));
      pts = pts.subarray(a * 2, (a + max) * 2 + 2);
    }
    const n = pts.length / 2, cum = new Float32Array(n);
    for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
    const len = cum[n - 1];
    // start at the point of the route nearest the place asked for
    const k = nearestPoint(pts, tx, tz);
    const x = pts[k * 2], z = pts[k * 2 + 1], df = Math.hypot(x - fx, z - fz);
    if (df < rMin || df > o.rMax) return null;
    if (this.list.some((w) => Math.abs(w.x - x) < 1.5 && Math.abs(w.z - z) < 1.5)) return null;
    if (this.peopled && this.host.view) {
      const v = this.host.view(fx, fz, x, z, this.host.ground(x, z, -1e6));
      if (!v.open ? this.rand() >= (v.onScreen ? HIDDEN_AHEAD : HIDDEN_SHARE) : !fresh && v.onScreen && df < Math.min(POP, o.rMax * POP_RING)) return null;
      if (!v.onScreen && this.rand() >= BACK_SHARE) return null;
    }
    // (nobody is left standing in the mouth of a side street: the traffic would wait for them for good)
    const stand = this.rand() < (arcade ? 0.3 : 0.14) && (arcade || !this.onCarriageway(data, x, z));
    const w: Walker = {
      id: this.nextId++, pts, cum, len, s: cum[k], dir: this.rand() < 0.5 ? 1 : -1, pace: 1.05 + this.rand() * 0.45, v: 0, wait: 0, stand, arcade,
      x, y: 0, gy: 0, z, heading: this.rand() * Math.PI * 2, phase: this.rand(), look: Math.floor(this.rand() * 0x7fffffff), height: 1.52 + this.rand() * 0.26, dead: false,
    };
    w.y = w.gy = this.host.ground(x, z, this.host.ground(x, z, -1e6) + 0.6);
    if (!stand) { this.at(w, w.s); w.heading = this.dirAt(w); w.v = w.pace; }
    this.list.push(w);
    return w;
  }

  /** The carriageways of a chunk that come within `pad` metres of the box round these points (world metres): the few worth testing. */
  private roadsBy(data: ChunkData, pts: ArrayLike<number>, pad: number): RoadData[] {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 1]); z1 = Math.max(z1, pts[i + 1]); }
    const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
    return data.roads.filter((r) => {
      if (r.t > 6) return false;
      const m = pad * QUANT + r.w / 2, a = (x0 - ox) * QUANT - m, b = (x1 - ox) * QUANT + m, c = (z0 - oz) * QUANT - m, d = (z1 - oz) * QUANT + m, p = r.p;
      for (let i = 2; i < p.length; i += 2) if (Math.max(p[i - 2], p[i]) >= a && Math.min(p[i - 2], p[i]) <= b && Math.max(p[i - 1], p[i + 1]) >= c && Math.min(p[i - 1], p[i + 1]) <= d) return true;
      return false;
    });
  }

  /** The longest part of a route on the right of a road that is a footpath: not on a carriageway, nor a median with the other one beyond it. Null when that is short. */
  private offRoad(data: ChunkData, p: Float32Array): Float32Array | null {
    const roads = this.roadsBy(data, p, MEDIAN[MEDIAN.length - 1] + 1);
    let from = 0, best = 0, at = 0;
    for (let k = 0; k <= p.length; k += 2) {
      if (k < p.length) {
        // (the route has the road's own direction: its right is (-dz, dx))
        const a = Math.max(0, k - 2), b = Math.min(p.length - 2, k + 2), dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], l = Math.hypot(dx, dz) || 1;
        if (!MEDIAN.some((m) => this.onCarriageway(data, p[k] - (dz / l) * m, p[k + 1] + (dx / l) * m, roads))) continue;
      }
      if (k - from > best) { best = k - from; at = from; }
      from = k + 2;
    }
    return (best / 2 - 1) * STEP >= MIN_RUN ? p.slice(at, at + best) : null;
  }

  /** True within a carriageway of this chunk (plus half a metre). */
  private onCarriageway(data: ChunkData, x: number, z: number, roads: readonly RoadData[] = data.roads): boolean {
    const lx = (x - data.cx * CHUNK_SIZE) * QUANT, lz = (z - data.cz * CHUNK_SIZE) * QUANT;
    for (const r of roads) {
      if (r.t > 6) continue; // motorway .. service
      const p = r.p, lim = r.w / 2 + 0.5 * QUANT;
      for (let i = 2; i < p.length; i += 2) {
        const ax = p[i - 2], az = p[i - 1], vx = p[i] - ax, vz = p[i + 1] - az, l2 = vx * vx + vz * vz;
        if (l2 < 1) continue;
        const t = Math.max(0, Math.min(1, ((lx - ax) * vx + (lz - az) * vz) / l2));
        if (Math.hypot(lx - ax - vx * t, lz - az - vz * t) < lim) return true;
      }
    }
    return false;
  }

  private seg(w: Walker, s: number): number {
    let i = 1;
    while (i < w.cum.length - 1 && w.cum[i] < s) i++;
    return i;
  }

  private at(w: Walker, s: number): void {
    const i = this.seg(w, s), l = w.cum[i] - w.cum[i - 1] || 1, t = (s - w.cum[i - 1]) / l, p = w.pts;
    w.x = p[i * 2 - 2] + (p[i * 2] - p[i * 2 - 2]) * t; w.z = p[i * 2 - 1] + (p[i * 2 + 1] - p[i * 2 - 1]) * t;
  }

  private dirAt(w: Walker): number {
    const i = this.seg(w, w.s), p = w.pts;
    return Math.atan2((p[i * 2] - p[i * 2 - 2]) * w.dir, (p[i * 2 + 1] - p[i * 2 - 1]) * w.dir);
  }

  // ---- N3-M4: making way for the player's vehicle (dodge.ts) -------------------------------------------------------

  /** Whether a walker at (x, z), feet near height y, can go to (x + ox, z + oz) in a straight line and stand there. */
  private open(x: number, z: number, y: number, ox: number, oz: number): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(ox, oz) / 1.2));
    for (let i = 1; i <= n; i++) {
      const qx = x + (ox * i) / n, qz = z + (oz * i) / n;
      if (!this.host.clear(qx, qz, this.host.ground(qx, qz, y + 0.4) + 0.6)) return false;
    }
    return true;
  }

  /** The walker's dodge, begun where it stands (looking at (lx, lz)) if it has none yet. */
  private begin(w: Walker, lx: number, lz: number): Dodge {
    const d = (w.dodge ??= { ox: 0, oz: 0, tx: 0, tz: 0, run: false, hold: 0, retry: 0, lx, lz, back: false, face: w.heading });
    d.lx = lx; d.lz = lz;
    return d;
  }

  /** Send the walker to the first of `ways` (offsets from where it is) it can get to. */
  private flee(w: Walker, d: Dodge, ways: [number, number][]): void {
    const way = ways.find(([ox, oz]) => this.open(w.x, w.z, w.y, ox, oz));
    if (way) { d.tx = d.ox + way[0]; d.tz = d.oz + way[1]; }
  }

  /** Notice the vehicle: begin or carry on a dodge while it comes at the walker. */
  private notice(w: Walker, t: Threat, dt: number): void {
    const way = inTheWay(w.x, w.z, t);
    if (!way) return;
    const d = this.begin(w, t.x, t.z), start = d.hold <= 0 || d.back;
    d.run ||= way.run; d.back = false;
    d.hold = d.run ? DODGE.holdFast : DODGE.hold;
    if ((d.retry -= dt) > 0 && !start) return;
    d.retry = DODGE.retry;
    this.flee(w, d, waysOut(way.left, way.half, d.run, way.ux, way.uz));
  }

  /** One step of a dodge: out, a look at the vehicle, and back to the route. */
  private dodgeStep(w: Walker, d: Dodge, dt: number, t: Threat | null, turn: boolean): void {
    let gx = d.tx - d.ox, gz = d.tz - d.oz, far = Math.hypot(gx, gz);
    if (far < 0.04 && !d.back) {
      if (d.hold > 0) d.hold -= dt;
      else { d.back = true; d.run = false; d.tx = d.tz = 0; gx = -d.ox; gz = -d.oz; far = Math.hypot(gx, gz); }
    }
    if (d.back && far < 0.04) {
      // on the route again: a walker walks on, a standing figure turns back to what it was doing
      w.v = 0;
      if (!w.stand || Math.abs(turnTo(w, d.face, dt)) < 0.05) { w.dodge = null; this.at(w, w.s); }
      return;
    }
    const top = d.run ? DODGE.run : d.back ? 1.2 : DODGE.step;
    let v = far < 0.04 ? 0 : Math.min(top, w.v + DODGE.accel * dt, Math.sqrt(2 * DODGE.accel * far) + 0.05);
    // (the way back waits while the vehicle stands on it)
    if (d.back && t && outOfBody(w.x + (gx / far) * 0.5, w.z + (gz / far) * 0.5, t)) {
      v = 0;
      // (N3-M1: not for ever, for they may stand in the road and hold the traffic: they go round it)
      if (this.peopled && (d.kept = (d.kept ?? 0) + dt) > KEPT) { d.kept = 0; if (this.goRound(w, d, t)) return; }
    }
    const step = Math.min(far, v * dt);
    if (step > 0) { d.ox += (gx / far) * step; d.oz += (gz / far) * step; w.phase = (w.phase + step / (d.run ? STRIDE * 1.5 : STRIDE)) % 1; }
    w.v = v;
    // (it faces the way it goes, turning faster when it runs; standing, it looks at the vehicle)
    turnTo(w, v > 0.1 ? Math.atan2(gx, gz) : Math.atan2((t?.x ?? d.lx) - w.x, (t?.z ?? d.lz) - w.z), dt * (d.run ? 3 : 1.8));
    this.at(w, w.s); w.x += d.ox; w.z += d.oz;
    if (t) this.clearOf(w, t);
    if (turn || d.run) w.gy = this.host.ground(w.x, w.z, w.y + 0.4);
    w.y += (w.gy - w.y) * Math.min(1, dt * 14);
  }

  /** Back to the route at another place, that can be walked to straight past the vehicle: the nearest on either side of it. */
  private goRound(w: Walker, d: Dodge, t: Threat): boolean {
    const s0 = w.s, x0 = w.x, z0 = w.z;
    for (let far = 1; far <= 12; far++) for (const side of [w.dir, -w.dir]) {
      const s = s0 + side * far;
      if (s < 0 || s > w.len) continue;
      w.s = s; this.at(w, s);
      const dx = w.x - x0, dz = w.z - z0, n = Math.max(2, Math.ceil(Math.hypot(dx, dz) / 0.4));
      let ok = true;
      for (let i = 1; i <= n && ok; i++) {
        const x = x0 + (dx * i) / n, z = z0 + (dz * i) / n;
        ok = !outOfBody(x, z, t) && this.host.clear(x, z, this.host.ground(x, z, w.y + 0.4) + 0.6);
      }
      if (ok) { d.ox = -dx; d.oz = -dz; d.tx = d.tz = 0; w.x = x0; w.z = z0; return true; }
    }
    w.s = s0; w.x = x0; w.z = z0;
    return false;
  }

  /** Never inside the vehicle's body: moved to its nearest free side at once, whatever the walker was doing. */
  private clearOf(w: Walker, t: Threat): void {
    const way = outOfBody(w.x, w.z, t)?.find(([ox, oz]) => {
      const x = w.x + ox, z = w.z + oz;
      return this.host.clear(x, z, this.host.ground(x, z, w.y + 0.4) + 0.6);
    });
    if (!way) return;
    const d = this.begin(w, t.x, t.z);
    d.ox += way[0]; d.oz += way[1]; w.x += way[0]; w.z += way[1];
    d.tx = d.ox; d.tz = d.oz; d.back = false; d.retry = 0;
    d.hold = Math.max(d.hold, DODGE.hold);
  }

  /**
   * Advance by dt seconds. (px, pz) is the player: a walker waits rather than walk into them. N3-M4: `car` is the
   * player's vehicle: with `dodging` on, walkers make way for it.
   */
  update(dt: number, fx: number, fz: number, o: WalkOptions, px: number, pz: number, fresh = false, car: Threat | null = null): void {
    if (!this.dodging) car = null;
    const h = this.host, list = this.list;
    this.frame++;
    for (const w of list) {
      // (whether it is still wanted, and the ground under a standing figure, are looked at every eighth frame, in turn)
      const turn = ((this.frame + w.id) & 7) === 0;
      if (turn && (Math.hypot(w.x - fx, w.z - fz) > o.far || !h.chunk(Math.floor(w.x / CHUNK_SIZE), Math.floor(w.z / CHUNK_SIZE)))) { w.dead = true; continue; }
      if (this.peopled && h.view && (this.frame + w.id) % LOOK === 0) {
        const v = h.view(fx, fz, w.x, w.z, w.y), away = Math.hypot(w.x - fx, w.z - fz);
        const gone = v.onScreen ? !v.open && away > AHEAD : away > (v.open ? BACK : BACK_WALL);
        w.unseen = gone ? (w.unseen ?? 0) + 1 : 0;
        if (w.unseen >= (v.onScreen ? LOOKS_AHEAD : LOOKS_BACK)) { w.dead = true; continue; }
      }
      if (car && Math.abs(w.x - car.x) + Math.abs(w.z - car.z) < 120) { this.notice(w, car, dt); if (!w.dodge) this.clearOf(w, car); }
      if (w.dodge) { this.dodgeStep(w, w.dodge, dt, car, turn); continue; }
      if (w.stand) { if (turn) w.y = w.gy = h.ground(w.x, w.z, w.y + 0.4); continue; }
      let want = w.pace;
      const end = w.dir > 0 ? w.len - w.s : w.s;
      if (w.wait > 0) { w.wait -= dt; want = 0; }
      else if (end < 0.05) {
        w.wait = this.rand() < 0.5 ? 2 + this.rand() * 5 : 0.4;
        w.dir = -w.dir as 1 | -1;
        want = 0;
      } else {
        want = Math.min(want, Math.sqrt(2 * ACCEL * end) + 0.05);
        const ox = px - w.x, oz = pz - w.z;
        if (ox * ox + oz * oz < 1.3 && ox * Math.sin(w.heading) + oz * Math.cos(w.heading) > 0) want = 0;
        // N3-M4: the player's vehicle stands across the way: turn round rather than walk into its side
        if (car && Math.abs(car.x - w.x) + Math.abs(car.z - w.z) < 8) {
          const to = this.dirAt(w);
          if (outOfBody(w.x + Math.sin(to) * 0.8, w.z + Math.cos(to) * 0.8, car)) { want = 0; if (w.v < 0.1) { w.wait = 0.8; w.dir = -w.dir as 1 | -1; } }
        }
      }
      w.v += Math.max(-ACCEL * dt, Math.min(ACCEL * dt, want - w.v));
      if (w.v > 0.02 && w.wait <= 0) {
        const step = Math.min(end, w.v * dt);
        w.s = Math.max(0, Math.min(w.len, w.s + step * w.dir));
        w.phase = (w.phase + step / STRIDE) % 1;
        this.at(w, w.s);
        const target = this.dirAt(w), dy = Math.atan2(Math.sin(target - w.heading), Math.cos(target - w.heading));
        w.heading += Math.max(-TURN * dt, Math.min(TURN * dt, dy));
      }
      // (the ground under a walker is looked up every fourth frame, in turn)
      if (((this.frame + w.id) & 3) === 0) w.gy = h.ground(w.x, w.z, w.y + 0.4);
      w.y += (w.gy - w.y) * Math.min(1, dt * 14);
    }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].dead) list.splice(i, 1);
    // new walkers: several tries a frame, but at most one route worked out afresh (two while the streets are being
    // filled); the rest come from the chunk's memory
    const tries = fresh ? o.want * 6 : 3, limit = this.built + (fresh ? 2 : 1);
    for (let i = 0; i < tries && list.length < o.want && this.built < limit; i++) this.spawn(fx, fz, o, fresh ? Math.min(o.rMin, 6) : o.rMin, fresh);
  }

  /**
   * N1-M7: a horn sounds at (x, z) from something facing (hx, hz): walkers within 10 m ahead of it stop for a moment.
   * Returns how many did. N3-M4 (`dodging`): they look round at it, standing figures too, up to 14 m ahead, and those in
   * front of a vehicle `halfWid` wide step out of its way, also when it stands still.
   */
  startle(x: number, z: number, hx: number, hz: number, halfWid = 0.9): number {
    let n = 0;
    for (const w of this.list) {
      const dx = w.x - x, dz = w.z - z, d = Math.hypot(dx, dz);
      if (this.dodging) {
        if (d > DODGE.horn || d < 0.2 || (dx * hx + dz * hz) / d < 0.3) continue;
        n++;
        const g = this.begin(w, x, z), { left } = along(w.x, w.z, x, z, hx, hz);
        if (g.run) continue; // (already running)
        if (g.back || g.hold <= 0) { g.tx = g.ox; g.tz = g.oz; }
        g.back = false; g.hold = Math.max(g.hold, DODGE.look);
        if (Math.abs(left) < halfWid + DODGE.near) this.flee(w, g, waysOut(left, halfWid, false, hx, hz));
        continue;
      }
      if (w.stand || d > 10 || d < 0.2 || (dx * hx + dz * hz) / d < 0.3) continue;
      w.wait = Math.max(w.wait, 1.4);
      n++;
    }
    return n;
  }

  /** A new budget: no more than `max` walkers. */
  trim(max: number): void { if (this.list.length > max) this.list.length = max; }

  clear(): void { this.list.length = 0; }
}
