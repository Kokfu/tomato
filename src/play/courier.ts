// E6a (PLAN_ECONOMY.md E6, section 2 "Courier round"): courier rounds. Pure (no three.js, no DOM), unit-tested under
// Node; every number is economy.json's `courier`, `fares.courier` and `unlocks.courierJobs`.
//
// A round: collect 3 to 5 parcels at a post office or parcel depot (services.json's `courier` places, 26 mapped) or at
// the bus parcel counter at Kuching Sentral (E11b's `PARCEL_COUNTERS`), then drop them at homes, offices, shops,
// hotels, clinics and schools nearby, **in any order**. Each leg is routed on its own when the drop before it is made
// (the GPS to the nearest drop left, or to the one the player picks on the phone), never the whole round at once.
// - Pay: the round's fare is `perDrop` a drop plus `perKm` a kilometre of the round as planned (depot to the nearest
//   drop, then the nearest left, by road, with the long-trip taper), fixed when it is offered; it is paid a drop at a
//   time, in equal shares, as each parcel is handed over.
// - The round bonus: `roundBonus` of the fare when the last parcel is handed over inside the round's time (a par for
//   each drop: `tips.par`), falling to nothing at twice that time, and a share less for each collision (`tips.perCrash`):
//   as a tip falls, but on the whole round.
// - Given up part-way: the drops made stay paid, there is no bonus, and the other parcels go back to the depot. The
//   round does not count as a job done (nor towards the courier level); the streak ends, as for any job given up with
//   the order aboard. No rating: no passenger rides.
// The parcels and the customers are invented; a place is named by its kind and street, never a company (a depot is
// "a post office or depot", the Sentral counter "the bus parcel counter"): docs/LIMITATIONS.md.
import { tuning } from './economy.ts';
import { paidKm, sen } from './missions.ts';
import type { Job, Offer, Payout } from './missions.ts';
import type { Site } from './sites.ts';

/** Where courier parcels go: homes (services.json's flats and terrace streets), offices, shops, hotels, clinics, schools. */
export const COURIER_TO: readonly string[] = ['flats', 'terrace', 'office', 'shop', 'stay', 'care', 'school'];

export interface CourierPlaces {
  /** The depots and post offices (services.json `courier`), and the bus parcel counter while Sentral work is on. */
  sources: readonly Site[];
  /** Every place a parcel may go to (the `COURIER_TO` groups). */
  drops: readonly Site[];
}

export interface CourierOptions {
  /** Road distance between two points in metres, or null when no mapped road connects them. */
  road: (ax: number, az: number, bx: number, bz: number) => number | null;
  /** 0..1 generator. */
  rand: () => number;
  /** First id to give out. */
  nextId?: number;
  /** E3a: the long-trip taper (default on). */
  taper?: boolean;
}

/** The fare of a round: `perDrop` a drop + `perKm` a kilometre of its planned road length (with the long-trip taper). */
export function roundFare(drops: number, tripMetres: number, taper = true): number {
  const c = tuning('fares').courier;
  return sen(c.perDrop * drops + c.perKm * (taper ? paidKm(tripMetres) : Math.max(0, tripMetres) / 1000));
}

/** How many parcels each of the (up to) three offers carries: the fewest, one more, the most. */
export function roundSizes(): number[] {
  const { dropsMin, dropsMax } = tuning('fares').courier;
  return [0, 1, 2].map((i) => Math.min(dropsMax, dropsMin + i * Math.max(1, Math.ceil((dropsMax - dropsMin) / 2))));
}

/** Visit order by straight line: from `x, z` the nearest place left, then the nearest left from there, and so on. */
export function nearestOrder<T extends { x: number; z: number }>(x: number, z: number, places: readonly T[]): T[] {
  const left = [...places], out: T[] = [];
  let px = x, pz = z;
  while (left.length) {
    let k = 0, best = Infinity;
    left.forEach((s, i) => { const d = Math.hypot(s.x - px, s.z - pz); if (d < best) { best = d; k = i; } });
    const [s] = left.splice(k, 1);
    out.push(s); px = s.x; pz = s.z;
  }
  return out;
}

/**
 * Up to three rounds from the depots nearest the player (within `courier.nearM`, straight line; one round a depot,
 * the nearest first): 3, 4 and 5 parcels to places `dropMinM`-`dropMaxM` from the depot and `spacingM` from each
 * other. Each round's legs are searched on the road in the order the GPS will take them (`nearestOrder`); a round
 * longer than `roundMaxM` by road, or with a leg the road cannot make, is tried again (`tries` times).
 */
export function makeCourierOffers(places: CourierPlaces, x: number, z: number, o: CourierOptions): Offer[] {
  const c = tuning('courier'), out: Offer[] = [];
  let id = o.nextId ?? 1;
  const near = places.sources.map((s) => ({ s, d: Math.hypot(s.x - x, s.z - z) })).filter((q) => q.d <= c.nearM).sort((a, b) => a.d - b.d).map((q) => q.s);
  if (!near.length) return out;
  const pick = <T>(list: readonly T[]): T | null => (list.length ? list[Math.floor(o.rand() * list.length) % list.length] : null);
  const sizes = roundSizes();
  for (let r = 0; r < sizes.length; r++) {
    // (one round from each of the three nearest depots; with fewer depots near, the nearest gives more than one)
    const from = near[r % near.length], n = sizes[r];
    const approach = o.road(x, z, from.x, from.z);
    if (approach === null) continue;
    const ring = places.drops.filter((s) => { const d = Math.hypot(s.x - from.x, s.z - from.z); return d >= c.dropMinM && d <= c.dropMaxM; });
    for (let t = 0; t < c.tries; t++) {
      const chosen: Site[] = [];
      for (let k = 0; k < n * 4 && chosen.length < n; k++) {
        const s = pick(ring);
        if (s && chosen.every((q) => q !== s && Math.hypot(q.x - s.x, q.z - s.z) >= c.spacingM)) chosen.push(s);
      }
      if (chosen.length < n) continue;
      const drops = nearestOrder(from.x, from.z, chosen);
      let trip = 0, px = from.x, pz = from.z, ok = true;
      for (const s of drops) {
        const leg = o.road(px, pz, s.x, s.z);
        if (leg === null || leg < 80) { ok = false; break; }
        trip += leg; px = s.x; pz = s.z;
        if (trip > c.roundMaxM) { ok = false; break; }
      }
      if (!ok) continue;
      out.push({ id: id++, kind: 'courier', from, to: drops[drops.length - 1], drops, approach, trip, fare: roundFare(n, trip, o.taper ?? true) });
      break;
    }
  }
  return out;
}

/** Seconds the whole round has for its bonus, from the pick-up: a par for each drop (`tips.par`) on the planned road. */
export function roundTime(offer: Pick<Offer, 'trip' | 'drops'>): number {
  const { seconds, metresPerSecond } = tuning('tips').par;
  return (offer.drops?.length ?? 1) * seconds + Math.max(0, offer.trip) / metresPerSecond;
}

/** The most the round bonus can be: `roundBonus` of the fare. */
export const maxBonus = (offer: Pick<Offer, 'fare'>): number => sen(offer.fare * tuning('fares').courier.roundBonus);

/** What the k-th parcel handed over pays (k from 0): equal shares of the fare, the last one the rest, so they add up. */
export function dropPay(offer: Pick<Offer, 'fare' | 'drops'>, k: number): number {
  const n = offer.drops?.length ?? 1, share = sen(offer.fare / n);
  return k < n - 1 ? share : sen(offer.fare - share * (n - 1));
}

/** Drops made so far. */
export const dropsDone = (job: Pick<Job, 'done'>): number => (job.done ?? []).filter(Boolean).length;

/** What the drops made so far have paid. */
export function paidSoFar(job: Pick<Job, 'offer' | 'done'>): number {
  let s = 0;
  for (let k = 0; k < dropsDone(job); k++) s += dropPay(job.offer, k);
  return sen(s);
}

/**
 * The round's pay when the last parcel is handed over: the fare (paid a drop at a time), and the bonus, full inside
 * `roundTime`, nothing at twice it, a share less a collision (`tips.perCrash`). Not raised by the streak (it is not a tip).
 */
export function roundPayout(job: Pick<Job, 'offer' | 'time' | 'crashes'>): Payout {
  const t = roundTime(job.offer), late = Math.max(0, Math.min(1, (job.time - t) / t));
  const care = Math.max(0, 1 - tuning('tips').perCrash * job.crashes);
  const tip = sen(maxBonus(job.offer) * (1 - late) * care);
  return { fare: job.offer.fare, tip, total: sen(job.offer.fare + tip), onTime: job.time <= t, streak: 0 };
}

/** The courier part of a new job: no parcel handed over yet, the GPS on the first drop of the plan. */
export function startRound(job: Job): Job {
  if (job.offer.kind === 'courier') { job.done = (job.offer.drops ?? []).map(() => false); job.next = 0; }
  return job;
}

/** The parcels not yet handed over, by their index in the round. */
export function dropsLeft(job: Pick<Job, 'offer' | 'done'>): number[] {
  return (job.offer.drops ?? []).map((_, i) => i).filter((i) => !job.done?.[i]);
}

/** The drop left nearest `x, z` (straight line): where the GPS goes next. -1 when none is left. */
export function nearestLeft(job: Pick<Job, 'offer' | 'done'>, x: number, z: number): number {
  let best = -1, bd = Infinity;
  for (const i of dropsLeft(job)) { const s = job.offer.drops![i], d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = i; } }
  return best;
}

/**
 * A parcel handed over at drop `i` (any one left, whichever the GPS was on). Returns what it pays, and, for the last,
 * the whole round's payout (with the bonus); the GPS moves to the nearest drop left. Null when `i` is not a drop left.
 */
export function handOver(job: Job, i: number): { pay: number; last: Payout | null } | null {
  if (job.offer.kind !== 'courier' || job.stage !== 'dropoff' || !job.done || job.done[i] !== false) return null;
  const pay = dropPay(job.offer, dropsDone(job));
  job.done[i] = true;
  const s = job.offer.drops![i], next = nearestLeft(job, s.x, s.z);
  if (next >= 0) { job.next = next; return { pay, last: null }; }
  return { pay, last: roundPayout(job) };
}

/** What giving a round up part-way leaves: the drops made, of how many, and what they paid (kept). */
export function abandoned(job: Pick<Job, 'offer' | 'done' | 'stage'>): { done: number; of: number; paid: number } {
  return { done: job.stage === 'dropoff' ? dropsDone(job) : 0, of: job.offer.drops?.length ?? 0, paid: job.stage === 'dropoff' ? paidSoFar(job) : 0 };
}

/**
 * Why courier rounds cannot be taken now ('' when they can): the unlock (`unlocks.courierJobs` jobs done). Any vehicle,
 * or on foot: the parcels are small.
 */
export function courierBlock(jobsDone: number): string {
  const need = tuning('unlocks').courierJobs;
  return jobsDone < need ? `Opens after ${need} jobs done: ${need - jobsDone} to go.` : '';
}
