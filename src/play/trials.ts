// E7 (PLAN_ECONOMY.md): time trials on closed courses. Pure (no three.js, no DOM): the courses built from the drive
// graph's named roads, the checkpoints along them, medal times and prizes, the run itself, the ghost of the best run,
// and the saved bests read back strictly. trialsDesk.ts is the glue to the game; the traffic keeps off a running course
// through Traffic.close (src/life/traffic.ts).
//
// A course is a list of mapped roads and points on them (`via`); between two points it follows the shortest way that
// keeps to those roads (and to short unnamed links between them) in the direction they may be driven, so a course never
// runs against a one-way street. Medal times come from the course's length and the paces in economy.json `trials`; each
// medal pays once (and a better first run pays every medal it passes); a gold again pays `repeatGold`.
import type { RouteGraph } from '../ui/Router.ts';
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';
import { DRIVE_KINDS } from '../vehicle/VehiclePhysics.ts';
import { tuning } from './economy.ts';

export const COURSE_IDS = ['padang', 'waterfront', 'padungan'] as const;
export type CourseId = (typeof COURSE_IDS)[number];

export interface CourseDef {
  id: CourseId;
  name: string;
  /** One line for the phone. */
  blurb: string;
  /** The mapped roads the course may use (drive-graph names). */
  roads: readonly string[];
  /** Points on those roads, in driving order (world x, z); a loop ends where it began. */
  via: readonly (readonly [number, number])[];
  /** Times round (a loop): the via points' way, driven this many times. */
  laps: number;
}

/**
 * The three courses (logged in docs/economy/e7/NOTES.md). Points chosen on the drive graph of 2026-12 (the S2 map);
 * the unit test checks each is built from its roads alone, in their one-way direction.
 */
export const COURSES: readonly CourseDef[] = [
  {
    id: 'padang', name: 'Round Padang Merdeka', blurb: 'Two laps round the padang: Jalan Barrack, Jalan Pearl, Jalan Tun Abang Haji Openg',
    roads: ['Jalan Barrack', 'Jalan Pearl', 'Jalan Tun Abang Haji Openg'],
    via: [[-161, 240], [-40, 52], [-20, 132], [-161, 240]], laps: 2,
  },
  {
    id: 'waterfront', name: 'The Waterfront roads', blurb: 'East along the river: Jalan Gambier, Jalan Main Bazaar, Jalan Tunku Abdul Rahman',
    roads: ['Jalan Gambier', 'Jalan Main Bazaar', 'Jalan Tunku Abdul Rahman'],
    via: [[-160, -207], [250, -62], [915, 70]], laps: 1,
  },
  {
    id: 'padungan', name: 'Padungan to the Cat Statue', blurb: 'West down Jalan Padungan and Jalan Abell to the Cat Statue',
    roads: ['Jalan Padungan', 'Jalan Abell'],
    via: [[1838, 670], [1095, 237]], laps: 1,
  },
];

/** Unnamed links between a course's roads (slip lanes, junction pieces) may be at most this long (m). */
export const LINK_MAX = 60;

export interface Checkpoint { x: number; z: number; /** metres from the start */ along: number; /** direction of travel there */ heading: number }
export type Medal = 0 | 1 | 2 | 3;
export const MEDAL_NAME = ['none', 'bronze', 'silver', 'gold'] as const;
export interface MedalTimes { gold: number; silver: number; bronze: number }

export interface Course {
  def: CourseDef;
  id: CourseId;
  name: string;
  /** Every drive-graph edge the course uses (what the traffic keeps off while it runs). */
  edges: number[];
  /** The way, laps included: [x0, z0, x1, z1, ...] and the distance at each point. */
  points: number[];
  cum: number[];
  /** Metres, laps included. */
  length: number;
  /** The mapped roads it drives, in the order met (names only). */
  roads: string[];
  checkpoints: Checkpoint[];
  start: { x: number; z: number; heading: number };
  times: MedalTimes;
  /** A run longer than this is over (seconds). */
  limit: number;
}

// ---- building a course ---------------------------------------------------------------------------------------------

/** May the course use this edge (one of its roads, or a short unnamed link)? */
function allowed(g: RouteGraph, e: number, roads: ReadonlySet<string>): boolean {
  const name = g.nameOf(e);
  if (name) return roads.has(name);
  return g.elen[e] <= LINK_MAX && g.typeOf(e) !== 'service';
}

/** The edge's shape from `s0` to `s1` metres along it from node a (s1 < s0: backwards). Appends to `out` (no first point). */
function partOf(g: RouteGraph, e: number, s0: number, s1: number, out: number[]): void {
  const p = g.epts[e], n = p.length / 2, cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]));
  const at = (s: number): [number, number] => {
    let i = 1;
    while (i < n - 1 && cum[i] < s) i++;
    const l = cum[i] - cum[i - 1] || 1, t = Math.max(0, Math.min(1, (s - cum[i - 1]) / l));
    return [p[i * 2 - 2] + (p[i * 2] - p[i * 2 - 2]) * t, p[i * 2 - 1] + (p[i * 2 + 1] - p[i * 2 - 1]) * t];
  };
  if (s1 >= s0) { for (let i = 1; i < n - 1; i++) if (cum[i] > s0 && cum[i] < s1) out.push(p[i * 2], p[i * 2 + 1]); }
  else for (let i = n - 2; i >= 1; i--) if (cum[i] < s0 && cum[i] > s1) out.push(p[i * 2], p[i * 2 + 1]);
  out.push(...at(s1));
}

interface Leg { edges: number[]; pts: number[] }

/**
 * The shortest way from (ax, az) to (bx, bz) on the allowed edges, in their direction of travel: the edges in order and
 * the shape (starting at the first point). Null when there is none.
 */
export function legBetween(g: RouteGraph, roads: ReadonlySet<string>, ax: number, az: number, bx: number, bz: number): Leg | null {
  const ok = (e: number) => allowed(g, e, roads);
  const sa = g.snap(ax, az, 30, undefined, ok)[0], sb = g.snap(bx, bz, 30, undefined, ok)[0];
  if (!sa || !sb) return null;
  const fwdOnly = (e: number) => g.isOneWay(e);
  // the same edge, ahead along it: straight there
  if (sa.edge === sb.edge && (sb.offset >= sa.offset || !fwdOnly(sa.edge)) && sb.offset !== sa.offset) {
    const pts = [sa.x, sa.z];
    partOf(g, sa.edge, sa.offset, sb.offset, pts);
    return { edges: [sa.edge], pts };
  }
  // Dijkstra over nodes; the start reaches its edge's end(s), the goal is reached from its edge's start(s)
  const N = g.nodeCount, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  const open: number[] = [];
  const push = (n: number, d: number, via: number) => { if (d < dist[n]) { dist[n] = d; prev[n] = via; open.push(n); } };
  const ea = sa.edge;
  push(g.eb[ea], g.elen[ea] - sa.offset, -2);
  if (!fwdOnly(ea)) push(g.ea[ea], sa.offset, -3);
  const eb = sb.edge, goalA = g.ea[eb], goalB = g.eb[eb];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[bi]]) bi = i;
    const n = open[bi];
    open[bi] = open[open.length - 1]; open.pop();
    if (done[n]) continue;
    done[n] = 1;
    for (const e of g.edgesAt(n)) {
      if (e === eb || !ok(e)) continue;
      const fromA = g.ea[e] === n;
      if (!fromA && fwdOnly(e)) continue;
      const o = fromA ? g.eb[e] : g.ea[e];
      if (!done[o]) push(o, dist[n] + g.elen[e], e);
    }
  }
  const viaA = dist[goalA] + sb.offset, viaB = fwdOnly(eb) ? Infinity : dist[goalB] + (g.elen[eb] - sb.offset);
  if (!Number.isFinite(Math.min(viaA, viaB))) return null;
  const last = viaA <= viaB ? goalA : goalB;
  // walk back from the goal's node to the start's
  const chain: number[] = [];
  let n = last, guard = 0;
  while (prev[n] >= 0 && guard++ < N) { const e = prev[n]; chain.push(e); n = g.ea[e] === n ? g.eb[e] : g.ea[e]; }
  chain.reverse();
  const pts = [sa.x, sa.z], edges = [ea];
  // the start's edge to the node the way leaves from
  partOf(g, ea, sa.offset, prev[n] === -2 ? g.elen[ea] : 0, pts);
  for (const e of chain) { const from = n; partOf(g, e, g.ea[e] === from ? 0 : g.elen[e], g.ea[e] === from ? g.elen[e] : 0, pts); edges.push(e); n = g.ea[e] === from ? g.eb[e] : g.ea[e]; }
  partOf(g, eb, last === goalA ? 0 : g.elen[eb], sb.offset, pts);
  edges.push(eb);
  return { edges, pts };
}

/** Points along a polyline every `gap` metres or so (evenly), the last at its end. */
function checkpointsOf(pts: number[], cum: number[], gap: number): Checkpoint[] {
  const len = cum[cum.length - 1], n = Math.max(2, Math.round(len / gap)), out: Checkpoint[] = [];
  let j = 1;
  for (let i = 1; i <= n; i++) {
    const s = (len * i) / n;
    while (j < cum.length - 1 && cum[j] < s) j++;
    const l = cum[j] - cum[j - 1] || 1, t = Math.min(1, (s - cum[j - 1]) / l);
    const ax = pts[j * 2 - 2], az = pts[j * 2 - 1], bx = pts[j * 2], bz = pts[j * 2 + 1];
    out.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, along: s, heading: Math.atan2(bx - ax, bz - az) });
  }
  return out;
}

/** Medal times of a course this long (seconds, whole): its length at each medal's average pace. */
export function medalTimes(length: number): MedalTimes {
  const t = tuning('trials');
  return { gold: Math.ceil(length / t.goldPace), silver: Math.ceil(length / t.silverPace), bronze: Math.ceil(length / t.bronzePace) };
}

/** A course on the drive graph, or null when its roads do not join up (the map changed: the unit test says which). */
export function buildCourse(g: RouteGraph, def: CourseDef): Course | null {
  const roads = new Set(def.roads), lap: number[] = [], edges: number[] = [];
  for (let i = 1; i < def.via.length; i++) {
    const [ax, az] = def.via[i - 1], [bx, bz] = def.via[i];
    const leg = legBetween(g, roads, ax, az, bx, bz);
    if (!leg) return null;
    lap.push(...(lap.length ? leg.pts.slice(2) : leg.pts));
    edges.push(...leg.edges);
  }
  const pts = [...lap];
  for (let k = 1; k < def.laps; k++) pts.push(...lap.slice(2));
  // (repeated points dropped: a zero-length step has no direction)
  const clean = [pts[0], pts[1]];
  for (let i = 2; i < pts.length; i += 2) if (Math.hypot(pts[i] - clean[clean.length - 2], pts[i + 1] - clean[clean.length - 1]) > 0.05) clean.push(pts[i], pts[i + 1]);
  const cum = [0];
  for (let i = 2; i < clean.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(clean[i] - clean[i - 2], clean[i + 1] - clean[i - 1]));
  const length = cum[cum.length - 1], t = tuning('trials');
  const names: string[] = [];
  for (const e of edges) { const n = g.nameOf(e); if (n && names[names.length - 1] !== n && !names.includes(n)) names.push(n); }
  const times = medalTimes(length);
  return {
    def, id: def.id, name: def.name, edges: [...new Set(edges)], points: clean, cum, length, roads: names,
    checkpoints: checkpointsOf(clean, cum, t.checkpointM),
    start: { x: clean[0], z: clean[1], heading: Math.atan2(clean[2] - clean[0], clean[3] - clean[1]) },
    times, limit: Math.ceil(times.bronze * t.limitFactor),
  };
}

// ---- the run ---------------------------------------------------------------------------------------------------------

/** Distance from (px, pz) to the segment a-b. */
export function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
  const t = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2));
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
}

export interface Run {
  course: CourseId;
  /** Seconds left of the count-down (the clock starts at 0), then the run's seconds. */
  countdown: number;
  t: number;
  /** The checkpoint to pass next (checkpoints.length: finished). */
  next: number;
  /** Where the vehicle was at the last step. */
  px: number; pz: number;
  /** The ghost being recorded: the vehicle kind and its samples (x, z, y, heading at `ghostHz`). */
  kind: DriveKind;
  samples: number[];
  sampleAt: number;
  /** The run's time at each checkpoint passed. */
  splits: number[];
}

export function startRun(course: Course, kind: DriveKind, x: number, z: number): Run {
  return { course: course.id, countdown: tuning('trials').countdown, t: 0, next: 0, px: x, pz: z, kind, samples: [], sampleAt: 0, splits: [] };
}

export type Step = 'checkpoint' | 'finish' | null;

/**
 * One step of a run (after the count-down): the clock, and the next checkpoint passed if the way from the last position
 * to this one comes within `reachM` of it. Checkpoints count only in order.
 */
export function stepRun(run: Run, course: Course, x: number, z: number, dt: number): Step {
  run.t += dt;
  const cp = course.checkpoints[run.next], reach = tuning('trials').reachM;
  let out: Step = null;
  if (cp && segDist(cp.x, cp.z, run.px, run.pz, x, z) <= reach) {
    run.next++;
    run.splits.push(run.t);
    out = run.next >= course.checkpoints.length ? 'finish' : 'checkpoint';
  }
  run.px = x; run.pz = z;
  return out;
}

/** A ghost sample, when one is due (at `ghostHz` of run time; at most `ghostMax` samples). */
export function sample(run: Run, x: number, z: number, y: number, heading: number): void {
  const t = tuning('trials');
  if (run.t + 1e-9 < run.sampleAt || run.samples.length / 4 >= t.ghostMax) return;
  run.samples.push(x, z, y, heading);
  run.sampleAt += 1 / t.ghostHz;
}

export function medalOf(time: number, times: MedalTimes): Medal {
  return time <= times.gold ? 3 : time <= times.silver ? 2 : time <= times.bronze ? 1 : 0;
}

/**
 * What a finished run pays, given the medals already paid on this course (`paid`: the best tier paid so far): every
 * medal above it once (a first gold pays bronze, silver and gold), or `repeatGold` for a gold when gold was paid.
 */
export function prizeFor(medal: Medal, paid: Medal): { amount: number; tiers: Medal[]; repeat: boolean } {
  const t = tuning('trials'), price = [0, t.bronze, t.silver, t.gold];
  if (medal === 3 && paid === 3) return { amount: t.repeatGold, tiers: [], repeat: true };
  const tiers: Medal[] = [];
  let amount = 0;
  for (let m = paid + 1; m <= medal; m++) { tiers.push(m as Medal); amount += price[m]; }
  return { amount: Math.round(amount * 100) / 100, tiers, repeat: false };
}

/** "1:07.4" */
export function clock(seconds: number): string {
  const s = Math.max(0, seconds), m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`;
}

// ---- the ghost and the saved bests ---------------------------------------------------------------------------------

/** The best run's ghost, as saved: the kind and its samples quantised (decimetres, milliradians) at `hz`. */
export interface Ghost { kind: DriveKind; hz: number; pts: number[] }
/** One course's record: best time (s), the best medal paid, runs finished, the best run's ghost and its checkpoint times. */
export interface CourseBook { best: number | null; paid: Medal; runs: number; ghost: Ghost | null; splits: number[] }

export function packGhost(kind: DriveKind, samples: readonly number[]): Ghost {
  const pts: number[] = [];
  for (let i = 0; i + 3 < samples.length; i += 4) pts.push(Math.round(samples[i] * 10), Math.round(samples[i + 1] * 10), Math.round(samples[i + 2] * 10), Math.round(Math.atan2(Math.sin(samples[i + 3]), Math.cos(samples[i + 3])) * 1000));
  return { kind, hz: tuning('trials').ghostHz, pts };
}

/** Where the ghost is `t` seconds into its run (between two samples, eased linearly; the heading the short way). */
export function ghostAt(g: Ghost, t: number, out: { x: number; y: number; z: number; heading: number }): boolean {
  const n = g.pts.length / 4;
  if (n < 1) return false;
  const f = Math.max(0, t * g.hz), i = Math.min(n - 1, Math.floor(f)), j = Math.min(n - 1, i + 1), k = Math.min(1, f - i), p = g.pts;
  const a = i * 4, b = j * 4;
  out.x = (p[a] + (p[b] - p[a]) * k) / 10;
  out.z = (p[a + 1] + (p[b + 1] - p[a + 1]) * k) / 10;
  out.y = (p[a + 2] + (p[b + 2] - p[a + 2]) * k) / 10;
  const ha = p[a + 3] / 1000, hb = p[b + 3] / 1000;
  out.heading = ha + Math.atan2(Math.sin(hb - ha), Math.cos(hb - ha)) * k;
  return true;
}

/** Record a finished run: the runs count, a new best (and its ghost), and the medal paid. True when it is a new best. */
export function recordRun(book: Record<string, CourseBook>, id: CourseId, time: number, medal: Medal, ghost: Ghost | null, splits: readonly number[] = []): boolean {
  const c = (book[id] ??= { best: null, paid: 0, runs: 0, ghost: null, splits: [] });
  c.runs++;
  if (medal > c.paid) c.paid = medal;
  const best = c.best === null || time < c.best;
  if (best) { c.best = Math.round(time * 10) / 10; c.ghost = ghost; c.splits = splits.map((t) => Math.round(t * 10) / 10); }
  return best;
}

const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const COORD = 2e6, HEADING = 7000;

function readGhost(v: unknown): Ghost | null {
  const o = obj(v);
  if (!o || !DRIVE_KINDS.includes(o.kind as DriveKind) || typeof o.hz !== 'number' || !(o.hz >= 1 && o.hz <= 30) || !Array.isArray(o.pts)) return null;
  const pts = o.pts, max = tuning('trials').ghostMax * 4;
  if (pts.length < 8 || pts.length % 4 || pts.length > max) return null;
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i], lim = i % 4 === 3 ? HEADING : COORD;
    if (typeof x !== 'number' || !Number.isInteger(x) || Math.abs(x) > lim) return null;
  }
  return { kind: o.kind as DriveKind, hz: o.hz, pts: pts as number[] };
}

/**
 * The saved course records read back (save v2 `courses`, E7): only the known courses, a best from 1 s to an hour, a medal
 * 0-3, a whole number of runs, a ghost only when every sample is in range. A save from before E7 has none: {}.
 */
export function readCourses(v: unknown): Record<string, CourseBook> {
  const o = obj(v), out: Record<string, CourseBook> = {};
  if (!o) return out;
  for (const id of COURSE_IDS) {
    const c = obj(o[id]);
    if (!c) continue;
    const best = typeof c.best === 'number' && c.best >= 1 && c.best <= 3600 ? Math.round(c.best * 10) / 10 : null;
    const paid = (Number.isInteger(c.paid) && (c.paid as number) >= 0 && (c.paid as number) <= 3 ? c.paid : 0) as Medal;
    const runs = Number.isInteger(c.runs) && (c.runs as number) >= 0 ? Math.min(c.runs as number, 1e6) : 0;
    // (checkpoint times: rising, each at most the best)
    const sp = Array.isArray(c.splits) && best !== null ? c.splits.slice(0, 50) : [];
    const splits = sp.every((t, i) => typeof t === 'number' && t > 0 && t <= best! + 0.05 && (i === 0 || t >= (sp[i - 1] as number))) ? (sp as number[]) : [];
    out[id] = { best, paid, runs: Math.max(runs, best === null ? 0 : 1), ghost: best === null ? null : readGhost(c.ghost), splits };
  }
  return out;
}
