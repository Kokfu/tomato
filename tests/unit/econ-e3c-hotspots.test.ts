// PLAN_ECONOMY.md E3c: e-hail hot spots (src/play/hotspots.ts): bus stops in a downpour and the malls at closing time,
// bursts of ride requests that last real seconds (never a standing surge); the closing surge inside the caps; the
// passenger rating's gate on a burst; the bus stops in services.json (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseEconomy, tuning } from '../../src/play/economy.ts';
import raw from '../../src/play/economy.json' with { type: 'json' };
import { BANDS, ROAD_STRETCH, fareFor, readJob, startJob } from '../../src/play/missions.ts';
import type { Offer } from '../../src/play/missions.ts';
import {
  HOT_WORD, approachMax, burst, burstRequests, crossedHour, hotClock, hotOffers, hotStep, live, pouring, spotSite, spotsNear, takeRequest, timeLeft, tried, tripRange,
} from '../../src/play/hotspots.ts';
import type { Burst, HotRequest } from '../../src/play/hotspots.ts';
import { levelBonus } from '../../src/play/rating.ts';
import { rideFare, surgeFor } from '../../src/play/rides.ts';
import { parseServices } from '../../src/play/services.ts';
import type { Site } from '../../src/play/sites.ts';
import { rng } from '../../src/life/traffic.ts';

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`);
/** A straight road everywhere: the road metres are the straight line. */
const straight = (ax: number, az: number, bx: number, bz: number) => Math.hypot(bx - ax, bz - az);
const site = (x: number, z: number, group: Site['group'] = 'shop'): Site => ({ x, z, group });
/** Road metres from a player at the origin. */
const here = (s: Site) => Math.hypot(s.x, s.z);
/** Places on a line east of the origin, every 100 m to 4 km. */
const LINE: Site[] = Array.from({ length: 40 }, (_, i) => site(100 * (i + 1), 0, i % 3 ? 'shop' : 'stay'));
const STOP = spotSite({ x: 0, z: 0, group: 'bus_stop', street: 'Jalan Rock' });
const MALL = spotSite({ x: 0, z: 50, group: 'mall', street: 'Jalan Simpang Tiga' });

test("the hot spots' numbers are the idea's: rain above 0.5, trips 0.5-2 km, 22:00, x1.25 for two real minutes, 3-4 requests", () => {
  const h = tuning('hotspots');
  assert.deepEqual([h.downpourRain, h.downpourTripMin, h.downpourTripMax], [0.5, 500, 2000]);
  assert.deepEqual([h.closingHour, h.closing, h.closingSeconds, h.closingMin, h.closingMax], [22, 1.25, 120, 3, 4]);
  // a downpour's trips are all short rides: the owner's x1.4 cap covers every one of them
  assert.ok(h.downpourTripMax <= tuning('surge').shortKm * 1000);
  const bad = (edit: (e: any) => void) => { const copy = structuredClone(raw) as any; edit(copy); return () => parseEconomy(copy); };
  assert.throws(bad((e) => { e.hotspots.closing = 2.5; }), /closing/);
  assert.throws(bad((e) => { e.hotspots.closingMin = 5; }), /closingMin/);
  assert.throws(bad((e) => { e.hotspots.downpourTripMin = 3000; }), /trip/);
  assert.throws(bad((e) => { e.hotspots.downpourRain = 0.05; }), /downpourRain/);
  assert.throws(bad((e) => { delete e.hotspots.closingSeconds; }), /hotspots\.closingSeconds/);
  assert.doesNotThrow(bad(() => undefined));
});

test('closing time: only a forward step of the clock across 22:00 of less than an hour (setting the clock starts nothing)', () => {
  assert.ok(crossedHour(21.9, 22.05, 22));
  assert.ok(crossedHour(21.99, 22, 22));
  assert.ok(!crossedHour(22, 22.1, 22), 'already past');
  assert.ok(!crossedHour(21, 21.9, 22));
  assert.ok(!crossedHour(9.6, 22.5, 22), 'a jump of hours (the clock set) is not closing time');
  assert.ok(!crossedHour(22.05, 21.9, 22), 'backwards');
  assert.ok(crossedHour(23.9, 0.1, 0), 'past midnight');
  const c = hotClock();
  assert.equal(hotStep(c, { t: 0, hour: 21.95, rain: 0 }), null, 'the first step only reads the clock');
  assert.equal(hotStep(c, { t: 0.25, hour: 21.99, rain: 0 }), null);
  assert.equal(hotStep(c, { t: 0.5, hour: 22.01, rain: 0 }), 'closing');
  assert.equal(hotStep(c, { t: 0.75, hour: 22.03, rain: 0 }), null, 'once an evening');
  const d = hotClock();
  hotStep(d, { t: 0, hour: 9.6, rain: 0 });
  assert.equal(hotStep(d, { t: 1, hour: 22.3, rain: 0 }), null);
});

test('a downpour: once a shower, from rain above 0.5; where no stop is near it is looked for again a few seconds later', () => {
  assert.ok(!pouring(0.5) && pouring(0.51) && pouring(1) && !pouring(Number.NaN));
  const c = hotClock(), at = (t: number, rain: number) => hotStep(c, { t, hour: 12, rain });
  assert.equal(at(0, 0.3), null, 'a drizzle');
  assert.equal(at(1, 0.6), 'downpour');
  tried(c, 'downpour', false, 1);
  assert.equal(at(2, 0.8), null, 'nothing near: wait');
  assert.equal(at(1 + tuning('hotspots').retrySeconds, 0.3), null, 'not once the rain has eased below a downpour');
  assert.equal(at(1.5 + tuning('hotspots').retrySeconds, 0.8), 'downpour', 'and look again while it pours');
  tried(c, 'downpour', true, 6);
  assert.equal(at(7, 1), null, 'one burst a shower');
  assert.equal(at(8, 0.4), null);
  assert.equal(at(9, 0.7), null, 'the rain easing for a moment is the same shower');
  assert.equal(at(10, 0.05), null, 'the shower is over');
  assert.equal(at(11, 0.9), 'downpour', 'the next shower');
  // a closing try never changes the shower
  tried(c, 'closing', true, 12);
  assert.equal(at(12.25, 0.9), 'downpour');
});

test('hot spots near the player: nearest first, within the reach, at most so many; a stop is told by kind and street', () => {
  const list = [{ x: 900, z: 0 }, { x: 100, z: 0 }, { x: 5000, z: 0 }, { x: 0, z: 400 }];
  assert.deepEqual(spotsNear(list, 0, 0, 1200, 3), [{ x: 100, z: 0 }, { x: 0, z: 400 }, { x: 900, z: 0 }]);
  assert.deepEqual(spotsNear(list, 0, 0, 1200, 1), [{ x: 100, z: 0 }]);
  assert.deepEqual(spotsNear(list, 0, 0, 50, 3), []);
  assert.deepEqual(STOP, { x: 0, z: 0, group: 'landmark', name: 'a bus stop, Jalan Rock' });
  assert.equal(MALL.name, 'a shopping mall, Jalan Simpang Tiga');
  assert.equal(HOT_WORD.downpour, 'Waiting in the downpour');
});

test("a downpour's requests: one a stop, 0.5-2 km of road to a ride's kind of place, never the same drop-off twice", () => {
  const stops = [STOP, spotSite({ x: 0, z: 300, group: 'bus_stop', street: 'Jalan Padungan' })];
  for (const seed of [1, 2, 3, 4, 5]) {
    const r = burstRequests('downpour', stops, LINE, { road: straight, approach: here, rand: rng(seed) });
    assert.equal(r.length, 2);
    for (const q of r) assert.ok(q.trip >= 500 && q.trip <= 2000, `${q.trip}`);
    assert.equal(r[0].from, stops[0]);
    assert.equal(r[1].from, stops[1]);
    assert.notEqual(r[0].to, r[1].to);
  }
  // any place a ride may end at (a ride's drop-offs: missions.ts TO.ride)
  assert.deepEqual(burstRequests('downpour', stops, [site(800, 0, 'food'), site(900, 0, 'school')], { road: straight, approach: here, rand: rng(1) }).map((q) => q.to.group).sort(), ['food', 'school']);
  // nothing in reach, no road, no stops: no request
  assert.deepEqual(burstRequests('downpour', stops, [site(9000, 0)], { road: straight, approach: here, rand: rng(1) }), []);
  assert.deepEqual(burstRequests('downpour', stops, LINE, { road: () => null, approach: here, rand: rng(1) }), []);
  assert.deepEqual(burstRequests('downpour', [], LINE, { road: straight, approach: here, rand: rng(1) }), []);
});

test('a hot spot near in a line but far by road (across the river) sends nothing, and is not offered once the player has driven off', () => {
  const h = tuning('hotspots');
  assert.deepEqual([approachMax('downpour'), approachMax('closing')], [h.approachStretch * h.stopM, h.approachStretch * h.mallM]);
  const far = spotSite({ x: 0, z: 300, group: 'bus_stop', street: 'Jalan Satok' });
  const road = (s: Site) => (s === far ? 10_000 : here(s));
  const r = burstRequests('downpour', [STOP, far], LINE, { road: straight, approach: road, rand: rng(1) });
  assert.deepEqual(r.map((q) => q.from), [STOP]);
  assert.deepEqual(burstRequests('downpour', [far], LINE, { road: straight, approach: road, rand: rng(1) }), []);
  assert.deepEqual(burstRequests('downpour', [STOP], LINE, { road: straight, approach: () => null, rand: rng(1) }), []);
  const b = burst('downpour', r, 0);
  assert.equal(hotOffers([b], { nextId: 1, approach: () => approachMax('downpour') + 1, rain: 1, hour: 12, hotels: [], malls: [] }).length, 0);
  assert.equal(hotOffers([b], { nextId: 1, approach: () => approachMax('downpour'), rain: 1, hour: 12, hotels: [], malls: [] }).length, 1);
});

test("closing time's requests: 3-4 shared over the malls, trips of 0.8-3.2 km", () => {
  const counts = new Set<number>();
  for (let seed = 1; seed <= 20; seed++) {
    const r = burstRequests('closing', [MALL, spotSite({ x: 0, z: -900, group: 'mall', street: 'Jalan Tun Razak' })], LINE, { road: straight, approach: here, rand: rng(seed) });
    counts.add(r.length);
    for (const q of r) assert.ok(q.trip >= 800 && q.trip <= 3200, `${q.trip}`);
    assert.equal(r[0].from, MALL);
    if (r.length > 1) assert.notEqual(r[1].from, MALL, 'shared out over the malls');
  }
  assert.deepEqual([...counts].sort(), [3, 4]);
});

test('a burst lasts its real seconds, whatever the game clock does, and a request taken is gone', () => {
  const req: HotRequest[] = [{ from: STOP, to: LINE[8], trip: 900 }, { from: STOP, to: LINE[12], trip: 1300 }];
  const b = burst('closing', [...req], 100);
  assert.equal(b.until, 100 + tuning('hotspots').closingSeconds);
  assert.ok(live(b, 100) && live(b, 219.9) && !live(b, 220));
  assert.equal(timeLeft(b, 100), '2:00');
  assert.equal(timeLeft(b, 155.5), '1:05');
  assert.equal(timeLeft(b, 300), '0:00');
  const d = burst('downpour', [...req], 0);
  assert.equal(d.until, tuning('hotspots').downpourSeconds);
  takeRequest([b], { from: STOP, to: LINE[8] });
  assert.equal(b.requests.length, 1);
  takeRequest([b], { from: STOP, to: LINE[12] });
  assert.ok(!live(b, 101), 'no request left: the burst is over');
  assert.ok(!live(null, 0));
});

const price = (bursts: Burst[], o: Partial<Parameters<typeof hotOffers>[1]> = {}): Offer[] =>
  hotOffers(bursts, { nextId: 7, approach: (s) => Math.hypot(s.x - 200, s.z), rain: 0, hour: 22.1, hotels: [], malls: [MALL], ...o });

test('closing requests are priced at the closing surge in place of the near-a-mall factor: x1.5 at night, inside x2 and the rain caps', () => {
  const s = tuning('surge');
  near(surgeFor({ rain: 0, hour: 22.1, trip: 2000, closing: true }).factor, 1.5);
  // (near a mall too: the closing replaces it, so it is still x1.5, not 1.725)
  near(surgeFor({ rain: 0, hour: 22.1, trip: 2000, near: 'mall', closing: true }).factor, 1.5);
  assert.deepEqual(surgeFor({ rain: 0, hour: 22.1, trip: 2000, closing: true }).why, ['night', 'closing']);
  // full rain: 1.6 x 1.2 x 1.25 = 2.4, held to x2.0; a short ride in the rain to x1.4
  near(surgeFor({ rain: 1, hour: 22.1, trip: 3000, closing: true }).factor, s.max);
  near(surgeFor({ rain: 1, hour: 22.1, trip: 1500, closing: true }).factor, s.rainShortCap);
  // a 3.9-star player's cap
  near(surgeFor({ rain: 0, hour: 22.1, trip: 2000, closing: true, cap: 1.2 }).factor, 1.2);

  const b = burst('closing', [{ from: MALL, to: LINE[19], trip: 2000 }, { from: MALL, to: LINE[25], trip: 2600 }], 0);
  const [o, p] = price([b]);
  assert.deepEqual([o.id, p.id, o.kind, o.hot, o.surge], [7, 8, 'ride', 'closing', 1.5]);
  assert.deepEqual(o.surgeWhy, ['night', 'closing']);
  near(o.approach, Math.hypot(200, 50));
  near(o.fare, rideFare(2000, 1.5));
  near(o.fare, 13.7, 0.051); // the idea's "2 km at night x1.2 x closing x1.25: RM 13.70"
});

test('downpour requests: the rain surge of a short ride, held to x1.4 (owner)', () => {
  const b = burst('downpour', [{ from: STOP, to: LINE[9], trip: 1000 }, { from: STOP, to: LINE[18], trip: 1900 }], 0);
  for (const o of price([b], { rain: 1, hour: 12 })) {
    assert.equal(o.surge, 1.4);
    assert.equal(o.hot, 'downpour');
    near(o.fare, rideFare(o.trip, 1.4));
  }
  // at night too (1.6 x 1.2 is far above it)
  assert.ok(price([b], { rain: 1, hour: 23 }).every((o) => o.surge === 1.4));
});

test("the rating's gate: below 4.0 a burst has one short request and the low surge cap; the level is pay on top", () => {
  const low = tuning('rating').shortOffersBelow - 0.05, [min, max] = tripRange('closing', low);
  assert.deepEqual([min, max], [BANDS[0].trip[0], BANDS[0].trip[1] * ROAD_STRETCH]);
  for (const seed of [1, 2, 3]) {
    const r = burstRequests('closing', [MALL], LINE, { road: straight, approach: here, rand: rng(seed), rating: low });
    assert.equal(r.length, 1);
    assert.ok(r[0].trip >= min && r[0].trip <= max);
    const d = burstRequests('downpour', [STOP, spotSite({ x: 0, z: 300, group: 'bus_stop', street: '' })], LINE, { road: straight, approach: here, rand: rng(seed), rating: low });
    assert.equal(d.length, 1);
  }
  // a burst made at 4.5 stars, shown at 3.95: only one of its requests, a short one, at x1.2 at most
  const b = burst('closing', [{ from: MALL, to: LINE[25], trip: 2600 }, { from: MALL, to: LINE[8], trip: 900 }, { from: MALL, to: LINE[9], trip: 1000 }], 0);
  const shown = price([b], { rating: low });
  assert.deepEqual(shown.map((o) => [o.trip, o.surge]), [[900, 1.2]]);
  assert.deepEqual(price([burst('closing', [{ from: MALL, to: LINE[25], trip: 2600 }], 0)], { rating: low }), [], 'no short one: none');
  // at 4.5 every request, at the full closing surge; a level on top (never part of the surge)
  assert.equal(price([b], { rating: 4.5 }).length, 3);
  const [lv] = price([b], { rating: 4.5, level: 2 });
  assert.equal(lv.surge, 1.5);
  assert.equal(lv.level, 2);
  near(lv.fare, Math.round(rideFare(2600, 1.5) * (1 + levelBonus(2)) * 10) / 10);
  // a pick-up with no road from the player is not offered
  assert.deepEqual(price([b], { approach: () => null }), []);
});

test('a ride from a hot spot survives a reload with its closing surge (the request itself is not saved)', () => {
  const [o] = price([burst('closing', [{ from: MALL, to: LINE[19], trip: 2000 }], 0)]);
  const job = readJob(JSON.parse(JSON.stringify(startJob(o))))!;
  assert.ok(job);
  assert.equal(job.offer.surge, 1.5);
  assert.deepEqual(job.offer.surgeWhy, ['night', 'closing']);
  assert.equal(job.offer.from.name, 'a shopping mall, Jalan Simpang Tiga');
  assert.equal(job.offer.hot, undefined);
  near(job.offer.fare, o.fare);
  assert.ok(job.offer.fare > fareFor('ride', 2000));
});

test('services.json: 42 mapped bus stops, after every older place', () => {
  const s = parseServices(JSON.parse(readFileSync('public/data/kuching/services.json', 'utf8')));
  const stops = s.byGroup.get('bus_stop')!;
  assert.equal(stops.length, 42);
  assert.ok(stops.every((p) => p.street.length > 0));
  // no two stops on top of each other (the pole and its platform, and the two sides of a road, are one)
  for (const a of stops) for (const b of stops) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 40);
});
