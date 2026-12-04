// PLAN_ECONOMY.md E3b: the passenger rating and how it shapes offers, skill levels per job kind and the streak
// (src/play/rating.ts, missions.ts, rides.ts, save2.ts; node --test). E3's Done-when for E3b: a collision on the way
// lowers the rating; a 3.9-star player gets only short offers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEconomy, tuning } from '../../src/play/economy.ts';
import raw from '../../src/play/economy.json' with { type: 'json' };
import { arrive, fareFor, makeOffers, payout, readJob, startJob } from '../../src/play/missions.ts';
import type { Job, Offer, OfferOptions } from '../../src/play/missions.ts';
import {
  bonusText, harshBrake, isClean, levelBonus, levelOf, levelOffer, lowNear, nearFactor, nextRating, nextStreak, ratingChange, rated, shortOnly,
  starsText, streakBonus, surgeCap, toNextLevel,
} from '../../src/play/rating.ts';
import { rideFare, surgeFor, surgeOffer } from '../../src/play/rides.ts';
import { freshSave2, migrateV1, parseSave2 } from '../../src/play/save2.ts';
import type { Site } from '../../src/play/sites.ts';
import { NIGHT_HOUR } from '../../src/world/dayCycle.ts';

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`);
const CLEAN = { onTime: true, crashes: 0, harsh: false };

test("the tuning: 4.5 stars to start, short offers only below 4.0, +4 % a level for every 10 clean jobs up to +20 %, a streak's tip +20 % after 3", () => {
  const r = tuning('rating'), k = tuning('skill');
  assert.deepEqual([r.start, r.min, r.max, r.shortOffersBelow, r.nearFrom], [4.5, 1, 5, 4, 4.5]);
  assert.deepEqual([k.jobsPerLevel, k.perLevel, k.maxLevel, k.streakJobs, k.streakTip], [10, 0.04, 5, 3, 0.2]);
  near(levelBonus(k.maxLevel), 0.2);
  const bad = (edit: (e: any) => void) => { const copy = structuredClone(raw) as any; edit(copy); return () => parseEconomy(copy); };
  assert.throws(bad((e) => { e.rating.lowSurgeCap = 2.5; }), /lowSurgeCap/);
  assert.throws(bad((e) => { e.rating.nearFrom = 3.5; }), /nearFrom/);
  assert.throws(bad((e) => { e.rating.lowNearMin = 900; }), /lowNearMin/);
  assert.throws(bad((e) => { e.skill.perLevel = 0.15; }), /half the pay/);
  assert.throws(bad((e) => { delete e.skill.streakTip; }), /skill\.streakTip/);
  assert.doesNotThrow(bad(() => undefined));
});

test('only passenger jobs are rated: taxi fares and rides, not deliveries', () => {
  assert.deepEqual([rated('taxi'), rated('ride'), rated('delivery')], [true, true, false]);
});

test('the rating: a clean ride raises it; late, each collision and a harsh stop lower it; held to 1-5', () => {
  const r = tuning('rating');
  near(ratingChange(CLEAN), r.clean);
  near(ratingChange({ ...CLEAN, onTime: false }), -r.late);
  near(ratingChange({ ...CLEAN, harsh: true }), -r.harshStop);
  near(ratingChange({ ...CLEAN, crashes: 2 }), -2 * r.perCrash);
  // (at most three collisions count)
  near(ratingChange({ onTime: false, crashes: 9, harsh: true }), -(r.late + 3 * r.perCrash + r.harshStop));
  // E3's Done-when: a collision on the way lowers the rating, even on time and with a gentle stop
  assert.ok(nextRating(4.5, { ...CLEAN, crashes: 1 }) < 4.5);
  near(nextRating(4.5, CLEAN), 4.55);
  near(nextRating(5, CLEAN), 5);
  near(nextRating(1.1, { onTime: false, crashes: 3, harsh: true }), 1);
  near(nextRating(NaN, CLEAN), r.start + r.clean);
  // a player who crashes once in five jobs (the simulated player) stays where they started
  let s: number = r.start;
  for (let i = 1; i <= 20; i++) s = nextRating(s, { ...CLEAN, crashes: i % 5 === 0 ? 1 : 0 });
  near(s, r.start, 1e-6);
});

test('the stars as shown: rounded down to a tenth, so 3.96 reads 3.9 while it gets short offers', () => {
  assert.deepEqual([starsText(4.5), starsText(3.96), starsText(4), starsText(4.04), starsText(5)], ['4.5', '3.9', '4.0', '4.0', '5.0']);
  assert.deepEqual([shortOnly(3.99), shortOnly(4), shortOnly(4.5)], [true, false, false]);
});

test('what the rating shapes: the ride surge held to x1.2 below 4.0; pick-ups nearer from 4.5 up', () => {
  assert.equal(surgeCap(3.9), tuning('rating').lowSurgeCap);
  assert.equal(surgeCap(4), tuning('surge').max);
  const pour = surgeFor({ rain: 1, hour: NIGHT_HOUR, trip: 3000, cap: surgeCap(3.9) });
  assert.deepEqual([pour.factor, pour.capped], [1.2, true]);
  assert.equal(surgeFor({ rain: 1, hour: NIGHT_HOUR, trip: 3000, cap: surgeCap(4.5) }).factor, 1.9);
  // (the cap never raises a surge, and no cap is below x1)
  assert.equal(surgeFor({ rain: 0, hour: 12, trip: 3000, cap: 0.5 }).factor, 1);
  assert.deepEqual([nearFactor(3), nearFactor(4.5), nearFactor(5)], [1, 1, tuning('rating').nearAtMax]);
  assert.ok(nearFactor(4.8) < 1 && nearFactor(4.8) > nearFactor(5));
});

// A grid of places 40 to 1,600 m from the origin, in every group, with Manhattan road distances.
const SITES: Site[] = [];
for (let i = 0; i < 400; i++) {
  const a = (i * 2.399) % (2 * Math.PI), d = 40 + ((i * 97) % 1560);
  SITES.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, group: (['stay', 'food', 'shop', 'office', 'care', 'sight'] as const)[i % 6] });
}
const seeded = (seed: number) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const opts = (seed: number, rating?: number): OfferOptions => ({ rand: seeded(seed), road: (ax, az, bx, bz) => Math.abs(ax - bx) + Math.abs(az - bz), rating });
const dist = (s: Site) => Math.hypot(s.x, s.z);
const straight = (o: Offer) => Math.hypot(o.to.x - o.from.x, o.to.z - o.from.z);

test("E3's Done-when: a 3.9-star player gets only short offers, from farther off; at 4.0 the longer ones come back", () => {
  const [lo, hi] = lowNear();
  for (const kind of ['taxi', 'ride'] as const) for (let seed = 1; seed <= 20; seed++) {
    const low = makeOffers(kind, SITES, 0, 0, opts(seed, 3.9));
    assert.equal(low.length, 1, `${kind} seed ${seed}`);
    assert.ok(straight(low[0]) <= 520, `a short trip, not ${straight(low[0])} m`);
    assert.ok(dist(low[0].from) >= lo && dist(low[0].from) <= hi, `pick-up ${dist(low[0].from)} m off`);
    const ok = makeOffers(kind, SITES, 0, 0, opts(seed, 4));
    assert.equal(ok.length, 3);
    assert.ok(straight(ok[2]) >= 1200);
  }
  // with no rating given (deliveries; `?rating=0`) all three bands, as before
  assert.equal(makeOffers('delivery', SITES, 0, 0, opts(3)).length, 3);
  // and where a band's ring is empty it stays empty, as before E3b (only the low rating's far ring falls back nearer)
  const close: Site[] = SITES.filter((s) => dist(s) < 140);
  assert.ok(close.length >= 4);
  for (const rating of [undefined, 4.5, 5]) assert.equal(makeOffers('ride', close, 0, 0, opts(5, rating)).length, 1, `rating ${rating}`);
  assert.equal(makeOffers('ride', close, 0, 0, opts(5, 3.9)).length, 1);
});

test('a better rating brings the pick-ups nearer: at 5 stars no further than 70 % of each band', () => {
  let sum45 = 0, sum5 = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const at45 = makeOffers('ride', SITES, 0, 0, opts(seed, 4.5)), at5 = makeOffers('ride', SITES, 0, 0, opts(seed, 5));
    assert.equal(at5.length, 3);
    [420, 900, 1800].forEach((far, i) => assert.ok(dist(at5[i].from) <= Math.max(far * tuning('rating').nearAtMax, [0, 150, 300][i] + 50) + 1e-6, `band ${i}: ${dist(at5[i].from)}`));
    sum45 += at45.reduce((s, o) => s + o.approach, 0);
    sum5 += at5.reduce((s, o) => s + o.approach, 0);
  }
  assert.ok(sum5 < sum45 * 0.85, `approach ${sum5} against ${sum45}`);
  // where nothing is that near, the band's full reach
  const sparse: Site[] = [{ x: 400, z: 0, group: 'stay' }, { x: 800, z: 0, group: 'shop' }];
  assert.equal(makeOffers('ride', sparse, 0, 0, opts(1, 5)).length, 1);
});

test('skill levels: one for every 10 clean jobs, +4 % pay each, up to level 5 (+20 %)', () => {
  assert.deepEqual([0, 9, 10, 19, 20, 49, 50, 500].map(levelOf), [0, 0, 1, 1, 2, 4, 5, 5]);
  assert.deepEqual([0, 9, 10, 49, 50].map(toNextLevel), [10, 1, 10, 1, 0]);
  near(levelBonus(2), 0.08);
  assert.equal(bonusText(levelBonus(2)), '+8 %');
  assert.deepEqual([isClean(true, 0), isClean(false, 0), isClean(true, 1)], [true, false, false]);
});

test('a level multiplies the fare, a ride with its surge in it, never the surge', () => {
  const from: Site = { x: 0, z: 0, group: 'stay' }, to: Site = { x: 900, z: 0, group: 'shop' };
  const ride: Offer = { id: 1, kind: 'ride', from, to, approach: 300, trip: 2500, fare: 0 };
  surgeOffer(ride, { rain: 1, hour: NIGHT_HOUR }, [], []);
  const surged = ride.fare;
  levelOffer(ride, 2);
  assert.deepEqual([ride.surge, ride.level], [1.9, 2]);
  near(ride.fare, Math.round(rideFare(2500, 1.9) * 1.08 * 10) / 10);
  assert.ok(ride.fare > surged);
  // a level-5 fare at the top surge is above x2 of the plain fare: the level is pay on top, the surge keeps its cap
  const top: Offer = { id: 2, kind: 'ride', from, to, approach: 300, trip: 4000, fare: 0 };
  surgeOffer(top, { rain: 1, hour: NIGHT_HOUR }, [{ x: 0, z: 0 }], [{ x: 0, z: 0 }]);
  levelOffer(top, 5);
  assert.equal(top.surge, 2);
  near(top.fare, Math.round(rideFare(4000, 2) * 1.2 * 10) / 10);
  // level 0 leaves the offer alone
  const plain: Offer = { id: 3, kind: 'delivery', from, to, approach: 300, trip: 1000, fare: fareFor('delivery', 1000) };
  levelOffer(plain, 0);
  assert.deepEqual([plain.level, plain.fare], [undefined, fareFor('delivery', 1000)]);
});

test('the streak: after three clean jobs in a row a clean job tips 20 % more; late or a collision ends it', () => {
  assert.deepEqual([0, 1, 2, 3, 7].map((s) => streakBonus(s, true)), [0, 0, 0, 0.2, 0.2]);
  assert.equal(streakBonus(5, false), 0);
  assert.deepEqual([nextStreak(2, true), nextStreak(5, false), nextStreak(-3, true)], [3, 0, 1]);
  const from: Site = { x: 0, z: 0, group: 'food' }, to: Site = { x: 700, z: 0, group: 'stay' };
  const offer: Offer = { id: 1, kind: 'delivery', from, to, approach: 0, trip: 700, fare: 10 };
  const done = (crashes: number, time = 1): Job => ({ ...startJob(offer), stage: 'dropoff', time, crashes });
  const plain = payout(done(0)), streaked = payout(done(0), 3);
  assert.deepEqual([plain.tip, plain.streak], [4, 0]);
  assert.deepEqual([streaked.tip, streaked.total, streaked.streak], [4.8, 14.8, 0.2]);
  // a collision on the leg: no streak tip (and the streak ends)
  assert.equal(payout(done(1), 3).streak, 0);
  assert.equal(payout(done(0, 1e6), 3).streak, 0);
  // arrive() passes the streak on to the payout
  const job = { ...startJob(offer), stage: 'dropoff' as const, time: 1 };
  assert.equal(arrive(job, 4)!.tip, 4.8);
});

test('the harsh stop: braking at 7 m/s^2 or more from 10 m/s within 30 m of the drop-off', () => {
  const at = (v: number, x = 0) => ({ v, x, z: 0 });
  assert.equal(harshBrake(at(12), at(9.4, 3), 0.25, 20), true); // 10.4 m/s^2 from 43 km/h, a stamp on the brake
  assert.equal(harshBrake(at(-12), at(-9.4, 3), 0.25, 20), true); // (in reverse too)
  assert.equal(harshBrake(at(12), at(11, 3), 0.25, 20), false); // 4 m/s^2, a gentle stop
  // the keyboard's full brake from ordinary town speed (30 km/h) at the marker is not harsh
  assert.equal(harshBrake(at(8.3), at(5.6, 2), 0.25, 20), false);
  assert.equal(harshBrake(at(12), at(9.4, 3), 0.25, 60), false); // still far from the stop
  assert.equal(harshBrake(at(12), at(0, 300), 0.25, 5), false); // placed somewhere else: not braking
  assert.equal(harshBrake(at(12), at(0), 0, 5), false);
});

test('save v2: clean jobs by kind and the streak are kept; a save from before E3b counts its jobs as clean', () => {
  const s = freshSave2();
  assert.deepEqual([s.clean.delivery, s.clean.ride, s.streak, s.rating], [0, 0, 0, tuning('rating').start]);
  s.jobs.delivery = 14; s.jobs.ride = 3; s.clean.delivery = 11; s.clean.ride = 2; s.streak = 4; s.rating = 3.85;
  const back = parseSave2(JSON.stringify(s))!;
  assert.deepEqual([back.clean.delivery, back.clean.ride, back.clean.taxi, back.streak, back.rating], [11, 2, 0, 4, 3.85]);
  // never more clean jobs than jobs; damaged numbers read as none
  const odd = parseSave2(JSON.stringify({ ...s, clean: { delivery: 99, ride: -2, taxi: 'x' }, streak: -1 }))!;
  assert.deepEqual([odd.clean.delivery, odd.clean.ride, odd.clean.taxi, odd.streak], [14, 0, 0, 0]);
  // the migration: an E3a save has no `clean` and no `streak`
  const { clean: _c, streak: _s, ...old } = s;
  const migrated = parseSave2(JSON.stringify(old))!;
  assert.deepEqual([migrated.clean.delivery, migrated.clean.ride, migrated.streak, levelOf(migrated.clean.delivery)], [14, 3, 0, 1]);
  // and from version 1
  const v1 = migrateV1({ v: 1, money: 5, earned: 20, delivery: 12, taxi: 3, vehicle: null });
  assert.deepEqual([v1.clean.delivery, v1.clean.taxi, v1.streak], [12, 3, 0]);
});

test('a job in hand keeps its level and a harsh stop through a reload; a bad level is dropped', () => {
  const from: Site = { x: 10, z: 20, group: 'stay' }, to: Site = { x: 900, z: 40, group: 'shop' };
  const offer: Offer = { id: 3, kind: 'ride', from, to, approach: 400, trip: 2600, fare: 15.4, surge: 1.6, surgeWhy: ['rain'], level: 2 };
  const job = { ...startJob(offer), stage: 'dropoff' as const, time: 12, crashes: 0, harsh: true };
  const back = readJob(JSON.parse(JSON.stringify(job)))!;
  assert.deepEqual([back.offer.level, back.offer.fare, back.harsh], [2, 15.4, true]);
  for (const level of [0, 9, 2.5, '2']) assert.equal(readJob({ ...job, offer: { ...offer, level } })!.offer.level, undefined);
  assert.equal(readJob({ ...job, stage: 'pickup' })!.harsh, undefined);
  // arriving at the pick-up starts the drop-off leg without a harsh stop
  const fresh = { ...startJob(offer), harsh: true };
  arrive(fresh);
  assert.deepEqual([fresh.stage, fresh.harsh], ['dropoff', false]);
});
