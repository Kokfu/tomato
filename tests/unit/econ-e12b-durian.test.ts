// PLAN_ECONOMY.md E12b: durian season runs. The season (1 Nov-31 Dec), the fruit sellers (by category and street only),
// a durian offer on the real map data (from a fruit seller or a market to a home or a restaurant, priced as cargo), never
// to a hotel (whatever places it is given, from anywhere), and a knock lowering its pay by the condition lost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tuning } from '../../src/play/economy.ts';
import { arrive, payout, startJob } from '../../src/play/missions.ts';
import { cargoFare, conditionAfter } from '../../src/play/cargo.ts';
import { DURIAN_TO, durianOffer, durianSeason, fruitSellers } from '../../src/play/durian.ts';
import { describeSite, sitesOf } from '../../src/play/sites.ts';
import type { CargoGroup, JobsFile, Site } from '../../src/play/sites.ts';
import { parseServices } from '../../src/play/services.ts';
import { damageFrom } from '../../src/play/crash.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { rng } from '../../src/life/traffic.ts';
import { FIXED_DATE } from '../../src/world/icons/calendar.ts';

const read = <T>(f: string): T => JSON.parse(readFileSync(`public/data/kuching/${f}`, 'utf8')) as T;
const D = tuning('durian');
const graph = new RouteGraph(read<GraphFile>('drive-graph.json'));
const road = (ax: number, az: number, bx: number, bz: number) => graph.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: (e) => isStoppingEdge(graph, e) })?.length ?? null;
const sites = sitesOf(read<JobsFile>('jobs.json')), services = parseServices(read('services.json'));
const as = (group: CargoGroup): Site[] => (services.byGroup.get(group) ?? []).map((q) => ({ x: q.x, z: q.z, group, street: q.street }));
const sellers = [...fruitSellers(), ...as('market')];
// (the cargo drops, and every hotel as well: the offer must never pick one)
const drops = [...as('flats'), ...as('terrace'), ...sites.filter((s) => s.group === 'shop' || s.group === 'food' || s.group === 'stay')];

test('the season: 1 November to 31 December every year, the automated browser\'s date in it', () => {
  assert.deepEqual([D.units, D.nearM, D.tripMin, D.tripMax], [3, 3000, 600, 4000]);
  assert.equal(durianSeason('2026-10-31'), false);
  assert.equal(durianSeason('2026-11-01'), true);
  assert.equal(durianSeason(FIXED_DATE), true);
  assert.equal(durianSeason('2026-12-31'), true);
  assert.equal(durianSeason('2027-01-01'), false);
  assert.equal(durianSeason('2027-07-30'), false);
});

test('the fruit sellers: eleven mapped places, by category and street only', () => {
  const f = fruitSellers();
  // (lane 1b: rebuilt from the whole city's data-src; the old north-only extract gave eight, none in the south)
  assert.equal(f.length, 11);
  assert.equal(f.filter((s) => s.z > 3500).length, 3);
  assert.ok(f.every((s) => s.group === 'fruit' && !s.name));
  assert.equal(describeSite(f.find((s) => s.street === 'Jalan Padungan')!), 'a fruit seller, Jalan Padungan');
  assert.equal(describeSite({ ...f[0], street: '' }), 'a fruit seller');
});

test('a durian load from Jalan Padungan: 3 units from a fruit seller or a market to a home or a restaurant, priced as cargo', () => {
  const o = durianOffer(sellers, drops, 1100, 250, { road, rand: rng(3), nextId: 7 })!;
  assert.ok(o);
  assert.equal(o.kind, 'cargo');
  assert.equal(o.durian, true);
  assert.equal(o.id, 7);
  assert.equal(o.units, 3);
  assert.ok(['fruit', 'market'].includes(o.from.group));
  assert.ok(DURIAN_TO.includes(o.to.group));
  assert.equal(o.fare, cargoFare(o.trip, 3));
  assert.ok(!o.dawn);
  assert.ok(Math.hypot(o.from.x - 1100, o.from.z - 250) <= D.nearM);
});

test('never to a hotel: 300 offers from all over the map, none to a hotel; given only hotels, no offer', () => {
  assert.deepEqual([...DURIAN_TO], ['flats', 'terrace', 'food']);
  const rand = rng(11);
  let n = 0;
  for (let i = 0; i < 300; i++) {
    const [x, z] = [[1100, 250], [-200, 100], [2000, 700], [-2500, 300], [1300, 1900], [600, 1200]][i % 6];
    const o = durianOffer(sellers, drops, x + (rand() - 0.5) * 600, z + (rand() - 0.5) * 600, { road, rand, nextId: i, tries: 3 });
    if (!o) continue;
    n++;
    assert.notEqual(o.to.group, 'stay', `offer ${i}`);
    assert.ok(DURIAN_TO.includes(o.to.group));
  }
  assert.ok(n > 150, `${n} offers made`);
  assert.equal(durianOffer(sellers, sites.filter((s) => s.group === 'stay'), 1100, 250, { road, rand: rng(1), nextId: 1 }), null);
});

test('a knock lowers its pay by the condition lost: the fare times what is left', () => {
  const o = durianOffer(sellers, drops, 1100, 250, { road, rand: rng(3), nextId: 1 })!;
  const job = startJob(o);
  assert.equal(arrive(job), null);
  assert.equal(job.condition, 1);
  job.time = 30;
  assert.equal(payout(job).total, o.fare, 'whole: the whole fare');
  job.condition = conditionAfter(job.condition!, damageFrom(6));
  assert.equal(job.condition, 0.76);
  const paid = payout(job);
  assert.equal(paid.total, Math.round(o.fare * 0.76 * 10) / 10);
  assert.equal(paid.tip, 0);
  job.condition = conditionAfter(job.condition!, damageFrom(10));
  assert.ok(payout(job).total < paid.total, 'a second knock costs more');
});

test('no durian offer when no seller is within reach', () => {
  assert.equal(durianOffer(sellers, drops, 30000, 30000, { road, rand: rng(1), nextId: 1 }), null);
});
