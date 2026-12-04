// PLAN_ECONOMY.md: the simulated player (node --test). Real offers on the real map with the prices of economy.json
// (tools/dev/earn-rate.ts) must earn what the plan's curve says, so a tuning edit cannot move it without failing here.
// E0 holds it to today's curve (section 1, measured by playing: deliveries and taxi fares only); E8 moves these bands to
// the curve of section 3 once the other jobs, fuel and rent exist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { earningRate, incomeShares, longTrip, sampleOffers } from '../../tools/dev/earn-rate.ts';
import { tuning } from '../../src/play/economy.ts';
import { rideFare } from '../../src/play/rides.ts';
import { SECONDS_PER_HOUR } from '../../src/world/dayCycle.ts';
import { fuelPerMinute } from '../../src/play/fuel.ts';

const offers = sampleOffers();
const delivery = earningRate(offers.delivery), taxi = earningRate(offers.taxi);
const within = (got: number, lo: number, hi: number, what: string) => assert.ok(got >= lo * 0.75 && got <= hi * 1.25, `${what}: ${got} is outside ${lo} to ${hi} (±25 %)`);

test('there are enough offers from the six places to measure with', () => {
  assert.ok(offers.delivery.length >= 36 && offers.taxi.length >= 36, `${offers.delivery.length} deliveries, ${offers.taxi.length} fares`);
});

test("today's curve: about RM 1.70 a real minute on deliveries and RM 2.10 on fares", () => {
  within(delivery.perMinute, 1.7, 1.7, 'deliveries, RM a minute');
  within(taxi.perMinute, 2.1, 2.1, 'fares, RM a minute');
});

test("today's curve: RM 100 to 125 an hour, about RM 25 a game day", () => {
  for (const r of [delivery, taxi]) within(r.perMinute * 60, 100, 125, 'RM an hour');
  // (a game day: 12 daytime and 12 night hours at the clock's two rates)
  const dayMinutes = (12 * SECONDS_PER_HOUR.day + 12 * SECONDS_PER_HOUR.night) / 60;
  within(((delivery.perMinute + taxi.perMinute) / 2) * dayMinutes, 25, 25, 'RM a game day');
});

test('no job kind pays far more a minute than the other, and repairs leave a gain', () => {
  const [lo, hi] = [delivery.perMinute, taxi.perMinute].sort((a, b) => a - b);
  assert.ok(hi / lo <= 1.5, `${hi} against ${lo}`);
  for (const r of [delivery, taxi]) assert.ok(r.perMinuteAfterRepairs > 0.5 && r.perMinuteAfterRepairs < r.perMinute);
});

test('E2b, the sinks: fuel 8-10 % of pay; repairs 5-15 % at a crash in ten jobs; the mechanic dearer and still a gain', () => {
  // (section 3's shares, ±25 %. Fuel in the own hatch on deliveries and in the taxi on fares)
  within((fuelPerMinute('hatch', delivery.kmPerMinute) / delivery.perMinute) * 100, 8, 10, 'fuel, % of delivery pay');
  within((fuelPerMinute('taxi', taxi.kmPerMinute) / taxi.perMinute) * 100, 8, 10, 'fuel, % of fare pay');
  // repairs are crash-dependent: at a crash in ten jobs, repaired at a workshop each time, they take 5-15 %
  for (const r of [earningRate(offers.delivery, 10), earningRate(offers.taxi, 10)]) within((r.repairsPerMinute / r.perMinute) * 100, 5, 15, 'workshop repairs at a crash in ten jobs, % of pay');
  // at the simulated player's crash in five jobs they take about a quarter (measured 2026-12-04: 27 % / 23 %), left for
  // E8's balance pass; the mobile mechanic, at twice that, still leaves a gain
  for (const r of [delivery, taxi]) {
    assert.ok(r.repairsPerMinute / r.perMinute < 0.33, `repairs ${r.repairsPerMinute} of ${r.perMinute} a minute`);
    assert.ok(r.mechanicPerMinute > r.repairsPerMinute * 1.5 && r.mechanicPerMinute < r.perMinute * 0.75, `mechanic ${r.mechanicPerMinute} of ${r.perMinute}`);
  }
});

// ---- E3a: rides, road-class speeds, the income shares, the long-trip taper ------------------------------------------

const ride = earningRate(offers.ride);
const kinds = [delivery, taxi, ride], medianRate = [...kinds.map((r) => r.perMinute)].sort((a, b) => a - b)[1];

test('E3a: the simulated player drives at road-class speeds, about 8 m/s in town as E0 assumed', () => {
  assert.ok(offers.ride.length >= 36, `${offers.ride.length} rides`);
  for (const r of kinds) assert.ok(r.metresPerSecond >= 7 && r.metresPerSecond <= 10, `${r.metresPerSecond} m/s`);
});

test('E3a: rides pay about what the other jobs pay a minute (no kind above 1.5x the median), at a surge of about x1.3 over a day', () => {
  for (const r of kinds) assert.ok(r.perMinute <= medianRate * 1.5 && r.perMinute >= medianRate / 1.5, `${r.perMinute} against the median ${medianRate}`);
  assert.ok(ride.surge! > 1.1 && ride.surge! < 1.5, `median expected surge ${ride.surge}`);
  // the taxi keeps a better rate a kilometre; the ride's surge brings it close a minute
  assert.ok(ride.perMinute > delivery.perMinute * 0.9 && ride.perMinute < taxi.perMinute * 1.1, `${ride.perMinute}`);
});

test("E3a: section 3's income shares: deliveries 35 % and e-hail with taxi fares 35 %, i.e. about half each of what the two earn", () => {
  const s = incomeShares(delivery, taxi, ride);
  within(s.fares, 50, 50, 'e-hail and taxi fares, % of job income at equal time');
  within(s.delivery, 50, 50, 'deliveries, % of job income at equal time');
  assert.ok(Math.abs(s.ride - s.taxi) < 10, `rides ${s.ride} %, taxi ${s.taxi} %`);
});

test('E3a: owner, 2026-11-29: the long-trip taper keeps a 10 km airport fare under 1.25x the median rate (it was 1.3x or more)', () => {
  const t = longTrip(offers.taxi);
  assert.ok(t.km > 8 && t.metresPerSecond > 10, `${t.km} km at ${t.metresPerSecond} m/s`);
  assert.ok(t.taxi.untapered >= medianRate * 1.3, `untapered ${t.taxi.untapered} against ${medianRate}`);
  assert.ok(t.taxi.tapered < medianRate * 1.25 && t.ride.tapered < medianRate * 1.25, `tapered ${t.taxi.tapered} / ${t.ride.tapered}`);
});

test('E3a: owner, 2026-11-29: a short ride in the rain, at its x1.4 cap, stays under 1.5x the median rate (measured 2026-12-04: 2.24 against 2.00; 2.56 at x1.6)', () => {
  const short = offers.ride.filter((o) => o.trip <= tuning('surge').shortKm * 1000);
  assert.ok(short.length >= 10, `${short.length} short rides`);
  const at = (surge: number) => earningRate(short.map((o) => ({ ...o, surge, fare: rideFare(o.trip, surge) })), 1e9).perMinute;
  const cap = tuning('surge').rainShortCap;
  assert.ok(at(cap) <= medianRate * 1.5, `${at(cap)} at x${cap} against ${medianRate}`);
  assert.ok(at(tuning('surge').rain) > at(cap));
});
