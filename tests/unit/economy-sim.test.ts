// PLAN_ECONOMY.md: the simulated player (node --test). Real offers on the real map with the prices of economy.json
// (tools/dev/earn-rate.ts) must earn what the plan's curve says, so a tuning edit cannot move it without failing here.
// E0 holds it to today's curve (section 1, measured by playing: deliveries and taxi fares only); E8 moves these bands to
// the curve of section 3 once the other jobs, fuel and rent exist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { earningRate, sampleOffers } from '../../tools/dev/earn-rate.ts';
import { SECONDS_PER_HOUR } from '../../src/world/dayCycle.ts';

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
