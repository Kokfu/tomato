// PLAN_ECONOMY.md E13, regulars (src/play/regulars.ts): the Done-when (a third delivery to one place offers a contract;
// its job appears at the start of the next game day; five days done pay the retainer once; a missed day ends the
// contract without a charge; an open contract survives a reload), plus at most two at once, the deliveries that count,
// the offer withdrawn, the contract's job read back as a job in hand, the restaurant found on the real map, the save
// read strictly, the flag and the tuning checks (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseEconomy, tuning } from '../../src/play/economy.ts';
import {
  acceptContract, contractDone, contractFare, contractJob, declineContract, delivered, due, dueToday, emptyRegulars, newDay, pickSource, placeKey, propose,
  readRegulars,
} from '../../src/play/regulars.ts';
import type { Regulars } from '../../src/play/regulars.ts';
import { fareFor, payout, readJob, sen, startJob, arrive } from '../../src/play/missions.ts';
import { freshSave2, parseSave2 } from '../../src/play/save2.ts';
import { parseFlags } from '../../src/flags.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { describeSite, sitesOf } from '../../src/play/sites.ts';
import type { JobsFile, Site } from '../../src/play/sites.ts';
import { rng } from '../../src/life/traffic.ts';

const DATA = 'public/data/kuching';
const graph = new RouteGraph(JSON.parse(readFileSync(`${DATA}/drive-graph.json`, 'utf8')) as GraphFile);
const stopping = (e: number) => isStoppingEdge(graph, e);
const road = (ax: number, az: number, bx: number, bz: number) => graph.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null;
const sites: Site[] = sitesOf(JSON.parse(readFileSync(`${DATA}/jobs.json`, 'utf8')) as JobsFile);
const R = tuning('regulars');

const OFFICE: Site = { x: 120, z: -80, group: 'office', street: 'Jalan Test' };
const SCHOOL: Site = { x: 900, z: 400, group: 'school' };
const CAFE: Site = { x: 500, z: -80, group: 'food', street: 'Jalan Makan' };

/** Three deliveries to `place` and the offer it makes (on game day `day`). */
function threeTo(s: Regulars, place: Site, day: number) {
  assert.equal(delivered(s, place, 'delivery'), false);
  assert.equal(delivered(s, place, 'express'), false);
  assert.equal(delivered(s, place, 'courier'), true);
  return propose(s, place, CAFE, 1200, day);
}

/** A contract agreed on `day` (its first order on `day + 1`). */
function agreed(s: Regulars, place: Site, day: number) {
  threeTo(s, place, day);
  const c = acceptContract(s, day);
  assert.ok(c);
  return c!;
}

test('the tuning: three deliveries, five days, the fare x1.1, RM 10 retainer, at most two contracts', () => {
  assert.deepEqual([R.deliveries, R.days, R.fareFactor, R.retainer, R.maxOpen], [3, 5, 1.1, 10, 2]);
  const raw = JSON.parse(readFileSync('src/play/economy.json', 'utf8'));
  assert.throws(() => parseEconomy({ ...raw, regulars: { ...raw.regulars, fromMinM: 3000 } }), /fromMinM/);
  assert.throws(() => parseEconomy({ ...raw, regulars: { ...raw.regulars, days: 4.5 } }), /whole/);
  assert.throws(() => parseEconomy({ ...raw, regulars: { ...raw.regulars, fareFactor: 0.9 } }), /fareFactor/);
  assert.throws(() => parseEconomy({ ...raw, regulars: { ...raw.regulars, extra: 1 } }), /not a known value/);
});

test('Done-when: a third delivery to one place offers a contract (deliveries of any kind; fares and the contract\'s own orders do not count)', () => {
  const s = emptyRegulars();
  assert.equal(delivered(s, OFFICE, 'taxi'), false);
  assert.equal(delivered(s, OFFICE, 'ride'), false);
  assert.equal(s.counts[placeKey(OFFICE)], undefined);
  assert.equal(delivered(s, OFFICE, 'delivery'), false);
  // (the same place a few decimetres off, as a courier drop and a delivery give it)
  assert.equal(delivered(s, { x: OFFICE.x + 0.3, z: OFFICE.z - 0.2 }, 'cargo'), false);
  assert.equal(delivered(s, SCHOOL, 'delivery'), false);
  assert.equal(delivered(s, OFFICE, 'delivery', true), false, 'a contract order does not count');
  assert.equal(delivered(s, OFFICE, 'courier'), true, 'the third');
  const o = propose(s, OFFICE, CAFE, 1200, 4);
  assert.deepEqual({ ...o }, { place: OFFICE, from: CAFE, trip: 1200, fare: sen(fareFor('delivery', 1200) * 1.1), day: 4 });
  // (while it waits, no second offer anywhere)
  for (let i = 0; i < 3; i++) assert.equal(delivered(s, SCHOOL, 'delivery'), false);
  // (no: the place counts from nothing again)
  assert.equal(declineContract(s), true);
  assert.equal(s.offer, null);
  assert.equal(s.counts[placeKey(OFFICE)], undefined);
  assert.equal(delivered(s, SCHOOL, 'delivery'), true, 'the school, delivered to four times, offers once the office\'s offer is gone');
});

test('the contract\'s fare: the normal delivery fare x1.1, with the long-trip taper', () => {
  for (const m of [400, 1200, 3000, 8000]) assert.equal(contractFare(m), sen(fareFor('delivery', m) * 1.1));
  assert.equal(contractFare(8000, false), sen(fareFor('delivery', 8000, false) * 1.1));
  assert.ok(contractFare(1500) > fareFor('delivery', 1500));
});

test('Done-when: its job appears at the start of the next game day, once a day, to be done before the next day starts', () => {
  const s = emptyRegulars(), c = agreed(s, OFFICE, 7);
  assert.deepEqual({ start: c.start, done: c.done, last: c.last }, { start: 8, done: 0, last: 7 });
  assert.equal(due(c, 7), false, 'not on the day it was agreed');
  assert.deepEqual(dueToday(s, 7), []);
  const r = newDay(s, 8);
  assert.deepEqual(r.missed, []);
  assert.deepEqual(r.due, [c]);
  assert.equal(due(c, 8), true);
  const job = contractJob(c, 0, 250);
  assert.deepEqual({ kind: job.kind, from: job.from, to: job.to, trip: job.trip, fare: job.fare, regular: job.regular }, { kind: 'delivery', from: CAFE, to: OFFICE, trip: 1200, fare: c.fare, regular: c.id });
  assert.deepEqual(contractDone(s, c.id, 8), { contract: c, retainer: 0, finished: false });
  assert.equal(due(c, 8), false, 'done for today');
  assert.equal(contractDone(s, c.id, 8), null, 'a second order the same day counts nothing');
  assert.deepEqual(newDay(s, 9).due, [c]);
});

test('Done-when: five days done pay the retainer once, and the contract closes', () => {
  const s = emptyRegulars(), c = agreed(s, OFFICE, 0);
  let retainers = 0;
  for (let d = 1; d <= 5; d++) {
    assert.deepEqual(newDay(s, d).missed, []);
    const r = contractDone(s, c.id, d)!;
    assert.equal(r.contract.done, d);
    retainers += r.retainer;
    assert.equal(r.finished, d === 5);
  }
  assert.equal(retainers, 10);
  assert.deepEqual(s.open, []);
  assert.equal(s.finished, 1);
  // (nothing more: the contract is gone, a further order would pay as any delivery)
  assert.deepEqual(newDay(s, 6), { missed: [], due: [], withdrawn: null });
  assert.equal(contractDone(s, c.id, 6), null);
});

test('Done-when: a missed day ends the contract without a charge (nothing taken, nothing more paid)', () => {
  const s = emptyRegulars(), c = agreed(s, OFFICE, 2);
  newDay(s, 3);
  contractDone(s, c.id, 3);
  newDay(s, 4); // (day 4's order is not done)
  const before = JSON.stringify(freshSave2());
  const r = newDay(s, 5);
  assert.deepEqual(r.missed.map((q) => q.id), [c.id]);
  assert.deepEqual(s.open, []);
  assert.equal(s.missed, 1);
  assert.equal(contractDone(s, c.id, 5), null);
  // (the rules hold no money: nothing to charge; the place counts from nothing again)
  assert.equal(JSON.stringify(freshSave2()), before);
  assert.equal(s.counts[placeKey(OFFICE)], undefined);
  // (a day slept through or two midnights in one: the first missed day ends it as well)
  const t = emptyRegulars(), d = agreed(t, SCHOOL, 0);
  assert.deepEqual(newDay(t, 2).missed.map((q) => q.id), [d.id], 'never started: day 1 missed');
});

test('a job taken late in its day and paid after midnight: the day is missed, the order is paid as any delivery', () => {
  const s = emptyRegulars(), c = agreed(s, OFFICE, 0);
  newDay(s, 1);
  assert.equal(newDay(s, 2).missed.length, 1);
  assert.equal(contractDone(s, c.id, 2), null);
});

test('at most two contracts at once: a third place offers only when one ends', () => {
  const s = emptyRegulars();
  const a = agreed(s, OFFICE, 0);
  const b = agreed(s, SCHOOL, 0);
  const third: Site = { x: -400, z: 300, group: 'shop' };
  for (let i = 0; i < 4; i++) assert.equal(delivered(s, third, 'delivery'), false, 'full');
  // (an offer made before the second was agreed cannot be taken over the limit)
  s.offer = { place: third, from: CAFE, trip: 900, fare: contractFare(900), day: 0 };
  assert.equal(acceptContract(s, 0), null);
  s.offer = null;
  // (one ends: the next delivery there offers; the same place twice never)
  for (let d = 1; d <= 5; d++) { newDay(s, d); contractDone(s, b.id, d); if (d < 5) contractDone(s, a.id, d); }
  assert.deepEqual(s.open.map((q) => q.id), [a.id]);
  assert.equal(delivered(s, OFFICE, 'delivery'), false, 'a place with a contract running');
  assert.equal(delivered(s, third, 'delivery'), true);
});

test('an offer not answered is withdrawn when the day after it ends', () => {
  const s = emptyRegulars();
  threeTo(s, OFFICE, 3);
  assert.equal(newDay(s, 4).withdrawn, null, 'one made late in a day can be answered the next');
  assert.ok(s.offer);
  assert.equal(newDay(s, 5).withdrawn?.place, OFFICE);
  assert.equal(s.offer, null);
  assert.equal(acceptContract(s, 5), null);
});

test('Done-when: an open contract (and an offer, and the counts) survive a reload; the save is read strictly', () => {
  const s = freshSave2();
  assert.deepEqual(s.regulars, emptyRegulars());
  s.day = 6;
  const c = agreed(s.regulars, OFFICE, 5);
  newDay(s.regulars, 6);
  contractDone(s.regulars, c.id, 6);
  threeTo(s.regulars, SCHOOL, 6);
  delivered(s.regulars, CAFE, 'cargo');
  const back = parseSave2(JSON.stringify(s))!;
  assert.deepEqual(back.regulars, s.regulars);
  assert.equal(due(back.regulars.open[0], 7), true);
  // (a save from before E13: none; damaged values dropped one by one)
  const old = JSON.parse(JSON.stringify(s));
  delete old.regulars;
  assert.deepEqual(parseSave2(JSON.stringify(old))!.regulars, emptyRegulars());
  const bad = JSON.parse(JSON.stringify(s));
  bad.regulars.counts = { 'nope': 2, '1,2': 500, '3,4': 2 };
  bad.regulars.open.push({ ...bad.regulars.open[0], id: 9, place: { x: 1, z: 2, group: 'castle' } });
  bad.regulars.open[0].done = 5;
  bad.regulars.offer.fare = -1;
  const r = parseSave2(JSON.stringify(bad))!.regulars;
  assert.deepEqual(r.counts, { '3,4': 2 });
  assert.deepEqual(r.open, []);
  assert.equal(r.offer, null);
  // (more contracts than allowed, two at one place, a start in the future: dropped)
  assert.equal(readRegulars({ open: [s.regulars.open[0], { ...s.regulars.open[0], id: 2 }] }, 6).open.length, 1);
  assert.equal(readRegulars({ open: [{ ...s.regulars.open[0], start: 20, last: 19 }] }, 6).open.length, 0);
  assert.ok(readRegulars({ open: [s.regulars.open[0]], next: 1 }, 6).next > c.id, 'ids are never given out twice');
  assert.deepEqual(readRegulars('junk'), emptyRegulars());
});

test('a contract\'s order in hand survives a reload as a delivery with its contract, and pays the contract\'s fare and a delivery tip', () => {
  const s = emptyRegulars(), c = agreed(s, OFFICE, 0);
  const job = startJob(contractJob(c, 0, 300));
  const back = readJob(JSON.parse(JSON.stringify(job)))!;
  assert.equal(back.offer.regular, c.id);
  assert.equal(back.offer.fare, c.fare);
  assert.equal(arrive(back), null);
  back.time = 1;
  const pay = arrive(back)!;
  assert.deepEqual(pay, payout(back));
  assert.equal(pay.fare, c.fare);
  assert.ok(pay.tip > 0);
  // (only a delivery is a contract's order; never with a laksa bowl)
  assert.equal(readJob({ ...JSON.parse(JSON.stringify(job)), offer: { ...job.offer, kind: 'taxi' } }), null);
  assert.equal(readJob({ ...JSON.parse(JSON.stringify(job)), offer: { ...job.offer, soup: true } }), null);
  assert.equal(readJob({ ...JSON.parse(JSON.stringify(job)), offer: { ...job.offer, regular: 1.5 } }), null);
});

test('on the real map: a restaurant 300-1500 m from the place, reached by road, the same each day', () => {
  const rand = rng(13);
  const places = sites.filter((q) => ['office', 'school', 'care', 'stay', 'shop'].includes(q.group)).slice(0, 60);
  let found = 0;
  for (const p of places) {
    const src = pickSource(p, sites, road, rand);
    if (!src) continue;
    found++;
    assert.equal(src.from.group, 'food');
    const d = Math.hypot(src.from.x - p.x, src.from.z - p.z);
    assert.ok(d >= R.fromMinM && d <= R.fromMaxM, `${d}`);
    assert.equal(src.trip, road(src.from.x, src.from.z, p.x, p.z));
    assert.match(describeSite(src.from), /^a restaurant(, .+)?$/);
  }
  assert.ok(found >= 50, `${found} of 60 places found a restaurant`);
  assert.equal(pickSource({ x: 90_000, z: 90_000, group: 'office' }, sites, road, rand), null);
});

test('the counts stay small: at most 200 places, the oldest dropped first', () => {
  const s = emptyRegulars();
  for (let i = 0; i < 260; i++) delivered(s, { x: i * 10, z: 0 }, 'delivery');
  assert.equal(Object.keys(s.counts).length, 200);
  assert.equal(s.counts['0,0'], undefined);
  assert.equal(s.counts['2590,0'], 1);
});

test('the flag: on by default, off with ?regulars=0 and with ?econ=0', () => {
  assert.equal(parseFlags('').regulars, true);
  assert.equal(parseFlags('?regulars=0').regulars, false);
  assert.equal(parseFlags('?econ=0').regulars, false);
  assert.match(readFileSync('docs/FLAGS.md', 'utf8'), /\| `regulars` \|/);
});
