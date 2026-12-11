// E6c (PLAN_ECONOMY.md E6; section 2 "Tour guide"; docs/economy/IDEAS_ROUND2.md): the tour guide. Pure (no three.js,
// no DOM), unit-tested under Node; every number is economy.json's `fares.tour`, `tips.tour` and `tour`.
//
// A tourist waits at a mapped hotel (jobs.json's `stay` places, by category only: "a hotel, Jalan X", never a name).
// The tour takes them to three of the town's public landmarks (the M5 hero places among them) and back to the hotel. At
// each landmark the car stops at a **tour stop**, a road point with a clear view of it, and stands still there for
// `stopSeconds` while the tourist takes photographs; then the GPS leads on to the next. The tour pays its fare (a base
// and a rate a kilometre of the whole loop), a sum for every stop made and a bonus when all three were made, plus a tip
// for a smooth ride on time. A stop can be skipped from the phone's job card: it pays nothing, and the bonus is lost.
//
// "In view of each": the tour stops are chosen offline (tools/dev/tour-stops.ts) and stored in tourStops.json: road
// points of the drive graph's stopping edges, `minView`-`maxView` metres from the landmark, with a line of sight to it
// that crosses no building footprint of the chunk data (`lineClear`, the landmark's own footprint excepted), reachable
// by road from the old town and back. The unit test checks each again. E6b's photo hunt (the phone camera's line-of-sight
// test against the collision world) can later replace the offline check with a test at the stop.
// The tourists are invented (docs/LIMITATIONS.md).
import { tuning } from './economy.ts';
import { paidKm, parTime, sen } from './missions.ts';
import type { Job, Offer } from './missions.ts';
import type { Site } from './sites.ts';
import stopsFile from './tourStops.json' with { type: 'json' };

// ------------------------------------------------------------------------------------------------------ the sights
/** tourStops.json: for each landmark a tour visits, its stop points [x, z] in metres (tenths), best first. */
export interface TourStopsFile { v: 1; stops: Record<string, number[][]> }
export const TOUR_STOPS: Readonly<Record<string, readonly (readonly [number, number])[]>> = Object.freeze(
  Object.fromEntries(Object.entries((stopsFile as TourStopsFile).stops).map(([id, list]) => [id, list.map((p) => [p[0], p[1]] as const)])),
);

/**
 * Which landmarks a tour may visit: the public ones (sites.ts `isPublicLandmark`), but not the streets (a street is
 * driven along, not looked at from one point). The offline tool and the unit test use the same rule.
 */
export const TOUR_KINDS: readonly string[] = ['civic', 'worship', 'museum', 'park', 'bridge', 'landmark'];
/** The big ones, seen from farther off (across the river): up to `maxViewFar` metres. */
export const FAR_SIGHTS: readonly string[] = ['astana', 'fort-margherita', 'dun', 'darul-hana', 'satok-bridge'];

/** A landmark a tour can visit, with its stop points. */
export interface Sight { id: string; name: string; x: number; z: number; stops: readonly (readonly [number, number])[] }

/** The landmarks of the world (landmarks.json) that have tour stops, as sights. */
export function sightsOf(landmarks: readonly { id: string; name: string; x: number; z: number }[]): Sight[] {
  const out: Sight[] = [];
  for (const l of landmarks) { const stops = TOUR_STOPS[l.id]; if (stops?.length) out.push({ id: l.id, name: l.name, x: l.x, z: l.z, stops }); }
  return out;
}

// ------------------------------------------------------------------------------------------------- line of sight
/** A building footprint's outer ring in world metres [x0, z0, x1, z1, ...], with its bounds. */
export interface Footprint { ring: number[]; minX: number; maxX: number; minZ: number; maxZ: number }
export function footprint(ring: number[]): Footprint {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i + 1 < ring.length; i += 2) { minX = Math.min(minX, ring[i]); maxX = Math.max(maxX, ring[i]); minZ = Math.min(minZ, ring[i + 1]); maxZ = Math.max(maxZ, ring[i + 1]); }
  return { ring, minX, maxX, minZ, maxZ };
}

const cross = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
/** Do the segments a-b and c-d cross (touching counts)? */
export function segmentsCross(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number): boolean {
  const d1 = cross(cx, cz, dx, dz, ax, az), d2 = cross(cx, cz, dx, dz, bx, bz), d3 = cross(ax, az, bx, bz, cx, cz), d4 = cross(ax, az, bx, bz, dx, dz);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  const on = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) => Math.min(px, qx) <= rx && rx <= Math.max(px, qx) && Math.min(pz, qz) <= rz && rz <= Math.max(pz, qz);
  return (d1 === 0 && on(cx, cz, dx, dz, ax, az)) || (d2 === 0 && on(cx, cz, dx, dz, bx, bz)) || (d3 === 0 && on(ax, az, bx, bz, cx, cz)) || (d4 === 0 && on(ax, az, bx, bz, dx, dz));
}

/** Is the point inside the ring (even-odd)? */
export function insideRing(ring: readonly number[], x: number, z: number): boolean {
  let inside = false;
  const n = ring.length >> 1;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = ring[2 * i], zi = ring[2 * i + 1], xj = ring[2 * j], zj = ring[2 * j + 1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Does the segment a-b pass through the footprint (cross an edge of it, or start or end inside it)? */
export function hitsFootprint(f: Footprint, ax: number, az: number, bx: number, bz: number): boolean {
  if (Math.max(ax, bx) < f.minX || Math.min(ax, bx) > f.maxX || Math.max(az, bz) < f.minZ || Math.min(az, bz) > f.maxZ) return false;
  const r = f.ring, n = r.length >> 1;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (segmentsCross(ax, az, bx, bz, r[2 * i], r[2 * i + 1], r[2 * j], r[2 * j + 1])) return true;
  }
  return insideRing(r, ax, az) || insideRing(r, bx, bz);
}

/**
 * The line of sight from a stop point (a, at the roadside) to a landmark (b): clear when no building footprint lies
 * across it. The landmark's own footprint is not in the way: a footprint holding the landmark's point, or within
 * `ownM` metres of it, is left out, and so is the last `ownM` metres of the line (the landmark's grounds). A flat test
 * (no heights): a low wall counts as a building, so it errs towards "not in view".
 */
export function lineClear(ax: number, az: number, bx: number, bz: number, footprints: readonly Footprint[], ownM = 20): boolean {
  const len = Math.hypot(bx - ax, bz - az);
  if (!(len > ownM)) return true;
  const ex = bx - ((bx - ax) / len) * ownM, ez = bz - ((bz - az) / len) * ownM;
  for (const f of footprints) {
    if (f.maxX < bx - ownM || f.minX > bx + ownM || f.maxZ < bz - ownM || f.minZ > bz + ownM) {
      if (hitsFootprint(f, ax, az, ex, ez)) return false;
      continue;
    }
    // (near the landmark: its own footprint, or a building of its grounds, unless it truly stands between)
    if (insideRing(f.ring, bx, bz) || nearRing(f.ring, bx, bz, ownM)) continue;
    if (hitsFootprint(f, ax, az, ex, ez)) return false;
  }
  return true;
}

/** Is any corner or edge of the ring within `r` metres of the point? */
function nearRing(ring: readonly number[], x: number, z: number, r: number): boolean {
  const n = ring.length >> 1;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = ring[2 * i], az = ring[2 * i + 1], bx = ring[2 * j], bz = ring[2 * j + 1];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    if (Math.hypot(ax + t * dx - x, az + t * dz - z) <= r) return true;
  }
  return false;
}

/** How far a stop may be from its landmark (metres): `maxView`, or `maxViewFar` for the big ones across the river. */
export const viewRange = (id: string): [number, number] => { const t = tuning('tour'); return [t.minView, FAR_SIGHTS.includes(id) ? t.maxViewFar : t.maxView]; };

// ------------------------------------------------------------------------------------------------------ the offers
export interface TourOptions {
  /** Road distance between two points in metres, or null when no mapped road connects them. */
  road: (ax: number, az: number, bx: number, bz: number) => number | null;
  rand: () => number;
  nextId: number;
}

/** A tour stop as a job names it: the landmark's name, at the stop point. */
export const stopSite = (s: Sight, p: readonly [number, number]): Site => ({ x: p[0], z: p[1], group: 'landmark', name: s.name });

/** The fare of a tour of this many road metres, before the stops, the bonus and the tip: the base and a rate a km. */
export const tourFare = (tripMetres: number): number => { const f = tuning('fares').tour; return sen(f.base + tuning('tour').perKm * paidKm(tripMetres)); };
/** What every stop made adds, and what all of them add on top. */
export const stopPay = (): number => tuning('fares').tour.perStop;
export const allStopsBonus = (): number => tuning('tour').allStops;
/** The most a tour pays before its tip: the fare, every stop and the bonus. */
export const tourMost = (offer: Offer): number => sen(offer.fare + stopPay() * (offer.stops?.length ?? 0) + allStopsBonus());

/** A tour's par: the road time of the loop, and `stopSeconds` plus `stopSlack` (finding the place, pulling in) a stop. */
export const tourPar = (tripMetres: number, stops: number): number => { const t = tuning('tour'); return parTime(tripMetres) + stops * (t.stopSeconds + t.stopSlack); };

/** A loop by road is at most this many times its straight line (for the check that costs no search). */
const STRETCH = 2.5;

/** The order of the three sights that makes the shortest straight loop from the hotel and back to it. */
function bestOrder(hotel: Site, picks: Sight[]): Sight[] {
  const perms = (a: Sight[]): Sight[][] => a.length <= 1 ? [a] : a.flatMap((s, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [s, ...p]));
  let best = picks, bd = Infinity;
  for (const p of perms(picks)) {
    let d = 0, x = hotel.x, z = hotel.z;
    for (const s of p) { d += Math.hypot(s.x - x, s.z - z); x = s.x; z = s.z; }
    d += Math.hypot(hotel.x - x, hotel.z - z);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

/**
 * One tour from a hotel: `fares.tour.stops` sights within `sightM` of it (straight), no two within `apartM` of each
 * other, in the order of the shortest loop; at each the stop point nearest the way in. The loop's road legs are searched
 * (the stops and back to the hotel); a tour whose loop is shorter than `tripMin` or longer than `tripMax` is not made.
 * Up to `tries` draws; a draw whose straight loop cannot fit (longer than `tripMax`, or shorter than `tripMin` over
 * `STRETCH`) costs no search. Null when none fits.
 */
export function makeTour(hotel: Site, sights: readonly Sight[], px: number, pz: number, o: TourOptions): Offer | null {
  const t = tuning('tour'), n = tuning('fares').tour.stops;
  const near = sights.filter((s) => Math.hypot(s.x - hotel.x, s.z - hotel.z) <= t.sightM);
  if (near.length < n) return null;
  let approach: number | null | undefined;
  for (let k = 0; k < t.tries; k++) {
    const picks: Sight[] = [], pool = [...near];
    while (picks.length < n && pool.length) {
      const s = pool.splice(Math.floor(o.rand() * pool.length) % pool.length, 1)[0];
      if (picks.every((q) => Math.hypot(q.x - s.x, q.z - s.z) >= t.apartM)) picks.push(s);
    }
    if (picks.length < n) continue;
    const stops: Site[] = [];
    let x = hotel.x, z = hotel.z;
    for (const s of bestOrder(hotel, picks)) {
      let best = s.stops[0], bd = Infinity;
      for (const p of s.stops) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; best = p; } }
      stops.push(stopSite(s, best)); x = best[0]; z = best[1];
    }
    let straight = 0, sx = hotel.x, sz = hotel.z;
    for (const s of [...stops, hotel]) { straight += Math.hypot(s.x - sx, s.z - sz); sx = s.x; sz = s.z; }
    if (straight > t.tripMax || straight * STRETCH < t.tripMin) continue;
    let trip = 0, ok = true, fx = hotel.x, fz = hotel.z;
    for (const s of [...stops, hotel]) {
      const m = o.road(fx, fz, s.x, s.z);
      if (m === null) { ok = false; break; }
      trip += m; fx = s.x; fz = s.z;
    }
    if (!ok || trip < t.tripMin || trip > t.tripMax) continue;
    approach ??= o.road(px, pz, hotel.x, hotel.z);
    if (approach === null) return null;
    return { id: o.nextId, kind: 'tour', from: hotel, to: hotel, approach, trip, fare: tourFare(trip), stops };
  }
  return null;
}

/** Up to `offers` tours from the hotels within `hotelM` of the player (straight), nearest first, one a hotel. */
export function tourOffers(hotels: readonly Site[], sights: readonly Sight[], px: number, pz: number, o: TourOptions): Offer[] {
  const t = tuning('tour'), out: Offer[] = [];
  const near = hotels.filter((h) => h.group === 'stay' && Math.hypot(h.x - px, h.z - pz) <= t.hotelM).sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz));
  // (a few of the nearest, drawn among, so the same hotel does not always come first)
  const pool = near.slice(0, Math.max(t.offers * 3, 6));
  for (let k = 0; k < t.offers * 2 && out.length < t.offers && pool.length; k++) {
    const hotel = pool.splice(Math.floor(o.rand() * pool.length) % pool.length, 1)[0];
    const offer = makeTour(hotel, sights, px, pz, { ...o, nextId: o.nextId + out.length });
    if (offer) out.push(offer);
  }
  return out.sort((a, b) => a.approach - b.approach);
}

// -------------------------------------------------------------------------------------------------- at the stops
/** The tour's next stop on the drive (null on the pick-up leg, and once every stop is made or skipped). */
export function nextStop(job: Job): Site | null {
  const list = job.offer.stops, at = job.at ?? 0;
  return job.offer.kind === 'tour' && job.stage === 'dropoff' && list && at < list.length ? list[at] : null;
}

export type Hold = 'away' | 'start' | 'hold' | 'done';
/**
 * A step of `dt` seconds at a tour stop: within `reachM` of it and slower than `stopSpeed` m/s, the stop is held; held
 * for `stopSeconds` in a row, it is made (counted, and the tour goes on to the next). Moving or leaving starts the hold
 * again. 'start': the hold began this step.
 */
export function holdStop(job: Job, dt: number, distance: number, speed: number): Hold {
  if (!nextStop(job)) return 'away';
  const t = tuning('tour');
  if (!(distance <= t.reachM) || !(Math.abs(speed) < t.stopSpeed)) { job.dwell = 0; return 'away'; }
  const was = job.dwell ?? 0;
  job.dwell = was + Math.max(0, dt);
  if (job.dwell >= t.stopSeconds) { job.dwell = 0; job.at = (job.at ?? 0) + 1; job.seen = (job.seen ?? 0) + 1; return 'done'; }
  return was === 0 ? 'start' : 'hold';
}

/** Skip the next stop: the tour goes on to the one after (or back to the hotel); a skipped stop pays nothing. */
export function skipStop(job: Job): boolean {
  if (!nextStop(job)) return false;
  job.at = (job.at ?? 0) + 1; job.dwell = 0;
  return true;
}
