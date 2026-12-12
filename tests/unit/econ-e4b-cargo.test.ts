// PLAN_ECONOMY.md E4b: pickup cargo. The pay (RM 6 + 3.50 a km + RM 2 a unit, times the load's condition; x1.3 for the
// dawn market run), the dawn window, a knock's cost to the load, the loaded pickup's handling, the unlock, the offers
// on the real map data (services.json's sources and homes, jobs.json's shops and restaurants), and a saved cargo job.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tuning } from '../../src/play/economy.ts';
import { arrive, payout, readJob, startJob } from '../../src/play/missions.ts';
import type { Job, Offer } from '../../src/play/missions.ts';
import { CARGO_BANDS, cargoBlock, cargoFare, conditionAfter, conditionText, isDawn, loadedSpec, makeCargoOffers } from '../../src/play/cargo.ts';
import { describeSite, sitesOf } from '../../src/play/sites.ts';
import type { CargoGroup, JobsFile, Site } from '../../src/play/sites.ts';
import { parseServices } from '../../src/play/services.ts';
import { damageFrom } from '../../src/play/crash.ts';
import { upgradedSpec } from '../../src/play/workshop.ts';
import { VEHICLE_SPECS } from '../../src/vehicle/VehiclePhysics.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { rng } from '../../src/life/traffic.ts';
import { freshSave2, parseSave2 } from '../../src/play/save2.ts';

const read = <T>(f: string): T => JSON.parse(readFileSync(`public/data/kuching/${f}`, 'utf8')) as T;
const C = tuning('fares').cargo, K = tuning('cargo');

test('the price: RM 6 + 3.50 a km + RM 2 a load unit, to ten sen; x1.3 at dawn; tapered above 5 km as every kind', () => {
  assert.deepEqual([C.base, C.perKm, C.perLoadUnit, C.dawnFactor, C.dawnFromHour, C.dawnToHour], [6, 3.5, 2, 1.3, 5, 8]);
  assert.equal(cargoFare(2000, 3), 19);
  assert.equal(cargoFare(1000, 1), 11.5);
  assert.equal(cargoFare(2000, 3, true), 24.7);
  // (above 5 km two thirds a km: 10 km pays 5 + 5 x 0.6667)
  assert.equal(cargoFare(10_000, 2), Math.round((6 + 3.5 * (5 + 5 * 0.6667) + 4) * 10) / 10);
  assert.equal(cargoFare(10_000, 2, false, false), 45);
});

test('the dawn market run is from 05:00 to 08:00 game time', () => {
  for (const h of [5, 5.5, 7.99]) assert.ok(isDawn(h), `${h}`);
  for (const h of [0, 4.99, 8, 12, 23.5]) assert.ok(!isDawn(h), `${h}`);
});

test("a knock costs the load 10 % plus the damage the blow does; a run pays its fare times the load's condition, no tip", () => {
  assert.equal(conditionAfter(1, 0), 0.9);
  assert.equal(conditionAfter(1, damageFrom(6)), 0.76);
  assert.equal(conditionAfter(0.05, 0.5), 0);
  assert.equal(conditionText(0.764), '76 %');
  const offer: Offer = { id: 1, kind: 'cargo', from: { x: 0, z: 0, group: 'cargo' }, to: { x: 900, z: 0, group: 'food' }, approach: 300, trip: 2000, units: 3, fare: 19 };
  const job = startJob(offer);
  assert.equal(arrive(job), null);
  assert.equal(job.stage, 'dropoff');
  assert.equal(job.condition, 1, 'the load goes in whole');
  job.time = 30;
  assert.deepEqual(payout(job), { fare: 19, tip: 0, total: 19, onTime: true, streak: 0 });
  job.condition = conditionAfter(job.condition!, damageFrom(6));
  const knocked = payout(job);
  assert.equal(knocked.total, 14.4, 'RM 19 x 76 %');
  assert.equal(knocked.tip, 0);
  // (a streak raises no tip that is not there)
  assert.equal(payout(job, 5).total, 14.4);
});

test("a loaded pickup pulls and brakes worse: engine and brakes scaled by the load, on top of the upgrades; empty, the same spec", () => {
  const base = VEHICLE_SPECS.pickup;
  assert.equal(loadedSpec(base, 0), base);
  const two = loadedSpec(base, 2);
  assert.equal(two, loadedSpec(base, 2), 'made once');
  assert.ok(Object.isFrozen(two));
  assert.ok(Math.abs(two.engine - base.engine * (1 - 2 * K.engineLoss)) < 1e-9);
  assert.ok(Math.abs(two.brake - base.brake * (1 - 2 * K.brakeLoss)) < 1e-9);
  assert.equal(two.maxSpeed, base.maxSpeed);
  assert.equal(two.lateralGrip, base.lateralGrip);
  const full = loadedSpec(base, 99);
  assert.ok(Math.abs(full.engine - base.engine * (1 - K.maxUnits * K.engineLoss)) < 1e-9, 'never more than a full bed');
  const tuned = upgradedSpec('pickup', { engine: 1, brakes: 1, tyres: 0 }), loaded = loadedSpec(tuned, 4);
  assert.ok(Math.abs(loaded.engine - tuned.engine * (1 - 4 * K.engineLoss)) < 1e-9);
  assert.ok(loaded.engine > loadedSpec(base, 4).engine, 'an upgraded engine still pulls more');
});

test('the unlock: 5 jobs done, then a pickup at the wheel', () => {
  assert.equal(tuning('unlocks').cargoJobs, 5);
  assert.equal(cargoBlock(3, true), 'Opens after 5 jobs done: 2 to go.');
  assert.match(cargoBlock(5, false), /carried in a pickup/);
  assert.equal(cargoBlock(5, true), '');
});

test('services.json: the markets of the dawn run are a group of their own at the end; the cargo sources and homes are there', () => {
  const s = parseServices(read('services.json'));
  assert.equal(s.places.length, 1033); // (E8b: + 4 car rental offices, appended after the markets)
  const markets = s.byGroup.get('market') ?? [];
  assert.equal(markets.length, 5);
  assert.deepEqual(markets.map((m) => m.i), [1024, 1025, 1026, 1027, 1028], 'appended: every older place keeps its index');
  assert.equal(s.byGroup.get('cargo')?.length, 82);
  assert.ok((s.byGroup.get('flats')?.length ?? 0) + (s.byGroup.get('terrace')?.length ?? 0) > 300);
});

const graph = new RouteGraph(read<GraphFile>('drive-graph.json'));
const sites = sitesOf(read<JobsFile>('jobs.json')), services = parseServices(read('services.json'));
const as = (group: CargoGroup): Site[] => (services.byGroup.get(group) ?? []).map((q) => ({ x: q.x, z: q.z, group, street: q.street }));
const places = { sources: as('cargo'), markets: as('market'), drops: [...as('flats'), ...as('terrace'), ...sites.filter((s) => s.group === 'shop' || s.group === 'food')] };
const road = (ax: number, az: number, bx: number, bz: number) => graph.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: (e) => isStoppingEdge(graph, e) })?.length ?? null;

test('offers from Jalan Padungan: three loads, light to heavy, from a source to a home, shop or restaurant, each priced by its road trip', () => {
  const list = makeCargoOffers(places, 1100, 250, { rand: rng(3), road, hour: 12 });
  assert.equal(list.length, 3);
  list.forEach((o, i) => {
    assert.equal(o.kind, 'cargo');
    assert.equal(o.from.group, 'cargo');
    assert.ok(['flats', 'terrace', 'shop', 'food'].includes(o.to.group));
    assert.ok(o.units! >= CARGO_BANDS[i].units[0] && o.units! <= CARGO_BANDS[i].units[1], `units ${o.units}`);
    assert.equal(o.fare, cargoFare(o.trip, o.units!));
    assert.ok(!o.dawn);
  });
  assert.match(describeSite(list[0].from), /^a supplier(, |$)/);
});

test('at dawn a market run to a restaurant comes first, at x1.3; at midday none', () => {
  // (Stutong, by the market on Jalan Setia Raja)
  const dawn = makeCargoOffers(places, 3600, 4300, { rand: rng(1), road, hour: 6 });
  assert.ok(dawn[0]?.dawn, 'a dawn market run first');
  assert.equal(dawn[0].from.group, 'market');
  assert.equal(dawn[0].to.group, 'food');
  assert.equal(dawn[0].fare, cargoFare(dawn[0].trip, dawn[0].units!, true));
  assert.equal(describeSite({ ...dawn[0].from, street: '' }), 'a market');
  const noon = makeCargoOffers(places, 3600, 4300, { rand: rng(1), road, hour: 12 });
  assert.ok(noon.length > 0 && noon.every((o) => !o.dawn && o.from.group === 'cargo'));
});

test('a saved cargo job: kept whole with its units, dawn and condition; refused when bad; an old save still loads', () => {
  const offer = { id: 3, kind: 'cargo', from: { x: 10, z: 20, group: 'cargo', street: 'Jalan Padungan' }, to: { x: 500, z: 20, group: 'terrace', street: 'Jalan Ang Cheng Ho' }, approach: 200, trip: 900, units: 2, dawn: true, fare: 16.2 };
  const job = readJob({ offer, stage: 'dropoff', time: 12, crashes: 1, condition: 0.76 }) as Job;
  assert.ok(job);
  assert.equal(job.condition, 0.76);
  assert.equal(job.offer.units, 2);
  assert.equal(job.offer.dawn, true);
  assert.equal(job.offer.to.group, 'terrace');
  // (a drop-off leg saved without a condition is whole; the pick-up leg has none)
  assert.equal(readJob({ offer, stage: 'dropoff', time: 12, crashes: 0 })!.condition, 1);
  assert.equal(readJob({ offer, stage: 'pickup', time: 0, crashes: 0 })!.condition, undefined);
  assert.equal(readJob({ offer, stage: 'dropoff', time: 12, crashes: 0, condition: 7 })!.condition, 1);
  for (const units of [0, 2.5, K.maxUnits + 1, '2', undefined]) assert.equal(readJob({ offer: { ...offer, units }, stage: 'pickup', time: 0, crashes: 0 }), null, `units ${units}`);
  assert.equal(readJob({ offer: { ...offer, kind: 'delivery', from: { x: 1, z: 2, group: 'food' } }, stage: 'pickup', time: 0, crashes: 0 }), null, 'only cargo has units');
  assert.equal(readJob({ offer: { ...offer, soup: true }, stage: 'pickup', time: 0, crashes: 0 }), null);
  // through save v2: the job in hand comes back, and a save from before E4b (no cargo count) loads with none
  const s = freshSave2();
  s.activeJob = job;
  const back = parseSave2(JSON.stringify(s))!;
  assert.equal(back.activeJob?.offer.kind, 'cargo');
  assert.equal(back.activeJob?.condition, 0.76);
  const old = JSON.parse(JSON.stringify(freshSave2()));
  delete old.jobs.cargo; delete old.clean.cargo; old.jobs.delivery = 4;
  const loaded = parseSave2(JSON.stringify(old))!;
  assert.equal(loaded.jobs.cargo, 0);
  assert.equal(loaded.jobs.delivery, 4);
});
