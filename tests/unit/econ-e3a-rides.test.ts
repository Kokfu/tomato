// PLAN_ECONOMY.md E3a: e-hail rides (src/play/rides.ts) and the long-trip taper of every kind (missions.ts): the surge
// from rain by its strength, the night and the rush hours and a pick-up near a hotel or a mall, held to x1.0-x2.0 and,
// for a short ride in the rain, to x1.4 (owner, 2026-11-29); the ride's fare from economy.json times its surge; above
// 5 km each kilometre paid at two thirds; a ride kept in the saved job (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEconomy, tuning } from '../../src/play/economy.ts';
import raw from '../../src/play/economy.json' with { type: 'json' };
import { fareFor, makeOffers, paidKm, payout, readJob, startJob } from '../../src/play/missions.ts';
import type { Offer } from '../../src/play/missions.ts';
import {
  RIDE_KINDS, canCarry, expectedSurge, inHours, isNight, isRush, nearPlace, rainFactor, rideFare, surgeFor, surgeLabel, surgeOffer, surgeText,
} from '../../src/play/rides.ts';
import type { Site } from '../../src/play/sites.ts';
import { DRIVE_KINDS } from '../../src/vehicle/VehiclePhysics.ts';
import { DAY_HOUR, EVENING_HOUR, NIGHT_HOUR } from '../../src/world/dayCycle.ts';

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`);
const DRY = 0, POUR = 1;
const LONG = 3000, SHORT = 1200;

test("the ride's prices are the plan's: RM 3.50 + 2.80 a km, surge x1.0 to x2.0 (rain up to 1.6, night 1.2, rush 1.3, near hotels and malls 1.15)", () => {
  const f = tuning('fares').ride, s = tuning('surge');
  assert.deepEqual([f.base, f.perKm], [3.5, 2.8]);
  assert.deepEqual([s.rain, s.night, s.rush, s.nearHotelsAndMalls, s.max, s.rainShortCap], [1.6, 1.2, 1.3, 1.15, 2, 1.4]);
  near(fareFor('ride', 1000), 6.3);
  near(fareFor('ride', 2500), 10.5);
  // the taxi keeps its better rate
  assert.ok(fareFor('taxi', 2000) > fareFor('ride', 2000));
});

test('economy.json: a bad surge is refused, naming the value', () => {
  const bad = (edit: (e: any) => void) => { const copy = structuredClone(raw) as any; edit(copy); return () => parseEconomy(copy); };
  assert.throws(bad((e) => { e.surge.rainShortCap = 2.5; }), /rainShortCap/);
  assert.throws(bad((e) => { e.surge.morningRushTo = 18; }), /rush/);
  assert.throws(bad((e) => { e.surge.nightFrom = 25; }), /nightFrom/);
  assert.throws(bad((e) => { e.fares.taper.rate = 1.5; }), /taper\.rate/);
  assert.throws(bad((e) => { delete e.tips.ride; }), /tips\.ride/);
  assert.doesNotThrow(bad(() => undefined));
});

test('rain raises the fare by its strength, nothing below a drizzle; night and rush by the hour, night past midnight', () => {
  near(rainFactor(0), 1);
  near(rainFactor(0.05), 1);
  near(rainFactor(0.5), 1.3);
  near(rainFactor(1), 1.6);
  near(rainFactor(7), 1.6);
  near(rainFactor(Number.NaN), 1);
  assert.ok(inHours(23, 20, 6) && inHours(2, 20, 6) && !inHours(6, 20, 6) && !inHours(12, 20, 6));
  assert.ok(inHours(7.5, 7, 9) && !inHours(9, 7, 9));
  // the game's own named hours (?time=day / evening / night)
  assert.ok(!isNight(DAY_HOUR) && !isRush(DAY_HOUR));
  assert.ok(isRush(EVENING_HOUR) && !isNight(EVENING_HOUR));
  assert.ok(isNight(NIGHT_HOUR) && !isRush(NIGHT_HOUR));
  assert.ok(isRush(8) && isNight(3) && isNight(24 + 2));
});

test('the surge multiplies its causes, says why, and is held to x1.0-x2.0 in steps of 0.05', () => {
  assert.deepEqual(surgeFor({ rain: DRY, hour: 12, trip: LONG }), { factor: 1, why: [], capped: false });
  assert.deepEqual(surgeFor({ rain: DRY, hour: 12, trip: LONG, near: 'hotel' }), { factor: 1.15, why: ['hotel'], capped: false });
  assert.deepEqual(surgeFor({ rain: DRY, hour: 8, trip: LONG }).factor, 1.3);
  assert.deepEqual(surgeFor({ rain: DRY, hour: 22, trip: LONG, near: 'mall' }), { factor: 1.4, why: ['night', 'mall'], capped: false });
  // full rain at night near a mall: 1.6 x 1.2 x 1.15 = 2.2, held to 2
  assert.deepEqual(surgeFor({ rain: POUR, hour: 22, trip: LONG, near: 'mall' }), { factor: 2, why: ['rain', 'night', 'mall'], capped: true });
  // E3's Done when: rain on at 1 and a night hour: above x1.5 (for a ride longer than a short one)
  assert.ok(surgeFor({ rain: POUR, hour: NIGHT_HOUR, trip: LONG }).factor > 1.5);
  for (let h = 0; h < 24; h += 0.5) for (const rain of [0, 0.3, 0.7, 1]) for (const trip of [300, SHORT, LONG, 9000]) for (const n of [null, 'hotel', 'mall'] as const) {
    const f = surgeFor({ rain, hour: h, trip, near: n }).factor;
    assert.ok(f >= 1 && f <= 2, `${f} at ${h} h`);
    near(Math.round(f * 20) / 20, f);
  }
  assert.equal(surgeText(1, []), '');
  assert.equal(surgeText(1.6, ['rain', 'night']), 'x1.6 · rain, night');
  assert.equal(surgeText(1.15, ['hotel']), 'x1.15 · near a hotel');
  assert.equal(surgeLabel(2), 'x2.0');
  assert.equal(surgeLabel(1.35), 'x1.35');
});

test('owner, 2026-11-29: a short ride in the rain is held to x1.4, whatever else raises it; a dry short ride is not', () => {
  const cap = tuning('surge').rainShortCap;
  for (const h of [3, 8, 12, 18, 22]) for (const n of [null, 'hotel', 'mall'] as const) {
    const s = surgeFor({ rain: POUR, hour: h, trip: SHORT, near: n });
    assert.ok(s.factor <= cap, `${s.factor} at ${h} h near ${n}`);
  }
  assert.ok(surgeFor({ rain: POUR, hour: 22, trip: SHORT }).capped);
  assert.equal(surgeFor({ rain: POUR, hour: 12, trip: 2000 }).factor, 1.4); // 2 km is short
  assert.equal(surgeFor({ rain: POUR, hour: 12, trip: 2001 }).factor, 1.6);
  assert.equal(surgeFor({ rain: DRY, hour: 22, trip: SHORT, near: 'mall' }).factor, 1.4);
  assert.equal(surgeFor({ rain: DRY, hour: 18, trip: SHORT, near: 'mall' }).factor, 1.5);
});

test('a pick-up within 150 m of a hotel or a mall; a mall wins', () => {
  const hotels = [{ x: 0, z: 0 }], malls = [{ x: 400, z: 0 }];
  assert.equal(nearPlace(100, 100, hotels, malls), 'hotel');
  assert.equal(nearPlace(300, 0, hotels, malls), 'mall');
  assert.equal(nearPlace(200, 0, hotels, malls), null);
  assert.equal(nearPlace(0, 0, hotels, [{ x: 50, z: 0 }]), 'mall');
  assert.equal(nearPlace(0, 0, [], []), null);
});

test('any car carries a passenger; not a kapcai, not a lorry (E14: it hauls freight), not on foot', () => {
  assert.deepEqual([...RIDE_KINDS].sort(), DRIVE_KINDS.filter((k) => k !== 'kapcai' && k !== 'lorry').sort());
  for (const k of DRIVE_KINDS) {
    assert.equal(canCarry(k, true), k !== 'kapcai' && k !== 'lorry', k);
    assert.equal(canCarry(k, false), false, k);
  }
});

test('above 5 km each kilometre is paid at two thirds, for every kind; short trips are unchanged', () => {
  near(paidKm(0), 0);
  near(paidKm(-5), 0);
  near(paidKm(3000), 3);
  near(paidKm(5000), 5);
  near(paidKm(8000), 5 + 3 * 0.6667, 1e-9);
  near(paidKm(10_000), 8.3335);
  for (const kind of ['delivery', 'taxi', 'ride'] as const) {
    const { base, perKm } = tuning('fares')[kind];
    near(fareFor(kind, 4000), Math.round((base + perKm * 4) * 10) / 10);
    near(fareFor(kind, 10_000), Math.round((base + perKm * 8.3335) * 10) / 10);
    // a longer trip still pays more, by less a km
    assert.ok(fareFor(kind, 7000) - fareFor(kind, 6000) < fareFor(kind, 4000) - fareFor(kind, 3000));
    assert.ok(fareFor(kind, 7000) > fareFor(kind, 6000));
    // ?econ=0 keeps night 2's fares: no taper
    near(fareFor(kind, 10_000, false), Math.round((base + perKm * 10) * 10) / 10);
  }
  const far = makeOffers('taxi', [{ x: 0, z: 0, group: 'stay' }, { x: 2900, z: 0, group: 'shop' }], 500, 0, { rand: () => 0, road: (ax, az, bx, bz) => (Math.abs(ax - bx) + Math.abs(az - bz)) * 2.4, taper: false });
  assert.equal(far.length, 1);
  near(far[0].fare, fareFor('taxi', far[0].trip, false));
  assert.ok(far[0].trip > 5000 && far[0].fare > fareFor('taxi', far[0].trip));
});

const SITES: Site[] = [];
for (let i = 0; i < 40; i++) SITES.push({ x: (i % 8) * 200, z: Math.floor(i / 8) * 250, group: (['stay', 'food', 'shop', 'office', 'care'] as const)[i % 5] });
const rand = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

test('ride offers: the fare is the ride fare times the surge fixed when it is offered, and a ride pays fare x surge + tip', () => {
  const offers = makeOffers('ride', SITES, 0, 0, { rand, road: (ax, az, bx, bz) => Math.abs(ax - bx) + Math.abs(az - bz) });
  assert.ok(offers.length >= 2);
  for (const o of offers) assert.ok(o.kind === 'ride' && o.surge === undefined);
  const hotels = SITES.filter((s) => s.group === 'stay');
  for (const o of offers) {
    surgeOffer(o, { rain: POUR, hour: NIGHT_HOUR }, hotels, []);
    assert.ok(o.surge! >= 1.4 && o.surge! <= 2);
    assert.ok(o.surgeWhy!.includes('rain') && o.surgeWhy!.includes('night'));
    near(o.fare, rideFare(o.trip, o.surge!));
    near(o.fare, Math.round(fareFor('ride', o.trip) * o.surge! * 10) / 10);
    const pay = payout({ ...startJob(o), stage: 'dropoff', time: 1 });
    near(pay.fare, o.fare);
    // the ride's tip: 15 % of the surged fare on time, a fifth less for each collision, none at twice the par
    near(pay.tip, Math.round(o.fare * tuning('tips').ride * 10) / 10);
    assert.ok(payout({ ...startJob(o), stage: 'dropoff', time: 1, crashes: 1 }).tip < pay.tip || pay.tip === 0);
    assert.equal(payout({ ...startJob(o), stage: 'dropoff', time: 1e6 }).tip, 0);
  }
  const dry = makeOffers('ride', SITES, 0, 0, { rand, road: (ax, az, bx, bz) => Math.abs(ax - bx) + Math.abs(az - bz) });
  for (const o of dry) { surgeOffer(o, { rain: DRY, hour: 12 }, [], []); assert.equal(o.surge, 1); near(o.fare, fareFor('ride', o.trip)); }
});

test('a ride in hand is saved and read back with its surge; a bad surge or a ride dressed as another job is refused', () => {
  const from: Site = { x: 10, z: 20, group: 'stay' }, to: Site = { x: 900, z: 40, group: 'shop' };
  const offer: Offer = { id: 3, kind: 'ride', from, to, approach: 400, trip: 2600, fare: 14.3, surge: 1.6, surgeWhy: ['rain', 'hotel'] };
  const job = { ...startJob(offer), stage: 'dropoff' as const, time: 12, crashes: 1 };
  const back = readJob(JSON.parse(JSON.stringify(job)))!;
  assert.ok(back);
  assert.deepEqual([back.offer.kind, back.offer.surge, back.offer.surgeWhy, back.offer.fare, back.stage, back.crashes], ['ride', 1.6, ['rain', 'hotel'], 14.3, 'dropoff', 1]);
  const bad = (edit: (o: any) => void) => { const j = JSON.parse(JSON.stringify(job)); edit(j.offer); return readJob(j); };
  assert.equal(bad((o) => { o.surge = 2.5; }), null);
  assert.equal(bad((o) => { o.surge = 0.5; }), null);
  assert.equal(bad((o) => { o.surge = 'x2'; }), null);
  assert.equal(bad((o) => { o.kind = 'taxi'; }), null); // only a ride has a surge
  assert.equal(bad((o) => { o.via = { x: 1, z: 1, group: 'food' }; o.firstLeg = 100; }), null);
  assert.deepEqual(bad((o) => { o.surgeWhy = ['rain', 'storm', 3]; })?.offer.surgeWhy, ['rain']);
  // an older saved ride without a surge reads as no surge
  assert.equal(bad((o) => { delete o.surge; delete o.surgeWhy; })?.offer.surge, 1);
  // the old kinds are read as before, with no surge
  const taxi = readJob({ ...job, offer: { ...offer, kind: 'taxi', surge: undefined, surgeWhy: undefined } });
  assert.ok(taxi && taxi.offer.surge === undefined);
});

test('the surge a ride can expect over a game day is above x1 and well under the cap', () => {
  const plain = expectedSurge(LONG, null), mall = expectedSurge(LONG, 'mall'), short = expectedSurge(SHORT, null);
  assert.ok(plain > 1.1 && plain < 1.4, `${plain}`);
  assert.ok(mall > plain && mall < 1.6, `${mall}`);
  assert.ok(short <= plain, `${short} against ${plain}`);
  // more rain, more surge
  assert.ok(expectedSurge(LONG, null, 0.5) > plain);
});
