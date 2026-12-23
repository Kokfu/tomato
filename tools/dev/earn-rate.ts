// E0 (PLAN_ECONOMY.md section 1): how fast money comes in. Samples job offers from six places of the real map, as the
// phone makes them (src/play/missions.ts on the car routing graph), and works out what a simulated player earns: a
// careful driver with 25 s a job for stops and menus, who does the unpaid approach and the trip of each offer.
// E3a: the driver keeps road-class speeds (`ROAD_SPEED`: three fifths of the route driver's road speeds, junctions,
// lights and traffic included) instead of a flat 8 m/s, so a long trip on fast roads is seen to pay more a minute
// (and the long-trip taper to bring it back); and e-hail rides are sampled too, at the surge a ride can expect over a
// game day (rides.ts `expectedSurge`: the hours weighted by real time, rain 22 % of play).
// E3b: the rating shapes the offers of taxi fares and rides (`sampleOffers(rating)`: short ones only below 4.0 with the
// surge held low, nearer pick-ups from 4.5 up; the player who crashes once in five jobs stays at the starting 4.5), and
// the pay counts the streak (a clean job after three in a row tips 20 % more) and a skill level (`earningRate`'s `level`).
// E3c: the hot spots (`sampleHotOffers`): the requests a downpour brings at the bus stops and closing time at the malls
// near each of the six places, and what taking one a burst adds to a session of rides (`hotSession`).
// E4a: the kapcai express (`sampleExpressOffers`): runs from old-town places on the kapcai route profile, ridden at
// `EXPRESS_PACE` (measured in the game on a back-lane run), and income with deliveries and express as one source.
// E4b: pickup cargo (`sampleCargoOffers`): loads from services.json's hardware shops, markets and freight yards to homes,
// shops and restaurants, from the six places at road-class speeds, a knock every fifth run costing the load its share
// (cargo.ts `conditionAfter`); the dawn market run (`dawn`); and income with cargo as the third source of section 3.
// E5b: the home (`homeProgression`): minutes of play until the first night's rent of a room is in hand, until three
// game weeks of rent paid on time open terrace houses (with and without sleeping through each night), and until RM 4,500
// is saved for buying one while the room's rent is paid (after the used kapcai only, and after the whole vehicle path).
// E5a: the progression (`progression`): how many minutes of play buy a used kapcai, a taxi and a pickup at the rates
// above, net of repairs and fuel, against section 3's curve (a used kapcai in the first hour, a taxi by about five).
// E11a: airport work (`sampleAirportOffers`): the Arrival Hall queue's passengers from the kerb at their zone's fixed
// fare, the queue's wait (`queueWait`: the flights as airport.ts lands them, the cars ahead) in place of the approach;
// the queue's loop with the empty drive back to the kerb (`airportLoop`); deadline transfers from hotels near the six
// places (the Departure Hall, the cruise and the show), each on time or not by its real-second deadline at road speeds;
// and the income shares with airport work counted among the fares.
// E11b: Kuching Sentral (`sampleSentralOffers`): each bus's passengers from the rank to the tamans' homes on the taxi
// meter (x1.2 at dawn), the wait for a bus (`busWait`: none while a bus's passengers still wait at the rank) in place of
// the approach; the rank as a loop with the empty drive back (`sentralLoop`); the airport shuttle; bus parcels from the
// counter; the income shares with Sentral among the fares; and the progression with Sentral fares in the hatchback.
// E6a: courier rounds (`sampleCourierOffers`): rounds of 3-5 parcels from the post offices and depots near the six
// places (and from the bus parcel counter at Kuching Sentral, the player at the rank), the legs driven in the GPS's
// order at road-class speeds with `DROP_STOP` seconds at each drop after the first; the rate against the other kinds,
// the income shares with courier rounds among deliveries and express, and the progression with them in every stage.
// E6c: tours (`sampleTourOffers`): from hotels near the six places, three landmarks with tour stops and back to the hotel,
// each loop's legs at road-class speeds and each stop held `tour.stopSeconds` (+ `HOLD_EXTRA` to slow down and pull in);
// paid with every stop made and the bonus (and with one stop skipped, to see what the bonus is worth); the route searches
// a Tours screen costs; and the income shares with tours beside cargo (section 3's "pickup cargo, tours, tambang").
// E6b: the photo hunt (`photoHunt`): every public landmark photographed once, driven to in nearest-first order by road
// from the Waterfront, `PHOTO_SECONDS` a shot, the sets' bonuses as they complete; a shot as a hop to the nearest other
// landmark; and the whole hunt (one-off) against the earnings of section 3's curve.
// E7: time trials (`trialRuns`): each course's run time at road-class speeds, at the roads' limits and at the pace the
// e2e driver measured (`TRIAL_PACE`), the medal each wins, the drive to its start from the six places; the medals as a
// one-off (all nine, `trialLadder`) against the other kinds' median, their share of the first 20 hours' earnings on the
// path, and the repeat gold that costs more than it pays (a sink).
// E12: the city's calendar (`calendarRates`): Food Fair deliveries from the fair (the player at the fair and at the Cat
// Statue), rides offered at the fair with the event surge over the fair's hours, the crowd's rides home after the
// Christmas parade, and durian loads from the six places (a knock every fifth costing its share), each against the median.
// E13: regulars (`sampleRegularOffers`): a contract's order for each sampled food delivery's customer: from the
// restaurant the contract picks near it (`pickSource`, one seed per offer), the approach from where that delivery was
// offered, timed at road-class speeds; paid at the normal delivery fare (x1.0), at the contract's x1.1, and with the
// retainer spread over its days (RM 10 / 5 an order); against the delivery rate and the median of the nine kinds, and
// what two contracts add to a game day.
// No browser: the same offers come out of the same data and tuning file, so two builds can be compared exactly.
// tests/unit/economy-sim.test.ts holds the result to the plan's curve; E1b adds the rates on hire (play-hire.test.ts).
// Usage: node tools/dev/earn-rate.ts [out.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { damageFrom, repairCost } from '../../src/play/crash.ts';
import { makeOffers, payout } from '../../src/play/missions.ts';
import type { JobKind, Offer } from '../../src/play/missions.ts';
import { isPublicLandmark, sitesOf } from '../../src/play/sites.ts';
import type { JobsFile, Site } from '../../src/play/sites.ts';
import { rng } from '../../src/life/traffic.ts';
import { hiredRate } from '../../src/play/hire.ts';
import { fuelPerMinute } from '../../src/play/fuel.ts';
import { mobileRepair, workshopRepair } from '../../src/play/workshop.ts';
import { expectedSurge, nearPlace, rideFare, surgeFor } from '../../src/play/rides.ts';
import { parseServices } from '../../src/play/services.ts';
import type { ServicePlaces } from '../../src/play/services.ts';
import { burstRequests, spotSite, spotsNear } from '../../src/play/hotspots.ts';
import type { HotKind } from '../../src/play/hotspots.ts';
import { SECONDS_PER_HOUR } from '../../src/world/dayCycle.ts';
import { geoToWorld } from '../../src/world/GeoProjection.ts';
import { fareFor, paidKm } from '../../src/play/missions.ts';
import { tuning } from '../../src/play/economy.ts';
import { isClean, levelOffer, nextStreak, surgeCap } from '../../src/play/rating.ts';
import { makeExpressOffers } from '../../src/play/express.ts';
import { conditionAfter, makeCargoOffers } from '../../src/play/cargo.ts';
import type { CargoGroup } from '../../src/play/sites.ts';
import type { DriveKind } from '../../src/vehicle/VehiclePhysics.ts';
import { buildCourse, COURSES, medalOf } from '../../src/play/trials.ts';
import type { Course, Medal } from '../../src/play/trials.ts';
import { houseNeeds } from '../../src/play/home.ts';
import { flightGap, KERB, passengerOffer, transferOffers, ZONES } from '../../src/play/airport.ts';
import type { Zone } from '../../src/play/airport.ts';
import { busGap, parcelOffer, passengersOf, PARCEL_COUNTERS, RANK, requestOffer } from '../../src/play/sentral.ts';
import { COURIER_TO, makeCourierOffers, roundTime } from '../../src/play/courier.ts';
import { contractFare, pickSource } from '../../src/play/regulars.ts';
import { sightsOf, tourOffers } from '../../src/play/tour.ts';
import { collect, emptyAlbum, photoTargets, setViews } from '../../src/play/photo.ts';
import { EVENT_PLACES, eventOffers, siteOf, toOrFrom } from '../../src/play/events.ts';
import { durianOffer, fruitSellers } from '../../src/play/durian.ts';
import { freightPlaces, makeFreightOffers } from '../../src/play/freight.ts';
import type { FreightFile } from '../../src/play/freight.ts';
import { isLoad } from '../../src/play/missions.ts';

/**
 * What is assumed about the player (test settings, not prices). `speed` is E0's flat speed, kept to compare with;
 * the rates are measured at `ROAD_SPEED`.
 */
export const PLAYER = { speed: 8, stopSeconds: 25, crashEvery: 5, crashSpeed: 6 };
/**
 * E3a: road speeds by class (m/s) as the route driver keeps them (drive-bench's scenario G: trunk 80, primary 60,
 * secondary and tertiary 50, unclassified 40, residential 30, service 20 km/h), and the share of them a careful player
 * averages over a whole trip with its junctions, lights, corners and traffic.
 */
export const ROAD_LIMIT: Readonly<Record<string, number>> = { motorway: 22.2, trunk: 22.2, primary: 16.7, secondary: 13.9, tertiary: 13.9, unclassified: 11.1, residential: 8.3, living_street: 5.6, service: 5.6 };
export const ROAD_SHARE = 0.6;
export const ROAD_SPEED: Readonly<Record<string, number>> = Object.fromEntries(Object.entries(ROAD_LIMIT).map(([k, v]) => [k, v * ROAD_SHARE]));
/** On a way of a class not listed, and on the short connectors off the network at either end. */
const OTHER_SPEED = 8.3 * ROAD_SHARE;

/** An offer as the simulated player drives it: seconds to the pick-up and of the trip, at road-class speeds. */
export interface TimedOffer extends Offer { approachSeconds: number; tripSeconds: number; /** E3b: the place and seed it was offered at (one phone screen of offers). */ screen: string }
/** The six places offers are sampled from: Waterfront, India Street, Cat Statue, City Mosque, Old Courthouse, Fort Margherita. */
export const FROM_PLACES = ['waterfront', 'india-street', 'cat-statue', 'kuching-mosque', 'old-courthouse', 'fort-margherita'];
const SEEDS = [1, 2, 3];

const DATA = 'public/data/kuching';
const read = <T>(f: string): T => JSON.parse(readFileSync(`${DATA}/${f}`, 'utf8')) as T;

interface World {
  graph: RouteGraph;
  landmarks: { id: string; kind: string; name: string; x: number; z: number }[];
  sites: Site[]; hotels: Site[]; services: ServicePlaces; malls: readonly { x: number; z: number }[];
  /** The road route between two points: its length, and its time at road-class speeds (null: none). */
  road: (ax: number, az: number, bx: number, bz: number) => { length: number; seconds: number } | null;
}
let world: World | null = null;
/** The map's data, read once (and each route searched once, whichever sample asks for it). */
function loadWorld(): World {
  if (world) return world;
  const graph = new RouteGraph(read<GraphFile>('drive-graph.json'));
  const landmarks = read<{ id: string; kind: string; name: string; x: number; z: number }[]>('landmarks.json');
  const stopping = (e: number) => isStoppingEdge(graph, e);
  const sites: Site[] = sitesOf(read<JobsFile>('jobs.json'));
  for (const l of landmarks) if (isPublicLandmark(l) && graph.snap(l.x, l.z, 150, undefined, stopping).length) sites.push({ x: l.x, z: l.z, group: 'landmark', name: l.name });
  const services = parseServices(read('services.json'));
  const hotels = sites.filter((s) => s.group === 'stay'), malls = services.byGroup.get('mall') ?? [];
  // (each route is searched once: its length for the offer, its time by road class for the player)
  const routes = new Map<string, { length: number; seconds: number } | null>();
  const road = (ax: number, az: number, bx: number, bz: number) => {
    const key = `${ax},${az},${bx},${bz}`;
    if (!routes.has(key)) {
      const r = graph.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping });
      let seconds = 0;
      if (r) for (let k = 0; k + 1 < r.cum.length; k++) {
        const e = r.segEdge[k];
        seconds += (r.cum[k + 1] - r.cum[k]) / (e >= 0 ? ROAD_SPEED[graph.typeOf(e)] ?? OTHER_SPEED : OTHER_SPEED);
      }
      routes.set(key, r ? { length: r.length, seconds } : null);
    }
    return routes.get(key)!;
  };
  return (world = { landmarks, sites, hotels, services, malls, road, graph });
}

/**
 * E4a: the kapcai's pace on an express run (m/s, approach and trip, stops apart): the route driver's kapcai on a
 * Padungan back-lane run (525 m, 14 alley edges) at a brisk cruise averaged 9.0 m/s from rest to rest (5.1 at an easy
 * one; tests/e2e/express-pace.spec.ts). At this pace every run is inside its par (15 s + 1 s per 9 m), so the full tip.
 */
export const EXPRESS_PACE = 9;
/** E4a: the old-town places express runs are sampled from (the express is offered in the old town only). */
export const EXPRESS_PLACES = ['waterfront', 'india-street', 'old-courthouse', 'main-bazaar', 'carpenter-street', 'cat-statue'];

/** E4a: express offers at the old-town places, three seeds each, timed at the kapcai's pace. */
export function sampleExpressOffers(): TimedOffer[] {
  const { landmarks, sites, graph } = loadWorld(), out: TimedOffer[] = [];
  const opts = { maxSnapStart: 250, maxSnap: 160, endEdge: (e: number) => isStoppingEdge(graph, e) };
  const kapcai = (ax: number, az: number, bx: number, bz: number) => {
    const r = graph.route(ax, az, bx, bz, { ...opts, profile: 'kapcai' });
    if (!r) return null;
    let lanes = 0;
    for (let i = 0; i < r.segEdge.length; i++) if (r.segEdge[i] >= 0 && graph.typeOf(r.segEdge[i]) === 'service') lanes += r.cum[i + 1] - r.cum[i];
    return { length: r.length, lanes };
  };
  for (const id of EXPRESS_PLACES) {
    const at = landmarks.find((l) => l.id === id);
    if (!at) throw new Error(`no landmark ${id}`);
    for (const seed of SEEDS) {
      for (const o of makeExpressOffers(sites, at.x, at.z, { rand: rng(seed), kapcai, car: (ax, az, bx, bz) => graph.route(ax, az, bx, bz, opts)?.length ?? null })) {
        out.push({ ...o, approachSeconds: o.approach / EXPRESS_PACE, tripSeconds: o.trip / EXPRESS_PACE, screen: `${id}:${seed}` });
      }
    }
  }
  return out;
}

/** E6c: seconds to slow down, pull in and move off at each tour stop, on top of the hold. */
export const HOLD_EXTRA = 8;
const TOUR_SEEDS = Array.from({ length: 10 }, (_, k) => k + 1);
/** E6c: a tour as sampled: `seen` the stops made (all, unless a skip is simulated). */
export interface TourSample extends TimedOffer { seen?: number }

/**
 * E6c: tours from the hotels near the six places, ten seeds each (a Tours screen each): the approach to the hotel and
 * the loop's legs at road-class speeds, each stop held `tour.stopSeconds` + `HOLD_EXTRA`. `searches`: the route searches
 * of each screen (the phone's cost of opening it).
 */
export function sampleTourOffers(): { offers: TourSample[]; screens: number; searches: number[] } {
  const { landmarks, sites, road } = loadWorld(), out: TourSample[] = [], searches: number[] = [];
  const sights = sightsOf(landmarks), hold = tuning('tour').stopSeconds + HOLD_EXTRA;
  for (const id of FROM_PLACES) {
    const at = landmarks.find((l) => l.id === id);
    if (!at) throw new Error(`no landmark ${id}`);
    for (const seed of TOUR_SEEDS) {
      let n = 0;
      const list = tourOffers(sites, sights, at.x, at.z, { rand: rng(seed), nextId: 1, road: (ax, az, bx, bz) => { n++; return road(ax, az, bx, bz)?.length ?? null; } });
      searches.push(n);
      for (const o of list) {
        let legs = 0, x = o.from.x, z = o.from.z;
        for (const s of [...o.stops!, o.to]) { legs += road(x, z, s.x, s.z)!.seconds; x = s.x; z = s.z; }
        out.push({ ...o, approachSeconds: road(at.x, at.z, o.from.x, o.from.z)!.seconds, tripSeconds: legs + o.stops!.length * hold, screen: `${id}:${seed}` });
      }
    }
  }
  return { offers: out, screens: FROM_PLACES.length * TOUR_SEEDS.length, searches };
}

/** E4b: a game hour outside the dawn market run, and one inside it. */
export const MIDDAY = 12, DAWN = 6;

/**
 * E4b: cargo offers from the six places, three seeds each, at a game hour (`MIDDAY`: three runs a screen; `DAWN`: a
 * dawn market run first, where a market is near), timed at road-class speeds as the other kinds.
 */
export function sampleCargoOffers(hour = MIDDAY): TimedOffer[] {
  const { landmarks, sites, services, road } = loadWorld(), out: TimedOffer[] = [];
  const as = (group: CargoGroup): Site[] => (services.byGroup.get(group) ?? []).map((q) => ({ x: q.x, z: q.z, group, street: q.street }));
  const places = { sources: as('cargo'), markets: as('market'), drops: [...as('flats'), ...as('terrace'), ...sites.filter((s) => s.group === 'shop' || s.group === 'food')] };
  for (const id of FROM_PLACES) {
    const at = landmarks.find((l) => l.id === id);
    if (!at) throw new Error(`no landmark ${id}`);
    for (const seed of SEEDS) {
      for (const o of makeCargoOffers(places, at.x, at.z, { rand: rng(seed), hour, road: (ax, az, bx, bz) => road(ax, az, bx, bz)?.length ?? null })) {
        out.push({ ...o, approachSeconds: road(at.x, at.z, o.from.x, o.from.z)!.seconds, tripSeconds: road(o.from.x, o.from.z, o.to.x, o.to.z)!.seconds, screen: `${id}:${seed}` });
      }
    }
  }
  return out;
}

/**
 * E14: the lorry's pace against the road speeds a car is timed at (`ROAD_SPEED`): assumed 90 %, as it pulls away, brakes
 * and corners slower (VEHICLE_SPECS.lorry: 0-50 km/h in about 6 s against the hatch's 4) though its top speed is above
 * every road's careful pace.
 */
export const LORRY_PACE = 0.9;

/** E14: freight offers from the six places, three seeds each, timed at the lorry's pace. */
export function sampleFreightOffers(): TimedOffer[] {
  const { landmarks, road } = loadWorld(), out: TimedOffer[] = [];
  const places = freightPlaces(JSON.parse(readFileSync('src/play/freightSites.json', 'utf8')) as FreightFile);
  for (const id of FROM_PLACES) {
    const at = landmarks.find((l) => l.id === id);
    if (!at) throw new Error(`no landmark ${id}`);
    for (const seed of SEEDS) {
      for (const o of makeFreightOffers(places, at.x, at.z, { rand: rng(seed), road: (ax, az, bx, bz) => road(ax, az, bx, bz)?.length ?? null })) {
        out.push({ ...o, approachSeconds: road(at.x, at.z, o.from.x, o.from.z)!.seconds / LORRY_PACE, tripSeconds: road(o.from.x, o.from.z, o.to.x, o.to.z)!.seconds / LORRY_PACE, screen: `${id}:${seed}` });
      }
    }
  }
  return out;
}

/**
 * E4b: section 3's three working sources with cargo: deliveries and express runs (35 %), fares (35 %) and pickup cargo
 * with tours and tambang (25 %; tours and tambang are not in the game yet). A player who spends equal time on the three
 * earns them in proportion to their rates a minute; each share is of what the three earn together (the plan's 25 % of
 * 95 % is 26.3 %).
 */
export function incomeWithCargo(delivery: Rate, express: Rate, taxi: Rate, ride: Rate, cargo: Rate): { deliveriesAndExpress: number; fares: number; cargo: number } {
  const a = (delivery.perMinute + express.perMinute) / 2, b = (taxi.perMinute + ride.perMinute) / 2, c = cargo.perMinute, all = a + b + c;
  const pct = (v: number) => Math.round((v / all) * 1000) / 10;
  return { deliveriesAndExpress: pct(a), fares: pct(b), cargo: pct(c) };
}

/** `rating`: the passenger rating the taxi fares and rides are offered at (E3b; default the starting rating). */
export function sampleOffers(rating: number = tuning('rating').start): Record<JobKind, TimedOffer[]> {
  const { landmarks, sites, hotels, malls, road } = loadWorld();
  const out: Record<JobKind, TimedOffer[]> = { delivery: [], taxi: [], ride: [], express: [], cargo: [], airport: [], sentral: [], courier: [], tour: [], freight: [] };
  for (const id of FROM_PLACES) {
    const at = landmarks.find((l) => l.id === id);
    if (!at) throw new Error(`no landmark ${id}`);
    for (const seed of SEEDS) for (const kind of ['delivery', 'taxi', 'ride'] as const) {
      for (const o of makeOffers(kind, sites, at.x, at.z, { rand: rng(seed), road: (ax, az, bx, bz) => road(ax, az, bx, bz)?.length ?? null, rating: kind === 'delivery' ? undefined : rating })) {
        if (kind === 'ride') { o.surge = expectedSurge(o.trip, nearPlace(o.from.x, o.from.z, hotels, malls), undefined, undefined, surgeCap(rating)); o.fare = rideFare(o.trip, o.surge); }
        out[kind].push({ ...o, approachSeconds: road(at.x, at.z, o.from.x, o.from.z)!.seconds, tripSeconds: road(o.from.x, o.from.z, o.to.x, o.to.z)!.seconds, screen: `${id}:${seed}` });
      }
    }
  }
  return out;
}

export interface Rate {
  offers: number;
  /** Ringgit a real minute: over all offers (total pay by total time), the best single offer and the worst. */
  perMinute: number; best: number; worst: number;
  /** The same after paying for a repair after every fifth job. */
  perMinuteAfterRepairs: number;
  /** Medians: fare (without tip), metres to the pick-up, metres of the trip. */
  fare: number; approach: number; trip: number;
  /** E2a: kilometres driven a real minute (approach and trip), what fuel is paid by. */
  kmPerMinute: number;
  /** E2b: what the repairs cost a real minute at a workshop, and by the mobile mechanic (a car of the hatch's factor). */
  repairsPerMinute: number; mechanicPerMinute: number;
  /** E3a: the average speed driven (m/s, approach and trip, at road-class speeds); rides: the median surge expected. */
  metresPerSecond: number; surge?: number;
  /** E3b: the skill level the fares were paid at, and how many jobs had the streak's bigger tip. */
  level: number; streakJobs: number;
}

/** E3b: how the simulated player is paid: at a skill level (default 0), with the streak counted (default on). */
export interface SimOptions { level?: number; streak?: boolean }

const median = (v: number[]): number => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const round = (v: number) => Math.round(v * 100) / 100;

/** Seconds of driving to the pick-up and of the trip: at road-class speeds, or E0's flat speed for a plain offer. */
const approachSeconds = (o: Offer) => (o as Partial<TimedOffer>).approachSeconds ?? o.approach / PLAYER.speed;
const tripSeconds = (o: Offer) => (o as Partial<TimedOffer>).tripSeconds ?? o.trip / PLAYER.speed;
/** Seconds a job takes the simulated player: the approach, the trip, the stops. */
const seconds = (o: Offer) => approachSeconds(o) + tripSeconds(o) + PLAYER.stopSeconds;

/** `crashEvery`: a crash (and a repair) after every n-th job (E2b: the sinks at other crash rates). */
export function earningRate(offers: Offer[], crashEvery = PLAYER.crashEvery, sim: SimOptions = {}): Rate {
  let paid = 0, time = 0, repairs = 0, mechanic = 0, best = 0, worst = Infinity, metres = 0, driven = 0, streak = 0, streaked = 0;
  const level = sim.level ?? 0, streakOn = sim.streak ?? true;
  offers.forEach((o, i) => {
    const crash = (i + 1) % crashEvery === 0;
    // (E3b: the level's share on the fare as the phone offers it, the streak on the tip as the job pays it)
    const job = {
      offer: levelOffer({ ...o }, level), stage: 'dropoff' as const, time: tripSeconds(o), crashes: crash ? 1 : 0,
      // (E4b: the knock costs a load its share of the pay)
      ...(isLoad(o.kind) ? { condition: crash ? conditionAfter(1, damageFrom(PLAYER.crashSpeed)) : 1 } : {}),
      // (E6c: a tour's stops made, all of them unless the sample says how many: `TourSample.seen`)
      ...(o.kind === 'tour' ? { at: o.stops?.length ?? 0, seen: (o as Partial<TourSample>).seen ?? o.stops?.length ?? 0 } : {}),
    };
    const p = payout(job, streakOn ? streak : 0), pay = p.total;
    if (p.streak > 0) streaked++;
    streak = nextStreak(streak, isClean(p.onTime, job.crashes));
    // (E14: a lorry's repair at its kind's factor)
    if (crash) { repairs += o.kind === 'freight' ? workshopRepair('lorry', damageFrom(PLAYER.crashSpeed)) : repairCost(damageFrom(PLAYER.crashSpeed)); mechanic += mobileRepair(o.kind === 'freight' ? 'lorry' : 'hatch', damageFrom(PLAYER.crashSpeed)); }
    paid += pay;
    time += seconds(o);
    metres += o.approach + o.trip;
    driven += approachSeconds(o) + tripSeconds(o);
    const rate = (pay * 60) / seconds(o);
    best = Math.max(best, rate);
    worst = Math.min(worst, rate);
  });
  return {
    offers: offers.length, perMinute: round((paid * 60) / time), best: round(best), worst: round(worst),
    perMinuteAfterRepairs: round(((paid - repairs) * 60) / time),
    fare: round(median(offers.map((o) => o.fare))), approach: Math.round(median(offers.map((o) => o.approach))), trip: Math.round(median(offers.map((o) => o.trip))),
    kmPerMinute: Math.round(((metres / 1000) * 60 * 1000) / time) / 1000,
    repairsPerMinute: round((repairs * 60) / time), mechanicPerMinute: round((mechanic * 60) / time),
    metresPerSecond: round(metres / driven), level, streakJobs: streaked,
    ...(offers.some((o) => o.surge !== undefined) ? { surge: round(median(offers.map((o) => o.surge ?? 1))) } : {}),
  };
}

/**
 * E3b: a player who takes the best offer of each phone screen (the most a minute, by the same rule) rather than all of
 * them: what the choice of three offers is worth, and what a 3.9-star player, who is shown one, goes without.
 */
export function bestOfScreens(offers: TimedOffer[], crashEvery = PLAYER.crashEvery, sim: SimOptions = {}): Rate {
  const screens = new Map<string, TimedOffer>();
  const rate = (o: TimedOffer) => payout({ offer: o, stage: 'dropoff', time: tripSeconds(o), crashes: 0 }).total / seconds(o);
  for (const o of offers) { const was = screens.get(o.screen); if (!was || rate(o) > rate(was)) screens.set(o.screen, o); }
  return earningRate([...screens.values()], crashEvery, sim);
}

/**
 * E3a: the long trip the taper is for: the Waterfront (Jalan Main Bazaar west) to the airport's departure kerb
 * (drive-bench scenario G), about 10 km, most of it trunk and primary road. What a taxi fare and a ride without surge
 * pay a minute on it, with the approach of the median taxi offer, with the taper and without it.
 */
export function longTrip(approach: TimedOffer[]): { km: number; metresPerSecond: number; taxi: { tapered: number; untapered: number }; ride: { tapered: number; untapered: number } } {
  const graph = new RouteGraph(read<GraphFile>('drive-graph.json'));
  const [fx, fz] = [165, -101], [tx, tz] = geoToWorld(1.4885, 110.3428);
  const r = graph.route(fx, fz, tx, tz, { maxSnapStart: 250, maxSnap: 160, endEdge: (e) => isStoppingEdge(graph, e) });
  if (!r) throw new Error('no road from the Waterfront to the airport');
  let tripSeconds = 0;
  for (let k = 0; k + 1 < r.cum.length; k++) {
    const e = r.segEdge[k];
    tripSeconds += (r.cum[k + 1] - r.cum[k]) / (e >= 0 ? ROAD_SPEED[graph.typeOf(e)] ?? OTHER_SPEED : OTHER_SPEED);
  }
  const near = median(approach.map((o) => o.approachSeconds)), time = near + tripSeconds + PLAYER.stopSeconds;
  const rate = (kind: 'taxi' | 'ride', tapered: boolean) => {
    const { base, perKm } = tuning('fares')[kind];
    const fare = tapered ? fareFor(kind, r.length) : base + perKm * (r.length / 1000);
    // (the full tip: on time at road speeds)
    return round(((fare * (1 + tuning('tips')[kind])) * 60) / time);
  };
  return {
    km: round(r.length / 1000), metresPerSecond: round(r.length / tripSeconds),
    taxi: { tapered: rate('taxi', true), untapered: rate('taxi', false) }, ride: { tapered: rate('ride', true), untapered: rate('ride', false) },
  };
}

/** E3c: the real seconds of a game day (the daytime hours 06:00-19:00 at the clock's day rate, the rest at its night rate). */
export const DAY_REAL_SECONDS = 13 * SECONDS_PER_HOUR.day + 11 * SECONDS_PER_HOUR.night;
/** E3c: the weather of dayCycle.ts's `Showers` (as rides.ts `expectedSurge`): showers of 1.5-3 min after dry spells of 5-11 min. */
export const SHOWER = { share: 2.25 / 10.25, strength: 0.8, everySeconds: 10.25 * 60 };

/**
 * E3c: the hot spots' requests near the six places (three seeds each), priced as the game prices them: a downpour's
 * at rain of the showers' strength at any hour (weighted by real time), closing time's at 22:00 in the rain's share of
 * evenings and dry in the rest. `places`: how many of the place-and-seed samples had a burst (a hot spot in reach).
 */
export function sampleHotOffers(rating: number = tuning('rating').start): Record<HotKind, { offers: TimedOffer[]; samples: number; withBurst: number }> {
  const { landmarks, sites, hotels, malls, services, road } = loadWorld(), h = tuning('hotspots'), cap = surgeCap(rating);
  const out: Record<HotKind, { offers: TimedOffer[]; samples: number; withBurst: number }> = { downpour: { offers: [], samples: 0, withBurst: 0 }, closing: { offers: [], samples: 0, withBurst: 0 } };
  for (const id of FROM_PLACES) {
    const at = landmarks.find((l) => l.id === id)!;
    for (const seed of SEEDS) for (const kind of ['downpour', 'closing'] as const) {
      const downpour = kind === 'downpour';
      const spots = spotsNear(services.byGroup.get(downpour ? 'bus_stop' : 'mall') ?? [], at.x, at.z, downpour ? h.stopM : h.mallM, downpour ? h.stops : h.malls).map(spotSite);
      const requests = burstRequests(kind, spots, sites, { rand: rng(seed), rating, road: (ax, az, bx, bz) => road(ax, az, bx, bz)?.length ?? null, approach: (s) => road(at.x, at.z, s.x, s.z)?.length ?? null });
      out[kind].samples++;
      let made = 0;
      for (const r of requests) {
        const approach = road(at.x, at.z, r.from.x, r.from.z), trip = road(r.from.x, r.from.z, r.to.x, r.to.z);
        if (!approach || !trip) continue;
        const surge = downpour
          ? expectedSurge(r.trip, nearPlace(r.from.x, r.from.z, hotels, malls), 1, SHOWER.strength, cap)
          : (1 - SHOWER.share) * surgeFor({ rain: 0, hour: h.closingHour + 0.05, trip: r.trip, closing: true, cap }).factor
            + SHOWER.share * surgeFor({ rain: SHOWER.strength, hour: h.closingHour + 0.05, trip: r.trip, closing: true, cap }).factor;
        out[kind].offers.push({ id: 0, kind: 'ride', from: r.from, to: r.to, approach: approach.length, trip: r.trip, surge, fare: rideFare(r.trip, surge), hot: kind,
          approachSeconds: approach.seconds, tripSeconds: trip.seconds, screen: `${id}:${seed}:${kind}` });
        made++;
      }
      if (made) out[kind].withBurst++;
    }
  }
  return out;
}

/**
 * E3c: a session of rides with the hot spots: a player who takes one request of every burst near them in place of a
 * plain ride (a ride takes longer than a burst lasts, so one is all a burst gives; the burst is assumed to find them
 * free, so this is the most the hot spots add). Bursts a game day: one closing time, and a downpour a shower; each only
 * where a hot spot is in reach (the share of samples that had one). `added`: RM a minute over the plain ride rate.
 */
export function hotSession(ride: Rate, hot: ReturnType<typeof sampleHotOffers>): { perMinute: number; added: number; burstsADay: { downpour: number; closing: number } } {
  const gain = (k: HotKind) => {
    const list = hot[k].offers, rate = earningRate(list);
    const each = list.reduce((s, o) => s + seconds(o), 0) / Math.max(1, list.length);
    // (what the hot request paid, less what a plain ride would have paid in that time)
    return ((rate.perMinute - ride.perMinute) * each) / 60;
  };
  const odds = (k: HotKind) => hot[k].withBurst / Math.max(1, hot[k].samples);
  const burstsADay = { downpour: round((DAY_REAL_SECONDS / SHOWER.everySeconds) * odds('downpour')), closing: round(odds('closing')) };
  const added = ((burstsADay.downpour * gain('downpour') + burstsADay.closing * gain('closing')) * 60) / DAY_REAL_SECONDS;
  return { perMinute: round(ride.perMinute + added), added: round(added), burstsADay };
}

/**
 * E3a: the income shares of section 3 for the jobs there are. A player who spends equal time on the two sources
 * (deliveries; e-hail and taxi fares, half each) earns them in proportion to their rates a minute: the plan's 35 % and
 * 35 % mean the two rates should be about equal (each about 50 % of what the two earn).
 */
export function incomeShares(delivery: Rate, taxi: Rate, ride: Rate): { delivery: number; fares: number; ride: number; taxi: number } {
  const fares = (taxi.perMinute + ride.perMinute) / 2, all = delivery.perMinute + fares;
  const pct = (v: number) => Math.round((v / all) * 1000) / 10;
  return { delivery: pct(delivery.perMinute), fares: pct(fares), ride: pct(ride.perMinute / 2), taxi: pct(taxi.perMinute / 2) };
}

/**
 * E4a: section 3's sources with the express: deliveries and express runs are one source (with courier rounds, none yet:
 * the plan's 35 %), fares the other (35 %). A player who spends equal time on the two sources, and on the kinds inside
 * each, earns them in proportion to their rates a minute. Each share is of what the two sources earn together.
 */
export function incomeWithExpress(delivery: Rate, express: Rate, taxi: Rate, ride: Rate): { deliveriesAndExpress: number; fares: number; delivery: number; express: number; taxi: number; ride: number } {
  const a = (delivery.perMinute + express.perMinute) / 2, b = (taxi.perMinute + ride.perMinute) / 2, all = a + b;
  const pct = (v: number) => Math.round((v / all) * 1000) / 10;
  return { deliveriesAndExpress: pct(a), fares: pct(b), delivery: pct(delivery.perMinute / 2), express: pct(express.perMinute / 2), taxi: pct(taxi.perMinute / 2), ride: pct(ride.perMinute / 2) };
}

/**
 * E11a: the mean real seconds from joining the taxi queue to a passenger, at a game hour: joined at a random moment
 * between two landings, behind `queueMin`-`queueMax` cars (none: `head`, back after a zone A fare), each flight's
 * `paxMin`-`paxMax` passengers taking the cars at the front (airport.ts `serve`). Many joins on one seeded generator.
 */
export function queueWait(hour = MIDDAY, head = false, joins = 4000): number {
  const a = tuning('airport'), rand = rng(11);
  const between = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1)) % (hi - lo + 1);
  let total = 0;
  for (let j = 0; j < joins; j++) {
    let ahead = head ? 0 : between(a.queueMin, a.queueMax), wait = flightGap(hour, rand) * rand();
    for (;;) {
      const pax = between(a.paxMin, a.paxMax);
      if (ahead < pax) break;
      ahead -= pax;
      wait += flightGap(hour, rand);
    }
    total += wait;
  }
  return total / joins;
}

/** E11a: the seeds of the queue's passengers sampled (one a landed flight). */
const AIRPORT_SEEDS = Array.from({ length: 40 }, (_, k) => k + 1);

/**
 * E11a: airport work as the game offers it. `queue`: a landed flight's passenger for each seed, from the kerb at the
 * zone's fixed fare, the queue's mean wait as its approach (no metres driven); `back`: the road seconds from each drop-off
 * back to the kerb. `transfers`: the transfers from hotels near the six places at noon (the Departure Hall and the
 * cruise) and at 18:00 (the Departure Hall and the fountain show), three seeds each.
 */
export function sampleAirportOffers(hour = MIDDAY): { queue: (TimedOffer & { back: number })[]; transfers: TimedOffer[]; wait: number; headWait: number } {
  const { landmarks, sites, road } = loadWorld(), wait = queueWait(hour), headWait = queueWait(hour, true);
  const length = (ax: number, az: number, bx: number, bz: number) => road(ax, az, bx, bz)?.length ?? null;
  const queue: (TimedOffer & { back: number })[] = [];
  for (const seed of AIRPORT_SEEDS) {
    const o = passengerOffer({ id: seed, from: 'Kuala Lumpur', lands: 0, pax: 3 }, sites, { rand: rng(seed), road: length, nextId: seed });
    if (!o) continue;
    const trip = road(KERB.x, KERB.z, o.to.x, o.to.z)!, back = road(o.to.x, o.to.z, KERB.x, KERB.z);
    queue.push({ ...o, approachSeconds: wait, tripSeconds: trip.seconds, back: back?.seconds ?? trip.seconds, screen: `kerb:${seed}` });
  }
  const transfers: TimedOffer[] = [];
  for (const id of FROM_PLACES) {
    const at = landmarks.find((l) => l.id === id)!;
    for (const seed of SEEDS) for (const h of [MIDDAY, 18]) {
      for (const o of transferOffers(sites, at.x, at.z, h, { rand: rng(seed), road: length, nextId: 1 })) {
        // (each kind once a place and seed: the Departure Hall is offered at both hours)
        if (h === 18 && o.transfer === 'departure') continue;
        transfers.push({ ...o, approachSeconds: road(at.x, at.z, o.from.x, o.from.z)!.seconds, tripSeconds: road(o.from.x, o.from.z, o.to.x, o.to.z)!.seconds, screen: `${id}:${seed}:${h}` });
      }
    }
  }
  return { queue, transfers, wait, headWait };
}

/**
 * E11a: the queue as a loop: wait, drive the passenger, drive back to the kerb empty, again. After a zone A fare the
 * next wait is at the head of the queue (`headWait`). What a minute pays, and the share of the time spent waiting.
 */
export function airportLoop(s: ReturnType<typeof sampleAirportOffers>, crashEvery = PLAYER.crashEvery): { perMinute: number; perMinuteAfterRepairs: number; waitShare: number; backShare: number; kmPerMinute: number } {
  let paid = 0, time = 0, waited = 0, backs = 0, repairs = 0, metres = 0, prevA = false;
  s.queue.forEach((o, i) => {
    const crash = (i + 1) % crashEvery === 0, w = prevA ? s.headWait : s.wait;
    paid += payout({ offer: o, stage: 'dropoff', time: o.tripSeconds, crashes: crash ? 1 : 0 }).total;
    if (crash) repairs += repairCost(damageFrom(PLAYER.crashSpeed));
    time += w + o.tripSeconds + o.back + PLAYER.stopSeconds; waited += w; backs += o.back; metres += o.trip * 2;
    prevA = o.zone === 'A';
  });
  return { perMinute: round((paid * 60) / time), perMinuteAfterRepairs: round(((paid - repairs) * 60) / time), waitShare: round(waited / time), backShare: round(backs / time), kmPerMinute: Math.round((metres / 1000 / time) * 60 * 1000) / 1000 };
}

/**
 * E11a: section 3's sources with airport work counted among the fares (taxi, ride and airport, a third of the fares'
 * time each), deliveries and express the other (35 %), cargo the third (25 %; with tours and tambang, none yet).
 */
export function incomeWithAirport(delivery: Rate, express: Rate, taxi: Rate, ride: Rate, cargo: Rate, airport: number): { deliveriesAndExpress: number; fares: number; cargo: number; airportOfFares: number } {
  const a = (delivery.perMinute + express.perMinute) / 2, b = (taxi.perMinute + ride.perMinute + airport) / 3, c = cargo.perMinute, all = a + b + c;
  const pct = (v: number) => Math.round((v / all) * 1000) / 10;
  return { deliveriesAndExpress: pct(a), fares: pct(b), cargo: pct(c), airportOfFares: Math.round((airport / 3 / b) * 1000) / 10 };
}

/**
 * E11b: the mean real seconds from reaching the taxi rank at Kuching Sentral to a bus passenger: none when the player
 * comes while the last bus's passengers still wait (`waitSeconds` after it came in), else until the next bus. Buses
 * every `busGap`, the player coming at a random moment; many visits on one seeded generator.
 */
export function busWait(hour = MIDDAY, visits = 4000): number {
  const s = tuning('sentral'), rand = rng(13);
  let total = 0;
  for (let j = 0; j < visits; j++) {
    const gap = busGap(hour, rand), at = gap * rand();
    if (at > s.waitSeconds) total += gap - at;
  }
  return total / visits;
}

/** E11b: the seeds of the buses sampled (one bus of three passengers a seed). */
const SENTRAL_SEEDS = Array.from({ length: 40 }, (_, k) => k + 1);

/**
 * E11b: Sentral work as the game offers it. `fares`: each sampled bus's passengers (three a bus, at the hour given) from
 * the rank to their homes or the Departure Hall, the mean wait for a bus as the approach of the first of each bus (the
 * next is taken on coming back); `back`: road seconds from each drop-off back to the rank. `parcels`: bus parcels from
 * the counter with the player at the rank (no approach).
 */
export function sampleSentralOffers(hour = MIDDAY): { fares: (TimedOffer & { back: number })[]; parcels: TimedOffer[]; parcelsBack: TimedOffer[]; wait: number } {
  const { sites, services, road } = loadWorld(), wait = busWait(hour);
  const length = (ax: number, az: number, bx: number, bz: number) => road(ax, az, bx, bz)?.length ?? null;
  const homes: Site[] = (['flats', 'terrace'] as const).flatMap((g) => (services.byGroup.get(g) ?? []).map((q) => ({ x: q.x, z: q.z, group: g, street: q.street })));
  const fares: (TimedOffer & { back: number })[] = [], parcels: TimedOffer[] = [], parcelsBack: TimedOffer[] = [];
  for (const seed of SENTRAL_SEEDS) {
    const rand = rng(seed);
    for (const w of passengersOf({ id: seed, from: 'Sibu', arrives: 0, pax: 3 }, homes, hour, 0, rand)) {
      const trip = road(RANK.x, RANK.z, w.to.x, w.to.z), o = requestOffer(w, 0, trip?.length ?? null, seed);
      if (!o || !trip) continue;
      const back = road(w.to.x, w.to.z, RANK.x, RANK.z);
      fares.push({ ...o, approachSeconds: wait, tripSeconds: trip.seconds, back: back?.seconds ?? trip.seconds, screen: `rank:${seed}` });
    }
    const p = parcelOffer(RANK.x, RANK.z, [...sites, ...homes], { rand, road: length, nextId: seed });
    if (p) parcels.push({ ...p, approachSeconds: 0, tripSeconds: road(p.from.x, p.from.z, p.to.x, p.to.z)!.seconds, screen: `counter:${seed}` });
    // (and offered where a passenger was dropped within reach of the counter: the drive back is the parcel's approach)
    const last = fares[fares.length - 1];
    if (last && last.screen === `rank:${seed}` && !last.shuttle) {
      const q = parcelOffer(last.to.x, last.to.z, [...sites, ...homes], { rand, road: length, nextId: seed });
      if (q) parcelsBack.push({ ...q, approachSeconds: road(last.to.x, last.to.z, q.from.x, q.from.z)!.seconds, tripSeconds: road(q.from.x, q.from.z, q.to.x, q.to.z)!.seconds, screen: `back:${seed}` });
    }
  }
  return { fares, parcels, parcelsBack, wait };
}

/**
 * E11b: the rank as a loop: wait for a bus, drive a passenger home, drive back to the rank empty, again. What a minute
 * pays (and after repairs), the shares of the time spent waiting and driving back, and the kilometres driven a minute.
 */
export function sentralLoop(s: ReturnType<typeof sampleSentralOffers>, crashEvery = PLAYER.crashEvery): { perMinute: number; perMinuteAfterRepairs: number; waitShare: number; backShare: number; kmPerMinute: number } {
  let paid = 0, time = 0, waited = 0, backs = 0, repairs = 0, metres = 0;
  s.fares.forEach((o, i) => {
    const crash = (i + 1) % crashEvery === 0;
    paid += payout({ offer: o, stage: 'dropoff', time: o.tripSeconds, crashes: crash ? 1 : 0 }).total;
    if (crash) repairs += repairCost(damageFrom(PLAYER.crashSpeed));
    time += s.wait + o.tripSeconds + o.back + PLAYER.stopSeconds; waited += s.wait; backs += o.back; metres += o.trip * 2;
  });
  return { perMinute: round((paid * 60) / time), perMinuteAfterRepairs: round(((paid - repairs) * 60) / time), waitShare: round(waited / time), backShare: round(backs / time), kmPerMinute: Math.round((metres / 1000 / time) * 60 * 1000) / 1000 };
}

/**
 * E11b: section 3's sources with airport and Sentral work counted among the fares (taxi, ride, airport and Sentral, a
 * quarter of the fares' time each), deliveries and express the other, cargo the third.
 */
export function incomeWithSentral(delivery: Rate, express: Rate, taxi: Rate, ride: Rate, cargo: Rate, airport: number, sentral: number): { deliveriesAndExpress: number; fares: number; cargo: number; airportOfFares: number; sentralOfFares: number } {
  const a = (delivery.perMinute + express.perMinute) / 2, b = (taxi.perMinute + ride.perMinute + airport + sentral) / 4, c = cargo.perMinute, all = a + b + c;
  const pct = (v: number) => Math.round((v / all) * 1000) / 10, ofFares = (v: number) => Math.round((v / 4 / b) * 1000) / 10;
  return { deliveriesAndExpress: pct(a), fares: pct(b), cargo: pct(c), airportOfFares: ofFares(airport), sentralOfFares: ofFares(sentral) };
}

/** E6a: seconds at each drop of a courier round after the first (the first is in `PLAYER.stopSeconds`, with the menus). */
export const DROP_STOP = 10;

/**
 * E6a: courier rounds as the phone offers them, from the six places (three seeds each), or (`counter`) from the bus
 * parcel counter at Kuching Sentral with the player at the rank. Each round's legs are timed at road-class speeds in the
 * GPS's order (the plan's), with `DROP_STOP` seconds at each drop after the first in the trip's time (the round's clock
 * runs through them).
 */
export function sampleCourierOffers(counter = false): TimedOffer[] {
  const { landmarks, sites, services, road } = loadWorld(), out: TimedOffer[] = [];
  const as = (group: CargoGroup): Site[] => (services.byGroup.get(group as never) ?? []).map((q) => ({ x: q.x, z: q.z, group, street: q.street }));
  const places = { sources: counter ? PARCEL_COUNTERS : as('courier'), drops: [...as('flats'), ...as('terrace'), ...sites.filter((s) => COURIER_TO.includes(s.group))] };
  const length = (ax: number, az: number, bx: number, bz: number) => road(ax, az, bx, bz)?.length ?? null;
  const starts = counter ? [{ id: 'rank', x: RANK.x, z: RANK.z }] : FROM_PLACES.map((id) => { const at = landmarks.find((l) => l.id === id); if (!at) throw new Error(`no landmark ${id}`); return { id, x: at.x, z: at.z }; });
  for (const at of starts) {
    for (const seed of counter ? SENTRAL_SEEDS.slice(0, 12) : SEEDS) {
      for (const o of makeCourierOffers(places, at.x, at.z, { rand: rng(seed), road: length, nextId: seed })) {
        let legs = 0, px = o.from.x, pz = o.from.z;
        for (const d of o.drops!) { legs += road(px, pz, d.x, d.z)!.seconds; px = d.x; pz = d.z; }
        out.push({ ...o, approachSeconds: road(at.x, at.z, o.from.x, o.from.z)!.seconds, tripSeconds: legs + (o.drops!.length - 1) * DROP_STOP, screen: `${at.id}:${seed}` });
      }
    }
  }
  return out;
}

/**
 * E13: a contract's order for each food delivery offered from the six places: to the same customer, from the restaurant
 * a contract there would pick (`pickSource`, seeded per offer), the approach from where the delivery was offered.
 * `fare` is the contract's (x1.1); `plain` keeps the normal delivery fare of the same trip, to see the x1.1 alone.
 */
export function sampleRegularOffers(deliveries: TimedOffer[]): { contract: TimedOffer[]; plain: TimedOffer[] } {
  const { landmarks, sites, road } = loadWorld(), contract: TimedOffer[] = [], plain: TimedOffer[] = [];
  const length = (ax: number, az: number, bx: number, bz: number) => road(ax, az, bx, bz)?.length ?? null;
  deliveries.forEach((d, i) => {
    const at = landmarks.find((l) => l.id === d.screen.split(':')[0])!;
    const src = pickSource(d.to, sites, length, rng(i + 1));
    const approach = src && road(at.x, at.z, src.from.x, src.from.z), trip = src && road(src.from.x, src.from.z, d.to.x, d.to.z);
    if (!src || !approach || !trip) return;
    const o: TimedOffer = { ...d, from: src.from, trip: src.trip, approach: approach.length, approachSeconds: approach.seconds, tripSeconds: trip.seconds, fare: contractFare(src.trip), regular: 1 };
    contract.push(o);
    plain.push({ ...o, fare: fareFor('delivery', src.trip) });
  });
  return { contract, plain };
}

/**
 * E6a: section 3's sources with courier rounds among deliveries and express (35 %; a third of that time each), fares
 * (taxi, ride, airport and Sentral, as E11b) and cargo.
 */
export function incomeWithCourier(delivery: Rate, express: Rate, courier: Rate, taxi: Rate, ride: Rate, cargo: Rate, airport: number, sentral: number): { deliveriesAndExpress: number; fares: number; cargo: number; courierOfDeliveries: number } {
  const a = (delivery.perMinute + express.perMinute + courier.perMinute) / 3, b = (taxi.perMinute + ride.perMinute + airport + sentral) / 4, c = cargo.perMinute, all = a + b + c;
  const pct = (v: number) => Math.round((v / all) * 1000) / 10;
  return { deliveriesAndExpress: pct(a), fares: pct(b), cargo: pct(c), courierOfDeliveries: Math.round((courier.perMinute / 3 / a) * 1000) / 10 };
}

/**
 * The E6/E7 integration: section 3's three working sources with every repeatable kind built so far, a player spending
 * equal time on the three groups and, within a group, on each kind: deliveries, express and courier rounds (35 %), fares
 * (taxi, ride, the airport queue's loop and the Sentral rank's loop; 35 %), and cargo with tours (25 %; tambang is not in
 * the game). `within`: each kind's share of everything, the same minutes on each of its group's kinds.
 */
export function incomeAll(r: { delivery: number; express: number; courier: number; taxi: number; ride: number; airport: number; sentral: number; cargo: number; tour: number }) {
  const groups = { deliveriesAndExpress: ['delivery', 'express', 'courier'], fares: ['taxi', 'ride', 'airport', 'sentral'], cargoAndTours: ['cargo', 'tour'] } as const;
  const mean = (ks: readonly (keyof typeof r)[]) => ks.reduce((a, k) => a + r[k], 0) / ks.length;
  const g = Object.fromEntries(Object.entries(groups).map(([n, ks]) => [n, mean(ks)])) as Record<keyof typeof groups, number>;
  const all = g.deliveriesAndExpress + g.fares + g.cargoAndTours, pct = (v: number) => Math.round((v / all) * 1000) / 10;
  const within = Object.fromEntries(Object.values(groups).flatMap((ks) => ks.map((k) => [k, pct(r[k] / ks.length)])));
  return { deliveriesAndExpress: pct(g.deliveriesAndExpress), fares: pct(g.fares), cargoAndTours: pct(g.cargoAndTours), target: { deliveriesAndExpress: 35, fares: 35, cargoAndTours: 25 }, within };
}

/** E5a: a stage of play: the kinds of job taken in turn, each in the vehicle it needs, and what is left a minute. */
export interface Stage { kinds: string[]; gross: number; net: number }

/**
 * E5a: what a player keeps a real minute doing `jobs` in turn (the same time on each): the pay after the workshop
 * repairs of a crash in five jobs (`perMinuteAfterRepairs`) less the fuel of the vehicle each is done in.
 */
export function stageRate(jobs: { name: string; rate: Rate; vehicle: DriveKind }[]): Stage {
  const gross = jobs.reduce((a, j) => a + j.rate.perMinute, 0) / jobs.length;
  const net = jobs.reduce((a, j) => a + j.rate.perMinuteAfterRepairs - fuelPerMinute(j.vehicle, j.rate.kmPerMinute), 0) / jobs.length;
  return { kinds: jobs.map((j) => j.name), gross: round(gross), net: round(net) };
}

/**
 * E5a: the progression of section 3 played out. In the own hatchback from the start: deliveries and e-hail rides (taxi
 * fares need a taxi, cargo a pickup, express a kapcai). The used kapcai is bought first (RM 180); with it the kapcai
 * express joins (open after 5 jobs, long done by then). Then the taxi with its permit (RM 1,000; its fares join) and the
 * pickup (RM 1,100; cargo joins). Minutes are real minutes of play from a new game, each purchase after the one before.
 */
export function progression(r: { delivery: Rate; ride: Rate; taxi: Rate; express: Rate; cargo: Rate; freight?: Rate }, extra: { name: string; rate: Rate; vehicle: DriveKind }[] = []) {
  const v = tuning('vehicles');
  // (E11b: `extra`, work done in every stage alongside, such as Sentral's fares in the hatchback)
  const hatch = stageRate([{ name: 'delivery', rate: r.delivery, vehicle: 'hatch' }, { name: 'ride', rate: r.ride, vehicle: 'hatch' }, ...extra]);
  const kapcai = stageRate([{ name: 'delivery', rate: r.delivery, vehicle: 'hatch' }, { name: 'ride', rate: r.ride, vehicle: 'hatch' }, { name: 'express', rate: r.express, vehicle: 'kapcai' }, ...extra]);
  const taxi = stageRate([
    { name: 'delivery', rate: r.delivery, vehicle: 'hatch' }, { name: 'ride', rate: r.ride, vehicle: 'hatch' }, { name: 'express', rate: r.express, vehicle: 'kapcai' },
    { name: 'taxi', rate: r.taxi, vehicle: 'taxi' }, ...extra,
  ]);
  // E14 (`r.freight` given): the lorry is bought next after the kapcai (owner, 2026-12-13), and from then the player
  // hauls freight in it, the taxi and the pickup bought out of the hauls; without it, E5a's path
  const lorry = r.freight ? stageRate([{ name: 'freight', rate: r.freight, vehicle: 'lorry' }]) : null;
  const toKapcai = v.usedKapcai / hatch.net, toLorry = lorry ? toKapcai + v.lorry / kapcai.net : Infinity;
  const toTaxi = lorry ? toLorry + v.taxi / lorry.net : toKapcai + v.taxi / kapcai.net, toPickup = toTaxi + v.pickup / (lorry ?? taxi).net;
  // (each alone from a new game at the start's rate, as a first purchase would be)
  const alone = { kapcai: v.usedKapcai / hatch.net, taxi: v.taxi / hatch.net, pickup: v.pickup / hatch.net, ...(lorry ? { lorry: Math.round(v.lorry / hatch.net) } : {}) };
  // (the stage the player earns at after the purchases of the first five hours)
  const later = lorry ?? taxi;
  // (what has been earned, gross, by the curve's hour and fifth hour, on this path)
  const earnedBy = (min: number) => {
    if (min <= toKapcai) return hatch.gross * min;
    if (lorry) return hatch.gross * toKapcai + kapcai.gross * (Math.min(min, toLorry) - toKapcai) + lorry.gross * Math.max(0, min - toLorry);
    if (min <= toTaxi) return hatch.gross * toKapcai + kapcai.gross * (min - toKapcai);
    return hatch.gross * toKapcai + kapcai.gross * (toTaxi - toKapcai) + taxi.gross * (min - toTaxi);
  };
  return {
    stages: { hatch, kapcai, taxi, ...(lorry ? { lorry } : {}) }, later,
    minutes: { kapcai: Math.round(toKapcai), ...(lorry ? { lorry: Math.round(toLorry) } : {}), taxi: Math.round(toTaxi), pickup: Math.round(toPickup) },
    alone: { kapcai: Math.round(alone.kapcai), taxi: Math.round(alone.taxi), pickup: Math.round(alone.pickup), ...(lorry ? { lorry: alone.lorry } : {}) },
    earned: { hour1: Math.round(earnedBy(60)), hour5: Math.round(earnedBy(300)) },
    // section 3's curve: RM 150-200 earned in the first hour (a used kapcai), RM 1,000-1,300 by five hours (a taxi)
    plan: { kapcaiBy: 60, taxiBy: 300, hour1: [150, 200], hour5: [1000, 1300] },
  };
}

/**
 * E5b: the home on the progression's path (`p`, from `progression`). A game day is `DAY_REAL_SECONDS` of play, or, slept
 * through each night (from `home.bedHour` to `home.wakeHour`), only its waking hours. The room is rented as soon as its
 * first day's rent is in hand (at the hatchback's rate); terrace houses open after `houseNeeds()` game days of rent paid
 * on time; the house is bought once RM 4,500 is saved on top of the purchases before it, the room's rent paid all along
 * (the cheapest home to wait in). Minutes of play from a new game.
 */
export function homeProgression(p: ReturnType<typeof progression>) {
  const h = tuning('home'), v = tuning('vehicles');
  const waking = (from: number, to: number) => { let s = 0; for (let t = from; t < to; t++) s += t >= 6 && t < 19 ? SECONDS_PER_HOUR.day : SECONDS_PER_HOUR.night; return s; };
  const dayMin = DAY_REAL_SECONDS / 60, sleptDayMin = waking(h.wakeHour, h.bedHour) / 60;
  const roomRent = h.roomPerDay / dayMin, houseRent = h.housePerDay / dayMin;
  const room = h.roomPerDay / p.stages.hatch.net;
  const days = houseNeeds();
  // (minute by minute: earn at the stage's rate, pay the room's rent, buy each purchase in turn once it is in hand)
  const saveFor = (buys: { price: number; next: Stage }[]) => {
    let money = 0, t = 0, stage = p.stages.hatch, k = 0;
    while (k < buys.length && t < 100_000) {
      t += 1;
      money += stage.net - (t > room ? roomRent : 0);
      if (money >= buys[k].price) { money -= buys[k].price; stage = buys[k].next; k++; }
    }
    return Math.round(t);
  };
  const { hatch, kapcai, taxi } = p.stages, lorry = p.stages.lorry;
  return {
    rentPerMinute: { room: round(roomRent), house: round(houseRent), roomShareOfHatch: round(roomRent / hatch.net) },
    dayMinutes: { played: round(dayMin), slept: round(sleptDayMin) },
    minutes: {
      room: Math.round(room),
      terrace: Math.round(room + days * dayMin), terraceSleeping: Math.round(room + days * sleptDayMin),
      houseAfterKapcai: saveFor([{ price: v.usedKapcai, next: kapcai }, { price: h.house, next: kapcai }]),
      // (E14: with the lorry bought after the kapcai, the hauls pay for the rest)
      houseAfterVehicles: lorry
        ? saveFor([{ price: v.usedKapcai, next: kapcai }, { price: v.lorry, next: lorry }, { price: v.taxi, next: lorry }, { price: v.pickup, next: lorry }, { price: h.house, next: lorry }])
        : saveFor([{ price: v.usedKapcai, next: kapcai }, { price: v.taxi, next: taxi }, { price: v.pickup, next: taxi }, { price: h.house, next: taxi }]),
    },
    // section 3's curve: a room within the first hour, a terrace house to rent by five hours, the house bought at 15-20 hours
    plan: { roomBy: 60, terraceBy: 300, houseBy: [900, 1200] },
  };
}

/** E6b: a stop to photograph a landmark (s): park or stop, step out, aim and press the shutter. */
export const PHOTO_SECONDS = 30;
/**
 * E6b: the photo hunt. The whole hunt: from the Waterfront, drive by road to the nearest landmark not yet photographed,
 * `PHOTO_SECONDS` there (none when the car already stands within `reach` of its farthest shot: 0, driven to each; 0.75,
 * shot from afar where the band allows), until all are in; paid as the game
 * pays (photo.ts `collect`: each landmark once, each set's bonus when it completes; the night and rain sets, which
 * depend on the hour and the weather, are left out). The hop: one shot taken by driving to the nearest other landmark.
 */
export function photoHunt(median: number, reach = 0) {
  const w = loadWorld(), p = tuning('photo');
  const targets = photoTargets(w.landmarks), known = targets.map((t) => t.id);
  const album = emptyAlbum(), legs: { id: string; seconds: number; paid: number }[] = [];
  const start = w.landmarks.find((l) => l.id === 'waterfront')!;
  let at = { x: start.x, z: start.z }, left = targets.slice();
  const unreachable: string[] = [];
  while (left.length) {
    let best: { t: (typeof targets)[number]; s: number } | null = null;
    for (const t of left) {
      // (`reach`: a landmark within that share of its farthest shot is photographed from where the car stands; one that no
      // road reaches, the bridge and the DUN, from within three quarters of it, from the Waterfront. Sight lines are not tested here)
      const d = Math.hypot(t.x - at.x, t.z - at.z), road = d <= t.far * reach ? null : w.road(at.x, at.z, t.x, t.z);
      const r = d <= t.far * reach || d < 1 ? { seconds: 0 } : road ?? (d <= t.far * 0.75 ? { seconds: 0 } : null);
      if (r && (!best || r.seconds < best.s)) best = { t, s: r.seconds };
    }
    if (!best) { unreachable.push(...left.map((t) => t.id)); break; }
    const got = collect(album, best.t.id, { night: false, rain: false }, known);
    legs.push({ id: best.t.id, seconds: Math.round(best.s + PHOTO_SECONDS), paid: got.paid });
    at = { x: best.t.x, z: best.t.z };
    left = left.filter((t) => t !== best!.t);
  }
  const total = legs.reduce((a, l) => a + l.paid, 0), seconds = legs.reduce((a, l) => a + l.seconds, 0);
  const half = Math.ceil(legs.length / 2), rate = (ls: typeof legs) => round(ls.reduce((a, l) => a + l.paid, 0) / (ls.reduce((a, l) => a + l.seconds, 0) / 60));
  const hops = targets.map((t) => {
    let s = Infinity;
    for (const u of targets) if (u !== t) { const r = w.road(t.x, t.z, u.x, u.z); if (r) s = Math.min(s, r.seconds); }
    return Number.isFinite(s) ? p.landmark / ((s + PHOTO_SECONDS) / 60) : null;
  }).filter((v): v is number => v !== null);
  const sets = setViews(album, known);
  return {
    landmarks: targets.length, shot: legs.length, unreachable, photoSeconds: PHOTO_SECONDS,
    prices: { landmark: p.landmark, setBonus: p.setBonus, smallSetBonus: p.smallSetBonus },
    hunt: { paid: total, minutes: round(seconds / 60), perMinute: rate(legs), firstHalf: rate(legs.slice(0, half)), secondHalf: rate(legs.slice(half)), vsMedian: round(rate(legs) / median) },
    setsPaid: sets.filter((s) => s.paid).map((s) => s.id), smallSetsLeft: round(sets.filter((s) => !s.paid).reduce((a, s) => a + s.bonus, 0)),
    hop: { median: round(median_(hops)), vsMedian: round(median_(hops) / median), min: round(Math.min(...hops)), max: round(Math.max(...hops)) },
    // one-off: the whole hunt (with the night and rain sets) against section 3's earnings at 1 hour (RM 150-200) and 15-20 hours (RM 4,000+)
    oneOff: { all: total + sets.filter((s) => !s.paid).reduce((a, s) => a + s.bonus, 0), ofFirstHour: round((total + p.smallSetBonus * 2) / 175), of20Hours: round((total + p.smallSetBonus * 2) / 4000) },
    order: legs,
  };
}
const median_ = (v: number[]): number => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
/**
 * E7: the pace (m/s, rest to rest) the e2e driver kept round Padang Merdeka in the player's hatchback, cruising at 13 m/s
 * and slowing to 6 for corners (tests/e2e/econ-e7.spec.ts, run 1: 1,336 m in 115.6 s): a keen player's run.
 */
export const TRIAL_PACE = 11.6;

/**
 * E7: each course as the game builds it: its length, medal times and the drive to its start (median road seconds from
 * the six places); a run's time at road-class speeds (`ROAD_SPEED`, the careful player of the other kinds), at the
 * roads' limits (`ROAD_LIMIT`) and at `TRIAL_PACE`, and the medal each wins. (A run's time at road speeds is its length
 * over the length-weighted mean speed of its edges.)
 */
export function trialRuns(): { id: string; length: number; times: Course['times']; approach: number; runs: Record<'road' | 'limit' | 'keen', { seconds: number; medal: Medal }> }[] {
  const { graph, road } = loadWorld(), places = FROM_PLACES.map((id) => world!.landmarks.find((l) => l.id === id)).filter((l) => !!l);
  return COURSES.map((def) => {
    const c = buildCourse(graph, def);
    if (!c) throw new Error(`no course ${def.id}`);
    const at = (speed: (e: number) => number) => { let len = 0, time = 0; for (const e of c.edges) { len += graph.elen[e]; time += graph.elen[e] / speed(e); } return (c.length * time) / len; };
    const run = (seconds: number) => ({ seconds: Math.round(seconds * 10) / 10, medal: medalOf(seconds, c.times) });
    const approach = median(places.map((l) => road(l.x, l.z, c.start.x, c.start.z)?.seconds ?? Infinity));
    return {
      id: c.id, length: Math.round(c.length), times: c.times, approach: Math.round(approach),
      runs: { road: run(at((e) => ROAD_SPEED[graph.typeOf(e)] ?? OTHER_SPEED)), limit: run(at((e) => ROAD_LIMIT[graph.typeOf(e)] ?? 8.3)), keen: run(c.length / TRIAL_PACE) },
    };
  });
}

/**
 * E7: the medals as money. `oneGold`: every course's gold in one run each (a first gold pays every tier), the least play
 * that wins all nine; `threeTries`: bronze, silver and gold in a run each, three entries a course. Minutes: the drive to
 * each start, the count-down, the run (at the medal's time) and `PLAYER.stopSeconds` a run. `share`: the nine medals'
 * prizes as a part of what the path earns in the curve's first 20 hours (section 3: photos and trial medals 5 %).
 * `repeat`: what a gold again pays less its entry (negative: a sink).
 */
export function trialLadder(runs: ReturnType<typeof trialRuns>) {
  const t = tuning('trials'), pool = runs.length * (t.bronze + t.silver + t.gold);
  const minutes = (tries: number) => runs.reduce((a, r) => a + (r.approach + tries * (t.countdown + PLAYER.stopSeconds) + (tries === 1 ? r.times.gold : r.times.bronze + r.times.silver + r.times.gold)) / 60, 0);
  const one = minutes(1), three = minutes(3);
  return {
    pool, entry: t.entry,
    oneGold: { minutes: round(one), net: pool - runs.length * t.entry, perMinute: round((pool - runs.length * t.entry) / one) },
    threeTries: { minutes: round(three), net: pool - 3 * runs.length * t.entry, perMinute: round((pool - 3 * runs.length * t.entry) / three) },
    repeat: t.repeatGold - t.entry,
  };
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('tools/dev/earn-rate.ts')) {
  const offers = sampleOffers();
  const delivery = earningRate(offers.delivery), taxi = earningRate(offers.taxi), ride = earningRate(offers.ride);
  // E1b: the same work on hire for an hour (the meter running throughout, one unlock fee): deliveries on a hired
  // kapcai, fares in a hired taxi. In the player's own car the rates above are unchanged.
  const hired = { minutes: 60, kapcaiDelivery: hiredRate(delivery.perMinute, 'kapcai', 60), taxi: hiredRate(taxi.perMinute, 'taxi', 60) };
  // E2a: what fuel takes of that, a real minute (deliveries in the own hatch and on a kapcai, fares in a taxi)
  const fuel = { hatchDelivery: fuelPerMinute('hatch', delivery.kmPerMinute), kapcaiDelivery: fuelPerMinute('kapcai', delivery.kmPerMinute), taxi: fuelPerMinute('taxi', taxi.kmPerMinute) };
  // E2b: the sinks as shares of pay (section 3: fuel 8-10 %, repairs 5-15 %), the repairs done at a workshop
  const share = (v: number, of: number) => Math.round((v / of) * 1000) / 10;
  const shares = {
    fuelHatchDelivery: share(fuel.hatchDelivery, delivery.perMinute), fuelTaxi: share(fuel.taxi, taxi.perMinute),
    repairsDelivery: share(delivery.repairsPerMinute, delivery.perMinute), repairsTaxi: share(taxi.repairsPerMinute, taxi.perMinute),
    mechanicDelivery: share(delivery.mechanicPerMinute, delivery.perMinute), workshopRepairHatch: workshopRepair('hatch', damageFrom(PLAYER.crashSpeed)),
  };
  // E3b: the rating's offers (a 3.9-star player gets short offers and a low surge; a 5-star one nearer pick-ups), the
  // skill levels (each kind at level 0 to 5, streak counted) and what the streak alone adds
  const low = sampleOffers(3.9), top = sampleOffers(tuning('rating').max);
  const at = (o: Record<JobKind, TimedOffer[]>) => ({
    taxi: earningRate(o.taxi).perMinute, ride: earningRate(o.ride).perMinute, taxiBest: bestOfScreens(o.taxi).perMinute, rideBest: bestOfScreens(o.ride).perMinute,
    taxiApproach: earningRate(o.taxi).approach, rideApproach: earningRate(o.ride).approach, rideTrip: earningRate(o.ride).trip, rideSurge: earningRate(o.ride).surge, offers: o.taxi.length + o.ride.length,
  });
  const levels = Object.fromEntries([0, 1, 2, 3, 4, 5].map((l) => [l, { delivery: earningRate(offers.delivery, undefined, { level: l }).perMinute, taxi: earningRate(offers.taxi, undefined, { level: l }).perMinute, ride: earningRate(offers.ride, undefined, { level: l }).perMinute }]));
  const noStreak = { delivery: earningRate(offers.delivery, undefined, { streak: false }).perMinute, taxi: earningRate(offers.taxi, undefined, { streak: false }).perMinute, ride: earningRate(offers.ride, undefined, { streak: false }).perMinute };
  const top5 = { delivery: earningRate(offers.delivery, undefined, { level: 5 }), taxi: earningRate(top.taxi, undefined, { level: 5 }), ride: earningRate(top.ride, undefined, { level: 5 }) };
  const rating = { start: at(offers), low3_9: at(low), top5_0: at(top), noStreak, levels, best: { delivery: top5.delivery.perMinute, taxi: top5.taxi.perMinute, ride: top5.ride.perMinute, income: incomeShares(top5.delivery, top5.taxi, top5.ride) } };
  // E3c: the hot spots: a downpour's and closing time's requests a minute, and a session of rides that takes them
  const hotOffers = sampleHotOffers(), session = hotSession(ride, hotOffers);
  const hot = {
    downpour: { ...earningRate(hotOffers.downpour.offers), samples: hotOffers.downpour.samples, withBurst: hotOffers.downpour.withBurst },
    closing: { ...earningRate(hotOffers.closing.offers), samples: hotOffers.closing.samples, withBurst: hotOffers.closing.withBurst },
    session, income: incomeShares(delivery, taxi, { ...ride, perMinute: session.perMinute }),
  };
  // E4a: the kapcai express against the other kinds, and the income shares with it
  const expressOffers = sampleExpressOffers(), express = earningRate(expressOffers);
  const kinds = [delivery.perMinute, taxi.perMinute, ride.perMinute, express.perMinute], mid = [...kinds].sort((p, q) => p - q);
  const expressBlock = {
    pace: EXPRESS_PACE, places: EXPRESS_PLACES, rate: express, fuelKapcai: fuelPerMinute('kapcai', express.kmPerMinute),
    lanes: Math.round(median(expressOffers.map((o) => o.lanes ?? 0))), screensWithOffers: new Set(expressOffers.map((o) => o.screen)).size,
    vsMedian: round(express.perMinute / ((mid[1] + mid[2]) / 2)), income: incomeWithExpress(delivery, express, taxi, ride),
  };
  // E4b: pickup cargo against the other kinds, the dawn market run, and the income shares with cargo
  const cargoOffers = sampleCargoOffers(), cargo = earningRate(cargoOffers), dawnOffers = sampleCargoOffers(DAWN).filter((o) => o.dawn);
  const five = [delivery.perMinute, taxi.perMinute, ride.perMinute, express.perMinute, cargo.perMinute].sort((p, q) => p - q);
  const cargoBlock = {
    rate: cargo, fuelPickup: fuelPerMinute('pickup', cargo.kmPerMinute), units: median(cargoOffers.map((o) => o.units ?? 0)),
    screensWithOffers: new Set(cargoOffers.map((o) => o.screen)).size, vsMedian: round(cargo.perMinute / five[2]),
    dawn: { offers: dawnOffers.length, screens: new Set(dawnOffers.map((o) => o.screen)).size, rate: dawnOffers.length ? earningRate(dawnOffers) : null },
    income: incomeWithCargo(delivery, express, taxi, ride, cargo),
  };
  // E14: lorry freight against the median of the five kinds (delivery, taxi, ride, express, cargo), what its fuel and
  // repairs take, and the progression with the lorry bought after the kapcai and freight hauled in it from then
  const freightOffers = sampleFreightOffers(), freight = earningRate(freightOffers);
  const freightBlock = {
    pace: LORRY_PACE, rate: freight, fuelLorry: fuelPerMinute('lorry', freight.kmPerMinute), pallets: median(freightOffers.map((o) => o.units ?? 0)),
    screensWithOffers: new Set(freightOffers.map((o) => o.screen)).size, screens: FROM_PLACES.length * SEEDS.length, median5: five[2], vsMedian: round(freight.perMinute / five[2]),
    fromPorts: freightOffers.filter((o) => o.from.group === 'port').length, to: Object.fromEntries(['warehouse', 'site', 'merchant', 'market'].map((g) => [g, freightOffers.filter((o) => o.to.group === g).length])),
  };
  // E5a: the progression: minutes of play to buy a used kapcai, then a taxi, then a pickup; and a careful player's (no crash)
  const careful = (o: Offer[]) => earningRate(o, Infinity);
  const dealer = {
    path: progression({ delivery, ride, taxi, express, cargo, freight }),
    careful: progression({ delivery: careful(offers.delivery), ride: careful(offers.ride), taxi: careful(offers.taxi), express: careful(expressOffers), cargo: careful(cargoOffers), freight: careful(freightOffers) }),
  };
  // E5b: the home: the room, terrace houses open, the house bought (on the path, and for a careful player)
  const home = { path: homeProgression(dealer.path), careful: homeProgression(dealer.careful) };
  // E11a: airport work: the queue's fares (the wait in place of the approach), the queue as a loop (back to the kerb
  // empty), transfers (on time by their real-second deadlines at road speeds), a round trip, and the income shares
  const air = sampleAirportOffers(), queueRate = earningRate(air.queue), transferRate = earningRate(air.transfers);
  const loop = airportLoop(air), night = { wait: Math.round(queueWait(2)), headWait: Math.round(queueWait(2, true)) };
  const byZone = Object.fromEntries(ZONES.map((z: Zone) => { const q = air.queue.filter((o) => o.zone === z); return [z, { offers: q.length, trip: q.length ? Math.round(median(q.map((o) => o.trip))) : 0, rate: q.length ? earningRate(q).perMinute : 0 }]; }));
  const byTransfer = Object.fromEntries((['departure', 'cruise', 'fountain'] as const).map((t) => {
    const q = air.transfers.filter((o) => o.transfer === t);
    return [t, { offers: q.length, trip: q.length ? Math.round(median(q.map((o) => o.trip))) : 0, onTime: q.filter((o) => o.tripSeconds <= (o.deadline ?? 0)).length, rate: q.length ? earningRate(q).perMinute : 0 }];
  }));
  const roundTrip = earningRate([...air.queue.filter((o) => o.zone === 'C'), ...air.transfers.filter((o) => o.transfer === 'departure')]);
  const all6 = [delivery.perMinute, taxi.perMinute, ride.perMinute, express.perMinute, cargo.perMinute, loop.perMinute].sort((p, q) => p - q);
  const airport = {
    wait: Math.round(air.wait), headWait: Math.round(air.headWait), night, queue: queueRate, byZone, loop, transfers: transferRate, byTransfer, roundTrip: roundTrip.perMinute,
    fuelLoop: fuelPerMinute('hatch', loop.kmPerMinute), vsMedian: round(loop.perMinute / ((all6[2] + all6[3]) / 2)), queueVsMedian: round(queueRate.perMinute / ((all6[2] + all6[3]) / 2)),
    income: incomeWithAirport(delivery, express, taxi, ride, cargo, roundTrip.perMinute), incomeLoop: incomeWithAirport(delivery, express, taxi, ride, cargo, loop.perMinute),
  };
  // E11b: Kuching Sentral: the bus passengers' fares (the wait for a bus in place of the approach), by day and at dawn
  // (x1.2), the rank as a loop (back to the rank empty), the airport shuttle, bus parcels, the income shares with Sentral
  // among the fares, and the progression with Sentral's loop done in the hatchback in every stage
  const sen = sampleSentralOffers(), dawnSen = sampleSentralOffers(DAWN);
  const homeFares = sen.fares.filter((o) => !o.shuttle), shuttles = sen.fares.filter((o) => o.shuttle);
  const fareRate = earningRate(homeFares), sLoop = sentralLoop(sen), dawnRate = earningRate(dawnSen.fares.filter((o) => !o.shuttle)), dawnLoop = sentralLoop(dawnSen);
  const seven = [delivery.perMinute, taxi.perMinute, ride.perMinute, express.perMinute, cargo.perMinute, loop.perMinute, sLoop.perMinute].sort((p, q) => p - q);
  const mid5 = five[2];
  const loopRate: Rate = { ...earningRate(sen.fares), perMinute: sLoop.perMinute, perMinuteAfterRepairs: sLoop.perMinuteAfterRepairs, kmPerMinute: sLoop.kmPerMinute };
  const withSentral = progression({ delivery, ride, taxi, express, cargo, freight }, [{ name: 'sentral', rate: loopRate, vehicle: 'hatch' }]);
  const sentral = {
    wait: Math.round(sen.wait), nightWait: Math.round(busWait(2)), fares: fareRate, dawn: dawnRate, loop: sLoop, dawnLoop,
    shuttle: shuttles.length ? { ...earningRate(shuttles), fixedFare: tuning('fares').sentral.shuttle, meterFare: fareFor('taxi', shuttles[0].trip), zoneA: tuning('fares').airport.zoneA, trip: Math.round(shuttles[0].trip) } : null,
    parcels: sen.parcels.length ? earningRate(sen.parcels) : null, parcelsAfterAFare: sen.parcelsBack.length ? earningRate(sen.parcelsBack) : null,
    fuelLoop: fuelPerMinute('hatch', sLoop.kmPerMinute), median5: mid5, median7: round((seven[3])),
    faresVsMedian: round(fareRate.perMinute / mid5), loopVsMedian: round(sLoop.perMinute / mid5), dawnLoopVsMedian: round(dawnLoop.perMinute / mid5),
    parcelsVsDelivery: sen.parcels.length ? round(earningRate(sen.parcels).perMinute / delivery.perMinute) : null,
    income: incomeWithSentral(delivery, express, taxi, ride, cargo, roundTrip.perMinute, sLoop.perMinute),
    progression: { base: dealer.path.minutes, withSentral: withSentral.minutes, earnedBase: dealer.path.earned, earnedWithSentral: withSentral.earned, hatchNet: { base: dealer.path.stages.hatch.net, withSentral: withSentral.stages.hatch.net } },
  };
  // E6a: courier rounds: from the depots near the six places and from the bus parcel counter, by size, on time or not,
  // against the other kinds, the income shares with them among deliveries, and the progression with them in each stage
  const cour = sampleCourierOffers(), counter = sampleCourierOffers(true), courierRate = earningRate(cour), counterRate = counter.length ? earningRate(counter) : null;
  const bySize = Object.fromEntries([3, 4, 5].map((n) => { const q = cour.filter((o) => o.drops!.length === n); return [n, { offers: q.length, trip: q.length ? Math.round(median(q.map((o) => o.trip))) : 0, fare: q.length ? round(median(q.map((o) => o.fare))) : 0, rate: q.length ? earningRate(q).perMinute : 0 }]; }));
  const withCourier = progression({ delivery, ride, taxi, express, cargo, freight }, [{ name: 'courier', rate: courierRate, vehicle: 'hatch' }]);
  const courier = {
    dropStop: DROP_STOP, rate: courierRate, bySize, counter: counterRate, screensWithOffers: new Set(cour.map((o) => o.screen)).size, screens: FROM_PLACES.length * SEEDS.length,
    onTime: cour.filter((o) => o.tripSeconds <= roundTime(o)).length, deliveryLike: { perDropFare: round(median(cour.map((o) => o.fare / o.drops!.length))), deliveryFareSameKm: round(median(cour.map((o) => fareFor('delivery', o.trip / o.drops!.length)))) },
    median5: mid5, median7: round(seven[3]), vsMedian5: round(courierRate.perMinute / mid5), vsDelivery: round(courierRate.perMinute / delivery.perMinute),
    fuelHatch: fuelPerMinute('hatch', courierRate.kmPerMinute), fuelKapcai: fuelPerMinute('kapcai', courierRate.kmPerMinute),
    income: incomeWithCourier(delivery, express, courierRate, taxi, ride, cargo, roundTrip.perMinute, sLoop.perMinute),
    progression: { base: dealer.path.minutes, withCourier: withCourier.minutes, earnedBase: dealer.path.earned, earnedWithCourier: withCourier.earned, hatchNet: { base: dealer.path.stages.hatch.net, withCourier: withCourier.stages.hatch.net } },
  };
  // E6c: tours: every stop made (the fare, the stops, the bonus, the tip), one stop skipped, against the median of the
  // five; the route searches of a Tours screen; the income shares with tours beside cargo; the progression with tours
  const tours = sampleTourOffers(), tourRate = earningRate(tours.offers), skipped = earningRate(tours.offers.map((o) => ({ ...o, seen: (o.stops?.length ?? 1) - 1 })));
  const tourLoopRate: Rate = tourRate;
  const withTours = progression({ delivery, ride, taxi, express, cargo, freight }, [{ name: 'tour', rate: tourLoopRate, vehicle: 'hatch' }]);
  const third = { ...cargo, perMinute: (cargo.perMinute + tourRate.perMinute) / 2 };
  const tour = {
    hold: tuning('tour').stopSeconds + HOLD_EXTRA, rate: tourRate, oneSkipped: skipped.perMinute, vsMedian: round(tourRate.perMinute / mid5), oneSkippedVsMedian: round(skipped.perMinute / mid5),
    screens: tours.screens, screensWithOffers: new Set(tours.offers.map((o) => o.screen)).size, offersPerScreen: round(tours.offers.length / tours.screens),
    searches: { median: median(tours.searches), max: Math.max(...tours.searches) },
    sights: Object.fromEntries([...new Set(tours.offers.flatMap((o) => o.stops!.map((s) => s.name!)))].map((n) => [n, tours.offers.filter((o) => o.stops!.some((s) => s.name === n)).length])),
    fuel: fuelPerMinute('hatch', tourRate.kmPerMinute),
    income: incomeWithCargo(delivery, express, taxi, ride, third), incomeTourShareOfThird: round(tourRate.perMinute / (cargo.perMinute + tourRate.perMinute)),
    progression: { base: dealer.path.minutes, withTours: withTours.minutes, earnedBase: dealer.path.earned, earnedWithTours: withTours.earned },
  };
  // E6b: the photo hunt against the median of the five kinds (delivery, taxi, ride, express, cargo)
  const photo = { driveToEach: photoHunt(mid5), fromTheBand: photoHunt(mid5, 0.75) };
  // E7: time trials: each course's run at road speeds, the roads' limits and a keen pace, the medal each wins; the nine
  // medals as a one-off (the least play, and three tries a course) against the median of the other kinds, and their share
  // of what the path earns in 20 hours
  const tRuns = trialRuns(), ladder = trialLadder(tRuns);
  // (20 hours on the path: what the fifth hour has earned, then the taxi stage's gross)
  const earned20 = dealer.path.earned.hour5 + dealer.path.later.gross * (1200 - 300);
  const trials = {
    pace: TRIAL_PACE, courses: tRuns, ladder, median5: mid5, median7: round(seven[3]),
    oneGoldVsMedian: round(ladder.oneGold.perMinute / mid5), threeTriesVsMedian: round(ladder.threeTries.perMinute / mid5),
    earned20h: Math.round(earned20), shareOf20h: Math.round((ladder.pool / earned20) * 1000) / 10,
  };
  // The E6/E7 integration: every kind side by side (RM a real minute at the careful player's road speeds), the median of
  // the repeatable ones, section 3's income shares with all of them, the one-offs (the photo hunt, the medals) against 20
  // hours, and the progression with courier rounds and tours both done in the hatchback in every stage
  const everyKind = {
    delivery: delivery.perMinute, taxi: taxi.perMinute, ride: ride.perMinute, express: express.perMinute, cargo: cargo.perMinute,
    airportQueue: queueRate.perMinute, airportLoop: loop.perMinute, sentralRank: fareRate.perMinute, sentralLoop: sLoop.perMinute,
    courier: courierRate.perMinute, courierCounter: counterRate?.perMinute ?? null, tour: tourRate.perMinute, tourOneSkipped: skipped.perMinute,
  };
  const repeatable = [everyKind.delivery, everyKind.taxi, everyKind.ride, everyKind.express, everyKind.cargo, everyKind.airportLoop, everyKind.sentralLoop, everyKind.courier, everyKind.tour].sort((p, q) => p - q);
  const median9 = repeatable[4];
  const withBoth = progression({ delivery, ride, taxi, express, cargo, freight }, [{ name: 'courier', rate: courierRate, vehicle: 'hatch' }, { name: 'tour', rate: tourLoopRate, vehicle: 'hatch' }]);
  const hunt = photo.driveToEach;
  const combined = {
    perMinute: everyKind, median5: mid5, median9: round(median9),
    vsMedian9: Object.fromEntries(Object.entries(everyKind).filter(([, v]) => v !== null).map(([k, v]) => [k, round((v as number) / median9)])),
    income: incomeAll({ delivery: everyKind.delivery, express: everyKind.express, courier: everyKind.courier, taxi: everyKind.taxi, ride: everyKind.ride, airport: everyKind.airportLoop, sentral: everyKind.sentralLoop, cargo: everyKind.cargo, tour: everyKind.tour }),
    oneOff: {
      photoHunt: { paid: hunt.oneOff.all, perMinuteWhileHunting: hunt.hunt.perMinute }, medals: { pool: ladder.pool, perMinuteThreeTries: ladder.threeTries.perMinute },
      earned20h: Math.round(earned20), shareOf20h: Math.round(((hunt.oneOff.all + ladder.pool) / earned20) * 1000) / 10, planShare: 5,
    },
    progression: { base: dealer.path.minutes, withCourierAndTours: withBoth.minutes, earnedBase: dealer.path.earned, earnedWithCourierAndTours: withBoth.earned },
  };
  const calendar = calendarRates(round(median9));
  // E13: regulars: a contract's orders at x1.0, x1.1 and with the retainer spread over its days, against a delivery and
  // the median of the nine; what two contracts (two orders a game day) add to a game day's earnings at the median rate
  const reg = sampleRegularOffers(offers.delivery), R = tuning('regulars');
  const regPlain = earningRate(reg.plain), regContract = earningRate(reg.contract);
  const regMinutes = reg.contract.reduce((s, o) => s + seconds(o), 0) / 60, retainerShare = R.retainer / R.days;
  const withRetainer = round(regContract.perMinute + (retainerShare * reg.contract.length) / regMinutes);
  const orderMinutes = regMinutes / reg.contract.length, orderPay = (regContract.perMinute * regMinutes) / reg.contract.length;
  const dayMinutes = DAY_REAL_SECONDS / 60, dayAtMedian = median9 * dayMinutes;
  // (two orders a game day in place of the same minutes of median work: what they pay more, retainer included)
  const extraADay = R.maxOpen * (orderPay + retainerShare - median9 * orderMinutes);
  const regulars = {
    offers: reg.contract.length, of: offers.delivery.length, approach: regContract.approach, trip: regContract.trip, fare: regContract.fare,
    deliveryTrip: delivery.trip, deliveryFare: delivery.fare,
    perMinute: { delivery: delivery.perMinute, plain: regPlain.perMinute, contract: regContract.perMinute, withRetainer },
    vsDelivery: { plain: round(regPlain.perMinute / delivery.perMinute), contract: round(regContract.perMinute / delivery.perMinute), withRetainer: round(withRetainer / delivery.perMinute) },
    median9: round(median9), vsMedian9: { plain: round(regPlain.perMinute / median9), contract: round(regContract.perMinute / median9), withRetainer: round(withRetainer / median9) },
    orderMinutes: round(orderMinutes), orderPay: round(orderPay), retainerShare,
    contractPays: round(R.days * (orderPay + retainerShare)),
    gameDay: { minutes: round(dayMinutes), atMedian9: round(dayAtMedian), extraWithTwoContracts: round(extraADay), extraShare: Math.round((extraADay / dayAtMedian) * 1000) / 10 },
    // (the same orders with the approach of the delivery they were drawn from: a player who takes the order when near)
    near: (() => {
      const near = reg.contract.map((o, i) => { const d = offers.delivery.find((q) => q.to === o.to && q.screen === o.screen)!; return { ...o, approach: d.approach, approachSeconds: d.approachSeconds, _i: i }; });
      const r = earningRate(near), m = near.reduce((s, o) => s + seconds(o), 0) / 60;
      const plus = round(r.perMinute + (retainerShare * near.length) / m);
      return { approach: r.approach, contract: r.perMinute, withRetainer: plus, vsMedian9: { contract: round(r.perMinute / median9), withRetainer: round(plus / median9) }, vsDelivery: round(r.perMinute / delivery.perMinute) };
    })(),
  };
  const result = { player: PLAYER, roadSpeed: ROAD_SPEED, from: FROM_PLACES, delivery, taxi, ride, hired, fuel, shares, income: incomeShares(delivery, taxi, ride), longTrip: longTrip(offers.taxi), paidKmAt10: paidKm(10_000), rating, hot, express: expressBlock, cargo: cargoBlock, freight: freightBlock, dealer, home, airport, sentral, courier, tour, photo, trials, combined, calendar, regulars };
  console.log(JSON.stringify(result, null, 1));
  if (process.argv[2]) writeFileSync(process.argv[2], `${JSON.stringify(result, null, 1)}\n`);
}

/**
 * E12: the city's calendar's work at the careful player's road speeds, against `median` (the nine repeatable kinds'):
 * Food Fair deliveries (two a screen, from the fair, the player at the fair or at the Cat Statue, ten seeds each); rides
 * offered at the fair (makeOffers from the fair) with the event surge on those to or from it, the surge averaged over the
 * fair's hours (17:00-23:00, dry), against the same rides without the event; the crowd's rides home after the Christmas
 * parade (21:30-22:30: night x1.2 and the event's x1.25); durian loads from the six places (ten seeds each).
 */
export function calendarRates(median: number) {
  const { landmarks, sites, services, road } = loadWorld();
  const len = (ax: number, az: number, bx: number, bz: number) => road(ax, az, bx, bz)?.length ?? null;
  const timed = (o: Offer, ax: number, az: number, screen: string): TimedOffer => ({ ...o, approachSeconds: road(ax, az, o.from.x, o.from.z)!.seconds, tripSeconds: road(o.from.x, o.from.z, o.to.x, o.to.z)!.seconds, screen });
  const homes = [...(services.byGroup.get('flats') ?? []), ...(services.byGroup.get('terrace') ?? [])].map((q) => ({ x: q.x, z: q.z, group: 'flats' as const }));
  const fair = EVENT_PLACES.find((e) => e.id === 'food-fair')!, parade = EVENT_PLACES.find((e) => e.id === 'christmas-parade')!;
  const [fx, fz] = siteOf(fair).points[0], cat = landmarks.find((l) => l.id === 'cat-statue')!;
  const to = [...homes, ...sites.filter((x) => x.group !== 'food' && x.group !== 'worship' && x.group !== 'sight' && x.group !== 'landmark')];
  const seeds = Array.from({ length: 10 }, (_, k) => k + 1);
  // Food Fair deliveries
  const fairOffers: TimedOffer[] = [];
  for (const [name, x, z] of [['fair', fx, fz], ['cat-statue', cat.x, cat.z]] as const) for (const seed of seeds) {
    for (const o of eventOffers('delivery', fair, to, x, z, tuning('events').fairOffers, { road: len, rand: rng(seed), nextId: 1 })) fairOffers.push(timed(o, x, z, `${name}:${seed}`));
  }
  // rides at the fair, with and without the event surge (the surge's mean over the fair's hours)
  const hours = Array.from({ length: 24 }, (_, k) => 17 + k / 4);
  const meanSurge = (trip: number, near: 'hotel' | 'mall' | null, event: boolean) => hours.reduce((a, h) => a + surgeFor({ rain: 0, hour: h, trip, near, event }).factor, 0) / hours.length;
  const withEvent: TimedOffer[] = [], without: TimedOffer[] = [];
  let atFair = 0;
  for (const seed of seeds) for (const o of makeOffers('ride', sites, fx, fz, { road: len, rand: rng(seed) })) {
    const near = nearPlace(o.from.x, o.from.z, loadWorld().hotels, loadWorld().malls), ev = !!toOrFrom(o, [fair]);
    if (ev) atFair++;
    const t = timed(o, fx, fz, `fair:${seed}`);
    withEvent.push({ ...t, surge: meanSurge(o.trip, near, ev), fare: rideFare(o.trip, meanSurge(o.trip, near, ev)) });
    without.push({ ...t, surge: meanSurge(o.trip, near, false), fare: rideFare(o.trip, meanSurge(o.trip, near, false)) });
  }
  // the crowd's rides home after the parade (from its place, 21:30-22:30)
  const [px, pz] = siteOf(parade).points[0], crowd: TimedOffer[] = [];
  for (const seed of seeds) for (const o of eventOffers('ride', parade, homes, px, pz, tuning('events').crowdOffers, { road: len, rand: rng(seed), nextId: 1 })) {
    const f = surgeFor({ rain: 0, hour: 22, trip: o.trip, event: true }).factor;
    crowd.push({ ...timed(o, px, pz, `parade:${seed}`), surge: f, fare: rideFare(o.trip, f) });
  }
  // durian loads from the six places
  const sellers = [...fruitSellers(), ...(services.byGroup.get('market') ?? []).map((q) => ({ x: q.x, z: q.z, group: 'market' as const }))];
  const drops = [...homes, ...sites.filter((x) => x.group === 'food' || x.group === 'stay' || x.group === 'shop')], durian: TimedOffer[] = [];
  let durianScreens = 0;
  for (const id of FROM_PLACES) {
    const at = landmarks.find((l) => l.id === id)!;
    for (const seed of seeds) {
      durianScreens++;
      const o = durianOffer(sellers, drops, at.x, at.z, { road: len, rand: rng(seed), nextId: 1 });
      if (o) durian.push(timed(o, at.x, at.z, `${id}:${seed}`));
    }
  }
  const r = { fair: earningRate(fairOffers), rides: earningRate(withEvent), ridesNoEvent: earningRate(without), crowd: earningRate(crowd), durian: earningRate(durian) };
  return {
    median, ...r, ridesToOrFromFair: `${atFair} of ${withEvent.length}`, durianScreens: `${durian.length} of ${durianScreens}`,
    durianToHotel: durian.filter((o) => o.to.group === 'stay').length,
    vsMedian: Object.fromEntries(Object.entries(r).map(([k, v]) => [k, round(v.perMinute / median)])),
  };
}
