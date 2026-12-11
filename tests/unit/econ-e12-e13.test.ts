// E12 x E13 (after merging the regulars into the city's calendar): a regular's contract order to or from a running city
// event's place gets the event surge on the contract fare, inside the x2 cap; with no event (the automated date) it is
// unchanged. A durian load (E12b) is cargo but never counts toward a regulars contract: three durian drops at one place
// make no offer, three ordinary cargo drops there do (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { tuning } from '../../src/play/economy.ts';
import { readJob, sen } from '../../src/play/missions.ts';
import type { Job, Offer } from '../../src/play/missions.ts';
import { EVENT_PLACES, eventOrder, runningEvents, siteOf } from '../../src/play/events.ts';
import { EventsDesk } from '../../src/play/eventsDesk.ts';
import { countsForRegulars } from '../../src/play/durian.ts';
import { acceptContract, contractFare, contractJob, delivered, emptyRegulars, propose } from '../../src/play/regulars.ts';
import type { Site } from '../../src/play/sites.ts';
import { FIXED_DATE } from '../../src/world/icons/calendar.ts';

const FAIR_DAY = '2026-07-30';
const fair = EVENT_PLACES.find((e) => e.id === 'food-fair')!;
const [fx, fz] = siteOf(fair).points[0];
const AT_FAIR: Site = { x: fx + 40, z: fz, group: 'office', street: 'Jalan Padungan' };
const FAR: Site = { x: fx + 4000, z: fz + 3000, group: 'office', street: 'Jalan Jauh' };
const CAFE: Site = { x: fx + 900, z: fz, group: 'food', street: 'Jalan Makan' };

/** Today's order of a contract agreed with `place` (from CAFE, 1200 m). */
function order(place: Site): Offer {
  const s = emptyRegulars();
  propose(s, place, CAFE, 1200, 0);
  const c = acceptContract(s, 0)!;
  return contractJob(c, 0, 300);
}

test('a contract order to the Food Fair while it runs: x1.25 on the contract fare, inside the x2 cap, kept in a save', () => {
  const running = runningEvents(FAIR_DAY, 19);
  assert.ok(running.includes(fair));
  const o = order(AT_FAIR), q = eventOrder(o, running);
  assert.equal(o.fare, contractFare(1200));
  assert.equal(q.event, 'food-fair');
  assert.equal(q.regular, o.regular);
  assert.equal(q.fare, sen(o.fare * tuning('events').factor));
  const plain = o.fare / tuning('regulars').fareFactor;
  assert.ok(q.fare <= plain * tuning('surge').max + 0.01, 'inside the x2 cap of the plain delivery fare');
  assert.ok(Math.abs(q.fare / plain - tuning('regulars').fareFactor * tuning('events').factor) < 0.02, 'x1.1 x 1.25');
  // (from the fair counts too: the contract's restaurant at the fair)
  const from = eventOrder({ ...o, from: AT_FAIR, to: FAR }, running);
  assert.equal(from.event, 'food-fair');
  const job = readJob({ offer: q, stage: 'pickup', time: 0, crashes: 0 }) as Job;
  assert.deepEqual([job.offer.event, job.offer.regular, job.offer.fare], ['food-fair', q.regular, q.fare]);
});

test('no surge away from the event, with no event running, or for a job that is not a contract order', () => {
  const running = runningEvents(FAIR_DAY, 19);
  const far = order(FAR);
  assert.equal(eventOrder(far, running), far);
  assert.deepEqual(runningEvents(FIXED_DATE, 19), []);
  const at = order(AT_FAIR);
  assert.equal(eventOrder(at, runningEvents(FIXED_DATE, 19)), at, 'the automated date: unchanged');
  const plain: Offer = { ...at, regular: undefined };
  delete plain.regular;
  assert.equal(eventOrder(plain, running), plain, 'an ordinary delivery is not surged here (Food Fair deliveries are priced at the fair)');
  const already: Offer = { ...at, event: 'food-fair' };
  assert.equal(eventOrder(already, running), already, 'never twice');
});

test('the events desk hands Play the surged order on a Food Fair evening, and the same order otherwise', () => {
  let hour = 19;
  const host = { hour: () => hour, graphs: () => [], traffic: () => undefined, changed: () => {}, toast: () => {} };
  const desk = new EventsDesk(host, FAIR_DAY);
  desk.refresh();
  const o = order(AT_FAIR);
  assert.equal(desk.contractOrder(o).event, 'food-fair');
  hour = 10;
  desk.refresh();
  assert.equal(desk.contractOrder(o), o, 'before the fair opens');
  const none = new EventsDesk(host, FIXED_DATE);
  hour = 19;
  none.refresh();
  assert.equal(none.contractOrder(o), o);
});

test('a durian load never counts toward a regulars contract; ordinary cargo does', () => {
  const place: Site = { x: 300, z: 300, group: 'food', street: 'Jalan Makan' };
  const load = (durian: boolean): Offer => ({ id: 1, kind: 'cargo', from: { x: 0, z: 0, group: 'fruit' }, to: place, approach: 100, trip: 900, units: 3, fare: 15, ...(durian ? { durian: true } : {}) });
  assert.equal(countsForRegulars(load(true)), false);
  assert.equal(countsForRegulars(load(false)), true);
  assert.equal(countsForRegulars({ ...order(AT_FAIR) }), true, 'a contract order still counts its day');
  // (Play: `if (countsForRegulars(job.offer)) regularsDesk.paid(job)`, and paid() calls delivered() for a non-contract job)
  const drop = (s: ReturnType<typeof emptyRegulars>, o: Offer) => countsForRegulars(o) && delivered(s, o.to, o.kind, o.regular !== undefined);
  const durianOnly = emptyRegulars();
  const offers = [1, 2, 3, 4].map(() => drop(durianOnly, load(true)));
  assert.deepEqual(offers, [false, false, false, false]);
  assert.deepEqual(durianOnly.counts, {}, 'not even counted');
  const cargo = emptyRegulars();
  assert.deepEqual([1, 2, 3].map(() => drop(cargo, load(false))), [false, false, true]);
});
