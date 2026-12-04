// E3c (PLAN_ECONOMY.md; docs/economy/IDEAS_ROUND2.md ideas 4 and 5): e-hail hot spots. Pure (no three.js, no DOM),
// unit-tested under Node.
//
// Two kinds of burst, each a handful of ride requests that wait on the phone for a while in real seconds and then go
// (never a standing surge):
// - **downpour**: when the rain passes `hotspots.downpourRain`, people waiting at the mapped bus stops nearest the player
//   (services.json `bus_stop`) ask for a ride: one request a stop, a short trip (0.5-2 km of road), so the rain surge of
//   a short ride is held to `surge.rainShortCap` (x1.4, owner) by rides.ts `surgeFor`. Once a shower: a new one comes
//   only after the rain has stopped (below `surge.rainFrom`).
// - **closing**: when the game clock passes `hotspots.closingHour` (22:00), the malls nearest the player (services.json
//   `mall`) send 3-4 requests between them for two real minutes (a night game hour lasts 20 s), at the closing surge
//   x1.25 in place of the near-a-mall factor, inside `surge.max`. Once an evening: only a forward step of the clock of
//   less than an hour counts, so setting the clock (`?time=`, the tests' `setTime`) past 22:00 starts nothing.
// A request is priced when it is shown (`hotOffers`), as every ride offer is: the surge of that moment, the passenger
// rating's gate (below 4.0 one short trip, the surge held low: rating.ts) and the player's ride level. The customers are
// invented; a stop or a mall is told by its kind and street ("a bus stop, Jalan Rock"), never a name.
import { wrapHour } from '../world/dayCycle.ts';
import { tuning } from './economy.ts';
import { BANDS, fareFor, ROAD_STRETCH, TO } from './missions.ts';
import type { Offer } from './missions.ts';
import { levelOffer, shortOnly, surgeCap } from './rating.ts';
import { surgeOffer } from './rides.ts';
import { describeService } from './services.ts';
import type { ServicePlace } from './services.ts';
import type { Site } from './sites.ts';

export type HotKind = 'downpour' | 'closing';

/** What the phone and the toasts call each burst. */
export const HOT_WORD: Record<HotKind, string> = { downpour: 'Waiting in the downpour', closing: 'Mall closing time' };

/** One request waiting at a hot spot: where, where to, and the road metres between. Priced when shown. */
export interface HotRequest { from: Site; to: Site; trip: number }

export interface Burst {
  kind: HotKind;
  /** Play time (real seconds) it began and when it goes. */
  from: number;
  until: number;
  requests: HotRequest[];
}

/** What the game keeps between frames to know when a burst is due. */
export interface HotClock {
  /** The game hour at the last step (null before the first). */
  hour: number | null;
  /** 'dry': no shower now; 'due': pouring and no burst yet (tried again at `retryAt`); 'done': this shower had one. */
  shower: 'dry' | 'due' | 'done';
  retryAt: number;
}

export const hotClock = (): HotClock => ({ hour: null, shower: 'dry', retryAt: 0 });

/** Did the clock pass `at` going from `prev` to `now` (forward, by less than an hour; past midnight too)? */
export function crossedHour(prev: number, now: number, at: number): boolean {
  const step = wrapHour(now - prev);
  if (!(step > 0 && step < 1)) return false;
  const into = wrapHour(at - prev);
  return into > 0 && into <= step;
}

/** Is it pouring hard enough for people at bus stops to ask for a ride? */
export const pouring = (rain: number): boolean => Number.isFinite(rain) && rain > tuning('hotspots').downpourRain;

/**
 * One step of the clock (four times a second): the burst to try to start now, or null. `t` is play time in real
 * seconds. After a try, the game reports with `tried`.
 */
export function hotStep(c: HotClock, now: { t: number; hour: number; rain: number }): HotKind | null {
  let kind: HotKind | null = null;
  if (c.hour !== null && crossedHour(c.hour, now.hour, tuning('hotspots').closingHour)) kind = 'closing';
  c.hour = now.hour;
  if (pouring(now.rain)) { if (c.shower === 'dry') { c.shower = 'due'; c.retryAt = now.t; } }
  // (a shower is over when the rain has all but stopped, so the rain easing for a moment does not start another)
  else if (!(now.rain >= tuning('surge').rainFrom)) c.shower = 'dry';
  // (a retry, too, only while it pours: a shower easing off before a stop came in reach brings nothing)
  if (!kind && c.shower === 'due' && pouring(now.rain) && now.t >= c.retryAt) kind = 'downpour';
  return kind;
}

/** A downpour burst was tried: made one (no more this shower), or none was near (look again in a few seconds). */
export function tried(c: HotClock, kind: HotKind, made: boolean, t: number): void {
  if (kind !== 'downpour') return;
  if (made) c.shower = 'done';
  else c.retryAt = t + tuning('hotspots').retrySeconds;
}

/** The `max` places of a list nearest (x, z) within `r` metres, nearest first. */
export function spotsNear<T extends { x: number; z: number }>(list: readonly T[], x: number, z: number, r: number, max: number): T[] {
  return list.map((p) => ({ p, d: Math.hypot(p.x - x, p.z - z) })).filter((q) => q.d <= r)
    .sort((a, b) => a.d - b.d).slice(0, Math.max(0, Math.floor(max))).map((q) => q.p);
}

/** A bus stop or a mall as a ride's pick-up: told by its kind and street. */
export const spotSite = (p: Pick<ServicePlace, 'x' | 'z' | 'group' | 'street'>): Site => ({ x: p.x, z: p.z, group: 'landmark', name: describeService(p) });

/** The road metres a burst's trips may have: its own, or with a rating below 4.0 the short band's. */
export function tripRange(kind: HotKind, rating?: number): [number, number] {
  const h = tuning('hotspots');
  if (rating !== undefined && shortOnly(rating)) return [BANDS[0].trip[0], BANDS[0].trip[1] * ROAD_STRETCH];
  return kind === 'downpour' ? [h.downpourTripMin, h.downpourTripMax] : [h.closingTripMin, h.closingTripMax];
}

/**
 * The most road metres from the player to a hot spot's pick-up: `approachStretch` times the kind's reach in a straight
 * line (a stop across the river is near in a line and far by road).
 */
export function approachMax(kind: HotKind): number {
  const h = tuning('hotspots');
  return h.approachStretch * (kind === 'downpour' ? h.stopM : h.mallM);
}

export interface BurstOptions {
  /** Road distance between two points in metres, or null when no mapped road connects them. */
  road: (ax: number, az: number, bx: number, bz: number) => number | null;
  /** Road metres from the player to a pick-up (null: no road). A hot spot beyond `approachMax` sends no request. */
  approach: (from: Site) => number | null;
  /** 0..1 generator. */
  rand: () => number;
  /** E3b: the passenger rating (absent: no gate). Below 4.0 one request, a short trip. */
  rating?: number;
}

/**
 * The requests of a new burst from its hot spots (nearest first): a downpour one a stop, a closing time
 * `closingMin`-`closingMax` shared out over the malls (those within `approachMax` by road), each to a ride's kind of place (missions.ts `TO.ride`) a trip of
 * `tripRange` road metres away. Empty when none can be made (no destination in reach by road).
 */
export function burstRequests(kind: HotKind, spots: readonly Site[], dests: readonly Site[], o: BurstOptions): HotRequest[] {
  const h = tuning('hotspots'), out: HotRequest[] = [], limit = approachMax(kind);
  spots = spots.filter((s) => { const a = o.approach(s); return a !== null && a <= limit; });
  if (!spots.length) return out;
  const low = o.rating !== undefined && shortOnly(o.rating), [min, max] = tripRange(kind, o.rating);
  const count = low ? 1 : kind === 'downpour' ? spots.length
    : h.closingMin + Math.min(h.closingMax - h.closingMin, Math.floor(o.rand() * (h.closingMax - h.closingMin + 1)));
  const to = dests.filter((s) => TO.ride.includes(s.group)), used = new Set<Site>();
  for (let i = 0; i < count; i++) {
    const a = spots[i % spots.length];
    // (a straight line from half the shortest trip to the longest: the road is never shorter, and rarely twice as long)
    const ends = to.filter((s) => { const d = Math.hypot(s.x - a.x, s.z - a.z); return d >= min / 2 && d <= max && !used.has(s); });
    for (let t = 0; t < h.tries && ends.length; t++) {
      const k = Math.floor(o.rand() * ends.length) % ends.length, b = ends[k];
      ends.splice(k, 1);
      const trip = o.road(a.x, a.z, b.x, b.z);
      if (trip === null || trip < min || trip > max) continue;
      used.add(b);
      out.push({ from: a, to: b, trip });
      break;
    }
  }
  return out;
}

/** A burst of these requests from play time `t`, for its kind's real seconds. */
export function burst(kind: HotKind, requests: HotRequest[], t: number): Burst {
  const h = tuning('hotspots');
  return { kind, from: t, until: t + (kind === 'downpour' ? h.downpourSeconds : h.closingSeconds), requests };
}

/** Is the burst still on the phone at play time `t`? */
export const live = (b: Burst | null | undefined, t: number): boolean => !!b && t < b.until && b.requests.length > 0;

/** "1:45" left of a burst at play time `t`. */
export function timeLeft(b: Burst, t: number): string {
  const s = Math.max(0, Math.ceil(b.until - t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export interface HotPrice {
  /** First offer id to give out. */
  nextId: number;
  /** Road metres from the player to a pick-up (null: no road). */
  approach: (from: Site) => number | null;
  /** The weather and the hour now (rides.ts `surgeOffer`). */
  rain: number;
  hour: number;
  hotels: readonly { x: number; z: number }[];
  malls: readonly { x: number; z: number }[];
  /** E3b: the passenger rating (absent: no gate) and the player's ride level (0: none). */
  rating?: number;
  level?: number;
}

/**
 * The requests of live bursts as ride offers, priced now: the surge of this moment (a closing request at the closing
 * surge), held by the rating's cap, then the ride level on top. With a rating below 4.0 only one request is shown, and
 * only one whose trip is short (a burst made at a better rating may have none). None beyond `approachMax` by road.
 */
export function hotOffers(bursts: readonly Burst[], p: HotPrice): Offer[] {
  const out: Offer[] = [], low = p.rating !== undefined && shortOnly(p.rating), cap = p.rating === undefined ? undefined : surgeCap(p.rating);
  let id = p.nextId;
  for (const b of bursts) for (const r of b.requests) {
    if (low && (out.length >= 1 || r.trip > tripRange(b.kind, p.rating)[1])) continue;
    // (the player may have driven off since the burst began: a pick-up now too far by road is not offered)
    const approach = p.approach(r.from);
    if (approach === null || approach > approachMax(b.kind)) continue;
    const o: Offer = { id: id++, kind: 'ride', from: r.from, to: r.to, approach, trip: r.trip, fare: fareFor('ride', r.trip), hot: b.kind };
    surgeOffer(o, { rain: p.rain, hour: p.hour }, p.hotels, p.malls, cap, b.kind === 'closing');
    out.push(p.level ? levelOffer(o, p.level) : o);
  }
  return out;
}

/** Take a request out of its burst once accepted (it is no longer waiting). */
export function takeRequest(bursts: readonly Burst[], o: Pick<Offer, 'from' | 'to'>): void {
  for (const b of bursts) b.requests = b.requests.filter((r) => r.from !== o.from || r.to !== o.to);
}
