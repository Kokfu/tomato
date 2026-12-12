// N1-M7: jobs. Pure (no three.js, no DOM): offers, the two stages of a job, and the money, all unit-tested under Node.
//
// Three kinds: a food delivery (collect at a place that serves food, take it to a customer at another mapped place), a
// taxi fare (collect a passenger, take them where they want to go) and, E3a, an e-hail ride (the same in any car, at
// the ride's fare times a surge: rides.ts). Places are real mapped places (src/play/sites.ts); the customers, the
// fares and the tips are invented.
import { malaysiaDay } from './daily.ts';
import { tuning } from './economy.ts';
import { isClean, lowNear, nearFactor, shortOnly, streakBonus } from './rating.ts';
import type { HotKind } from './hotspots.ts';
import type { SurgeWhy } from './rides.ts';
import type { TransferTo, Zone } from './airport.ts';
import { CARGO_GROUPS, FREIGHT_GROUPS } from './sites.ts';
// (E6a: a courier round's pay; courier.ts uses this module's money rules too, both only when called)
import { roundPayout } from './courier.ts';
import type { Site } from './sites.ts';

export type JobKind = 'delivery' | 'taxi' | 'ride' | 'express' | 'cargo' | 'airport' | 'sentral' | 'courier' | 'tour' | 'freight';
export const JOB_KINDS: readonly JobKind[] = ['delivery', 'taxi', 'ride', 'express', 'cargo', 'airport', 'sentral', 'courier', 'tour', 'freight'];

/** E14: the kinds that carry a load whose condition is the pay: pickup cargo (units in the bed) and lorry freight (pallets). */
export const isLoad = (kind: JobKind): boolean => kind === 'cargo' || kind === 'freight';
/**
 * The kinds with a meter of their own (E11a: airport work is paid by its zone, or a transfer's own fare: airport.ts;
 * E11b: a bus passenger from Kuching Sentral by the taxi meter, or the shuttle's fixed fare: sentral.ts; E6a: a courier
 * round by its drops and its planned length: courier.ts; E6c: a tour by its loop, its stops and their bonus: tour.ts).
 */
export type MeterKind = Exclude<JobKind, 'airport' | 'sentral' | 'courier' | 'tour'>;

export interface Offer {
  /** The Jalan China short round (see `starterOpen`). */
  starter?: boolean;
  soup?: boolean;
  passenger?: 'mei' | 'rafi' | 'inez';
  via?: Site;
  priority?: 'hot' | 'fragile';
  firstLeg?: number;
  id: number;
  kind: JobKind;
  from: Site;
  to: Site;
  /** Road distance from where the offer was made to the pick-up, and from the pick-up to the drop-off (metres). */
  approach: number;
  trip: number;
  /** The fare before any tip (ringgit); a ride's with its surge in it. */
  fare: number;
  /** E3a, rides: the surge fixed when the offer was made (1 to `surge.max`), and why. */
  surge?: number;
  surgeWhy?: SurgeWhy[];
  /** E3b: the player's skill level of this kind when the offer was made (its share is in `fare`); absent at level 0. */
  level?: number;
  /** E3c: a ride request from a hot spot (a bus stop in a downpour, a mall at closing time); not saved with a job. */
  hot?: HotKind;
  /** E4a, express: metres of the kapcai route on service roads and alleys. */
  lanes?: number;
  /**
   * E4b, cargo: the load's units (1 to `cargo.maxUnits`; its pay is in `fare`), and a dawn market run (x1.3 in `fare`).
   * E11b: `dawn` also marks a bus passenger's fare at the dawn rate (x1.2 in `fare`). E14, freight: the pallets on the
   * lorry's deck (1 to `freight.maxPallets`), never a dawn rate.
   */
  units?: number;
  dawn?: boolean;
  /**
   * E11a, airport work (airport.ts): the zone of a fixed fare (the queue's, a Departure Hall transfer's), the place the
   * queue's passenger flew in from; a deadline transfer's destination, its deadline in real seconds from the pick-up and
   * its on-time bonus.
   */
  zone?: Zone;
  flight?: string;
  transfer?: TransferTo;
  deadline?: number;
  bonus?: number;
  /**
   * E11b, Kuching Sentral (sentral.ts): the town the passenger's bus came from (place names only, never a bus company),
   * and the airport shuttle (the fixed shuttle fare to the Departure Hall). `parcel`: a delivery that is a bus parcel
   * from the terminal's parcel counter.
   */
  bus?: string;
  shuttle?: boolean;
  parcel?: boolean;
  /**
   * E6a, a courier round (courier.ts): its drops, in the order the GPS plans them (any order may be driven); `to` is
   * the last of them, `trip` the planned road length from the depot through all of them.
   */
  drops?: Site[];
  /**
   * E6c, a tour (tour.ts): its stops in order, each the road point in view of a landmark (named by the landmark);
   * `from` and `to` are the hotel. `trip` is the whole loop, `fare` its fare before the stops, the bonus and the tip.
   */
  stops?: Site[];
  /** E12a (events.ts): the calendar event a job is to, from or for (Food Fair deliveries, crowd rides home, event rides). */
  event?: string;
  /** E12b (durian.ts): a cargo run that is a durian load (from a fruit seller or a market, never to a hotel). */
  durian?: boolean;
  /** E13, a regular's contract job (regulars.ts): a delivery, the contract's id; its fare is the contract's (x1.1). */
  regular?: number;
}

export interface Job {
  offer: Offer;
  stage: 'pickup' | 'dropoff';
  /** Seconds since the pick-up, and collisions since then. */
  time: number;
  crashes: number;
  firstDone?: boolean;
  firstBonus?: number;
  /** E3b: braked harshly near the drop-off (the passenger's rating, rating.ts `harshBrake`). */
  harsh?: boolean;
  /**
   * E4b, cargo (E14: and freight) on the drop-off leg: the load's condition, 1 when loaded, lowered by every knock
   * (cargo.ts `conditionAfter`).
   */
  condition?: number;
  /** E6a, a courier round: which of `offer.drops` have been handed over, and the one the GPS leads to now. */
  done?: boolean[];
  next?: number;
  /**
   * E6c, a tour on the drop-off leg: the index of the next stop (stops passed, made or skipped), the stops made, and
   * the seconds held at the next one so far (not saved: a reload starts the hold again).
   */
  at?: number;
  seen?: number;
  dwell?: number;
}

/** `streak`: E3b, the share the tip was raised by for a streak (0 when none). */
export interface Payout { fare: number; tip: number; total: number; onTime: boolean; streak: number }

/** Money in ringgit, rounded to ten sen. */
export const sen = (rm: number): number => Math.round(rm * 10) / 10;
export const formatRM = (rm: number): string => `RM ${rm.toFixed(2)}`;

/** Who may start and end each kind of job. A delivery never ends at a place of worship or a park; a fare may. */
export const FROM: Record<JobKind, readonly string[]> = {
  delivery: ['food'], taxi: ['stay', 'sight', 'care', 'shop', 'landmark'],
  // (E3a: a ride is hailed from wherever people are: also from restaurants and offices)
  ride: ['stay', 'shop', 'food', 'office', 'care', 'sight', 'landmark'],
  // (E4a: express runs are offered by express.ts, from these groups inside the old town)
  express: ['food'],
  // (E4b: cargo runs are offered by cargo.ts, from services.json's hardware shops, markets and freight yards)
  cargo: ['cargo'],
  // (E11a: the queue's passengers come from the Arrival Hall kerb, transfers' travellers from hotels: airport.ts)
  airport: ['stay'],
  // (E11b: bus passengers come from the taxi rank at Kuching Sentral: sentral.ts)
  sentral: ['landmark'],
  // (E6a: courier rounds start at services.json's post offices and depots, or the bus parcel counter: courier.ts)
  courier: ['courier', 'landmark'],
  // (E6c: tourists from hotels: tour.ts)
  tour: ['stay'],
  // (E14: freight runs are offered by freight.ts, from src/play/freightSites.json's port roads, yards and factories)
  freight: ['port', 'estate', 'yard', 'factory'],
};
export const TO: Record<JobKind, readonly string[]> = {
  delivery: ['stay', 'office', 'school', 'care', 'shop'], taxi: ['stay', 'sight', 'care', 'shop', 'worship', 'office', 'landmark'],
  ride: ['stay', 'shop', 'food', 'office', 'school', 'care', 'worship', 'sight', 'landmark'],
  express: ['stay', 'office', 'school', 'care', 'shop'],
  // (E4b: homes, shops and restaurants)
  cargo: ['flats', 'terrace', 'shop', 'food'],
  // (E11a: airport.ts `PASSENGER_TO`, and the transfers' three destinations)
  airport: ['stay', 'office', 'shop', 'care', 'sight', 'landmark'],
  // (E11b: homes in the tamans, and the Departure Hall for the shuttle: sentral.ts)
  sentral: ['flats', 'terrace', 'landmark'],
  // (E6a: courier.ts `COURIER_TO`)
  courier: ['flats', 'terrace', 'office', 'shop', 'stay', 'care', 'school'],
  // (E6c: back to the hotel, by way of the landmarks)
  tour: ['stay'],
  // (E14: warehouses, building sites, builders' merchants, markets)
  freight: ['warehouse', 'site', 'merchant', 'market'],
};

/**
 * The Jalan China short round: pick-up, middle stop and drop-off, in metres along the street (v5/geo.ts). The stops are
 * more than two arrival reaches apart, so each one has to be driven or walked to.
 */
export const LANE_ALONG = [75, 42, 9] as const;

/**
 * The short round is a starter job: it pays about RM 10 for 66 m, so it is taken once a Malaysia day for each kind.
 * `trials` (Save2) keeps the number of the day it last paid; a save without it has not taken one.
 */
const dayNumber = (now: number): number => Date.parse(malaysiaDay(now) + 'T00:00:00Z') / 86400_000;
export const starterOpen = (trials: Record<string, number>, kind: JobKind, now = Date.now()): boolean =>
  (trials['lane:' + kind] ?? 0) < dayNumber(now);
export function claimStarter(trials: Record<string, number>, kind: JobKind, now = Date.now()): void {
  trials['lane:' + kind] = dayNumber(now);
}

/**
 * E3a: the kilometres a fare is paid for. Above `fares.taper.fromKm` each kilometre counts `taper.rate` of one (two
 * thirds: owner, 2026-11-29), for every kind, so that a long trip on fast roads does not pay far more a minute.
 */
export function paidKm(tripMetres: number): number {
  const km = Math.max(0, Number.isFinite(tripMetres) ? tripMetres : 0) / 1000, { fromKm, rate } = tuning('fares').taper;
  return km <= fromKm ? km : fromKm + (km - fromKm) * rate;
}

/**
 * Fare by road distance: a flag-fall plus a rate per kilometre, tapered above 5 km (`taper` false: night 2's fare, for
 * `?econ=0`). A ride's surge comes on top.
 */
export function fareFor(kind: MeterKind, tripMetres: number, taper = true): number {
  const { base, perKm } = tuning('fares')[kind];
  return sen(base + perKm * (taper ? paidKm(tripMetres) : Math.max(0, tripMetres) / 1000));
}

/**
 * Seconds a careful driver needs for the trip: the tip is full inside it and gone at twice it. E4a: an express run has
 * its own short par (`tips.expressPar`, 15 s + 1 s per 9 m of the kapcai route).
 */
export function parTime(tripMetres: number, kind?: JobKind): number {
  // (E14: a lorry's own longer par, `tips.freightPar`)
  const { seconds, metresPerSecond } = kind === 'express' ? tuning('tips').expressPar : kind === 'freight' ? tuning('tips').freightPar : tuning('tips').par;
  return seconds + Math.max(0, tripMetres) / metresPerSecond;
}

/**
 * What a finished job pays. The tip is up to a share of the fare (economy.json: more for hot food than from a
 * passenger), falls to nothing between the par time and twice the par time, and loses a share for every collision.
 * E3b: `streak` is the player's run of clean jobs before this one; a clean job after `skill.streakJobs` of them has its
 * tip raised by `skill.streakTip` (0, the default: no streak counted).
 */
export function payout(job: Job, streak = 0): Payout {
  // (E6a: a courier round pays its fare and the round bonus, which is no tip a streak raises)
  if (job.offer.kind === 'courier') return roundPayout(job);
  const p = basePayout(job);
  // (E11a: a transfer's on-time bonus is a fixed sum, not a tip a streak raises)
  if (job.offer.transfer) return { ...p, streak: 0 };
  const bonus = streakBonus(streak, isClean(p.onTime, job.crashes));
  if (!(bonus > 0) || !(p.tip > 0)) return { ...p, streak: 0 };
  const tip = sen(p.tip * (1 + bonus));
  return { fare: p.fare, tip, total: sen(p.fare + tip), onTime: p.onTime, streak: bonus };
}

function basePayout(job: Job): Omit<Payout, 'streak'> {
  const { offer } = job, par = parTime(offer.trip, offer.kind);
  // (E6c: a tour pays its fare, every stop made and, when all were made, the bonus; the tip is the fare's, on the
  // tour's par: the loop and its stops)
  if (offer.kind === 'tour') {
    const n = offer.stops?.length ?? 0, seen = Math.max(0, Math.min(n, job.seen ?? 0)), f = tuning('fares').tour, t = tuning('tour');
    const fare = sen(offer.fare + f.perStop * seen + (n > 0 && seen === n ? t.allStops : 0));
    const tourPar = par + n * (t.stopSeconds + t.stopSlack), late = Math.max(0, Math.min(1, (job.time - tourPar) / tourPar));
    const tip = sen(fare * tuning('tips').tour * (1 - late) * Math.max(0, 1 - tuning('tips').perCrash * job.crashes));
    return { fare, tip, total: sen(fare + tip), onTime: job.time <= tourPar };
  }
  // (E11a: a deadline transfer pays its fare, and its on-time bonus when reached inside the deadline; no tip)
  if (offer.transfer) {
    const onTime = job.time <= (offer.deadline ?? Infinity), bonus = onTime ? Math.max(0, offer.bonus ?? 0) : 0;
    return { fare: offer.fare, tip: bonus, total: sen(offer.fare + bonus), onTime };
  }
  // (E4b: a cargo run pays its fare times the load's condition, no tip; the par says only whether it was on time; E14:
  // freight likewise)
  if (isLoad(offer.kind)) {
    const c = job.condition ?? 1, total = sen(offer.fare * Math.min(1, Math.max(0, Number.isFinite(c) ? c : 0)));
    return { fare: total, tip: 0, total, onTime: job.time <= par };
  }
  if (offer.via && offer.kind === 'taxi') {
    const tip = Math.max(0,4 - 2*job.crashes);
    return {fare:offer.fare,tip,total:sen(offer.fare+tip),onTime:job.time<=par};
  }
  if (offer.via) {
    const finalBonus = offer.priority === 'hot' ? Number(job.crashes === 0) * 3 : Number(job.crashes === 0 && job.time <= par) * 2;
    const tip = (job.firstBonus ?? 0) + finalBonus;
    return { fare: offer.fare, tip, total: sen(offer.fare + tip), onTime: job.time <= par };
  }
  if (offer.passenger) {
    const comfort = Math.max(0, 1 - job.crashes * 0.5);
    const maximum = offer.passenger === 'inez' ? 8 : offer.passenger === 'mei' ? 3 : 4;
    const tip = sen(maximum * comfort);
    return { fare: offer.fare, tip, total: sen(offer.fare + tip), onTime: job.time <= par };
  }
  if (offer.kind === 'delivery' && offer.soup) {
    const tip = job.crashes === 0 ? sen(offer.fare * tuning('tips').delivery) : 0;
    return { fare: offer.fare, tip, total: sen(offer.fare + tip), onTime: job.time <= par };
  }
  if (offer.kind === 'courier') return roundPayout(job);
  const late = Math.max(0, Math.min(1, (job.time - par) / par));
  const tips = tuning('tips');
  const care = Math.max(0, 1 - tips.perCrash * job.crashes);
  const tip = sen(offer.fare * tips[offer.kind as 'delivery' | 'taxi' | 'ride' | 'express' | 'airport' | 'sentral'] * (1 - late) * care);
  return { fare: offer.fare, tip, total: sen(offer.fare + tip), onTime: job.time <= par };
}

/** Straight-line bands for the three offers shown at a time: how far away the pick-up is, and how long the trip is. */
export const BANDS: readonly { near: [number, number]; trip: [number, number] }[] = [
  { near: [0, 420], trip: [180, 520] },
  { near: [150, 900], trip: [500, 1300] },
  { near: [300, 1800], trip: [1200, 3200] },
];
/** A trip the road makes more than this many times its band's longest straight line is not offered. */
export const ROAD_STRETCH = 2.5;

export interface OfferOptions {
  /** Road distance between two points in metres, or null when no mapped road connects them. */
  road: (ax: number, az: number, bx: number, bz: number) => number | null;
  /** 0..1 generator. */
  rand: () => number;
  /** Candidates tried per offer before it is given up (each costs up to two route searches). */
  tries?: number;
  /** First id to give out. */
  nextId?: number;
  /** E3a: the long-trip taper (default on; off for `?econ=0`, night 2's fares). */
  taper?: boolean;
  /**
   * E3b: the passenger rating, for a kind it applies to (taxi fares, rides): below `rating.shortOffersBelow` only the
   * short band is offered, from farther off (`rating.lowNearMin`-`lowNearMax`); from `rating.nearFrom` up the pick-ups
   * come nearer. Absent: every band at its full reach.
   */
  rating?: number;
}

/**
 * Up to three offers of one kind from where the player is: a short one close by, a middling one and a long one. Each
 * is checked on the road network, so every offer can be driven.
 */
export function makeOffers(kind: MeterKind, sites: readonly Site[], x: number, z: number, o: OfferOptions): Offer[] {
  const from = sites.filter((s) => FROM[kind].includes(s.group)), to = sites.filter((s) => TO[kind].includes(s.group));
  const out: Offer[] = [], used = new Set<Site>();
  let id = o.nextId ?? 1;
  const pick = <T>(list: T[]): T | null => (list.length ? list[Math.floor(o.rand() * list.length) % list.length] : null);
  // (E3b: below 4.0 stars, the short band alone, its pick-ups from farther off: rating.ts `lowNear`)
  const rating = o.rating, bands = rating !== undefined && shortOnly(rating) ? [{ near: lowNear(), trip: BANDS[0].trip }] : BANDS;
  const reach = rating === undefined ? 1 : nearFactor(rating);
  for (const band of bands) {
    const inBand = (far: number) => from.filter((s) => { const d = Math.hypot(s.x - x, s.z - z); return d >= band.near[0] && d <= far && !used.has(s); });
    // (E3b: a good rating brings the pick-ups nearer; where none is that near, the band's full reach)
    let starts = reach < 1 ? inBand(Math.max(band.near[0] + 50, band.near[1] * reach)) : [];
    if (!starts.length) starts = inBand(band.near[1]);
    // (and, for the far pick-ups of a low rating only, where none lies that far off, a nearer one)
    if (!starts.length && bands !== BANDS) starts = from.filter((s) => Math.hypot(s.x - x, s.z - z) <= band.near[1] && !used.has(s));
    for (let t = 0; t < (o.tries ?? 6); t++) {
      const a = pick(starts);
      if (!a) break;
      const ends = to.filter((s) => { const d = Math.hypot(s.x - a.x, s.z - a.z); return s !== a && d >= band.trip[0] && d <= band.trip[1] && !used.has(s); });
      const b = pick(ends);
      if (!b) continue;
      const approach = o.road(x, z, a.x, a.z);
      if (approach === null) continue;
      const trip = o.road(a.x, a.z, b.x, b.z);
      // (a trip the road network makes much longer than it looks is not offered: a river or a one-way maze lies between)
      if (trip === null || trip < 80 || trip > band.trip[1] * ROAD_STRETCH || approach > band.near[1] * 3 + 400) continue;
      used.add(a); used.add(b);
      out.push({ id: id++, kind, from: a, to: b, approach, trip, fare: fareFor(kind, trip, o.taper ?? true) });
      break;
    }
  }
  return out;
}

export function startJob(offer: Offer): Job {
  return { offer, stage: 'pickup', time: 0, crashes: 0 };
}

/** The place the job is heading for now. */
export function goalOf(job: Job): Site {
  // (E6a: a courier round's drop-off leg goes to the drop the GPS is on)
  if (job.offer.drops && job.stage === 'dropoff') return job.offer.drops[job.next ?? 0] ?? job.offer.to;
  // (E6c: a tour's next stop, until every one is made or skipped)
  if (job.stage === 'dropoff' && job.offer.stops && (job.at ?? 0) < job.offer.stops.length) return job.offer.stops[job.at ?? 0];
  return job.stage === 'pickup' ? job.offer.from : job.offer.via && !job.firstDone ? job.offer.via : job.offer.to;
}

/**
 * Has the player arrived? Within `reach` metres of the point the route stops at (or of the place itself), and, in a
 * vehicle, nearly at rest.
 */
export function arrived(px: number, pz: number, speed: number, goal: { x: number; z: number }, stop: { x: number; z: number } | null, reach = 14): boolean {
  if (Math.abs(speed) > 2.5) return false;
  if (stop && Math.hypot(stop.x - px, stop.z - pz) <= reach) return true;
  return Math.hypot(goal.x - px, goal.z - pz) <= reach;
}

/**
 * Advance a job by one arrival: pick-up becomes drop-off (the clock starts), drop-off ends it (returns the payout).
 * `streak`: E3b, the player's run of clean jobs (`payout`).
 */
export function arrive(job: Job, streak = 0): Payout | null {
  if (job.stage === 'pickup') {
    job.stage = 'dropoff'; job.time = 0; job.crashes = 0; job.harsh = false;
    // (E4b: the load goes into the bed whole)
    if (isLoad(job.offer.kind)) job.condition = 1;
    // (E6c: the tour starts at its first stop)
    if (job.offer.kind === 'tour') { job.at = 0; job.seen = 0; job.dwell = 0; }
    return null;
  }
  if (job.offer.via && !job.firstDone) {
    job.firstDone = true;
    job.firstBonus = job.offer.priority === 'hot' ? Number(job.time <= parTime(job.offer.firstLeg ?? 0) && !job.crashes) * 2 : Number(!job.crashes) * 3;
    return null;
  }
  return payout(job, streak);
}

export const passengers = {
  mei: 'Mei · quiet ride · RM 3 comfort tip',
  rafi: 'Rafi · kerbside pickup · stop within 6 m for the passenger with luggage',
  inez: 'Inez · private print commission · precise stops and RM 8 handling tip',
} as const;

function savedSite(raw: unknown): Site | null {
  const s = raw as Partial<Site> | null;
  if (!s || !s.group || !['food','stay','care','office','school','shop','worship','sight','landmark','fruit',...CARGO_GROUPS,...FREIGHT_GROUPS].includes(s.group)
    || typeof s.x !== 'number' || typeof s.z !== 'number' || !Number.isFinite(s.x) || !Number.isFinite(s.z)
    || Math.max(Math.abs(s.x),Math.abs(s.z)) > 100000) return null;
  return { x:s.x,z:s.z,group:s.group,name:typeof s.name === 'string' ? s.name.slice(0,120) : undefined,
    street:typeof s.street === 'string' ? s.street.slice(0,120) : undefined };
}

export function readJob(raw: unknown): Job | null {
  const job = raw as Partial<Job> | null, offer = job?.offer;
  if (!job || !offer || !['pickup','dropoff'].includes(job.stage ?? '') || !JOB_KINDS.includes(offer.kind)) return null;
  const from = savedSite(offer.from), to = savedSite(offer.to), via = savedSite(offer.via);
  if (!from || !to || (offer.via && !via)) return null;
  const within = (n:unknown,max:number) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max;
  if (!within(offer.trip,100000) || !within(offer.approach,100000) || !within(offer.fare,1000)
    || !within(job.time,1e8) || !within(job.crashes,1e6)) return null;
  if (offer.passenger && (offer.kind !== 'taxi' || !Object.hasOwn(passengers,offer.passenger))) return null;
  // (E3a: a ride's surge is a number from 1 to the cap, and only a ride has one; its reasons are kept when known)
  const { max } = tuning('surge');
  if (offer.surge !== undefined && (offer.kind !== 'ride' || typeof offer.surge !== 'number' || !(offer.surge >= 1 && offer.surge <= max))) return null;
  if ((offer.kind === 'ride' || offer.kind === 'express' || isLoad(offer.kind) || offer.kind === 'courier') && (via || offer.starter || offer.soup || offer.passenger)) return null;
  // (E6a: only a courier round has drops, each a place, 1 to 12 of them; which are done, and the one the GPS is on: a
  // round with every parcel handed over was paid, so it is not a job in hand)
  const courier = offer.kind === 'courier';
  if (!courier && (offer.drops !== undefined || job.done !== undefined || job.next !== undefined)) return null;
  const drops = courier && Array.isArray(offer.drops) ? offer.drops.map(savedSite) : null;
  let done: boolean[] = [], next = 0;
  if (courier) {
    if (!drops || drops.length < 1 || drops.length > 12 || drops.some((d) => !d)) return null;
    done = job.stage === 'dropoff' && Array.isArray(job.done) && job.done.length === drops.length ? job.done.map((d) => d === true) : drops.map(() => false);
    if (done.every(Boolean)) return null;
    next = Number.isInteger(job.next) && job.next! >= 0 && job.next! < drops.length && !done[job.next!] ? job.next! : done.indexOf(false);
  }
  // (E4b: a cargo run has its load's units, whole, 1 to the most a bed takes; only a cargo run has units, or a dawn rate)
  // (E14: a freight run has its pallets, whole, 1 to the most a deck takes, and no dawn rate)
  const units = isLoad(offer.kind) ? offer.units : undefined, most = offer.kind === 'freight' ? tuning('freight').maxPallets : tuning('cargo').maxUnits;
  if (isLoad(offer.kind) && !(Number.isInteger(units) && units! >= 1 && units! <= most)) return null;
  if (!isLoad(offer.kind) && offer.units !== undefined) return null;
  if (offer.dawn !== undefined && offer.kind !== 'cargo' && offer.kind !== 'sentral') return null;
  // (E11b: only a bus passenger has a bus and the shuttle, which never has the dawn rate; only a delivery is a parcel)
  const sentral = offer.kind === 'sentral';
  if (!sentral && (offer.bus !== undefined || offer.shuttle !== undefined)) return null;
  if (sentral && (typeof offer.bus !== 'string' || !offer.bus || via || offer.starter || offer.soup || offer.passenger || (offer.shuttle === true && offer.dawn === true))) return null;
  // (E13: only a delivery is a contract's job, never a laksa run, a double order, a starter or a parcel)
  if (offer.regular !== undefined && (offer.kind !== 'delivery' || !Number.isInteger(offer.regular) || offer.regular < 1 || offer.regular > 1e7 || via || offer.soup || offer.starter || offer.parcel)) return null;
  if (offer.parcel !== undefined && (offer.kind !== 'delivery' || offer.parcel !== true || via || offer.soup || offer.starter)) return null;
  // (E11a: only airport work has a zone, a flight or a transfer; a transfer has its deadline and bonus, a queue fare its flight)
  const airport = offer.kind === 'airport';
  if (!airport && (offer.zone !== undefined || offer.flight !== undefined || offer.transfer !== undefined || offer.deadline !== undefined || offer.bonus !== undefined)) return null;
  if (airport && (via || offer.starter || offer.soup || offer.passenger)) return null;
  if (offer.zone !== undefined && !['A', 'B', 'C'].includes(offer.zone)) return null;
  if (offer.transfer !== undefined && (!['departure', 'cruise', 'fountain'].includes(offer.transfer) || !within(offer.deadline, 1e5) || !within(offer.bonus, 100))) return null;
  if (airport && offer.transfer === undefined && (!offer.zone || typeof offer.flight !== 'string')) return null;
  // (E6c: only a tour has stops, one to the tour's number, each a named landmark; on the drop-off leg its next stop and
  // the stops made, each at most the stops passed)
  const tour = offer.kind === 'tour', stops = tour && Array.isArray(offer.stops) ? offer.stops.map(savedSite) : null;
  if (!tour && offer.stops !== undefined) return null;
  if (tour && (!stops || !stops.length || stops.length > tuning('fares').tour.stops || stops.some((x) => !x || x.group !== 'landmark' || !x.name) || via || offer.starter || offer.soup || offer.passenger)) return null;
  const at = tour && job.stage === 'dropoff' ? job.at : undefined, seen = tour && job.stage === 'dropoff' ? job.seen : undefined;
  if (tour && job.stage === 'dropoff' && !(Number.isInteger(at) && at! >= 0 && at! <= stops!.length && Number.isInteger(seen) && seen! >= 0 && seen! <= at!)) return null;
  const why = Array.isArray(offer.surgeWhy) ? offer.surgeWhy.filter((w): w is SurgeWhy => ['rain', 'night', 'rush', 'hotel', 'mall', 'closing', 'event'].includes(w as string)).slice(0, 5) : undefined;
  if (via && (!within(offer.firstLeg,offer.trip) || (offer.kind === 'delivery' && !['hot','fragile'].includes(offer.priority ?? '')))) return null;
  // (E3b: a level from 1 to the top one, kept to say so on the job card; its share is already in the fare)
  const level = Number.isInteger(offer.level) && offer.level! >= 1 && offer.level! <= tuning('skill').maxLevel && !offer.starter ? offer.level : undefined;
  return { stage:job.stage!, time:job.time!, crashes:Math.floor(job.crashes!), firstDone:!!via && job.firstDone === true,
    ...(job.stage === 'dropoff' && job.harsh === true ? { harsh: true } : {}),
    // (E4b: the load's condition on the drop-off leg: a share, whole when none was saved)
    ...(isLoad(offer.kind) && job.stage === 'dropoff' ? { condition: within(job.condition, 1) ? job.condition : 1 } : {}),
    ...(courier ? { done, next } : {}),
    ...(at !== undefined ? { at, seen, dwell: 0 } : {}),
    firstBonus: within(job.firstBonus,3) ? job.firstBonus : 0, offer:{id:0, kind:offer.kind,from,to,via:via ?? undefined,
      passenger:offer.passenger, soup:offer.soup === true, starter:offer.starter === true, priority:offer.priority,firstLeg:offer.firstLeg,
      approach:offer.approach,trip:offer.trip,fare:offer.fare, ...(level ? { level } : {}),
      ...(offer.kind === 'express' && within(offer.lanes, offer.trip) ? { lanes: offer.lanes } : {}),
      ...(offer.kind === 'cargo' ? { units, ...(offer.dawn === true ? { dawn: true } : {}) } : offer.kind === 'freight' ? { units } : {}),
      ...(airport && offer.zone ? { zone: offer.zone } : {}),
      ...(airport && offer.transfer === undefined ? { flight: offer.flight!.slice(0, 40) } : {}),
      ...(airport && offer.transfer ? { transfer: offer.transfer, deadline: offer.deadline, bonus: offer.bonus } : {}),
      ...(sentral ? { bus: offer.bus!.slice(0, 40), ...(offer.shuttle === true ? { shuttle: true } : {}), ...(offer.dawn === true ? { dawn: true } : {}) } : {}),
      ...(offer.parcel === true ? { parcel: true } : {}),
      // (E12: the calendar event of a job, an id as calendar.ts writes them; a durian load is a cargo run)
      ...(typeof offer.event === 'string' && /^[a-z-]{1,40}$/.test(offer.event) && ['delivery', 'ride'].includes(offer.kind) ? { event: offer.event } : {}),
      ...(offer.kind === 'cargo' && offer.durian === true ? { durian: true } : {}),
      ...(offer.regular !== undefined ? { regular: offer.regular } : {}),
      ...(courier ? { drops: drops as Site[] } : {}),
      ...(stops ? { stops: stops as Site[] } : {}),
      ...(offer.kind === 'ride' ? { surge: offer.surge ?? 1, surgeWhy: why ?? [] } : {})} };
}
