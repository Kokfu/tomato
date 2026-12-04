// E0 (PLAN_ECONOMY.md section 1): how fast money comes in. Samples job offers from six places of the real map, as the
// phone makes them (src/play/missions.ts on the car routing graph), and works out what a simulated player earns: a
// careful driver at 8 m/s with 25 s a job for stops and menus, who does the unpaid approach and the trip of each offer.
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

/** What is assumed about the player (test settings, not prices). */
export const PLAYER = { speed: 8, stopSeconds: 25, crashEvery: 5, crashSpeed: 6 };
/** The six places offers are sampled from: Waterfront, India Street, Cat Statue, City Mosque, Old Courthouse, Fort Margherita. */
export const FROM_PLACES = ['waterfront', 'india-street', 'cat-statue', 'kuching-mosque', 'old-courthouse', 'fort-margherita'];
const SEEDS = [1, 2, 3];

const DATA = 'public/data/kuching';
const read = <T>(f: string): T => JSON.parse(readFileSync(`${DATA}/${f}`, 'utf8')) as T;

export function sampleOffers(): Record<JobKind, Offer[]> {
  const graph = new RouteGraph(read<GraphFile>('drive-graph.json'));
  const landmarks = read<{ id: string; kind: string; name: string; x: number; z: number }[]>('landmarks.json');
  const stopping = (e: number) => isStoppingEdge(graph, e);
  const sites: Site[] = sitesOf(read<JobsFile>('jobs.json'));
  for (const l of landmarks) if (isPublicLandmark(l) && graph.snap(l.x, l.z, 150, undefined, stopping).length) sites.push({ x: l.x, z: l.z, group: 'landmark', name: l.name });
  const out: Record<JobKind, Offer[]> = { delivery: [], taxi: [] };
  for (const id of FROM_PLACES) {
    const at = landmarks.find((l) => l.id === id);
    if (!at) throw new Error(`no landmark ${id}`);
    for (const seed of SEEDS) for (const kind of ['delivery', 'taxi'] as const) {
      out[kind].push(...makeOffers(kind, sites, at.x, at.z, {
        rand: rng(seed),
        road: (ax, az, bx, bz) => graph.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null,
      }));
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
}

const median = (v: number[]): number => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const round = (v: number) => Math.round(v * 100) / 100;

/** Seconds a job takes the simulated player: the approach, the trip, the stops. */
const seconds = (o: Offer) => (o.approach + o.trip) / PLAYER.speed + PLAYER.stopSeconds;

/** `crashEvery`: a crash (and a repair) after every n-th job (E2b: the sinks at other crash rates). */
export function earningRate(offers: Offer[], crashEvery = PLAYER.crashEvery): Rate {
  let paid = 0, time = 0, repairs = 0, mechanic = 0, best = 0, worst = Infinity, metres = 0;
  offers.forEach((o, i) => {
    const crash = (i + 1) % crashEvery === 0;
    const pay = payout({ offer: o, stage: 'dropoff', time: o.trip / PLAYER.speed, crashes: crash ? 1 : 0 }).total;
    if (crash) { repairs += repairCost(damageFrom(PLAYER.crashSpeed)); mechanic += mobileRepair('hatch', damageFrom(PLAYER.crashSpeed)); }
    paid += pay;
    time += seconds(o);
    metres += o.approach + o.trip;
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
  };
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('tools/dev/earn-rate.ts')) {
  const offers = sampleOffers();
  const delivery = earningRate(offers.delivery), taxi = earningRate(offers.taxi);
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
  const result = { player: PLAYER, from: FROM_PLACES, delivery, taxi, hired, fuel, shares };
  console.log(JSON.stringify(result, null, 1));
  if (process.argv[2]) writeFileSync(process.argv[2], `${JSON.stringify(result, null, 1)}\n`);
}
