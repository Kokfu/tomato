// PLAN_ECONOMY.md: the simulated player (node --test). Real offers on the real map with the prices of economy.json
// (tools/dev/earn-rate.ts) must earn what the plan's curve says, so a tuning edit cannot move it without failing here.
// E0 holds it to today's curve (section 1, measured by playing: deliveries and taxi fares only); E8 moves these bands to
// the curve of section 3 once the other jobs, fuel and rent exist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleTourOffers } from '../../tools/dev/earn-rate.ts';
import { DROP_STOP, sampleCourierOffers } from '../../tools/dev/earn-rate.ts';
import { roundTime } from '../../src/play/courier.ts';
import { airportLoop, busWait, sampleSentralOffers, sentralLoop, bestOfScreens, DAWN, earningRate, sampleAirportOffers, EXPRESS_PACE, homeProgression, hotSession, incomeShares, incomeWithCargo, incomeWithExpress, longTrip, PLAYER, progression, sampleCargoOffers, sampleExpressOffers, sampleHotOffers, sampleOffers, TRIAL_PACE, trialLadder, trialRuns } from '../../tools/dev/earn-rate.ts';
import { cargoFare, conditionAfter } from '../../src/play/cargo.ts';
import { damageFrom } from '../../src/play/crash.ts';
import { expressPar, inOldTown } from '../../src/play/express.ts';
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

test("today's curve: about RM 2.10 a real minute on deliveries and RM 2.20 on fares (E8b: they were 1.70 and 2.10, night 2's fares; ?econ=0 keeps those)", () => {
  within(delivery.perMinute, 2.1, 2.1, 'deliveries, RM a minute');
  within(taxi.perMinute, 2.2, 2.2, 'fares, RM a minute');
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

// ---- E3b: the rating's offers, skill levels and the streak ------------------------------------------------------------

test('E3b: the streak is counted (a clean job after three in a row tips 20 % more) and adds a little, never a new rate', () => {
  for (const [list, r] of [[offers.delivery, delivery], [offers.taxi, taxi], [offers.ride, ride]] as const) {
    const without = earningRate(list, undefined, { streak: false });
    // (the player crashes once in five jobs: about one job in five has the streak's tip)
    assert.ok(r.streakJobs >= list.length / 7 && r.streakJobs <= list.length / 4, `${r.streakJobs} of ${list.length}`);
    assert.ok(r.perMinute >= without.perMinute && r.perMinute <= without.perMinute * 1.03, `${r.perMinute} against ${without.perMinute}`);
  }
});

test('E3b: skill levels raise pay 4 % a level, 20 % at level 5, and keep every kind inside 1.5x the median', () => {
  for (const list of [offers.delivery, offers.taxi, offers.ride]) {
    const at0 = earningRate(list).perMinute, at5 = earningRate(list, undefined, { level: 5 }).perMinute;
    assert.ok(at5 / at0 > 1.17 && at5 / at0 < 1.23, `${at5} against ${at0}`);
  }
  const top = [earningRate(offers.delivery, undefined, { level: 5 }), earningRate(offers.taxi, undefined, { level: 5 }), earningRate(offers.ride, undefined, { level: 5 })];
  const mid = [...top.map((r) => r.perMinute)].sort((a, b) => a - b)[1];
  for (const r of top) assert.ok(r.perMinute <= mid * 1.5, `${r.perMinute} against ${mid}`);
  // section 3's shares hold with every kind at the same level
  within(incomeShares(top[0], top[1], top[2]).fares, 50, 50, 'fares, % at level 5');
});

const low = sampleOffers(3.9), top = sampleOffers(tuning('rating').max);

test("E3b, E3's Done-when: a 3.9-star player is offered short fares and rides only, with the surge held low", () => {
  for (const o of [...low.taxi, ...low.ride]) assert.ok(Math.hypot(o.to.x - o.from.x, o.to.z - o.from.z) <= 520, `${o.trip} m`);
  assert.ok(low.taxi.length >= 12 && low.ride.length >= 12, `${low.taxi.length} / ${low.ride.length}`);
  assert.ok(Math.max(...low.ride.map((o) => o.surge ?? 1)) <= tuning('rating').lowSurgeCap);
  // deliveries are not rated: the same offers at any rating
  assert.deepEqual(low.delivery.map((o) => o.fare), offers.delivery.map((o) => o.fare));
});

test('E3b: the rating pays: below 4.0 less than the choice of three at 4.5, and 5 stars more (nearer pick-ups)', () => {
  // (a player who takes the best offer of each screen; a 3.9-star player is shown one)
  for (const kind of ['taxi', 'ride'] as const) {
    const at39 = bestOfScreens(low[kind]).perMinute, at45 = bestOfScreens(offers[kind]).perMinute, at5 = bestOfScreens(top[kind]).perMinute;
    assert.ok(at39 < at45 * 0.95 && at45 < at5, `${kind}: ${at39} / ${at45} / ${at5}`);
    assert.ok(earningRate(top[kind]).approach < earningRate(offers[kind]).approach, `${kind} approach`);
  }
});

test("E3b: levels and the rating are means to the curve's later rates, not extras on top: the best player stays under 5 hours' RM 3.5-4", () => {
  const best = [bestOfScreens(offers.delivery, undefined, { level: 5 }), bestOfScreens(top.taxi, undefined, { level: 5 }), bestOfScreens(top.ride, undefined, { level: 5 })];
  for (const r of best) assert.ok(r.perMinute < 4, `${r.perMinute}`);
});

// ---- E3c: the hot spots ------------------------------------------------------------------------------------------------

const hot = sampleHotOffers(), session = hotSession(ride, hot);

test('E3c: most of the six places have bus stops and malls in reach by road (Fort Margherita has them only across the river)', () => {
  for (const k of ['downpour', 'closing'] as const) {
    assert.ok(hot[k].withBurst >= 12 && hot[k].withBurst < hot[k].samples, `${k}: ${hot[k].withBurst} of ${hot[k].samples}`);
    assert.ok(hot[k].offers.every((o) => !o.screen.startsWith('fort-margherita')), `${k}: a pick-up across the river`);
    assert.ok(earningRate(hot[k].offers).approach < 1200, `${k}: approach ${earningRate(hot[k].offers).approach} m`);
  }
});

test('E3c: a downpour at a bus stop and closing time at a mall pay more a minute than a plain ride, under 1.5x the median (measured 2026-12-05: 2.70 and 2.56 against 2.00)', () => {
  const down = earningRate(hot.downpour.offers), close = earningRate(hot.closing.offers);
  assert.equal(down.surge, tuning('surge').rainShortCap, 'every downpour trip is a short ride in the rain: x1.4');
  assert.ok(close.surge! >= 1.45 && close.surge! <= 1.6, `closing surge ${close.surge}`);
  for (const r of [down, close]) assert.ok(r.perMinute > ride.perMinute && r.perMinute <= medianRate * 1.5, `${r.perMinute} against ${ride.perMinute}, median ${medianRate}`);
});

test("E3c: bursts, not a standing surge: a session of rides gains at most RM 0.6 a minute (IDEAS: 0.30-0.60), and section 3's shares hold", () => {
  assert.ok(session.added > 0.1 && session.added <= 0.6, `added ${session.added}`);
  assert.ok(session.burstsADay.closing <= 1 && session.burstsADay.downpour <= 1.31, JSON.stringify(session.burstsADay));
  const s = incomeShares(delivery, taxi, { ...ride, perMinute: session.perMinute });
  within(s.fares, 50, 50, 'e-hail and taxi fares with the hot spots, %');
  within(s.delivery, 50, 50, 'deliveries with the hot spots, %');
});

// ---- E4a: the kapcai express ------------------------------------------------------------------------------------------

const expressOffers = sampleExpressOffers(), express = earningRate(expressOffers);

test('E4a: express runs are offered at every old-town place, each a back-lane run inside the old town', () => {
  assert.ok(expressOffers.length >= 36, `${expressOffers.length} express offers`);
  assert.equal(new Set(expressOffers.map((o) => o.screen)).size, 18, 'every place and seed has an offer');
  for (const o of expressOffers) {
    assert.ok(inOldTown(o.from) && inOldTown(o.to) && o.from.group === 'food', 'old-town food place to an old-town customer');
    assert.ok((o.lanes ?? 0) >= tuning('express').laneM, `lanes ${o.lanes}`);
    // (at the measured kapcai pace every run is inside its par: the full 60 % tip)
    assert.ok(o.trip / EXPRESS_PACE <= expressPar(o.trip));
  }
});

test('E4a: the express pays more a minute than a delivery and stays under 1.5x the median of the four kinds (measured 2026-12-10: 2.67 against 1.79 / 2.03 / 2.00)', () => {
  const rates = [delivery.perMinute, taxi.perMinute, ride.perMinute, express.perMinute].sort((a, b) => a - b), median = (rates[1] + rates[2]) / 2;
  assert.ok(express.perMinute > delivery.perMinute, `${express.perMinute} against ${delivery.perMinute}`);
  assert.ok(express.perMinute <= median * 1.5, `${express.perMinute}, median ${median}`);
  assert.ok(express.perMinuteAfterRepairs > 0.5);
});

test("E4a: section 3's shares with the express: deliveries and express 35 %, fares 35 % (50 : 50 of these two, ±25 %)", () => {
  const s = incomeWithExpress(delivery, express, taxi, ride);
  within(s.deliveriesAndExpress, 50, 50, 'deliveries and express, %');
  within(s.fares, 50, 50, 'e-hail and taxi fares, %');
});

// ---- E4b: pickup cargo --------------------------------------------------------------------------------------------------

const cargoOffers = sampleCargoOffers(), cargo = earningRate(cargoOffers);

test('E4b: cargo runs are offered at all six places, from a hardware shop, market or freight yard to a home, shop or restaurant', () => {
  assert.ok(cargoOffers.length >= 36, `${cargoOffers.length} cargo offers`);
  assert.equal(new Set(cargoOffers.map((o) => o.screen)).size, 18, 'every place and seed has an offer');
  for (const o of cargoOffers) {
    assert.equal(o.from.group, 'cargo');
    assert.ok(['flats', 'terrace', 'shop', 'food'].includes(o.to.group), o.to.group);
    assert.equal(o.fare, cargoFare(o.trip, o.units!));
  }
});

test('E4b: a knock every fifth run costs those loads their share; cargo pays within 0.75x to 1.5x the median of the five kinds (measured 2026-12-10: 1.88)', () => {
  const clean = earningRate(cargoOffers, Infinity);
  const lost = 1 - conditionAfter(1, damageFrom(PLAYER.crashSpeed));
  assert.ok(cargo.perMinute < clean.perMinute, `${cargo.perMinute} with knocks against ${clean.perMinute}`);
  // (a fifth of the runs lose a share of their pay: the rate falls by about a fifth of that share)
  assert.ok(Math.abs(1 - cargo.perMinute / clean.perMinute - lost / 5) < 0.04, `${cargo.perMinute} / ${clean.perMinute}, ${lost} lost a knock`);
  const rates = [delivery.perMinute, taxi.perMinute, ride.perMinute, express.perMinute, cargo.perMinute].sort((a, b) => a - b), median = rates[2];
  assert.ok(cargo.perMinute >= median * 0.75 && cargo.perMinute <= median * 1.5, `${cargo.perMinute}, median ${median}`);
});

test('E4b: at dawn every screen has a dawn market run (market to restaurant), each paying x1.3 of the same run outside the window', () => {
  const dawn = sampleCargoOffers(DAWN).filter((o) => o.dawn);
  assert.equal(new Set(dawn.map((o) => o.screen)).size, 18, `${dawn.length} dawn runs`);
  for (const o of dawn) {
    assert.ok(o.from.group === 'market' && o.to.group === 'food');
    assert.equal(o.fare, cargoFare(o.trip, o.units!, true));
    assert.ok(o.fare > cargoFare(o.trip, o.units!));
  }
});

test("E4b: section 3's shares with cargo: deliveries and express 35 %, fares 35 %, cargo (tours and tambang to come) 25 % (of 95 %, ±25 %)", () => {
  const s = incomeWithCargo(delivery, express, taxi, ride, cargo);
  within(s.cargo, 26.3, 26.3, 'pickup cargo, %');
  within(s.deliveriesAndExpress, 36.8, 36.8, 'deliveries and express, %');
  within(s.fares, 36.8, 36.8, 'e-hail and taxi fares, %');
});

// ---- E5a: the dealer, and the progression of section 3 ------------------------------------------------------------------

const path = progression({ delivery, ride, taxi, express, cargo });
const careful = progression({
  delivery: earningRate(offers.delivery, Infinity), ride: earningRate(offers.ride, Infinity), taxi: earningRate(offers.taxi, Infinity),
  express: earningRate(sampleExpressOffers(), Infinity), cargo: earningRate(cargoOffers, Infinity),
});

test("E5a: the first hour's earnings are on section 3's curve (RM 150-200, ±25 %; measured 2026-12-10: RM 114, at its lower edge)", () => {
  within(path.earned.hour1, 150, 200, 'RM earned in the first hour');
});

test('E5a: the purchases come in the plan order, kapcai, then the taxi, then the pickup; the kapcai raises what a minute keeps', () => {
  assert.ok(path.minutes.kapcai < path.minutes.taxi && path.minutes.taxi < path.minutes.pickup, JSON.stringify(path.minutes));
  assert.ok(path.stages.kapcai.net > path.stages.hatch.net, `${path.stages.kapcai.net} with the kapcai against ${path.stages.hatch.net}`);
  assert.ok(careful.minutes.kapcai < path.minutes.kapcai, 'a careful player (no crashes) buys sooner');
});

test("E8b, the balance pass: section 3's purchases come on the curve: a used kapcai in the first hour, a taxi by about five (±25 %; measured 2026-12-12: 49 and 268 min; they were 144 and 815)", () => {
  within(path.minutes.kapcai, path.plan.kapcaiBy, path.plan.kapcaiBy, 'minutes to a used kapcai');
  within(path.minutes.taxi, path.plan.taxiBy, path.plan.taxiBy, 'minutes to a taxi, after the kapcai');
  assert.ok(path.minutes.pickup < path.plan.taxiBy * 2.5, `the pickup after ${path.minutes.pickup} min`);
  assert.ok(careful.minutes.kapcai < path.minutes.kapcai);
  // (the curve's rates a minute: about RM 2 in the first ten minutes, RM 2.5-3 by the first hour, ±25 %)
  within(path.stages.hatch.gross, 2, 2, 'the first stage, RM a minute');
  within(path.stages.kapcai.gross, 2.5, 3, 'with the kapcai (the first hour), RM a minute');
});

test('E8b, a finding for the owner: no kind before E14 pays the later rate of the curve (RM 3.5-4 a minute by five hours), so on E5a\'s path (no lorry) the earnings by then stay short (measured 2026-12-12: RM 671 against 1,000-1,300, with repairs at 13 % of the pay; E14\'s freight meets the curve: econ-e14-freight.test.ts)', () => {
  // (pinned at the measured values ±20 %, so a tuning edit shows here)
  const near = (got: number, want: number, what: string) => assert.ok(Math.abs(got / want - 1) <= 0.2, `${what}: ${got}, measured ${want}`);
  near(path.earned.hour5, 671, 'RM earned by five hours');
  near(path.earned.hour1, 126, 'RM earned in the first hour');
  assert.ok(path.earned.hour5 < path.plan.hour5[0] * 0.75, 'if this fails, the curve is met without the lorry: replace this finding with the curve');
});

// ---- E5b: the home on the same path ----------------------------------------------------------------------------------

const home = homeProgression(path);

test('E5b: a room within the first hour, and terrace houses open (three game weeks of rent on time) by five hours: on the curve', () => {
  assert.ok(home.minutes.room <= home.plan.roomBy, `room after ${home.minutes.room} min`);
  within(home.minutes.terrace, 240, home.plan.terraceBy, "minutes until terrace houses open (four to five hours)");
  assert.ok(home.minutes.terraceSleeping < home.minutes.terrace, 'sleeping through the nights brings the days on sooner');
});

test("E8b, the balance pass: the room's rent takes under a fifth of what a minute keeps (it was a third), and the house is bought at 15-20 hours of play (±25 %; measured 2026-12-12: 929 min after the kapcai; it was 4,538)", () => {
  assert.ok(home.rentPerMinute.roomShareOfHatch <= 0.2, `the room's rent as a share of the hatch stage's kept rate: ${home.rentPerMinute.roomShareOfHatch}`);
  within(home.minutes.houseAfterKapcai, home.plan.houseBy[0], home.plan.houseBy[1], 'minutes to the house, after the used kapcai');
  // (after the kapcai, the taxi and the pickup: later, pinned at the measured value ±20 %)
  assert.ok(Math.abs(home.minutes.houseAfterVehicles / 1472 - 1) <= 0.2, `${home.minutes.houseAfterVehicles} min after the vehicles`);
});

// ---- E11a: work at the airport ----------------------------------------------------------------------------------------
const air = sampleAirportOffers(), queueRate = earningRate(air.queue), loop = airportLoop(air), transferRate = earningRate(air.transfers);
const median5 = [delivery.perMinute, taxi.perMinute, earningRate(offers.ride).perMinute, earningRate(sampleExpressOffers()).perMinute, cargo.perMinute].sort((p, q) => p - q)[2];

test('E11a: a queue fare from the Arrival Hall pays about the median kind a minute (wait included), never above 1.5x it; every zone comes', () => {
  assert.ok(air.queue.length >= 36, `${air.queue.length} passengers`);
  assert.deepEqual([...new Set(air.queue.map((o) => o.zone))].sort(), ['A', 'B', 'C']);
  within(queueRate.perMinute, median5, median5, 'queue fares, RM a minute');
  assert.ok(queueRate.perMinute <= 1.5 * median5, `${queueRate.perMinute} against ${median5}`);
  // (the wait is driven by landed flights: about one flight's gap by day, two at night)
  assert.ok(air.wait > 60 && air.wait < 3 * tuning('airport').flightSeconds, `${air.wait} s`);
  assert.ok(air.headWait < air.wait);
});

test('E11a: transfers are on time at road speeds and pay under 1.5x the median; a finding for E8: the queue as a loop (empty back to the kerb) pays about 0.6x (measured 2026-12-10: 1.15 against 2.0)', () => {
  assert.ok(air.transfers.length >= 36, `${air.transfers.length} transfers`);
  assert.deepEqual([...new Set(air.transfers.map((o) => o.transfer))].sort(), ['cruise', 'departure', 'fountain']);
  assert.ok(air.transfers.every((o) => o.tripSeconds <= (o.deadline ?? 0)), 'a careful driver makes every deadline');
  assert.ok(transferRate.perMinute <= 1.5 * median5 && transferRate.perMinute >= 0.6 * median5, `${transferRate.perMinute}`);
  within(loop.perMinute, 1.15, 1.15, 'the queue loop, RM a minute (pinned: fails once E8 moves it)');
});

// ---- E11b: work at Kuching Sentral ------------------------------------------------------------------------------------
const sen = sampleSentralOffers(), dawnSen = sampleSentralOffers(DAWN);
const homeFares = sen.fares.filter((o) => !o.shuttle), senRate = earningRate(homeFares), senLoop = sentralLoop(sen);
const dawnRate = earningRate(dawnSen.fares.filter((o) => !o.shuttle));

test('E11b: every bus sampled gives fares from the rank to the tamans\' homes; by day a passenger is nearly always waiting, at night less often', () => {
  assert.ok(homeFares.length >= 70, `${homeFares.length} fares`);
  assert.ok(homeFares.every((o) => o.to.group === 'flats' || o.to.group === 'terrace'));
  assert.ok(new Set(sen.fares.map((o) => o.screen)).size >= 38, 'buses with a fare');
  assert.ok(sen.wait < 30, `${sen.wait} s by day`);
  assert.ok(busWait(2) > sen.wait, 'night');
});

test('E11b: a fare from the rank pays under 1.5x the median kind a minute (no approach: the wait for a bus); the shuttle and parcels pay about the median', () => {
  assert.ok(senRate.perMinute <= 1.5 * median5 && senRate.perMinute >= 0.75 * median5, `${senRate.perMinute} against ${median5}`);
  within(senRate.perMinute, 2.58, 2.58, 'rank fares, RM a minute (pinned)');
  const shuttles = sen.fares.filter((o) => o.shuttle);
  assert.ok(shuttles.length >= 5 && shuttles.every((o) => o.fare === tuning('fares').sentral.shuttle));
  assert.ok(earningRate(shuttles).perMinute <= 1.5 * median5);
  assert.ok(sen.parcels.length >= 36 && sen.parcels.every((o) => o.parcel && o.kind === 'delivery'));
  within(earningRate(sen.parcels).perMinute, 2.66, 2.66, 'bus parcels from the counter, RM a minute (pinned)');
});

test('E11b: at dawn the same buses\' fares pay x1.1 (E8b: it was x1.2, 1.55x the median), under the 1.5x rule; a finding kept: the rank as a loop (empty back) 0.66x (measured 2026-12-11: 1.32 against 2.0)', () => {
  assert.ok(dawnSen.fares.filter((o) => !o.shuttle).every((o) => o.dawn));
  const factor = tuning('fares').sentral.dawnFactor;
  assert.equal(factor, 1.1);
  assert.ok(Math.abs(dawnRate.perMinute / senRate.perMinute - factor) < 0.03, `dawn ${dawnRate.perMinute} over day ${senRate.perMinute}`);
  assert.ok(dawnRate.perMinute <= 1.5 * median5, `dawn rank fares ${dawnRate.perMinute} against the median ${median5}`);
  within(senLoop.perMinute, 1.32, 1.32, 'the rank loop, RM a minute (pinned: fails once E8 moves it)');
  assert.ok(senLoop.backShare > 0.4, 'most of the loop\'s lost time is the drive back');
});

// ---- E6a: courier rounds ----------------------------------------------------------------------------------------------
const cour = sampleCourierOffers(), courRate = earningRate(cour), counterRounds = sampleCourierOffers(true);

test('E6a: courier rounds are offered at every one of the six places, 3, 4 and 5 parcels from a depot, each on time for a careful driver', () => {
  assert.equal(new Set(cour.map((o) => o.screen)).size, 18, 'every screen has rounds');
  for (const n of [3, 4, 5]) assert.ok(cour.filter((o) => o.drops!.length === n).length >= 12, `${n}-drop rounds`);
  assert.ok(cour.every((o) => o.kind === 'courier' && o.from.group === 'courier'));
  assert.ok(cour.every((o) => o.tripSeconds <= roundTime(o)), 'every round inside its time at road speeds');
  assert.ok(DROP_STOP > 0);
  assert.ok(counterRounds.length >= 30 && counterRounds.every((o) => o.from.name === 'the bus parcel counter, Kuching Sentral'));
});

test('E6a: a courier round pays about the median kind a minute (0.75x to 1.25x) and about a delivery (measured 2026-12-11: 1.90 against 2.0 and 1.79)', () => {
  assert.ok(courRate.perMinute >= 0.75 * median5 && courRate.perMinute <= 1.25 * median5, `${courRate.perMinute} against ${median5}`);
  within(courRate.perMinute, 1.9, 1.9, 'courier rounds, RM a minute (pinned: fails once E8 moves it)');
  within(earningRate(counterRounds).perMinute, 2.37, 2.37, 'rounds from the bus parcel counter, the player at the rank (pinned)');
  assert.ok(earningRate(counterRounds).perMinute <= 1.5 * median5);
});

// ---- E6c: tours ------------------------------------------------------------------------------------------------------
const tours = sampleTourOffers(), tourRate = earningRate(tours.offers), tourSkipped = earningRate(tours.offers.map((o) => ({ ...o, seen: (o.stops?.length ?? 1) - 1 })));

test('E6c: tours come from hotels near each of the six places; a Tours screen costs few route searches', () => {
  assert.ok(new Set(tours.offers.map((o) => o.screen)).size >= tours.screens * 0.9, 'screens with a tour');
  assert.ok(tours.offers.every((o) => o.kind === 'tour' && o.from.group === 'stay' && o.stops?.length === tuning('fares').tour.stops));
  const sorted = [...tours.searches].sort((p, q) => p - q);
  assert.ok(sorted[Math.floor(sorted.length / 2)] <= 20 && sorted[sorted.length - 1] <= 64, `searches ${sorted.join(',')}`);
});

test('E6c: a tour with all three stops pays about the median kind a minute (1.15x, under the 1.5x rule; the tour guide is unlocked by the rating); one skipped about 0.8x (measured 2026-12-11: 2.30 and 1.62 against 2.0)', () => {
  assert.ok(tourRate.perMinute <= 1.5 * median5 && tourRate.perMinute >= 0.75 * median5, `${tourRate.perMinute} against ${median5}`);
  within(tourRate.perMinute, 2.3, 2.3, 'tours, RM a minute (pinned: fails once E8 moves it)');
  within(tourSkipped.perMinute, 1.62, 1.62, 'tours with a stop skipped (pinned)');
  assert.ok(tourSkipped.perMinute < tourRate.perMinute * 0.8, 'the bonus is worth making every stop');
});

// E7: time trials. The courses as the game builds them; a run at road speeds, at the roads' limits and at the pace the
// e2e driver kept; the nine medals as a one-off.
const tRuns = trialRuns(), ladder = trialLadder(tRuns);

test('E7: every course is a run of one to three minutes; road speeds win a medal, the roads\' limits a gold, the e2e driver\'s pace a silver; the drive to each start is under seven minutes', () => {
  assert.deepEqual(tRuns.map((r) => r.id), ['padang', 'waterfront', 'padungan']);
  for (const r of tRuns) {
    assert.ok(r.times.gold >= 60 && r.times.bronze <= 180, `${r.id}: ${JSON.stringify(r.times)}`);
    assert.ok(r.runs.road.medal >= 1, `${r.id}: a careful run at road speeds wins a medal`);
    assert.equal(r.runs.limit.medal, 3, `${r.id}: the roads' limits all the way win gold`);
    assert.equal(r.runs.keen.medal, 2, `${r.id}: ${TRIAL_PACE} m/s is silver, short of gold`);
    assert.ok(r.approach < 420, `${r.id}: ${r.approach} s to the start`);
  }
});

test('E7 and the E8b balance pass: the nine medals pay RM 105 once (halved: it was RM 210, 8 % of 20 hours\' earnings); won bronze, silver and gold a run each they pay about work, all golds at once 2.5x; a gold again costs RM 3 (measured 2026-12-12)', () => {
  assert.equal(ladder.pool, 105);
  within(ladder.oneGold.perMinute, 4.94, 4.94, 'all nine medals in one run a course, RM a minute (pinned)');
  within(ladder.threeTries.perMinute, 1.75, 1.75, 'three tries a course, RM a minute (pinned)');
  assert.ok(ladder.threeTries.perMinute <= 1.5 * median5 && ladder.threeTries.perMinute >= 0.75 * median5, 'won a medal at a time, the medals pay about what work pays');
  assert.equal(ladder.repeat, tuning('trials').repeatGold - tuning('trials').entry);
  assert.ok(ladder.repeat < 0, 'a repeat gold is a small sink');
});

// ---- The E6/E7 integration: every kind together ------------------------------------------------------------------
import { incomeAll } from '../../tools/dev/earn-rate.ts';

test('E6/E7 integration, findings for E8: section 3\'s shares with every repeatable kind (measured 2026-12-11: 36.3 / 27.8 / 35.8 against 35 / 35 / 25)', () => {
  const shares = incomeAll({ delivery: 1.79, express: 2.67, courier: courRate.perMinute, taxi: 2.03, ride: 2, airport: 1.15, sentral: 1.32, cargo: 1.88, tour: tourRate.perMinute });
  assert.ok(Math.abs(shares.deliveriesAndExpress + shares.fares + shares.cargoAndTours - 100) < 0.2);
  within(shares.deliveriesAndExpress, 36.3, 36.3, 'deliveries, express and courier rounds (pinned: fails once E8 moves it)');
  within(shares.fares, 27.8, 27.8, 'fares with the airport and Sentral loops (pinned)');
  within(shares.cargoAndTours, 35.8, 35.8, 'cargo and tours (pinned)');
  assert.ok(shares.cargoAndTours > shares.target.cargoAndTours, 'the third source is over its 25 %: E8');
  const sum = Object.values(shares.within).reduce((a, v) => a + v, 0);
  assert.ok(Math.abs(sum - 100) < 0.5, `the kinds' shares add up (${sum})`);
});
