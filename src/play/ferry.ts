// E9 (PLAN_ECONOMY.md): the tambang river ferry's rules, pure (no three.js, no DOM; unit-tested). The jetties are the
// nine mapped ferry terminals (src/play/jetties.json, made by tools/generate-world/build-jetties.ts). A crossing: at a
// jetty, 1 to 6 passengers (economy.json `ferry`) board for a jetty on the other bank, one of the three nearest across;
// brought alongside it they pay RM 1.50 each, and the next passengers board there for the way back. The player steers
// the boat (BoatPhysics.ts) and may step ashore at any jetty; passengers set down at the wrong jetty do not pay.
import { TAMBANG } from '../vehicle/BoatPhysics.ts';
import { sen } from './missions.ts';

/** One jetty: OSM node id, mapped name, its bank (0: the city's, 1: across), the moored hull and the boarding place. */
export interface Jetty {
  id: number;
  name: string;
  bank: number;
  /** The moored tambang's pose: x, z, heading. */
  dock: [number, number, number];
  /** Where the walker stands to board: x, y (ground or pier deck height), z. */
  stand: [number, number, number];
}
export interface JettiesFile { v: 1; jetties: Jetty[] }

/** The walker boards from within this distance of the moored hull's outline (metres). */
export const BOARD_RANGE = 3.4;
/** The boat is alongside a jetty with its centre within this distance of the jetty's mooring (metres)... */
export const DOCK_RANGE = 11;
/** ...and slower than this (m/s). */
export const DOCK_SPEED = 1.3;
/** A jetty is "across" only within this distance (metres): the crossings stay short. */
export const CROSS_MAX = 900;
/** Passengers choose among this many of the nearest jetties across. */
export const CHOICES = 3;
/** On foot within this distance of a jetty's boarding place, the jetty counts as visited (the plan's unlock). */
export const VISIT_RANGE = 30;

/** Distance from a point to the outline of a hull lying at (x, z, heading) (0 inside it). */
export function hullGap(x: number, z: number, heading: number, px: number, pz: number, halfLen = TAMBANG.halfLen, halfWid = TAMBANG.halfWid): number {
  const s = Math.sin(heading), c = Math.cos(heading), dx = px - x, dz = pz - z;
  const u = Math.abs(dx * s + dz * c) - halfLen, v = Math.abs(dx * c - dz * s) - halfWid;
  return Math.hypot(Math.max(0, u), Math.max(0, v));
}

/** Parse and check the bundled jetty file (a bad file gives no jetties, never a crash). */
export function parseJetties(data: unknown): Jetty[] {
  const f = data as Partial<JettiesFile> | null;
  if (!f || f.v !== 1 || !Array.isArray(f.jetties)) return [];
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  return f.jetties.filter((j) => j && num(j.id) && typeof j.name === 'string' && (j.bank === 0 || j.bank === 1)
    && Array.isArray(j.dock) && j.dock.length === 3 && j.dock.every(num) && Array.isArray(j.stand) && j.stand.length === 3 && j.stand.every(num));
}

/** The jetties across the river from `from` that its passengers may be going to: the nearest CHOICES within CROSS_MAX. */
export function across(from: Jetty, jetties: readonly Jetty[]): Jetty[] {
  const d = (j: Jetty) => Math.hypot(j.dock[0] - from.dock[0], j.dock[1] - from.dock[1]);
  return jetties.filter((j) => j.bank !== from.bank && d(j) <= CROSS_MAX).sort((a, b) => d(a) - d(b)).slice(0, CHOICES);
}

/** Passengers aboard: how many, where to, and what they will pay. */
export interface Crossing { from: Jetty; to: Jetty; passengers: number; fare: number }

/** What `n` passengers pay. */
export function fareFor(n: number, perPassenger: number): number {
  return sen(Math.max(0, Math.round(n)) * perPassenger);
}

/**
 * The next passengers at a jetty, from a random number in 0..1 for their number and another for where they go; null
 * when there is no jetty across within reach.
 */
export function board(from: Jetty, jetties: readonly Jetty[], t: { perPassenger: number; passengersMin: number; passengersMax: number }, r1: number, r2: number): Crossing | null {
  const to = across(from, jetties);
  if (!to.length) return null;
  const lo = Math.max(1, Math.round(t.passengersMin)), hi = Math.max(lo, Math.round(t.passengersMax));
  const passengers = Math.min(hi, lo + Math.floor(r1 * (hi - lo + 1)));
  const dest = to[Math.min(to.length - 1, Math.floor(r2 * to.length))];
  return { from, to: dest, passengers, fare: fareFor(passengers, t.perPassenger) };
}

/** The jetty the boat is alongside (centre near its mooring, nearly stopped), or null. */
export function alongside(x: number, z: number, speed: number, jetties: readonly Jetty[]): Jetty | null {
  if (speed > DOCK_SPEED) return null;
  let best: Jetty | null = null, bd = DOCK_RANGE;
  for (const j of jetties) {
    const d = Math.hypot(j.dock[0] - x, j.dock[1] - z);
    if (d <= bd) { bd = d; best = j; }
  }
  return best;
}

/** The jetty whose boarding place is nearest (x, z), with its distance. */
export function nearestJetty(x: number, z: number, jetties: readonly Jetty[]): { jetty: Jetty; d: number } | null {
  let best: Jetty | null = null, bd = Infinity;
  for (const j of jetties) {
    const d = Math.hypot(j.stand[0] - x, j.stand[2] - z);
    if (d < bd) { bd = d; best = j; }
  }
  return best ? { jetty: best, d: bd } : null;
}

/** The HUD's line for the crossing in hand. */
export function crossingLine(c: Crossing | null): string {
  if (!c) return 'Tambang: no passengers aboard';
  return `Tambang: ${c.passengers} passenger${c.passengers === 1 ? '' : 's'} to ${c.to.name} · RM ${c.fare.toFixed(2)}`;
}

/**
 * A way over open water from one jetty's mooring to another's (A* on a `cell` m grid of points where `open` holds,
 * eight neighbours, then shortened where a straight run stays open): the mooring, a point `lead` m off its bow, the
 * open-water points, the point off the far bow, the far mooring. Null when the water does not join them. Used by the
 * tests' helmsman and to check that every crossing offered can be made.
 */
export function waterRoute(from: Jetty, to: Jetty, open: (x: number, z: number) => boolean, cell = 4, lead = 9, reach = 1600): [number, number][] | null {
  const off = (j: Jetty): [number, number] => [j.dock[0] + Math.sin(j.dock[2]) * lead, j.dock[1] + Math.cos(j.dock[2]) * lead];
  const a = off(from), b = off(to);
  const x0 = Math.min(a[0], b[0]) - reach / 4, z0 = Math.min(a[1], b[1]) - reach / 4;
  const nx = Math.ceil((Math.max(a[0], b[0]) + reach / 4 - x0) / cell), nz = Math.ceil((Math.max(a[1], b[1]) + reach / 4 - z0) / cell);
  if (nx * nz > 4e6) return null;
  const free = new Int8Array(nx * nz).fill(-1); // -1 unknown, 0 blocked, 1 open
  const isFree = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= nx || j >= nz) return false;
    const k = j * nx + i;
    if (free[k] < 0) free[k] = open(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell) ? 1 : 0;
    return free[k] === 1;
  };
  /** The open cell nearest a point, within 4 cells. */
  const cellNear = (p: [number, number]): number => {
    const ci = Math.floor((p[0] - x0) / cell), cj = Math.floor((p[1] - z0) / cell);
    let best = -1, bd = Infinity;
    for (let j = cj - 4; j <= cj + 4; j++) for (let i = ci - 4; i <= ci + 4; i++) {
      if (!isFree(i, j)) continue;
      const d = Math.hypot(x0 + (i + 0.5) * cell - p[0], z0 + (j + 0.5) * cell - p[1]);
      if (d < bd) { bd = d; best = j * nx + i; }
    }
    return best;
  };
  const s = cellNear(a), t = cellNear(b);
  if (s < 0 || t < 0) return null;
  const g = new Float32Array(nx * nz).fill(Infinity), came = new Int32Array(nx * nz).fill(-1), done = new Uint8Array(nx * nz);
  const ti = t % nx, tj = (t - ti) / nx, h = (k: number) => { const i = k % nx, j = (k - i) / nx; return Math.hypot(i - ti, j - tj); };
  // (a binary heap of [f, cell])
  const heap: [number, number][] = [];
  const push = (f: number, k: number) => { heap.push([f, k]); let n = heap.length - 1; while (n > 0) { const p = (n - 1) >> 1; if (heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; } };
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let n = 0; for (;;) { const l = 2 * n + 1, r = l + 1; let m = n; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top; };
  g[s] = 0; push(h(s), s);
  while (heap.length) {
    const [, k] = pop();
    if (done[k]) continue;
    done[k] = 1;
    if (k === t) break;
    const i = k % nx, j = (k - i) / nx;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      // (a diagonal step needs both of its sides open: no corner is cut)
      if (!isFree(i + di, j + dj) || (di && dj && (!isFree(i + di, j) || !isFree(i, j + dj)))) continue;
      const n = (j + dj) * nx + i + di, c = g[k] + (di && dj ? Math.SQRT2 : 1);
      if (c < g[n]) { g[n] = c; came[n] = k; push(c + h(n), n); }
    }
  }
  if (!done[t]) return null;
  const cells: [number, number][] = [];
  for (let k = t; k >= 0; k = came[k]) { const i = k % nx, j = (k - i) / nx; cells.push([x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell]); if (k === s) break; }
  cells.reverse();
  // shortened: from each kept point, the furthest point a straight run reaches with every cell-spaced sample open
  const clear = (p: [number, number], q: [number, number]) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (cell / 2)); for (let m = 1; m < n; m++) if (!open(p[0] + ((q[0] - p[0]) * m) / n, p[1] + ((q[1] - p[1]) * m) / n)) return false; return true; };
  const out: [number, number][] = [[from.dock[0], from.dock[1]], a];
  let at = 0;
  while (at < cells.length - 1) {
    let next = at + 1;
    for (let m = cells.length - 1; m > at + 1; m--) if (clear(cells[at], cells[m])) { next = m; break; }
    out.push(cells[next]);
    at = next;
  }
  out.push(b, [to.dock[0], to.dock[1]]);
  return out;
}
