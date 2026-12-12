// PLAN_ECONOMY.md E11b, work at Kuching Sentral (src/play/sentral.ts, sentralDesk.ts): the mapped bus terminal and its
// taxi rank on the drive graph, reachable from the town and the airport; the buses and the bus board (place names only,
// never a bus company); a bus's 2-3 passengers to the tamans' homes on the taxi meter, x1.2 at dawn; the airport shuttle
// at its fixed fare; bus parcels from the counter as delivery jobs, and the counters as E6's courier sources; the desk
// (passengers wait, are taken, give up); and the save: a Sentral job read strictly, a save from before E11b loading
// with no Sentral jobs (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tuning, parseEconomy } from '../../src/play/economy.ts';
import {
  arrive, atRank, boardLines, BUS_ORIGINS, busGap, buses, HOME_GROUPS, isDawn, MAPPED, meterFare, PARCEL_COUNTERS, PARCEL_TO, PARCELS, parcelOffer,
  passengersOf, RANK, requestOffer, schedule, SHUTTLE_TO, shuttleFare, stillWaiting,
} from '../../src/play/sentral.ts';
import type { Bus, Waiting } from '../../src/play/sentral.ts';
import { SentralDesk } from '../../src/play/sentralDesk.ts';
import { DESTINATIONS, KERB, zoneOf } from '../../src/play/airport.ts';
import { fareFor, payout, readJob, sen } from '../../src/play/missions.ts';
import type { Job, Offer } from '../../src/play/missions.ts';
import { freshSave2, parseSave2, JOB_NAMES } from '../../src/play/save2.ts';
import { INCOME, INCOME_LABEL } from '../../src/play/ledger.ts';
import { parseFlags } from '../../src/flags.ts';
import { parseServices } from '../../src/play/services.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { sitesOf } from '../../src/play/sites.ts';
import type { JobsFile, Site } from '../../src/play/sites.ts';
import { geoToWorld } from '../../src/world/GeoProjection.ts';
import { rng } from '../../src/life/traffic.ts';

const DATA = 'public/data/kuching';
const graph = new RouteGraph(JSON.parse(readFileSync(`${DATA}/drive-graph.json`, 'utf8')) as GraphFile);
const stopping = (e: number) => isStoppingEdge(graph, e);
const road = (ax: number, az: number, bx: number, bz: number) => graph.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null;
const sites: Site[] = sitesOf(JSON.parse(readFileSync(`${DATA}/jobs.json`, 'utf8')) as JobsFile);
const services = parseServices(JSON.parse(readFileSync(`${DATA}/services.json`, 'utf8')));
const homes: Site[] = (['flats', 'terrace'] as const).flatMap((g) => (services.byGroup.get(g) ?? []).map((q) => ({ x: q.x, z: q.z, group: g, street: q.street })));
const nameAt = (x: number, z: number, r = 30) => { const s = graph.snap(x, z, r, undefined, stopping)[0]; return s ? graph.names[graph.ename[s.edge]] : null; };
/**
 * Express bus companies and parcel services at Kuching Sentral and on Sarawak's long-distance routes, and the words of
 * their counters' names: none may appear in the game's text.
 */
const BUS_COMPANIES = /bus\s?asia|biaramas|eva express|borneo highway|bintang jaya|sungei merah|asia star|sri merah|lanang|kirata|plusliner|transnasional|aeroline|cityliner|eva bus|ekspres|cargo services|kaunter|pelancongan|freesia|\bbas\b/i;
const between = (v: number, lo: number, hi: number, what = '') => assert.ok(v >= lo && v <= hi, `${what} ${v} not in ${lo}..${hi}`);

test('the bus terminal is the mapped Kuching Sentral; its taxi rank is a stopping point of the airport road in front of it', () => {
  const [x, z] = geoToWorld(1.481929, 110.3326374);
  assert.ok(Math.hypot(x - MAPPED.station.x, z - MAPPED.station.z) < 0.5, `${x} ${z}`);
  assert.equal(nameAt(RANK.x, RANK.z, 2), 'Jalan Masuk ke Lapangan Terbang Kuching');
  assert.ok(Math.hypot(RANK.x - MAPPED.station.x, RANK.z - MAPPED.station.z) < 60, 'the rank is in front of the terminal');
  // (the nearest stopping road to the terminal: the rank is where a route to it ends)
  const snap = graph.snap(MAPPED.station.x, MAPPED.station.z, 160, undefined, stopping)[0];
  assert.ok(Math.hypot(snap.x - RANK.x, snap.z - RANK.z) < 1, `${snap.x} ${snap.z}`);
  assert.equal(atRank(RANK.x, RANK.z), true);
  assert.equal(atRank(RANK.x + 80, RANK.z), false);
  assert.deepEqual([PARCELS.x, PARCELS.z], [RANK.x, RANK.z]);
  for (const s of [RANK, PARCELS]) { assert.equal(s.group, 'landmark'); assert.doesNotMatch(s.name!, BUS_COMPANIES); }
});

test('Kuching Sentral is reachable by road from the old town, the airport kerb and the Departure Hall, and they from it', () => {
  const waterfront = { x: 169, z: -112 };
  for (const [a, b, what] of [[RANK, KERB, 'to the kerb'], [KERB, RANK, 'from the kerb'], [RANK, waterfront, 'to the Waterfront'], [waterfront, RANK, 'from the Waterfront'], [RANK, SHUTTLE_TO, 'to the Departure Hall']] as const) {
    const m = road(a.x, a.z, b.x, b.z);
    assert.ok(m !== null && m > 0, what);
  }
  // (the shuttle: about 2.3 km by road, inside the airport queue's zone A)
  const shuttle = road(RANK.x, RANK.z, SHUTTLE_TO.x, SHUTTLE_TO.z)!;
  between(shuttle, 1500, 3500, 'shuttle m');
  assert.equal(zoneOf(road(KERB.x, KERB.z, RANK.x, RANK.z)!), 'A');
  assert.deepEqual(SHUTTLE_TO, DESTINATIONS.departure);
});

test('buses come in real seconds, one every busSeconds give or take its spread, fewer at night; the board lists place names only', () => {
  const s = tuning('sentral'), rand = rng(5);
  for (let k = 0; k < 200; k++) {
    between(busGap(12, rand), s.busSeconds * (1 - s.busSpread), s.busSeconds * (1 + s.busSpread), 'day gap');
    between(busGap(2, rand), s.busSeconds * s.nightBuses * (1 - s.busSpread), s.busSeconds * s.nightBuses * (1 + s.busSpread), 'night gap');
  }
  const b = buses();
  schedule(b, 100, 12, rng(3));
  assert.equal(b.buses.length, s.board);
  for (let k = 1; k < b.buses.length; k++) assert.ok(b.buses[k].arrives > b.buses[k - 1].arrives);
  for (const x of b.buses) { assert.ok(BUS_ORIGINS.includes(x.from)); between(x.pax, s.paxMin, s.paxMax, 'pax'); }
  const first = b.buses[0];
  assert.deepEqual(arrive(b, first.arrives - 1), []);
  assert.deepEqual(arrive(b, first.arrives).map((x) => x.id), [first.id]);
  const lines = boardLines(b, [], first.arrives);
  assert.equal(lines.length, s.board - 1);
  for (const l of lines) assert.match(`From ${l.from} · ${l.when}`, /^From [A-Z][A-Za-z ]+ · arrives in \d+:\d\d$/);
  // (a bus in, its passengers waiting: one line for it)
  const w: Waiting[] = [{ id: 1, bus: 'Sibu', busId: 99, until: 200, dawn: false, to: homes[0], shuttle: false }, { id: 2, bus: 'Sibu', busId: 99, until: 200, dawn: false, to: homes[1], shuttle: false }];
  assert.equal(boardLines(buses(), w, 100)[0].when, 'in · 2 waiting for a taxi · 1:40 left');
  assert.deepEqual(boardLines(buses(), w, 200), []);
});

test('no bus company appears in the bus origins, the code of Sentral work, the phone or the tuning file', () => {
  for (const o of BUS_ORIGINS) assert.doesNotMatch(o, BUS_COMPANIES, o);
  for (const f of ['src/play/sentral.ts', 'src/play/sentralDesk.ts', 'src/ui/Phone.ts', 'src/play/Play.ts', 'src/play/economy.json', 'src/play/missions.ts']) {
    const code = readFileSync(f, 'utf8').split('\n').filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*'));
    assert.doesNotMatch(code.join('\n'), BUS_COMPANIES, f);
  }
});

test('a bus brings 2-3 passengers to the tamans\' homes (flats and terrace streets), each home once, at most one for the airport shuttle', () => {
  const s = tuning('sentral');
  let shuttles = 0, total = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const bus: Bus = { id: seed, from: 'Sibu', arrives: 0, pax: 2 + (seed % 2) };
    const list = passengersOf(bus, homes, 12, 50, rng(seed));
    assert.equal(list.length, bus.pax, `seed ${seed}`);
    assert.ok(list.filter((w) => w.shuttle).length <= 1);
    assert.equal(new Set(list.map((w) => `${w.to.x},${w.to.z}`)).size, list.length, 'each home once');
    for (const w of list) {
      assert.equal(w.until, 50 + s.waitSeconds);
      assert.equal(w.bus, 'Sibu');
      if (w.shuttle) { assert.deepEqual(w.to, SHUTTLE_TO); shuttles++; continue; }
      assert.ok(HOME_GROUPS.includes(w.to.group), w.to.group);
      between(Math.hypot(w.to.x - RANK.x, w.to.z - RANK.z), s.tripMin / s.stretch, s.tripMax, 'straight m');
    }
    total += list.length;
  }
  // (about shuttleShare of the buses have one)
  between(shuttles / 60, s.shuttleShare * 0.5, s.shuttleShare * 1.6, 'shuttle share');
  assert.ok(total >= 120);
  // (no homes loaded, no passengers but the shuttle)
  assert.ok(passengersOf({ id: 1, from: 'Miri', arrives: 0, pax: 3 }, [], 12, 0, rng(1)).every((w) => w.shuttle));
});

test('Done when: a Sentral burst on the real map offers 2-3 fares to taman homes on the meter (the taxi meter of the road trip)', () => {
  let bursts = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const list = passengersOf({ id: seed, from: 'Bintulu', arrives: 0, pax: 3 }, homes, 12, 0, rng(seed));
    const offers = list.map((w, i) => requestOffer(w, road(KERB.x, KERB.z, RANK.x, RANK.z), road(RANK.x, RANK.z, w.to.x, w.to.z), i + 1)).filter((o): o is Offer => !!o);
    if (offers.length >= 2) bursts++;
    for (const o of offers) {
      assert.equal(o.kind, 'sentral');
      assert.deepEqual(o.from, RANK);
      assert.equal(o.bus, 'Bintulu');
      if (o.shuttle) { assert.equal(o.fare, shuttleFare()); assert.equal(o.dawn, undefined); continue; }
      assert.ok(['flats', 'terrace'].includes(o.to.group));
      assert.equal(o.fare, fareFor('taxi', o.trip), 'on the meter');
      between(o.trip, tuning('sentral').tripMin, tuning('sentral').tripMax, 'trip');
    }
  }
  assert.ok(bursts >= 18, `${bursts} of 20 bursts gave 2-3 fares`);
});

test('the dawn rate: a bus in from 05:00 to 08:00 game time has its meter fares at x1.1 (x1.2 until E8b\'s balance pass), never the shuttle\'s', () => {
  const f = tuning('fares').sentral;
  assert.equal(f.dawnFactor, 1.1);
  assert.equal(isDawn(4.99), false); assert.equal(isDawn(5), true); assert.equal(isDawn(7.99), true); assert.equal(isDawn(8), false); assert.equal(isDawn(12), false);
  for (const m of [1200, 3500, 6800]) { assert.equal(meterFare(m, true), sen(fareFor('taxi', m) * f.dawnFactor)); assert.equal(meterFare(m, false), fareFor('taxi', m)); }
  const list = passengersOf({ id: 1, from: 'Sri Aman', arrives: 0, pax: 3 }, homes, 6, 0, rng(2));
  assert.ok(list.every((w) => w.dawn));
  const home = list.find((w) => !w.shuttle)!, o = requestOffer(home, 0, 4000, 1)!;
  assert.equal(o.dawn, true);
  assert.equal(o.fare, sen(fareFor('taxi', 4000) * f.dawnFactor));
  const shuttle = requestOffer({ ...home, to: SHUTTLE_TO, shuttle: true }, 0, 2300, 2)!;
  assert.equal(shuttle.fare, shuttleFare());
  assert.equal(shuttle.dawn, undefined);
  assert.ok(passengersOf({ id: 2, from: 'Miri', arrives: 0, pax: 3 }, homes, 9, 0, rng(2)).every((w) => !w.dawn));
});

test('the airport shuttle: a fixed fare under the queue\'s zone A fare and under the meter for its road; a passenger pays the Sentral tip', () => {
  const trip = road(RANK.x, RANK.z, SHUTTLE_TO.x, SHUTTLE_TO.z)!;
  assert.equal(shuttleFare(), 9);
  assert.ok(shuttleFare() <= tuning('fares').airport.zoneA);
  assert.ok(shuttleFare() < fareFor('taxi', trip), `${shuttleFare()} against the meter ${fareFor('taxi', trip)}`);
  const w: Waiting = { id: 1, bus: 'Miri', busId: 1, until: 99, dawn: false, to: SHUTTLE_TO, shuttle: true };
  const o = requestOffer(w, 300, trip, 1)!;
  const p = payout({ offer: o, stage: 'dropoff', time: 1, crashes: 0 });
  assert.equal(p.fare, 9);
  assert.equal(p.tip, sen(9 * tuning('tips').sentral));
  // (a home fare: the meter and the same tip share, lost with lateness and knocks as any fare's)
  const h = requestOffer({ ...w, to: homes[0], shuttle: false }, 300, 4000, 2)!;
  assert.equal(payout({ offer: h, stage: 'dropoff', time: 1, crashes: 0 }).tip, sen(h.fare * tuning('tips').sentral));
  assert.ok(payout({ offer: h, stage: 'dropoff', time: 1, crashes: 1 }).tip < sen(h.fare * tuning('tips').sentral));
  // (no road, or a home out of the trip range: not offered)
  assert.equal(requestOffer({ ...w, to: homes[0], shuttle: false }, 300, null, 3), null);
  assert.equal(requestOffer({ ...w, to: homes[0], shuttle: false }, null, 4000, 3), null);
  assert.equal(requestOffer({ ...w, to: homes[0], shuttle: false }, 300, tuning('sentral').tripMax + 1, 3), null);
});

test('bus parcels: within reach of the counter, a delivery from it to a home, office or shop at the delivery fare; E6\'s courier sources', () => {
  const s = tuning('sentral');
  let made = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const o = parcelOffer(RANK.x + 300, RANK.z - 200, [...sites, ...homes], { road, rand: rng(seed), nextId: 7 });
    if (!o) continue;
    made++;
    assert.equal(o.kind, 'delivery');
    assert.equal(o.parcel, true);
    assert.deepEqual(o.from, PARCELS);
    assert.ok(PARCEL_TO.includes(o.to.group), o.to.group);
    between(o.trip, s.parcelTripMin, s.parcelTripMax, 'parcel trip');
    assert.equal(o.fare, fareFor('delivery', o.trip));
    assert.ok(o.approach > 0);
  }
  assert.ok(made >= 9, `${made} of 10`);
  assert.equal(parcelOffer(169, -112, [...sites, ...homes], { road, rand: rng(1), nextId: 1 }), null, 'the Waterfront is out of reach');
  assert.deepEqual(PARCEL_COUNTERS, [PARCELS]);
});

test('the desk: a bus in puts its passengers at the rank; one is taken; the rest give up after waitSeconds; a car nearby is told', () => {
  let now = 0, hour = 12;
  const toasts: string[] = [];
  let changed = 0;
  const driving = { active: true, kind: 'hatch', car: { x: RANK.x, y: 20, z: RANK.z, speed: 0 } } as never;
  const desk = new SentralDesk({
    driving, position: () => ({ x: RANK.x + 100, y: 20, z: RANK.z }), time: () => now, hour: () => hour, rand: rng(4),
    busy: () => false, toast: (t) => toasts.push(t), homes: () => homes, boardTick: () => undefined, changed: () => { changed++; },
  });
  desk.step();
  assert.equal(desk.buses.buses.length, tuning('sentral').board);
  const bus = desk.buses.buses[0];
  now = bus.arrives;
  desk.step();
  assert.equal(desk.waiting.length, bus.pax);
  assert.ok(changed >= 1);
  assert.match(toasts.at(-1)!, new RegExp(`^The bus from ${bus.from} is in at Kuching Sentral: ${bus.pax} passengers want a taxi\\. Phone, Jobs, Kuching Sentral\\.$`));
  const v = desk.view();
  assert.equal(v.waiting, bus.pax);
  assert.match(v.line, new RegExp(`^${bus.pax} passengers waiting · \\d:\\d\\d left$`));
  assert.equal(v.block, '');
  assert.doesNotMatch(JSON.stringify(v), BUS_COMPANIES);
  const w = desk.waiting[0], o = requestOffer(w, 100, w.shuttle ? 2300 : 4000, 1)!;
  assert.equal(desk.take(o), true);
  assert.equal(desk.take(o), false, 'taken already');
  assert.equal(desk.waiting.length, bus.pax - 1);
  now += tuning('sentral').waitSeconds + 1;
  desk.step();
  assert.equal(stillWaiting(desk.waiting, now).length, 0);
  assert.equal(desk.waiting.length, 0, 'the rest gave up');
  // (at dawn the toast says the rate; a kapcai is told nothing and is blocked)
  hour = 6;
  const next = desk.buses.buses[0];
  now = next.arrives; desk.step();
  assert.match(toasts.at(-1)!, /at the dawn rate x1\.1/);
  assert.match(desk.view().dawn, /^Dawn: the overnight buses' fares are x1\.1 until 08:00$/);
  (driving as { kind: string }).kind = 'kapcai';
  const n = toasts.length;
  const third = desk.buses.buses[0];
  now = third.arrives; desk.step();
  assert.equal(toasts.length, n);
  assert.equal(desk.view().block, 'Bags and a kapcai do not mix: bus passengers ride in a car with a boot.');
});

test('the save: a bus passenger\'s fare, the shuttle and a parcel in hand read back; Sentral fields only on Sentral work; a save from before E11b has no Sentral jobs', () => {
  const fare: Job = { offer: { id: 4, kind: 'sentral', from: RANK, to: { x: 100, z: 200, group: 'terrace', street: 'Lorong Semaba 7K' }, approach: 0, trip: 4400, fare: 22.1, bus: 'Sibu', dawn: true }, stage: 'dropoff', time: 12, crashes: 0 };
  const back = readJob(JSON.parse(JSON.stringify(fare)))!;
  assert.deepEqual([back.offer.kind, back.offer.bus, back.offer.dawn, back.offer.shuttle, back.offer.fare], ['sentral', 'Sibu', true, undefined, 22.1]);
  assert.equal(back.offer.from.name, RANK.name);
  const shuttle: Job = { offer: { id: 5, kind: 'sentral', from: RANK, to: SHUTTLE_TO, approach: 900, trip: 2300, fare: 9, bus: 'Miri', shuttle: true }, stage: 'pickup', time: 0, crashes: 0 };
  const s = readJob(JSON.parse(JSON.stringify(shuttle)))!;
  assert.deepEqual([s.offer.shuttle, s.offer.dawn, s.offer.to.name], [true, undefined, SHUTTLE_TO.name]);
  const parcel: Job = { offer: { id: 6, kind: 'delivery', from: PARCELS, to: { x: 5, z: 6, group: 'flats' }, approach: 300, trip: 2000, fare: 8.2, parcel: true }, stage: 'pickup', time: 0, crashes: 0 };
  assert.equal(readJob(JSON.parse(JSON.stringify(parcel)))!.offer.parcel, true);
  const bad = (j0: Job, f: (j: any) => void) => { const j = JSON.parse(JSON.stringify(j0)); f(j); return readJob(j); };
  assert.equal(bad(fare, (j) => { delete j.offer.bus; }), null, 'a bus passenger names their bus');
  assert.equal(bad(fare, (j) => { j.offer.kind = 'taxi'; delete j.offer.dawn; }), null, 'a bus on a taxi fare');
  assert.equal(bad(shuttle, (j) => { j.offer.dawn = true; }), null, 'the shuttle has no dawn rate');
  assert.equal(bad(parcel, (j) => { j.offer.kind = 'taxi'; }), null, 'a parcel on a taxi fare');
  assert.equal(bad(fare, (j) => { j.offer.parcel = true; }), null, 'a parcel on a bus passenger');
  // (dawn stays a cargo or Sentral field)
  assert.equal(bad(parcel, (j) => { j.offer.dawn = true; }), null);
  // (the job counts: a save from before E11b reads 0, and the save's keys are unchanged)
  assert.ok(JOB_NAMES.includes('sentral'));
  const old = parseSave2(JSON.stringify({ v: 2, money: 50, earned: 80, spent: 30, jobs: { delivery: 4, taxi: 2, airport: 1 }, clean: { delivery: 3, taxi: 2, airport: 1 }, rating: 4.6, ledger: { session: {}, all: { income: { airport: 13 }, spending: {} } } }))!;
  assert.equal(old.jobs.sentral, 0);
  assert.equal(old.clean.sentral, 0);
  assert.equal(old.jobs.airport, 1);
  assert.deepEqual(Object.keys(old), Object.keys(freshSave2()));
  const mine = freshSave2();
  mine.jobs.sentral = 3; mine.clean.sentral = 2; mine.activeJob = fare;
  const again = parseSave2(JSON.stringify(mine))!;
  assert.equal(again.jobs.sentral, 3);
  assert.equal(again.clean.sentral, 2);
  assert.equal(again.activeJob?.offer.bus, 'Sibu');
  assert.ok(INCOME.includes('sentral'));
  assert.equal(INCOME_LABEL.sentral, 'Kuching Sentral');
});

test('the flag: `sentral` is an economy system, on by default, off with ?sentral=0 or ?econ=0', () => {
  assert.equal(parseFlags('').sentral, true);
  assert.equal(parseFlags('?sentral=0').sentral, false);
  assert.equal(parseFlags('?econ=0').sentral, false);
  assert.equal(parseFlags('?sentral=0').airportJobs, true);
});

test('the tuning check refuses a shuttle dearer than zone A, passengers out of order, trip ranges backwards and a dawn that ends first', () => {
  const base = JSON.parse(readFileSync('src/play/economy.json', 'utf8'));
  const bad = (f: (e: any) => void) => { const e = structuredClone(base); f(e); return () => parseEconomy(e); };
  assert.throws(bad((e) => { e.fares.sentral.shuttle = e.fares.airport.zoneA + 1; }), /shuttle/);
  assert.throws(bad((e) => { e.sentral.paxMin = 4; }), /paxMin/);
  assert.throws(bad((e) => { e.sentral.tripMin = 8000; }), /trip range/);
  assert.throws(bad((e) => { e.fares.sentral.dawnToHour = 4; }), /dawn/);
  assert.throws(bad((e) => { e.sentral.bus = 3; }), /not a known value/);
  assert.doesNotThrow(() => parseEconomy(base));
});
