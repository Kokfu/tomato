// PLAN_ECONOMY.md E12a: the city's calendar in the job list. The event table (every entry a calendar event, its places
// near a road, its closed streets found on the drive graph), which events run on a date and hour, the event surge inside
// the x2 cap, the closures kept out of every route, the Food Fair's deliveries and the crowd's rides home, a saved event
// job, and the automated browser's date (no event: nothing changes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tuning } from '../../src/play/economy.ts';
import { fareFor, readJob, sen } from '../../src/play/missions.ts';
import type { Job, Offer } from '../../src/play/missions.ts';
import {
  EVENT_PLACES, calendarOf, closingEvents, closureEdges, crowdEvents, eventAt, eventOffers, eventSite, runningEvents, siteOf, toOrFrom,
} from '../../src/play/events.ts';
import { EventsDesk } from '../../src/play/eventsDesk.ts';
import { surgeFor, surgeOffer, surgeText } from '../../src/play/rides.ts';
import { FIXED_DATE } from '../../src/world/icons/calendar.ts';
import { sitesOf } from '../../src/play/sites.ts';
import type { JobsFile, Site } from '../../src/play/sites.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { rng } from '../../src/life/traffic.ts';

const read = <T>(f: string): T => JSON.parse(readFileSync(`public/data/kuching/${f}`, 'utf8')) as T;
const E = tuning('events');
const graph = new RouteGraph(read<GraphFile>('drive-graph.json'));
const stopping = (e: number) => isStoppingEdge(graph, e);
const road = (ax: number, az: number, bx: number, bz: number) => graph.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null;
const sites = sitesOf(read<JobsFile>('jobs.json'));
const byId = (id: string) => EVENT_PLACES.find((e) => e.id === id)!;
const FAIR_DAY = '2026-07-30', COUNTDOWN = '2026-12-31', PARADE = '2026-12-05';

test('the numbers: x1.25 inside the x2 cap, 400 m round the place, an hour of crowd rides', () => {
  assert.deepEqual([E.factor, E.placeM, E.crowdHours, E.fairOffers, E.crowdOffers], [1.25, 400, 1, 2, 2]);
});

test('every event place is a calendar event with a place near a public road; every closed street is on the drive graph', () => {
  for (const p of EVENT_PLACES) {
    assert.ok(calendarOf(p.id), `${p.id} is in calendar.ts`);
    assert.ok(p.at.length > 0, p.id);
    const [x, z] = siteOf(p).points[0];
    const snap = graph.snap(x, z, 160, undefined, stopping)[0];
    assert.ok(snap, `${p.id}: a road within 160 m of its first point`);
    if (p.closes.length) {
      assert.ok(p.within, `${p.id}: a closure has a footprint`);
      const edges = closureEdges(graph, p);
      for (const c of p.closes) assert.ok(edges.some((e) => graph.nameOf(e) === c.road), `${p.id}: ${c.road} found in its footprint`);
    }
  }
});

test('which events run: the Food Fair 17:00-23:00 from 22 Jul to 16 Aug 2026; nothing on the automated browser\'s date', () => {
  assert.deepEqual(runningEvents(FAIR_DAY, 18).map((e) => e.id), ['food-fair']);
  assert.deepEqual(runningEvents(FAIR_DAY, 16.5), []);
  assert.deepEqual(runningEvents(FAIR_DAY, 23), []);
  assert.deepEqual(runningEvents('2026-07-21', 18), []);
  assert.deepEqual(runningEvents('2026-08-16', 22.9).map((e) => e.id), ['food-fair']);
  for (let h = 0; h < 24; h += 0.25) {
    assert.deepEqual(runningEvents(FIXED_DATE, h), [], `nothing at ${h} on ${FIXED_DATE}`);
    assert.deepEqual(closingEvents(FIXED_DATE, h), []);
    assert.deepEqual(crowdEvents(FIXED_DATE, h), []);
  }
});

test('closures: the countdown from 16:00 to 02:00 next day; the parade 19:00-21:00 only; the Food Fair closes nothing', () => {
  assert.deepEqual(closingEvents(COUNTDOWN, 15.9), []);
  assert.deepEqual(closingEvents(COUNTDOWN, 16).map((e) => e.id), ['new-year-countdown']);
  assert.deepEqual(closingEvents('2027-01-01', 1.5).map((e) => e.id), ['new-year-countdown']);
  assert.deepEqual(closingEvents('2027-01-01', 2), []);
  assert.deepEqual(runningEvents(PARADE, 18.9).map((e) => e.id), ['christmas-parade']);
  assert.deepEqual(closingEvents(PARADE, 18.9), [], 'the parade gathers from 18:45; traffic is affected 19:00-21:00');
  assert.deepEqual(closingEvents(PARADE, 20).map((e) => e.id), ['christmas-parade']);
  assert.deepEqual(closingEvents(FAIR_DAY, 20), []);
  const edges = closureEdges(graph, byId('new-year-countdown'));
  const names = new Set(edges.map((e) => graph.nameOf(e)));
  assert.deepEqual([...names].sort(), ['Jalan Gambier', 'Jalan Main Bazaar', 'Jalan Market', 'Lebuh Jawa']);
  // (inside its footprint only: Jalan Padungan of the parade stops 1 km from its middle)
  const parade = closureEdges(graph, byId('christmas-parade')), w = siteOf(byId('christmas-parade')).within!;
  const padungan = graph.names.indexOf('Jalan Padungan');
  let outside = 0;
  for (let e = 0; e < graph.edgeCount; e++) if (graph.ename[e] === padungan && !parade.includes(e)) outside++;
  assert.ok(outside > 0, 'some of Jalan Padungan stays open');
  for (const e of parade) { const p = graph.epts[e]; assert.ok(Math.hypot(p[0] - w[0], p[1] - w[1]) < w[2] + 400); }
});

test('crowd rides home: the hour after the parade, the regatta day and the countdown (02:00-03:00 on 1 January)', () => {
  assert.deepEqual(crowdEvents(PARADE, 21.4), []);
  assert.deepEqual(crowdEvents(PARADE, 21.5).map((e) => e.id), ['christmas-parade']);
  assert.deepEqual(crowdEvents(PARADE, 22.5), []);
  assert.deepEqual(crowdEvents('2026-10-31', 18.2).map((e) => e.id), ['sarawak-regatta']);
  assert.deepEqual(crowdEvents('2027-01-01', 2.5).map((e) => e.id), ['new-year-countdown']);
  assert.deepEqual(crowdEvents(FAIR_DAY, 23.5), [], 'the Food Fair has no crowd rides (deliveries instead)');
});

test('the event surge: x1.25 on top of the hour and the places, held to x2 (and to the rating\'s cap)', () => {
  const plain = surgeFor({ rain: 0, hour: 12, trip: 3000 });
  const ev = surgeFor({ rain: 0, hour: 12, trip: 3000, event: true });
  assert.equal(plain.factor, 1);
  assert.equal(ev.factor, 1.25);
  assert.deepEqual(ev.why, ['event']);
  assert.equal(surgeText(ev.factor, ev.why), 'x1.25 · city event');
  // evening rush and near a mall: 1.3 x 1.15 x 1.25 = 1.87
  assert.equal(surgeFor({ rain: 0, hour: 18, trip: 3000, near: 'mall', event: true }).factor, 1.85);
  // night and full rain: 1.6 x 1.2 x 1.25 = 2.4 -> the x2 cap
  const top = surgeFor({ rain: 1, hour: 21, trip: 3000, event: true });
  assert.equal(top.factor, 2);
  assert.ok(top.capped);
  assert.equal(surgeFor({ rain: 0, hour: 12, trip: 3000, event: true, cap: 1.1 }).factor, 1.1);
  const o: Offer = { id: 1, kind: 'ride', from: { x: 0, z: 0, group: 'food' }, to: { x: 900, z: 0, group: 'stay' }, approach: 100, trip: 2500, fare: 0 };
  surgeOffer(o, { rain: 0, hour: 12 }, [], [], undefined, false, true);
  assert.equal(o.surge, 1.25);
  assert.equal(o.fare, sen(fareFor('ride', 2500) * 1.25));
});

test('rides to and from the Food Fair\'s place take the surge; one 1 km away does not', () => {
  const fair = [byId('food-fair')], [fx, fz] = siteOf(fair[0]).points[0];
  const at = (x: number, z: number): Site => ({ x, z, group: 'food' });
  assert.equal(eventAt(fx + 150, fz, fair)?.id, 'food-fair');
  assert.equal(toOrFrom({ from: at(fx - 3000, fz), to: at(fx + 100, fz + 100) }, fair)?.id, 'food-fair', 'to it');
  assert.equal(toOrFrom({ from: at(fx + 100, fz), to: at(fx - 3000, fz) }, fair)?.id, 'food-fair', 'from it');
  assert.equal(toOrFrom({ from: at(fx + 1000, fz), to: at(fx - 3000, fz) }, fair), null);
  assert.equal(toOrFrom({ from: at(fx, fz), to: at(fx, fz) }, []), null, 'no event running: none');
});

test('closed streets are in no route: blocked edges are never used nor ended on, and unblocking restores the route', () => {
  const ev = byId('new-year-countdown'), edges = closureEdges(graph, ev), shut = new Set(edges);
  assert.ok(edges.length >= 8, `${edges.length} edges`);
  // across the old town (west of the padang, Jalan Padungan, the Main Bazaar's back streets): each way uses the closed
  // streets without the closure. (A start or an end whose only way out is a closed street has no route while it lasts:
  // offers are not made to such places, docs/economy/e12/NOTES.md)
  const trips: [number, number, number, number][] = [[-800, 100, 1100, 250], [-800, 100, -150, 200], [1100, 250, 300, 100], [300, 100, -800, 100], [500, 300, 300, 100]];
  const before = trips.map(([a, b, c, d]) => graph.route(a, b, c, d, { endEdge: stopping }));
  assert.ok(before.every((r) => r && r.edges.some((e) => shut.has(e))), 'without the closure each route uses those streets');
  graph.block('event:test', edges);
  try {
    assert.ok(graph.isBlocked(edges[0]));
    for (const [a, b, c, d] of trips) {
      const r = graph.route(a, b, c, d, { endEdge: stopping });
      assert.ok(r, 'still a way round');
      assert.ok(!r!.edges.some((e) => shut.has(e)), 'no closed street');
    }
    // a destination on a closed street ends on an open one near it (or has no route while it is shut in)
    for (const e of edges.slice(0, 6)) {
      const p = graph.epts[e], r = graph.route(-800, 100, p[0], p[1], { endEdge: stopping });
      if (r) assert.ok(!r.edges.some((x) => shut.has(x)), `to edge ${e}`);
    }
  } finally {
    graph.unblock('event:test');
  }
  assert.ok(!graph.isBlocked(edges[0]));
  assert.deepEqual(graph.blockedIds, []);
  const after = trips.map(([a, b, c, d]) => graph.route(a, b, c, d, { endEdge: stopping }));
  assert.deepEqual(after.map((r) => r?.length), before.map((r) => r?.length), 'the same routes as before');
});

test('the desk: the countdown\'s closures go to the traffic and to every graph, and come off again at 02:00', () => {
  let hour = 15, changes = 0;
  const closed = new Map<string, number[]>(), toasts: string[] = [];
  const traffic = { close: (id: string, e: readonly number[]) => { closed.set(id, [...e]); return 0; }, open: (id: string) => { closed.delete(id); } };
  const g2 = new RouteGraph(read<GraphFile>('drive-graph.json'));
  const desk = new EventsDesk({ hour: () => hour, graphs: () => [graph, g2], traffic: () => traffic, changed: () => { changes++; }, toast: (t) => toasts.push(t) }, COUNTDOWN);
  desk.update(1);
  assert.deepEqual([...closed.keys()], []);
  hour = 16;
  desk.update(1);
  assert.deepEqual([...closed.keys()], ['event:new-year-countdown']);
  assert.deepEqual(closed.get('event:new-year-countdown'), closureEdges(graph, byId('new-year-countdown')));
  assert.deepEqual(graph.blockedIds, ['event:new-year-countdown']);
  assert.deepEqual(g2.blockedIds, ['event:new-year-countdown']);
  assert.equal(changes, 1);
  assert.match(toasts.join('|'), /The New Year countdown is on: rides to and from it pay x1\.25\. Its streets are closed/);
  assert.deepEqual(desk.closedEdges().sort((a, b) => a - b), [...closureEdges(graph, byId('new-year-countdown'))].sort((a, b) => a - b));
  // (a day later, 02:00: open again)
  const next = new EventsDesk({ hour: () => 2, graphs: () => [graph, g2], traffic: () => traffic, changed: () => undefined, toast: (t) => toasts.push(t) }, '2027-01-01');
  next.update(1);
  assert.deepEqual(graph.blockedIds, []);
  assert.match(toasts[toasts.length - 1], /countdown is over: its crowd wants rides home/);
  hour = 12;
  desk.update(1);
  assert.deepEqual([...closed.keys()], []);
});

test('Food Fair deliveries: from a stall at the fair, x1.25 the delivery fare, within reach only', () => {
  const fair = byId('food-fair'), from = eventSite(fair, 'a stall'), to = sites.filter((s) => s.group === 'office' || s.group === 'stay' || s.group === 'care');
  const list = eventOffers('delivery', fair, to, 1100, 250, E.fairOffers, { road, rand: rng(4), nextId: 10 });
  assert.equal(list.length, 2);
  for (const o of list) {
    assert.equal(o.kind, 'delivery');
    assert.equal(o.event, 'food-fair');
    assert.equal(o.from.name, 'a stall, Kuching Festival Food Fair');
    assert.equal(o.from.x, from.x);
    assert.equal(o.fare, sen(fareFor('delivery', o.trip) * 1.25));
    const d = Math.hypot(o.to.x - from.x, o.to.z - from.z);
    assert.ok(d >= E.tripMin && d <= E.tripMax);
  }
  assert.deepEqual(list.map((o) => o.id), [10, 11]);
  assert.deepEqual(eventOffers('delivery', fair, to, from.x + E.reachM + 100, from.z, 2, { road, rand: rng(4), nextId: 1 }), [], 'out of reach');
});

test('crowd rides home: from the crowd to homes, priced later with the ride surge (event included)', () => {
  const homes = sites.filter((s) => s.group === 'school' || s.group === 'shop');
  const desk = new EventsDesk({ hour: () => 21.6, graphs: () => [], traffic: () => null, changed: () => undefined, toast: () => undefined }, PARADE);
  desk.refresh();
  const list = desk.crowdOffers(homes, 1100, 250, { road, rand: rng(2), nextId: 1 });
  assert.ok(list.length >= 1 && list.length <= 2);
  for (const o of list) {
    assert.equal(o.kind, 'ride');
    assert.equal(o.event, 'christmas-parade');
    assert.match(o.from.name!, /^the crowd, the City Christmas Parade/);
    surgeOffer(o, { rain: 0, hour: 21.6 }, [], [], undefined, false, true);
    assert.ok(o.surgeWhy!.includes('event'));
  }
  const none = new EventsDesk({ hour: () => 21.6, graphs: () => [], traffic: () => null, changed: () => undefined, toast: () => undefined }, FIXED_DATE);
  none.refresh();
  assert.deepEqual(none.crowdOffers(homes, 1100, 250, { road, rand: rng(2), nextId: 1 }), []);
  assert.deepEqual(none.fairOffers(homes, 1100, 250, { road, rand: rng(2), nextId: 1 }), []);
});

test('a saved event job keeps its event; a durian load keeps durian; nonsense is dropped', () => {
  const offer = { id: 3, kind: 'delivery', from: { x: 10, z: 20, group: 'landmark', name: 'a stall, Kuching Festival Food Fair' }, to: { x: 500, z: 20, group: 'office' }, approach: 200, trip: 900, fare: 6.8, event: 'food-fair' };
  const job = readJob({ offer, stage: 'dropoff', time: 12, crashes: 0 }) as Job;
  assert.equal(job.offer.event, 'food-fair');
  assert.equal((readJob({ offer: { ...offer, event: 'Robert"); drop' }, stage: 'pickup', time: 0, crashes: 0 }) as Job).offer.event, undefined);
  const cargo = { id: 4, kind: 'cargo', from: { x: 10, z: 20, group: 'fruit', street: 'Jalan Padungan' }, to: { x: 900, z: 20, group: 'food' }, approach: 200, trip: 900, units: 3, fare: 15.2, durian: true };
  const d = readJob({ offer: cargo, stage: 'dropoff', time: 12, crashes: 1, condition: 0.76 }) as Job;
  assert.ok(d, 'a fruit seller is a place a saved job may start at');
  assert.equal(d.offer.durian, true);
  assert.equal(d.condition, 0.76);
});
