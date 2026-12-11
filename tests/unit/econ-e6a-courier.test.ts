// PLAN_ECONOMY.md E6a, courier rounds (src/play/courier.ts): the depots of services.json and the bus parcel counter as
// sources on the drive graph; rounds of 3-5 parcels on the real map, priced on their planned road length; the Done-when
// (a three-drop round paid per drop and its bonus, handed over in any order, the GPS a leg at a time); the bonus's
// time and collisions; a round given up part-way; the save (a round in hand read back strictly, old saves without one);
// the unlock, the flag and the tuning checks; and no courier company's name anywhere (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseEconomy, tuning } from '../../src/play/economy.ts';
import {
  abandoned, COURIER_TO, courierBlock, dropPay, dropsDone, dropsLeft, handOver, makeCourierOffers, maxBonus, nearestLeft, nearestOrder, paidSoFar,
  roundFare, roundPayout, roundSizes, roundTime, startRound,
} from '../../src/play/courier.ts';
import type { CourierPlaces } from '../../src/play/courier.ts';
import { PARCEL_COUNTERS, RANK } from '../../src/play/sentral.ts';
import { arrive, fareFor, goalOf, paidKm, payout, readJob, sen, startJob } from '../../src/play/missions.ts';
import type { Job, Offer } from '../../src/play/missions.ts';
import { freshSave2, parseSave2, JOB_NAMES } from '../../src/play/save2.ts';
import { INCOME, INCOME_LABEL } from '../../src/play/ledger.ts';
import { rated } from '../../src/play/rating.ts';
import { parseFlags } from '../../src/flags.ts';
import { parseServices } from '../../src/play/services.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { describeSite, sitesOf } from '../../src/play/sites.ts';
import type { CargoGroup, JobsFile, Site } from '../../src/play/sites.ts';
import { rng } from '../../src/life/traffic.ts';

const DATA = 'public/data/kuching';
const graph = new RouteGraph(JSON.parse(readFileSync(`${DATA}/drive-graph.json`, 'utf8')) as GraphFile);
const stopping = (e: number) => isStoppingEdge(graph, e);
const road = (ax: number, az: number, bx: number, bz: number) => graph.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null;
const sites: Site[] = sitesOf(JSON.parse(readFileSync(`${DATA}/jobs.json`, 'utf8')) as JobsFile);
const services = parseServices(JSON.parse(readFileSync(`${DATA}/services.json`, 'utf8')));
const as = (g: CargoGroup): Site[] => (services.byGroup.get(g as never) ?? []).map((q) => ({ x: q.x, z: q.z, group: g, street: q.street }));
const depots = as('courier');
const PLACES: CourierPlaces = { sources: [...depots, ...PARCEL_COUNTERS], drops: [...as('flats'), ...as('terrace'), ...sites.filter((s) => COURIER_TO.includes(s.group))] };
/** The Waterfront (Jalan Main Bazaar), in the old town. */
const WATERFRONT = { x: 169, z: -112 };
/**
 * Courier, parcel and express-delivery companies that work in Kuching and Malaysia: none may appear in the game's text
 * (a depot is "a post office or depot", the Sentral counter "the bus parcel counter").
 */
const COMPANIES = /pos\s?laju|pos malaysia|j\s?&\s?t\b|gdex|gd express|\bdhl\b|fedex|ninja\s?van|city-?link|skynet|lalamove|shopee|\babx\b|nationwide express|aramex|best express|flash express|janio|grab\s?express|kangaroo|airpak|line clear|mr\.? ?speedy|easyparcel/i;
const between = (v: number, lo: number, hi: number, what = '') => assert.ok(v >= lo && v <= hi, `${what} ${v} not in ${lo}..${hi}`);

test('the sources: services.json\'s 26 post offices and depots, each at a stopping road, named by kind and street; and the bus parcel counter', () => {
  assert.equal(depots.length, 26);
  for (const d of depots) {
    assert.ok(graph.snap(d.x, d.z, 160, undefined, stopping).length, `${d.x} ${d.z}`);
    assert.match(describeSite(d), /^a post office or depot(, .+)?$/);
  }
  assert.deepEqual(PARCEL_COUNTERS.map((c) => [c.x, c.z, c.name]), [[RANK.x, RANK.z, 'the bus parcel counter, Kuching Sentral']]);
  assert.equal(describeSite(PARCEL_COUNTERS[0]), 'the bus parcel counter, Kuching Sentral');
  // (the old town has its post office in reach of the Waterfront)
  assert.ok(depots.some((d) => Math.hypot(d.x - WATERFRONT.x, d.z - WATERFRONT.z) < 600));
});

test('no courier company appears in the code of courier rounds, the phone, the tuning file or the job rules', () => {
  for (const f of ['src/play/courier.ts', 'src/ui/Phone.ts', 'src/play/Play.ts', 'src/play/economy.json', 'src/play/missions.ts', 'src/play/sites.ts']) {
    const code = readFileSync(f, 'utf8').split('\n').filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*'));
    assert.doesNotMatch(code.join('\n'), COMPANIES, f);
  }
});

test('the pricing: RM a drop and RM a km of the planned round (with the taper); the bonus a share of the fare; sizes 3, 4 and 5', () => {
  const c = tuning('fares').courier;
  assert.deepEqual(roundSizes(), [3, 4, 5]);
  assert.equal(roundFare(3, 4000), sen(3 * c.perDrop + 4 * c.perKm));
  assert.equal(roundFare(4, 8000), sen(4 * c.perDrop + c.perKm * paidKm(8000)));
  assert.ok(roundFare(4, 8000) < roundFare(4, 8000, false), 'the long-trip taper');
  assert.equal(maxBonus({ fare: 20 }), sen(20 * c.roundBonus));
  // (a drop pays about a delivery of the same length per drop: the round's gain is one approach for several drops)
  for (const km of [0.8, 1.2, 1.8]) between(roundFare(3, km * 3000) / 3 / fareFor('delivery', km * 1000), 0.9, 1.4, `a drop of ${km} km against a delivery`);
});

test('rounds on the real map: from the Waterfront, 3, 4 and 5 parcels from the depots nearest, to homes, offices and shops round each, priced on the planned road', () => {
  const c = tuning('courier'), list = makeCourierOffers(PLACES, WATERFRONT.x, WATERFRONT.z, { road, rand: rng(3), nextId: 10 });
  assert.equal(list.length, 3);
  assert.deepEqual(list.map((o) => o.drops!.length), [3, 4, 5]);
  assert.deepEqual(list.map((o) => o.id), [10, 11, 12]);
  const near = depots.map((d) => Math.hypot(d.x - WATERFRONT.x, d.z - WATERFRONT.z)).sort((a, b) => a - b);
  for (const o of list) {
    assert.equal(o.kind, 'courier');
    assert.equal(o.from.group, 'courier');
    assert.ok(Math.hypot(o.from.x - WATERFRONT.x, o.from.z - WATERFRONT.z) <= near[2] + 0.5, 'one of the three nearest depots');
    assert.equal(o.approach, road(WATERFRONT.x, WATERFRONT.z, o.from.x, o.from.z));
    assert.deepEqual(o.drops, nearestOrder(o.from.x, o.from.z, o.drops!), 'the GPS\'s order');
    assert.equal(o.to, o.drops![o.drops!.length - 1]);
    let trip = 0, px = o.from.x, pz = o.from.z;
    for (const d of o.drops!) {
      assert.ok(COURIER_TO.includes(d.group), d.group);
      between(Math.hypot(d.x - o.from.x, d.z - o.from.z), c.dropMinM, c.dropMaxM, 'drop from the depot');
      for (const e of o.drops!) if (e !== d) assert.ok(Math.hypot(d.x - e.x, d.z - e.z) >= c.spacingM, 'drops apart');
      trip += road(px, pz, d.x, d.z)!; px = d.x; pz = d.z;
    }
    assert.ok(Math.abs(o.trip - trip) < 1e-6);
    assert.ok(o.trip <= c.roundMaxM);
    assert.equal(o.fare, roundFare(o.drops!.length, o.trip));
  }
  // (far from every depot, none; at the rank, rounds from the bus parcel counter)
  assert.deepEqual(makeCourierOffers(PLACES, 40_000, 40_000, { road, rand: rng(1) }), []);
  const rank = makeCourierOffers({ sources: PARCEL_COUNTERS, drops: PLACES.drops }, RANK.x, RANK.z, { road, rand: rng(2) });
  assert.ok(rank.length >= 2 && rank.every((o) => o.from === PARCEL_COUNTERS[0] && o.approach < 50));
});

/** A three-drop round from the old town, taken: its parcels collected at the depot. */
function takenRound(): Job {
  const o = makeCourierOffers(PLACES, WATERFRONT.x, WATERFRONT.z, { road, rand: rng(3) })[0];
  assert.equal(o.drops!.length, 3);
  const job = startRound(startJob(o));
  assert.deepEqual([job.done, job.next, goalOf(job)], [[false, false, false], 0, o.from]);
  assert.equal(arrive(job), null, 'collected');
  assert.equal(job.stage, 'dropoff');
  return job;
}

test('Done when: a three-drop round is paid per drop and its bonus, the parcels handed over in any order, the GPS a leg at a time to the nearest left', () => {
  const job = takenRound(), o = job.offer, d = o.drops!;
  assert.equal(goalOf(job), d[0], 'the GPS starts at the nearest drop');
  // (the player goes to the last drop of the plan first: it counts; the GPS moves to the nearest left from there)
  job.time = 60;
  const a = handOver(job, 2)!;
  assert.deepEqual([a.pay, a.last], [dropPay(o, 0), null]);
  assert.equal(job.next, nearestLeft(job, d[2].x, d[2].z));
  assert.deepEqual(dropsLeft(job), [0, 1]);
  assert.equal(goalOf(job), d[job.next!]);
  assert.equal(handOver(job, 2), null, 'a drop made is not made twice');
  const b = handOver(job, 0)!;
  assert.deepEqual([b.pay, b.last, job.next, dropsDone(job), paidSoFar(job)], [dropPay(o, 1), null, 1, 2, sen(dropPay(o, 0) + dropPay(o, 1))]);
  job.time = roundTime(o) - 1;
  const c = handOver(job, 1)!;
  assert.equal(c.pay, dropPay(o, 2));
  assert.equal(sen(a.pay + b.pay + c.pay), o.fare, 'the drops add up to the fare');
  assert.deepEqual(c.last, { fare: o.fare, tip: maxBonus(o), total: sen(o.fare + maxBonus(o)), onTime: true, streak: 0 });
  assert.ok(maxBonus(o) > 0);
  // (payout() says the same of a courier round, and no streak raises the bonus)
  assert.deepEqual(payout(job, 9), c.last);
});

test('the round bonus: full inside the round\'s time (a par a drop), half at 1.5x it, none at twice it; a collision costs a share', () => {
  const job = takenRound(), t = roundTime(job.offer), full = maxBonus(job.offer), { seconds, metresPerSecond } = tuning('tips').par;
  assert.equal(t, 3 * seconds + job.offer.trip / metresPerSecond);
  job.time = t; assert.equal(roundPayout(job).tip, full);
  job.time = 1.5 * t; assert.equal(roundPayout(job).tip, sen(full * 0.5)); assert.equal(roundPayout(job).onTime, false);
  job.time = 2 * t; assert.equal(roundPayout(job).tip, 0);
  job.time = 10; job.crashes = 1; assert.equal(roundPayout(job).tip, sen(full * (1 - tuning('tips').perCrash)));
  assert.equal(rated('courier'), false, 'parcels, no passenger: no rating');
});

test('a round given up part-way: the drops made stay paid, no bonus; given up before the depot, nothing', () => {
  const job = takenRound();
  handOver(job, job.next!);
  assert.deepEqual(abandoned(job), { done: 1, of: 3, paid: dropPay(job.offer, 0) });
  const fresh = startRound(startJob(job.offer));
  assert.deepEqual(abandoned(fresh), { done: 0, of: 3, paid: 0 });
  assert.equal(handOver(fresh, 0), null, 'nothing handed over before the parcels are collected');
});

test('the save: a round in hand reads back with its drops made and the next; courier fields only on a round; old saves have no courier jobs', () => {
  const job = takenRound();
  handOver(job, 1);
  const back = readJob(JSON.parse(JSON.stringify(job)))!;
  assert.deepEqual([back.offer.kind, back.offer.drops!.length, back.done, back.next, back.offer.fare, back.offer.trip], ['courier', 3, job.done, job.next, job.offer.fare, job.offer.trip]);
  assert.deepEqual(back.offer.drops!.map((d) => [d.x, d.z, d.group]), job.offer.drops!.map((d) => [d.x, d.z, d.group]));
  assert.equal(back.offer.from.group, 'courier');
  const bad = (f: (j: any) => void) => { const j = JSON.parse(JSON.stringify(job)); f(j); return readJob(j); };
  assert.equal(bad((j) => { j.done[j.next] = true; j.next = 99; })!.next, job.done!.indexOf(false), 'a next out of place is the first left');
  assert.equal(bad((j) => { j.done = [true, true, true]; }), null, 'every parcel handed over: paid, not in hand');
  assert.equal(bad((j) => { delete j.offer.drops; }), null);
  assert.equal(bad((j) => { j.offer.drops = Array.from({ length: 13 }, () => j.offer.drops[0]); j.done = Array(13).fill(false); }), null);
  assert.equal(bad((j) => { j.offer.drops[1] = { x: 'a', z: 1, group: 'shop' }; }), null);
  assert.equal(bad((j) => { j.offer.kind = 'delivery'; }), null, 'drops on a delivery');
  assert.deepEqual(bad((j) => { j.done = [true]; })!.done, [false, false, false], 'a done list of the wrong length: none made');
  const taxi: Job = { offer: { id: 1, kind: 'taxi', from: sites[0], to: sites[1], approach: 10, trip: 900, fare: 7 }, stage: 'pickup', time: 0, crashes: 0 };
  assert.equal(readJob({ ...JSON.parse(JSON.stringify(taxi)), done: [false] }), null, 'courier fields only on a round');
  const pickup = startRound(startJob(job.offer)), p = readJob(JSON.parse(JSON.stringify(pickup)))!;
  assert.deepEqual([p.stage, p.done, p.next], ['pickup', [false, false, false], 0]);
  // (the job counts: `courier` was in save v2's names from E0, so an old save reads 0 and nothing new is kept)
  assert.ok(JOB_NAMES.includes('courier'));
  const old = parseSave2(JSON.stringify({ v: 2, money: 50, earned: 80, spent: 30, jobs: { delivery: 14, sentral: 1 }, clean: { delivery: 3 }, rating: 4.6, ledger: { session: {}, all: { income: { sentral: 13 }, spending: {} } } }))!;
  assert.deepEqual([old.jobs.courier, old.clean.courier, old.jobs.sentral], [0, 0, 1]);
  assert.deepEqual(Object.keys(old), Object.keys(freshSave2()));
  const mine = freshSave2();
  mine.jobs.courier = 2; mine.clean.courier = 1; mine.activeJob = job;
  const again = parseSave2(JSON.stringify(mine))!;
  assert.deepEqual([again.jobs.courier, again.clean.courier, again.activeJob?.offer.kind, again.activeJob?.done], [2, 1, 'courier', job.done]);
  assert.ok(INCOME.includes('courier'));
  assert.equal(INCOME_LABEL.courier, 'Courier rounds');
});

test('the unlock: courier rounds open after 15 jobs done, in any vehicle or on foot', () => {
  const need = tuning('unlocks').courierJobs;
  assert.equal(need, 15);
  assert.equal(courierBlock(14), 'Opens after 15 jobs done: 1 to go.');
  assert.equal(courierBlock(0), 'Opens after 15 jobs done: 15 to go.');
  assert.equal(courierBlock(15), '');
});

test('the flag: `courier` is an economy system, on by default, off with ?courier=0 or ?econ=0', () => {
  assert.equal(parseFlags('').courier, true);
  assert.equal(parseFlags('?courier=0').courier, false);
  assert.equal(parseFlags('?econ=0').courier, false);
  assert.equal(parseFlags('?courier=0').sentral, true);
});

test('the tuning check refuses drops out of order, a ring backwards, more than 12 drops and an unknown key', () => {
  const base = JSON.parse(readFileSync('src/play/economy.json', 'utf8'));
  const bad = (f: (e: any) => void) => { const e = structuredClone(base); f(e); return () => parseEconomy(e); };
  assert.throws(bad((e) => { e.fares.courier.dropsMin = 6; }), /courier round/);
  assert.throws(bad((e) => { e.courier.dropMinM = 2000; }), /dropMinM/);
  assert.throws(bad((e) => { e.fares.courier.dropsMax = 13; e.fares.courier.dropsMin = 3; }), /12 drops/);
  assert.throws(bad((e) => { e.courier.depots = 3; }), /not a known value/);
  assert.doesNotThrow(() => parseEconomy(base));
});

/** Kept for the reader: an offer as the phone shows it is an `Offer` with `drops`. */
export type CourierOffer = Offer & { drops: Site[] };
