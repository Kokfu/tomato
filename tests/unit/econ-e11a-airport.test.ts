// PLAN_ECONOMY.md E11a, work at the airport (src/play/airport.ts): which vehicles take luggage, the Arrival Hall kerb and
// the Departure Hall on the mapped kerb roads, the mapped cruise jetty and fountain show, the flights and the arrivals
// board (place names only, never an airline), the taxi queue moved by landed flights, the fixed zone fares, the
// deadline transfers and what on time and late pay, and the save: a job of airport work read strictly, a save from
// before E11a loading with no airport jobs (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tuning, parseEconomy } from '../../src/play/economy.ts';
import {
  arrivals, atArrivalKerb, BOOT_KINDS, boardLines, clockLeft, deadlineFor, DESTINATIONS, flightGap, hasBoot, joinQueue, KERB, kerbXZ, land,
  MAPPED, onDepartureDeck, ORIGINS, passengerOffer, schedule, serve, transferBonus, transferFare, transferOffers, transfersOpen, transferTrip, zoneFare, zoneOf, ZONES,
} from '../../src/play/airport.ts';
import { fareFor, payout, readJob } from '../../src/play/missions.ts';
import type { Job, Offer } from '../../src/play/missions.ts';
import { nextRating } from '../../src/play/rating.ts';
import { freshSave2, parseSave2, JOB_NAMES } from '../../src/play/save2.ts';
import { INCOME, INCOME_LABEL } from '../../src/play/ledger.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { isPublicLandmark, sitesOf } from '../../src/play/sites.ts';
import type { JobsFile, Site } from '../../src/play/sites.ts';
import { geoToWorld } from '../../src/world/GeoProjection.ts';
import { rng } from '../../src/life/traffic.ts';
import { DRIVE_KINDS } from '../../src/vehicle/VehiclePhysics.ts';

const DATA = 'public/data/kuching';
const graph = new RouteGraph(JSON.parse(readFileSync(`${DATA}/drive-graph.json`, 'utf8')) as GraphFile);
const stopping = (e: number) => isStoppingEdge(graph, e);
const road = (ax: number, az: number, bx: number, bz: number) => graph.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null;
const sites: Site[] = sitesOf(JSON.parse(readFileSync(`${DATA}/jobs.json`, 'utf8')) as JobsFile);
for (const l of JSON.parse(readFileSync(`${DATA}/landmarks.json`, 'utf8')) as { id: string; kind: string; name: string; x: number; z: number }[]) {
  if (isPublicLandmark(l) && graph.snap(l.x, l.z, 150, undefined, stopping).length) sites.push({ x: l.x, z: l.z, group: 'landmark', name: l.name });
}
const nameAt = (x: number, z: number, r = 30) => { const s = graph.snap(x, z, r, undefined, stopping)[0]; return s ? graph.names[graph.ename[s.edge]] : null; };
/** Airlines that fly to Kuching, and a few more: none may appear in the game's text. */
const AIRLINES = /air\s?asia|malaysia airlines|maswings|batik|firefly|scoot|singapore airlines|royal brunei|malindo|jetstar|cebu|airline|airways/i;

test('a car with a boot takes the luggage (hatchback, saloon, SUV, taxi, the pickup\'s bed); a kapcai does not, nor a lorry (E14), nor anyone on foot', () => {
  assert.deepEqual([...BOOT_KINDS].sort(), DRIVE_KINDS.filter((k) => k !== 'kapcai' && k !== 'lorry').sort());
  assert.equal(hasBoot('lorry', true), false);
  for (const k of BOOT_KINDS) { assert.equal(hasBoot(k, true), true, k); assert.equal(hasBoot(k, false), false, k); }
  assert.equal(hasBoot('kapcai', true), false);
});

test('the Arrival Hall kerb and the Departure Hall are points on their mapped roads; the queue is at ground level, the hall up on the deck', () => {
  assert.equal(nameAt(KERB.x, KERB.z, 2), 'Arrival Hall');
  // (the covered deck is a bridge, where no route ends: the route to the hall ends at the top of its ramp, a few metres off)
  assert.equal(nameAt(DESTINATIONS.departure.x, DESTINATIONS.departure.z, 12), 'Departure Hall');
  // (the lay-by under the deck, the inner arrival lane and the Arrival Hall road; ground about 10 m under the deck)
  for (const s of [-2.5, -6.5, -15]) { const [x, z] = kerbXZ(60, s); assert.equal(atArrivalKerb(x, 21, z), true, `s ${s}`); assert.equal(atArrivalKerb(x, 30.5, z), false, `on the deck over s ${s}`); }
  assert.equal(atArrivalKerb(KERB.x, 21, KERB.z), true);
  { const [x, z] = kerbXZ(60, -40); assert.equal(atArrivalKerb(x, 21, z), false, 'the car park'); }
  { const [x, z] = kerbXZ(220, -5); assert.equal(atArrivalKerb(x, 21, z), false, 'beyond the hall'); }
  assert.equal(onDepartureDeck(DESTINATIONS.departure.x, 30.5, DESTINATIONS.departure.z), true);
  assert.equal(onDepartureDeck(DESTINATIONS.departure.x, 21, DESTINATIONS.departure.z), false, 'the arrival lane below');
});

test('the cruise jetty and the fountain show are mapped places: the jetty node, and the Waterfront road nearest the show', () => {
  const [jx, jz] = geoToWorld(1.5594285, 110.3467358), [fx, fz] = geoToWorld(1.560971, 110.3470282);
  assert.ok(Math.hypot(jx - MAPPED.cruiseJetty.x, jz - MAPPED.cruiseJetty.z) < 0.5);
  // (the jetty is on the pontoon: the drop-off is the road point nearest it)
  const jetty = graph.snap(jx, jz, 160, undefined, stopping)[0];
  assert.ok(Math.hypot(jetty.x - DESTINATIONS.cruise.x, jetty.z - DESTINATIONS.cruise.z) < 2, `${jetty.x} ${jetty.z}`);
  assert.ok(Math.hypot(fx - MAPPED.fountainShow.x, fz - MAPPED.fountainShow.z) < 0.5);
  assert.equal(nameAt(DESTINATIONS.cruise.x, DESTINATIONS.cruise.z, 2), 'Jalan Main Bazaar');
  const show = graph.snap(fx, fz, 300, undefined, stopping)[0];
  assert.equal(graph.names[graph.ename[show.edge]], 'Jalan Main Bazaar');
  assert.ok(Math.hypot(show.x - DESTINATIONS.fountain.x, show.z - DESTINATIONS.fountain.z) < 2, `${show.x} ${show.z}`);
  for (const d of Object.values(DESTINATIONS)) assert.doesNotMatch(d.name, AIRLINES);
});

test('flights land in real seconds, one every flightSeconds give or take its spread, fewer at night; the board lists place names only', () => {
  const a = tuning('airport'), rand = rng(3);
  const day = Array.from({ length: 400 }, () => flightGap(12, rand)), night = Array.from({ length: 400 }, () => flightGap(2, rand));
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  assert.ok(Math.min(...day) >= a.flightSeconds * (1 - a.flightSpread) - 1e-9 && Math.max(...day) <= a.flightSeconds * (1 + a.flightSpread) + 1e-9);
  assert.ok(Math.abs(mean(day) - a.flightSeconds) < 6, `${mean(day)}`);
  assert.ok(Math.abs(mean(night) / mean(day) - a.nightFlights) < 0.15, `night ${mean(night)}`);
  const s = arrivals();
  schedule(s, 100, 12, rng(5));
  assert.equal(s.flights.length, a.board);
  assert.ok(s.flights.every((f, i) => f.lands > (i ? s.flights[i - 1].lands : 100) && f.pax >= a.paxMin && f.pax <= a.paxMax && ORIGINS.includes(f.from)));
  const first = s.flights[0];
  assert.deepEqual(land(s, first.lands - 0.01), []);
  assert.deepEqual(land(s, first.lands).map((f) => f.id), [first.id]);
  schedule(s, first.lands, 12, rng(6));
  assert.equal(s.flights.length, a.board);
  const lines = boardLines(s, first.lands + 1);
  assert.equal(lines[0].from, first.from);
  assert.match(lines[0].when, /^landed · \d for taxis$/);
  assert.match(lines[1].when, /^lands in \d+:\d\d$/);
  // (kept on the board for landedSeconds)
  land(s, first.lands + a.landedSeconds + 1);
  assert.ok(!s.landed.some((f) => f.id === first.id));
  assert.equal(clockLeft(100), '1:40');
  assert.equal(clockLeft(0.2), '0:01');
  assert.equal(clockLeft(-3), '0:00');
  for (const o of ORIGINS) assert.doesNotMatch(o, AIRLINES);
});

test('no airline name in the airport\'s code or the phone\'s text', () => {
  for (const f of ['src/play/airport.ts', 'src/play/airportDesk.ts', 'src/ui/Phone.ts', 'src/play/Play.ts']) {
    const code = readFileSync(f, 'utf8').split('\n').filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*'));
    assert.doesNotMatch(code.join('\n'), AIRLINES, f);
  }
});

test('the queue: a few cars ahead, none when back within returnSeconds of a zone A fare; each landed flight\'s passengers take the cars at the front', () => {
  const a = tuning('airport'), rand = rng(9);
  for (let k = 0; k < 50; k++) { const q = joinQueue(10, -Infinity, rand); assert.ok(q.ahead >= a.queueMin && q.ahead <= a.queueMax); }
  assert.equal(joinQueue(100, 100 + a.returnSeconds, rand).ahead, 0);
  assert.equal(joinQueue(101 + a.returnSeconds, 100 + a.returnSeconds, rand).ahead > 0 || a.queueMin === 0, true);
  const q = { ahead: 3, since: 0 };
  assert.equal(serve(q, 2), false);
  assert.equal(q.ahead, 1);
  assert.equal(serve(q, 1), false, 'one passenger for the one car ahead');
  assert.equal(q.ahead, 0);
  assert.equal(serve(q, 2), true, 'the next flight\'s passenger is the player\'s');
});

test('zones by road from the kerb: A up to 4 km, B 4-7 km, C 7-10.5 km, each at its fixed fare; beyond C none', () => {
  assert.equal(zoneOf(0), null);
  assert.equal(zoneOf(1), 'A');
  assert.equal(zoneOf(4000), 'A');
  assert.equal(zoneOf(4001), 'B');
  assert.equal(zoneOf(7000), 'B');
  assert.equal(zoneOf(7001), 'C');
  assert.equal(zoneOf(10_500), 'C');
  assert.equal(zoneOf(10_501), null);
  const f = tuning('fares').airport;
  assert.deepEqual(ZONES.map(zoneFare), [f.zoneA, f.zoneB, f.zoneC]);
  // (priced against the taxi meter: each zone's fixed fare lies between the meter at its middle and at its far edge)
  assert.ok(f.zoneA >= fareFor('taxi', 2500) && f.zoneA <= fareFor('taxi', 4000));
  assert.ok(f.zoneB >= fareFor('taxi', 5000) && f.zoneB <= fareFor('taxi', 7000));
  assert.ok(f.zoneC >= fareFor('taxi', 8500) && f.zoneC <= fareFor('taxi', 10_500));
});

test('a landed flight\'s passenger on the real map: from the kerb to a mapped place in town, its zone by road, at the zone\'s fare', () => {
  const zones = new Set<string>();
  for (let seed = 1; seed <= 24; seed++) {
    const o = passengerOffer({ id: 1, from: 'Miri', lands: 0, pax: 2 }, sites, { rand: rng(seed), road, nextId: seed })!;
    assert.ok(o, `seed ${seed}`);
    assert.equal(o.kind, 'airport');
    assert.equal(o.from, KERB);
    assert.equal(o.approach, 0);
    assert.equal(o.flight, 'Miri');
    assert.equal(o.transfer, undefined);
    assert.equal(zoneOf(road(KERB.x, KERB.z, o.to.x, o.to.z)!), o.zone);
    assert.equal(o.fare, zoneFare(o.zone!));
    assert.ok(['stay', 'office', 'shop', 'care', 'sight', 'landmark'].includes(o.to.group));
    zones.add(o.zone!);
  }
  assert.deepEqual([...zones].sort(), ['A', 'B', 'C']);
});

test('a queue fare pays its zone\'s fixed fare and the airport tip, whatever the road distance inside the zone', () => {
  const t = tuning('tips');
  const job = (trip: number, time: number, crashes = 0): Job => ({ offer: { id: 1, kind: 'airport', from: KERB, to: sites[0], approach: 0, trip, fare: zoneFare('C'), zone: 'C', flight: 'Sibu' }, stage: 'dropoff', time, crashes });
  const near = payout(job(7100, 10)), far = payout(job(10_400, 10));
  assert.equal(near.fare, zoneFare('C'));
  assert.equal(far.fare, zoneFare('C'));
  assert.equal(near.tip, Math.round(zoneFare('C') * t.airport * 10) / 10);
  assert.equal(near.onTime, true);
  assert.equal(payout(job(8000, 1e5)).tip, 0, 'very late: no tip');
});

test('transfers: the Departure Hall at any hour, the cruise until 17:30, the show until 20:30; deadline at deadlinePace + deadlineExtra', () => {
  const a = tuning('airport');
  assert.deepEqual(transfersOpen(9), ['departure']);
  assert.deepEqual(transfersOpen(a.cruiseFrom), ['departure', 'cruise']);
  assert.deepEqual(transfersOpen(17.49), ['departure', 'cruise']);
  assert.deepEqual(transfersOpen(17.5), ['departure', 'fountain']);
  assert.deepEqual(transfersOpen(20.5), ['departure']);
  assert.equal(deadlineFor(9000), Math.round(9000 / a.deadlinePace + a.deadlineExtra));
  assert.equal(transferFare('departure', 12_000), null, 'beyond zone C');
  assert.equal(transferTrip('departure', 3000), false);
  assert.equal(transferTrip('departure', 9000), true);
  assert.equal(transferFare('departure', 9000), zoneFare('C'));
  assert.equal(transferFare('cruise', 2400), fareFor('taxi', 2400));
  assert.equal(transferTrip('cruise', a.showTripMin - 1), false);
  assert.equal(transferBonus('departure'), tuning('fares').airport.onTimeDeparture);
  assert.equal(transferBonus('fountain'), tuning('fares').airport.onTimeShow);
});

test('transfers on the real map: from a hotel near the Waterfront to the Departure Hall and the cruise at noon, the fountain show at 18:00', () => {
  const wf = { x: -152.18, z: -217.46 };
  let noon: Offer[] = [], evening: Offer[] = [];
  for (let seed = 1; seed <= 5 && (noon.length < 2 || evening.length < 2); seed++) {
    if (noon.length < 2) noon = transferOffers(sites, wf.x, wf.z, 12, { rand: rng(seed), road, nextId: 1 });
    if (evening.length < 2) evening = transferOffers(sites, wf.x, wf.z, 18, { rand: rng(seed), road, nextId: 1 });
  }
  assert.deepEqual(noon.map((o) => o.transfer), ['departure', 'cruise']);
  assert.deepEqual(evening.map((o) => o.transfer), ['departure', 'fountain']);
  for (const o of [...noon, ...evening]) {
    assert.equal(o.kind, 'airport');
    assert.equal(o.from.group, 'stay');
    assert.ok(Math.hypot(o.from.x - wf.x, o.from.z - wf.z) <= tuning('airport').hotelM);
    assert.equal(o.to, DESTINATIONS[o.transfer!]);
    assert.equal(o.trip, road(o.from.x, o.from.z, o.to.x, o.to.z));
    assert.equal(o.deadline, deadlineFor(o.trip));
    assert.equal(o.fare, transferFare(o.transfer!, o.trip));
    assert.equal(o.bonus, transferBonus(o.transfer!));
  }
  assert.ok(['B', 'C'].includes(noon[0].zone!));
});

test('a transfer on time pays the on-time bonus; late, the fare without it (no streak on it), and the rating loses 0.1 (no fail)', () => {
  const offer: Offer = { id: 1, kind: 'airport', from: sites[0], to: DESTINATIONS.cruise, approach: 500, trip: 2400, fare: 12.2, transfer: 'cruise', deadline: 327, bonus: 4 };
  const onTime = payout({ offer, stage: 'dropoff', time: 327, crashes: 0 }, 5);
  assert.deepEqual(onTime, { fare: 12.2, tip: 4, total: 16.2, onTime: true, streak: 0 });
  const late = payout({ offer, stage: 'dropoff', time: 327.5, crashes: 0 }, 5);
  assert.deepEqual(late, { fare: 12.2, tip: 0, total: 12.2, onTime: false, streak: 0 });
  assert.equal(nextRating(4.5, { onTime: late.onTime, crashes: 0, harsh: false }), 4.4);
  assert.equal(nextRating(4.5, { onTime: onTime.onTime, crashes: 0, harsh: false }), 4.55);
});

test('the save: a queue fare and a transfer in hand read back; airport fields only on airport work; a save from before E11a has no airport jobs', () => {
  const fare: Job = { offer: { id: 4, kind: 'airport', from: KERB, to: { x: 100, z: 200, group: 'stay', street: 'Jalan Tun Jugah' }, approach: 0, trip: 8800, fare: 29, zone: 'C', flight: 'Kota Kinabalu' }, stage: 'dropoff', time: 12, crashes: 0 };
  const back = readJob(JSON.parse(JSON.stringify(fare)))!;
  assert.equal(back.offer.zone, 'C');
  assert.equal(back.offer.flight, 'Kota Kinabalu');
  assert.equal(back.offer.fare, 29);
  assert.equal(back.offer.from.name, KERB.name);
  const transfer: Job = { offer: { id: 5, kind: 'airport', from: { x: 1, z: 2, group: 'stay' }, to: DESTINATIONS.departure, approach: 600, trip: 9100, fare: 29, zone: 'C', transfer: 'departure', deadline: 1071, bonus: 5 }, stage: 'pickup', time: 0, crashes: 0 };
  const t = readJob(JSON.parse(JSON.stringify(transfer)))!;
  assert.deepEqual([t.offer.transfer, t.offer.deadline, t.offer.bonus, t.offer.zone], ['departure', 1071, 5, 'C']);
  const bad = (f: (j: any) => void) => { const j = JSON.parse(JSON.stringify(fare)); f(j); return readJob(j); };
  assert.equal(bad((j) => { j.offer.kind = 'taxi'; }), null, 'a zone on a taxi fare');
  assert.equal(bad((j) => { j.offer.zone = 'D'; }), null);
  assert.equal(bad((j) => { delete j.offer.flight; }), null, 'a queue fare names its flight');
  assert.equal(bad((j) => { j.offer.transfer = 'party'; j.offer.deadline = 100; j.offer.bonus = 3; }), null);
  assert.equal(bad((j) => { j.offer.transfer = 'cruise'; j.offer.bonus = 3; }), null, 'a transfer has its deadline');
  // (the airport's job count and clean count: a save from before E11a reads 0, and the save's keys are unchanged)
  assert.ok(JOB_NAMES.includes('airport'));
  const old = parseSave2(JSON.stringify({ v: 2, money: 50, earned: 80, spent: 30, jobs: { delivery: 4, taxi: 2 }, clean: { delivery: 3, taxi: 2 }, rating: 4.6 }))!;
  assert.equal(old.jobs.airport, 0);
  assert.equal(old.clean.airport, 0);
  assert.equal(old.jobs.delivery, 4);
  assert.deepEqual(Object.keys(old), Object.keys(freshSave2()));
  const mine = freshSave2();
  mine.jobs.airport = 3; mine.clean.airport = 2; mine.activeJob = fare;
  const again = parseSave2(JSON.stringify(mine))!;
  assert.equal(again.jobs.airport, 3);
  assert.equal(again.clean.airport, 2);
  assert.equal(again.activeJob?.offer.zone, 'C');
  assert.ok(INCOME.includes('airport'));
  assert.equal(INCOME_LABEL.airport, 'Airport');
});

test('the tuning check refuses zones out of order, zone fares falling outward, and transfer windows past their deadlines', () => {
  const base = JSON.parse(readFileSync('src/play/economy.json', 'utf8'));
  const bad = (f: (e: any) => void) => { const e = structuredClone(base); f(e); return () => parseEconomy(e); };
  assert.throws(bad((e) => { e.airport.zoneBKm = 3; }), /zones must run outward/);
  assert.throws(bad((e) => { e.fares.airport.zoneC = 10; }), /may not cost less/);
  assert.throws(bad((e) => { e.airport.cruiseTo = 18; }), /17:30/);
  assert.throws(bad((e) => { e.airport.paxMin = 5; }), /paxMin/);
  assert.doesNotThrow(() => parseEconomy(base));
});
