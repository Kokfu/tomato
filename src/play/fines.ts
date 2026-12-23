// E8a (PLAN_ECONOMY.md E8): fines. Running a red light at a signal junction, or driving against a one-way street, sends a
// summons to the phone; it is paid on the phone (Wallet), doubles once when it is not paid within `dueDays` game days,
// and while one is unpaid no dealer sells the player a vehicle. No police, no chase. Pure logic: no three.js, no DOM.
//
// The watcher (`FineWatch`) is fed the player's vehicle four times a second. It snaps the vehicle to the drive graph
// (the same graph, one-way flags and signal junctions the traffic and the GPS use) and:
// - red light: the vehicle passes a signal node from the road leading into its junction while that approach has been red
//   for at least `redGrace` seconds (the all-red second between phases and amber never count) and is still red, moving
//   at `minSpeed` or more. Like the traffic, a junction's light is obeyed at the first node of its box, never inside it.
//   A turn on red is a red light too (no junction's "left turn with care" sign is mapped: LIMITATIONS).
// - one way: the vehicle drives nose first against a one-way street for `oneWayMetres` (so a corner cut or a junction's
//   overlap does not count, and reversing never does); service roads and back lanes are left out. Once a run against the
//   flow is fined it is not fined again until the vehicle has been the right way (or off one-way streets) for a moment.
//   Where a road the vehicle may drive along this way lies within `LEGAL_M`, it has the benefit of the doubt: beside the
//   opposite carriageway of a narrow divided road, that one's centre line can be the nearer.
// - never more than one summons in `cooldown` seconds.
import { tuning } from './economy.ts';
import type { Fine, Save2 } from './save2.ts';

export type FineKind = Fine['kind'];

/** Edge flags of the drive graph (Router.ts), repeated here so the pure module needs no UI import. */
const ONEWAY = 4, ALLEY = 16;
/** Most summonses a save keeps (save2 reads at most this many). */
export const MAX_FINES = 100;
/** Snap: the vehicle must be this near a road's centre line (m), and within this angle of its direction (deg). */
const SNAP_M = 7, ALIGN = Math.cos((40 * Math.PI) / 180);
/** A light counts for a vehicle that was this near (m) its node at the last check before passing it. */
const APPROACH_M = 18;
/** Seconds after the last check on the road into a junction that its passing may still be read (a turn snaps late). */
const PASS_S = 2;
/** A road that may be driven the vehicle's way, with its centre line this near (m: half a wide carriageway), clears it. */
const LEGAL_M = 5;
/** Seconds the right way (or off one-way streets) that end a run against the flow. */
const RIGHT_WAY_S = 1.5;

/** The drive graph as the watcher reads it (Router.ts `RouteGraph` has all of these). */
export interface FineRoads {
  readonly ea: ArrayLike<number>;
  readonly eb: ArrayLike<number>;
  readonly eflags: ArrayLike<number>;
  readonly etype: ArrayLike<number>;
  readonly ename: ArrayLike<number>;
  readonly elen: ArrayLike<number>;
  readonly epts: readonly (readonly number[])[];
  readonly names: readonly string[];
  readonly types: readonly string[];
  snap(x: number, z: number, maxDist?: number, blocked?: undefined, accept?: (edge: number) => boolean): readonly { edge: number; offset: number; dist: number }[];
}

/** A signal's aspect for traffic arriving at node `n` along edge `e`, and its junction; null where `n` has no signal. */
export type LightAt = (n: number, e: number) => { state: 'green' | 'amber' | 'red'; redFor: number; jct: number } | null;

/** The player's vehicle at one check: position, heading (rad; forward is (sin, cos)), forward speed (m/s, < 0 reversing). */
export interface FineSample { x: number; z: number; heading: number; vf: number }

export interface Issued { kind: FineKind; street: string }

interface OnRoad { edge: number; ahead: number; behind: number; toAhead: number; withFlow: boolean }

/** Unit direction (a to b) of edge polyline `pts` at `offset` metres from its start. */
function tangentAt(pts: readonly number[], offset: number): [number, number] {
  let left = offset;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const dx = pts[i + 2] - pts[i], dz = pts[i + 3] - pts[i + 1], l = Math.hypot(dx, dz);
    if (l > 0 && (left <= l || i + 5 >= pts.length)) return [dx / l, dz / l];
    left -= l;
  }
  return [0, 0];
}

export class FineWatch {
  private readonly roads: FineRoads;
  private readonly light: LightAt;
  /** The last check on the road into a signal junction: its node ahead, the light then, and when. */
  private into: { edge: number; node: number; dist: number; red: boolean; at: number; v: number } | null = null;
  private against = 0;
  private againstStreet = '';
  private againstFined = false;
  private rightWay = 0;
  private last = -Infinity;
  private time = 0;

  constructor(roads: FineRoads, light: LightAt) {
    this.roads = roads;
    this.light = light;
  }

  /** Forget the vehicle's road (it was left, put back on the road, or a time trial started). */
  reset(): void {
    this.into = null;
    this.against = 0;
    this.againstFined = false;
    this.rightWay = 0;
  }

  private street(e: number): string {
    const i = this.roads.ename[e];
    return i >= 0 ? this.roads.names[i] ?? '' : '';
  }

  /** The road under the vehicle and its direction of travel on it, or null (off the roads, or across them). */
  private onRoad(s: FineSample): OnRoad | null {
    const r = this.roads, hit = r.snap(s.x, s.z, SNAP_M)[0];
    if (!hit) return null;
    const [tx, tz] = tangentAt(r.epts[hit.edge], hit.offset);
    const fx = Math.sin(s.heading), fz = Math.cos(s.heading), dot = fx * tx + fz * tz;
    if (Math.abs(dot) < ALIGN) return null;
    const ab = (dot > 0) === (s.vf >= 0), e = hit.edge;
    return {
      edge: e, ahead: ab ? r.eb[e] : r.ea[e], behind: ab ? r.ea[e] : r.eb[e],
      toAhead: ab ? r.elen[e] - hit.offset : hit.offset, withFlow: ab || !(r.eflags[e] & ONEWAY),
    };
  }

  /** Whether another road within `LEGAL_M` may be driven the way the vehicle goes (nose first), apart from edge `not`. */
  private legalBeside(s: FineSample, not: number): boolean {
    const r = this.roads, fx = Math.sin(s.heading), fz = Math.cos(s.heading), tried = new Set([not]);
    for (let n = 0; n < 8; n++) {
      const hits = r.snap(s.x, s.z, LEGAL_M, undefined, (e) => !tried.has(e));
      if (!hits.length) return false;
      for (const h of hits) {
        const [tx, tz] = tangentAt(r.epts[h.edge], h.offset), dot = fx * tx + fz * tz;
        if (dot >= ALIGN || (dot <= -ALIGN && !(r.eflags[h.edge] & ONEWAY))) return true;
        tried.add(h.edge);
      }
    }
    return false;
  }

  /** One check, `dt` seconds after the last. Returns the summons to issue, or null. */
  step(s: FineSample, dt: number): Issued | null {
    const F = tuning('fines');
    this.time += dt;
    const on = this.onRoad(s), speed = Math.abs(s.vf);
    let out: Issued | null = null;
    // red light: the node ahead at the last check on the road into a junction has been passed
    const was = this.into;
    if (was && this.time - was.at > PASS_S) this.into = null;
    if (was && on && on.edge !== was.edge && this.time - was.at <= PASS_S && (on.behind === was.node || this.roads.ea[on.edge] === was.node || this.roads.eb[on.edge] === was.node)) {
      this.into = null;
      const now = this.light(was.node, was.edge);
      if (was.red && now?.state === 'red' && Math.max(was.v, speed) >= F.minSpeed && was.dist <= APPROACH_M) out = { kind: 'redLight', street: this.street(was.edge) };
    }
    if (on) {
      const L = this.light(on.ahead, on.edge);
      // (inside a junction's box its light was obeyed at the box's first node)
      const inBox = !!L && this.light(on.behind, on.edge)?.jct === L.jct;
      this.into = L && !inBox ? { edge: on.edge, node: on.ahead, dist: on.toAhead, red: L.state === 'red' && L.redFor >= F.redGrace, at: this.time, v: speed } : on.edge === was?.edge ? null : this.into;
    }
    // one way: nose first against the flow (never reversing), on a public street
    const r = this.roads;
    const counted = !!on && !on.withFlow && s.vf >= F.minSpeed && r.types[r.etype[on.edge]] !== 'service' && !(r.eflags[on.edge] & ALLEY) && !this.legalBeside(s, on.edge);
    if (counted) {
      const street = this.street(on!.edge);
      if (street !== this.againstStreet && this.against === 0) this.againstStreet = street;
      this.against += speed * dt;
      this.rightWay = 0;
      if (!this.againstFined && this.against >= F.oneWayMetres) { this.againstFined = true; out ??= { kind: 'oneWay', street: this.againstStreet || street }; }
    } else if (on && (this.rightWay += dt) >= RIGHT_WAY_S) {
      this.against = 0;
      this.againstFined = false;
      this.againstStreet = '';
    }
    if (!out) return null;
    if (this.time - this.last < F.cooldown) return null;
    this.last = this.time;
    return out;
  }
}

// ---- the summonses in the save ------------------------------------------------------------------------------------

/** The fine of a kind, before any doubling. */
export const fineOf = (kind: FineKind): number => tuning('fines')[kind];

/** Past its due day on game day `today`: it has doubled. */
export const isLate = (f: Fine, today: number): boolean => today > f.day + tuning('fines').dueDays;

/** What a summons costs on game day `today` (doubled once when late). */
export const owedOn = (f: Fine, today: number): number => Math.round(f.amount * (isLate(f, today) ? tuning('fines').lateFactor : 1) * 100) / 100;

/** Game days left to pay before it doubles (0 on its last day; negative when late). */
export const daysLeft = (f: Fine, today: number): number => f.day + tuning('fines').dueDays - today;

/** Everything owed in summonses today. */
export const totalOwed = (s: Pick<Save2, 'fines' | 'day'>): number => Math.round(s.fines.reduce((t, f) => t + owedOn(f, s.day), 0) * 100) / 100;

/** A summons issued today; false (and nothing added) when the save already holds the most it can keep. */
export function issue(s: Save2, kind: FineKind, street: string): Fine | null {
  if (s.fines.length >= MAX_FINES) return null;
  const f: Fine = { kind, amount: fineOf(kind), day: s.day, street: street.slice(0, 60) };
  s.fines.push(f);
  return f;
}

/** The summonses that became late with the game day just started (`s.day` already counts it). */
export const newlyLate = (s: Pick<Save2, 'fines' | 'day'>): Fine[] => s.fines.filter((f) => s.day === f.day + tuning('fines').dueDays + 1);

export type PayResult = { ok: true; paid: number; count: number } | { ok: false; reason: 'none' | 'changed' | 'money' };

/**
 * Pay summons `index` (or every one, with `index` -1) at the amount the phone showed (`shown`; refused when it has changed
 * since, e.g. a game day doubled it). Every check comes before `pay(amount)`, which takes the money (false when it
 * cannot): all or nothing. Paid summonses leave the list.
 */
export function payFines(s: Save2, index: number, shown: number, pay: (amount: number) => boolean): PayResult {
  const which = index < 0 ? s.fines.map((_, i) => i) : s.fines[index] ? [index] : [];
  if (!which.length) return { ok: false, reason: 'none' };
  const amount = Math.round(which.reduce((t, i) => t + owedOn(s.fines[i], s.day), 0) * 100) / 100;
  if (Math.abs(amount - shown) > 0.004) return { ok: false, reason: 'changed' };
  if (!pay(amount)) return { ok: false, reason: 'money' };
  s.fines = s.fines.filter((_, i) => !which.includes(i));
  return { ok: true, paid: amount, count: which.length };
}

/** "Red light" / "Against a one-way street". */
export const FINE_TITLE: Record<FineKind, string> = { redLight: 'Red light', oneWay: 'Against a one-way street' };
