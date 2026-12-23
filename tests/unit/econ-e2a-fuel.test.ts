// PLAN_ECONOMY.md E2a: a tank per vehicle (src/play/fuel.ts): burning by distance, the empty-tank limp, filling at a
// forecourt for its price, the can by phone, the tanks of found vehicles, and the tank kept in save v2 for every kind
// and every way of having a vehicle (own, hired, borrowed) (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEconomy, tuning } from '../../src/play/economy.ts';
import raw from '../../src/play/economy.json' with { type: 'json' };
import {
  burn, canOrder, canPrice, canSeconds, enginePull, fillCost, fillUp, forecourtAt, foundTank, fuelLevel, fuelPerMinute, fuelText,
  fullTankPrice, kmLeft, pourCan, tankOf,
} from '../../src/play/fuel.ts';
import { buyHired } from '../../src/play/ownership.ts';
import { freshSave2, parseSave2, setCurrentVehicle } from '../../src/play/save2.ts';
import { DRIVE_KINDS, NEUTRAL, VEHICLE_SPECS, VehicleBody } from '../../src/vehicle/VehiclePhysics.ts';
import type { DriveKind, VehicleEnv } from '../../src/vehicle/VehiclePhysics.ts';

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`);

test('every drivable kind has a tank; the kapcai goes furthest for a ringgit, the pickup and SUV least', () => {
  for (const k of DRIVE_KINDS) {
    const t = tankOf(k);
    assert.ok(t.rangeKm >= 5 && t.perKm > 0, k);
  }
  const perKm = (k: DriveKind) => tankOf(k).perKm;
  for (const k of DRIVE_KINDS) if (k !== 'kapcai') assert.ok(perKm('kapcai') < perKm(k), k);
  for (const k of ['hatch', 'saloon', 'taxi'] as const) assert.ok(perKm(k) < perKm('pickup') && perKm(k) < perKm('suv'), k);
  // the plan's prices: a hatch tank about RM 8, a kapcai about RM 3, a pickup about RM 10
  near(fullTankPrice('hatch'), 8);
  near(fullTankPrice('kapcai'), 2.8);
  near(fullTankPrice('pickup'), 9.6);
});

test('a bad fuel value in economy.json is refused, naming it', () => {
  const bad = (edit: (f: any) => void) => { const copy = structuredClone(raw) as any; edit(copy.fuel); return () => parseEconomy(copy); };
  assert.throws(bad((f) => { delete f.suv; }), /fuel\.suv/);
  assert.throws(bad((f) => { f.limpKmh = 0; }), /fuel\.limpKmh/);
  assert.throws(bad((f) => { f.hireMin = 0.9; f.hireMax = 0.2; }), /hireMin/);
  assert.throws(bad((f) => { f.can.share = 0.95; }), /can must fit/);
  assert.throws(bad((f) => { f.can.typo = 1; }), /fuel\.can\.typo is not a known value/);
});

test('driving empties the tank by the distance driven; a full tank goes its range, then stays at empty', () => {
  for (const k of DRIVE_KINDS) {
    const range = tankOf(k).rangeKm * 1000;
    near(burn(k, 1, range / 4), 0.75);
    assert.equal(burn(k, 1, range), 0);
    assert.equal(burn(k, 0.1, range), 0);
    assert.equal(burn(k, 0.5, 0), 0.5);
    assert.equal(burn(k, 0.5, -10), 0.5);
    assert.equal(burn(k, 0.5, NaN), 0.5);
  }
  // a kapcai's tank lasts less far than a hatch's (smaller), but costs less to fill
  near(kmLeft('hatch', 0.5), 10);
  near(kmLeft('kapcai', 0.5), 7);
});

test('the gauge: low warns, empty limps; it never shows 0 % with fuel left or 100 % short of full', () => {
  const low = tuning('fuel').lowShare;
  assert.equal(fuelLevel(1), 'ok');
  assert.equal(fuelLevel(low + 0.01), 'ok');
  assert.equal(fuelLevel(low), 'low');
  assert.equal(fuelLevel(0.001), 'low');
  assert.equal(fuelLevel(0), 'empty');
  assert.equal(fuelText(0.62), 'Fuel 62%');
  assert.equal(fuelText(0.002), 'Fuel 1%');
  assert.equal(fuelText(0.998), 'Fuel 99%');
  assert.equal(fuelText(1), 'Fuel 100%');
  assert.equal(fuelText(0), 'Fuel 0%');
});

test('an empty tank limps at a crawl (never stranded); with fuel the engine is as damage leaves it', () => {
  const { limpKmh } = tuning('fuel');
  assert.deepEqual(enginePull(0.3, 1), { power: 1, cap: Infinity });
  assert.deepEqual(enginePull(0.001, 0.6), { power: 0.6, cap: Infinity });
  const e = enginePull(0, 1);
  near(e.cap, limpKmh / 3.6);
  assert.equal(e.power, 1, 'the pull is not cut (it must still climb out of a ditch), only the speed');
  assert.ok(e.cap > 1 && e.cap < 4, 'a crawl, about walking pace, never zero');
  // an empty wreck: as weak as its damage leaves it, and capped too
  assert.deepEqual(enginePull(0, 0.2), { power: 0.2, cap: e.cap });
});

test('an empty vehicle of every kind still crawls off the road and up a 12 % ramp, never past the crawl by its engine', () => {
  const cap = enginePull(0, 1).cap;
  const env = (ground: (z: number) => number, road: boolean): VehicleEnv => ({
    ground: (_x, z) => ({ h: ground(z), deck: false }), loaded: () => true, hasData: () => true, water: () => false, boxContact: () => null,
    road: (x, z) => (road ? { id: 1, name: 'Test Road', type: 'residential', width: 6, dist: Math.abs(x), x: 0, z, dx: 0, dz: 1, oneWay: false, bridge: false } : null),
  });
  for (const kind of DRIVE_KINDS) for (const [what, e] of [['grass', env(() => 0, false)], ['ramp', env((z) => Math.max(0, z) * 0.12, true)], ['grass ramp', env((z) => Math.max(0, z) * 0.12, false)]] as const) {
    const car = new VehicleBody(e, VEHICLE_SPECS[kind]);
    car.place(0, -2, 0);
    Object.assign(car, enginePull(0, 1));
    let top = 0;
    for (let i = 0; i < 20 * 60; i++) { car.update(1 / 60, { ...NEUTRAL, throttle: 1 }); top = Math.max(top, car.vf); }
    assert.ok(car.z > 20, `${kind} on ${what}: ${car.z.toFixed(1)} m in 20 s`);
    assert.ok(top <= cap + 0.05, `${kind} on ${what}: ${top} m/s`);
    let back = 0;
    for (let i = 0; i < 10 * 60; i++) { car.update(1 / 60, { ...NEUTRAL, throttle: -1 }); back = Math.min(back, car.vf); }
    // (down a ramp gravity alone runs it back faster, as with any car rolling backwards)
    assert.ok(back < -0.5 && (what !== 'grass' || back >= -cap - 0.05), `${kind} on ${what} in reverse: ${back} m/s`);
  }
});

test('filling up: the price of what is missing, to 10 sen; a short wallet buys what it can; never debt', () => {
  assert.equal(fillCost('hatch', 1), 0);
  assert.equal(fillCost('hatch', 0), 8);
  assert.equal(fillCost('hatch', 0.5), 4);
  assert.equal(fillCost('kapcai', 0), 2.8);
  assert.equal(fillCost('hatch', 0.999), 0);
  assert.deepEqual(fillUp('hatch', 0.5, 50), { cost: 4, fuel: 1 });
  assert.deepEqual(fillUp('hatch', 1, 50), { cost: 0, fuel: 1 });
  assert.deepEqual(fillUp('hatch', 0.5, 0), { cost: 0, fuel: 0.5 });
  assert.deepEqual(fillUp('hatch', 0.5, 0.05), { cost: 0, fuel: 0.5 });
  const part = fillUp('hatch', 0, 2.37);
  assert.equal(part.cost, 2.3);
  near(part.fuel, 2.3 / 8);
  for (const k of DRIVE_KINDS) for (const f of [0, 0.2, 0.7]) for (const m of [0, 1, 3.3, 100]) {
    const r = fillUp(k, f, m);
    assert.ok(r.cost <= m + 1e-9 && r.fuel <= 1 && r.fuel >= f, `${k} ${f} ${m}`);
    assert.equal(Math.round(r.cost * 10) / 10, r.cost);
  }
});

test('a forecourt: the nearest petrol station within reach of its mapped point, or none', () => {
  const r = tuning('fuel').forecourtM;
  const stations = [{ x: 0, z: 0, i: 1 }, { x: 100, z: 0, i: 2 }];
  assert.equal(forecourtAt(stations, 3, 4)?.i, 1);
  assert.equal(forecourtAt(stations, 100 - r + 1, 0)?.i, 2);
  assert.equal(forecourtAt(stations, 50, 0), null);
  assert.equal(forecourtAt([], 0, 0), null);
});

test('the can by phone: dearer than the pump for the same fuel; one at a time; only for a low tank; poured after a wait', () => {
  const can = tuning('fuel').can, low = tuning('fuel').lowShare;
  for (const k of DRIVE_KINDS) {
    const pump = can.share * fullTankPrice(k);
    assert.ok(canPrice(k) > pump + can.fee - 0.05, k);
    assert.ok(canPrice(k) > fillCost(k, 1 - can.share), `${k}: the can costs more than that fuel at the pump`);
  }
  assert.equal(canPrice('hatch'), 8);
  assert.equal(canOrder('hatch', 0, 100, false), 'ok');
  assert.equal(canOrder('hatch', 0, 100, true), 'pending');
  assert.equal(canOrder('hatch', 0.9, 100, false), 'full');
  assert.equal(canOrder('hatch', low + 0.01, 100, false), 'full');
  assert.equal(canOrder('hatch', low, 100, false), 'ok');
  assert.equal(canOrder('hatch', 0, canPrice('hatch') - 0.1, false), 'money');
  near(pourCan(0), can.share);
  assert.equal(pourCan(0.9), 1);
  assert.ok(canSeconds() > 0 && canSeconds() <= 60, 'a short wait in real seconds');
});

test('found vehicles (hire, borrowed): part full, the same for the same place, spread between the limits', () => {
  const { hireMin, hireMax } = tuning('fuel');
  const levels = Array.from({ length: 200 }, (_, i) => foundTank(`12_-4:${i}`));
  for (const l of levels) assert.ok(l >= hireMin - 1e-9 && l <= hireMax + 1e-9, String(l));
  assert.equal(foundTank('start:1'), foundTank('start:1'));
  assert.ok(new Set(levels.map((l) => Math.round(l * 20))).size >= 6, 'spread, not one level');
  assert.ok(Math.min(...levels) < hireMin + 0.05 && Math.max(...levels) > hireMax - 0.05);
});

test('fuel takes a modest share of what a minute of work pays (tools/dev/earn-rate.ts at 0.45 km a minute)', () => {
  const km = 0.45;
  near(fuelPerMinute('hatch', km), 0.18);
  near(fuelPerMinute('kapcai', km), 0.09);
  // (deliveries pay about RM 1.70 a minute: fuel is 5 to 12 % of it in every kind but the thirstiest)
  // (E14: not the lorry, which does no deliveries: its fuel against a freight minute is in econ-e14-freight.test.ts)
  for (const k of DRIVE_KINDS) if (k !== 'lorry') assert.ok(fuelPerMinute(k, km) / 1.7 >= 0.05 && fuelPerMinute(k, km) / 1.7 <= 0.17, k);
});

test('save v2 keeps each vehicle its own tank: owned, on hire, borrowed, bought, every kind, across a reload', () => {
  for (const kind of DRIVE_KINDS) {
    // an owned vehicle in use
    const s = freshSave2();
    setCurrentVehicle(s, 'hatch', { kind: 'hatch', x: 1, z: 2, heading: 0, damage: 0, paint: 1, fuel: 0.4 });
    assert.equal(s.owned[0].fuel, 0.4);
    // (without a tank given, an owned vehicle keeps the one it had)
    setCurrentVehicle(s, 'hatch', { kind: 'hatch', x: 1, z: 2, heading: 0, damage: 0, paint: 1 });
    assert.equal(s.owned[0].fuel, 0.4);
    // on hire: its own tank, not the owned one's
    setCurrentVehicle(s, null, { kind, x: 5, z: 6, heading: 1, damage: 0.1, paint: 2, fuel: 0.55 });
    assert.equal(s.hire!.fuel, 0.55);
    assert.equal(s.owned[0].fuel, 0.4);
    s.hire!.borrowed = true;
    setCurrentVehicle(s, null, { kind, x: 7, z: 6, heading: 1, damage: 0.1, paint: 2, fuel: 0.3 });
    assert.deepEqual([s.hire!.fuel, s.hire!.borrowed], [0.3, true]);
    // out of range is held to the tank
    setCurrentVehicle(s, null, { kind, x: 7, z: 6, heading: 1, damage: 0.1, paint: 2, fuel: 3 });
    assert.equal(s.hire!.fuel, 1);
    setCurrentVehicle(s, null, { kind, x: 7, z: 6, heading: 1, damage: 0.1, paint: 2, fuel: 0.3 });
    const back = parseSave2(JSON.stringify(s))!;
    assert.equal(back.hire!.fuel, 0.3);
    assert.equal(back.owned[0].fuel, 0.4);
    // bought: the tank goes with it
    const r = buyHired(back, { price: kind === 'kapcai' ? tuning('vehicles').usedKapcai : tuning('vehicles')[kind], kind }, { kind, paint: 2, damage: 0.1 }, () => true);
    assert.ok(r.ok);
    const mine = back.owned.find((o) => o.id === back.using)!;
    assert.deepEqual([mine.kind, mine.fuel], [kind, 0.3]);
    const again = parseSave2(JSON.stringify(back))!;
    assert.equal(again.owned.find((o) => o.id === again.using)!.fuel, 0.3);
  }
});
