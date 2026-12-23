// PLAN_ECONOMY.md E2b: workshops (src/play/workshop.ts): the repair at the plan's formula by kind, the mobile mechanic's
// premium, the bay, upgrades as multipliers on VEHICLE_SPECS (measured: 0-50 km/h, top speed, braking), paint, the rules
// for whose vehicle may be changed, and upgrades and paint kept in save v2 for up to 8 owned vehicles of any kind
// (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEconomy, tuning } from '../../src/play/economy.ts';
import raw from '../../src/play/economy.json' with { type: 'json' };
import { repairCost } from '../../src/play/crash.ts';
import { enginePull } from '../../src/play/fuel.ts';
import { emptyLedger, recordSpending, refundSpending, totalSpending } from '../../src/play/ledger.ts';
import { buyHired, newOwnedId } from '../../src/play/ownership.ts';
import { freshSave2, parseSave2, setCurrentVehicle } from '../../src/play/save2.ts';
import type { Owned, Save2 } from '../../src/play/save2.ts';
import {
  bayAt, buyPaint, buyUpgrade, colourName, mechanicOrder, mechanicSeconds, mobileRepair, nextUpgrade, PAINT_COLOURS, paintPrice, PARTS,
  repairFactor, servicesAt, STOCK, upgradedSpec, upgradeLine, upgradePrice, workshopFor, workshopRepair,
} from '../../src/play/workshop.ts';
import { DRIVE_KINDS, NEUTRAL, START_PAINT, VEHICLE_SPECS, VehicleBody } from '../../src/vehicle/VehiclePhysics.ts';
import type { DriveKind, VehicleEnv, VehicleSpec } from '../../src/vehicle/VehiclePhysics.ts';

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`);
const R = tuning('repair'), U = tuning('upgrades');

/** A flat, endless road. */
const flat: VehicleEnv = {
  ground: () => ({ h: 0, deck: false }), loaded: () => true, hasData: () => true, water: () => false, boxContact: () => null,
  road: (x, z) => ({ id: 1, name: 'Test Road', type: 'primary', width: 12, dist: Math.abs(x), x: 0, z, dx: 0, dz: 1, oneWay: false, bridge: false }),
};

/** Seconds from rest to `kmh` at full throttle on the flat road (1/120 s steps, the frame rate of the e2e measurement x2). */
export function zeroTo(spec: VehicleSpec, kmh: number, power = 1): number {
  const car = new VehicleBody(flat, spec);
  car.place(0, 0, 0);
  car.power = power;
  let t = 0;
  while (car.vf * 3.6 < kmh && t < 60) { car.update(1 / 120, { ...NEUTRAL, throttle: 1 }); t += 1 / 120; }
  return t;
}

const topSpeed = (spec: VehicleSpec): number => {
  const car = new VehicleBody(flat, spec);
  car.place(0, 0, 0);
  for (let i = 0; i < 90 * 30; i++) car.update(1 / 30, { ...NEUTRAL, throttle: 1 });
  return car.vf;
};

const stopping = (spec: VehicleSpec, from: number): number => {
  const car = new VehicleBody(flat, spec);
  car.place(0, 0, 0);
  car.vf = from;
  const z0 = car.z;
  while (car.vf > 0.05) car.update(1 / 120, { ...NEUTRAL, throttle: -1 });
  return car.z - z0;
};

test('economy.json: repair by kind, the mechanic, the bay and the upgrade factors are read and checked', () => {
  assert.ok(R.mobileSeconds > 0 && R.bayM >= 5 && R.suvFactor > 0);
  for (const p of ['engine', 'topSpeed', 'brakes', 'tyres'] as const) {
    const f = U.effect[p];
    assert.equal(f.length, 3);
    assert.ok(f[0] > 1 && f[0] < f[1] && f[1] < f[2] && f[2] <= 2, p);
  }
  const bad = (edit: (e: any) => void) => { const copy = structuredClone(raw) as any; edit(copy); return () => parseEconomy(copy); };
  assert.throws(bad((e) => { e.upgrades.effect.engine = [1.2, 1.1, 1.3]; }), /upgrades\.effect\.engine must rise/);
  assert.throws(bad((e) => { e.upgrades.effect.brakes = [1.1, 1.2]; }), /upgrades\.effect\.brakes/);
  assert.throws(bad((e) => { e.upgrades.effect.tyres = [0.9, 1.1, 1.2]; }), /upgrades\.effect\.tyres\[0\]/);
  assert.throws(bad((e) => { delete e.repair.mobileSeconds; }), /repair\.mobileSeconds/);
  assert.throws(bad((e) => { e.repair.bayM = 1; }), /repair\.bayM/);
  assert.throws(bad((e) => { e.upgrades.effect.paint = [1, 2, 3]; }), /upgrades\.effect\.paint is not a known value/);
});

test('a workshop repair is the plan formula by kind; the mobile mechanic always costs more', () => {
  // the plan: base + perDamage x damage at a workshop (kapcai x0.5, pickup x1.2); E2b adds the SUV at the pickup's x1.2
  // (night 2's RM 8 + 52; E8b's balance pass: RM 5 + 26, with ?econ=0 keeping night 2's)
  assert.deepEqual([R.base, R.perDamage], [5, 26]);
  near(workshopRepair('hatch', 0.5), 18);
  near(workshopRepair('hatch', 1), 31);
  near(workshopRepair('kapcai', 0.5), 9);
  near(workshopRepair('pickup', 0.5), 21.6);
  near(workshopRepair('suv', 0.5), 21.6);
  for (const k of ['taxi', 'saloon'] as const) near(workshopRepair(k, 0.5), 18);
  // the hatch's workshop price is the old phone repair's (crash.ts repairCost), so nothing changed for it
  for (const d of [0, 0.01, 0.02, 0.13, 0.3, 0.77, 1, 3]) near(workshopRepair('hatch', d), repairCost(d));
  assert.equal(workshopRepair('hatch', R.minDamage - 0.001), 0);
  assert.equal(workshopRepair('hatch', NaN), 0);
  assert.equal(repairFactor('kapcai'), R.kapcaiFactor);
  for (const k of DRIVE_KINDS) for (const d of [0.02, 0.1, 0.25, 0.5, 1]) {
    const w = workshopRepair(k, d), m = mobileRepair(k, d);
    assert.ok(m > w, `${k} ${d}: mobile ${m} vs workshop ${w}`);
    near(m, Math.round((w * R.mobileFactor + R.mobileFee) * 10 + 1e-6) / 10);
    assert.equal(Math.round(w * 10), w * 10, 'to 10 sen');
  }
  // a hard hit at 10 m/s (damage 0.28): RM 12.30 at the workshop, RM 28.50 by the mechanic (night 2's prices: 22.60, 43.90)
  near(workshopRepair('hatch', 0.28), 12.3);
  near(mobileRepair('hatch', 0.28), Math.round((12.3 * R.mobileFactor + R.mobileFee) * 10 + 1e-6) / 10);
  assert.equal(mobileRepair('hatch', 0), 0);
});

test('the mobile mechanic: only for damage, one at a time, never on credit; comes after its real seconds', () => {
  assert.equal(mechanicSeconds(), R.mobileSeconds);
  assert.equal(mechanicOrder('hatch', 0, 100, false), 'none');
  assert.equal(mechanicOrder('hatch', 0.3, 100, true), 'pending');
  const p = mobileRepair('hatch', 0.3);
  assert.equal(mechanicOrder('hatch', 0.3, p - 0.1, false), 'money');
  assert.equal(mechanicOrder('hatch', 0.3, p, false), 'ok');
});

test('the bay: the right workshop for the kind, within bayM of its mapped point; a spray shop only paints', () => {
  assert.equal(workshopFor('kapcai'), 'moto_workshop');
  for (const k of DRIVE_KINDS) if (k !== 'kapcai') assert.equal(workshopFor(k), 'car_workshop');
  assert.deepEqual(servicesAt('car_workshop', 'hatch'), { repair: true, upgrade: true, paint: true });
  assert.deepEqual(servicesAt('moto_workshop', 'hatch'), { repair: false, upgrade: false, paint: false });
  assert.deepEqual(servicesAt('moto_workshop', 'kapcai'), { repair: true, upgrade: true, paint: true });
  assert.deepEqual(servicesAt('car_workshop', 'kapcai'), { repair: false, upgrade: false, paint: false });
  assert.deepEqual(servicesAt('paint', 'kapcai'), { repair: false, upgrade: false, paint: true });
  assert.deepEqual(servicesAt('fuel', 'hatch'), { repair: false, upgrade: false, paint: false });
  const places = [{ x: 0, z: 0, group: 'moto_workshop' }, { x: 10, z: 0, group: 'car_workshop' }, { x: 100, z: 0, group: 'paint' }];
  assert.equal(bayAt(places, 'hatch', 1, 0), places[1], 'a car skips the nearer motorcycle workshop');
  assert.equal(bayAt(places, 'kapcai', 1, 0), places[0]);
  assert.equal(bayAt(places, 'kapcai', 10, 0), places[0], 'a kapcai is not seen to at a car workshop');
  assert.equal(bayAt(places, 'hatch', 100 - R.bayM + 0.5, 0), places[2]);
  assert.equal(bayAt(places, 'hatch', 100 - R.bayM - 15, 0), null);
});

test('upgrades: the plan prices by tier (a kapcai at half), one tier after another, three at most', () => {
  for (const part of PARTS) for (let t = 1; t <= 3; t++) {
    near(upgradePrice('hatch', part, t), U[part][t - 1]);
    near(upgradePrice('kapcai', part, t), U[part][t - 1] * U.kapcaiFactor);
  }
  near(upgradePrice('hatch', 'engine', 1), 60);
  near(upgradePrice('kapcai', 'tyres', 3), 130);
  assert.deepEqual(nextUpgrade('hatch', STOCK, 'engine'), { tier: 1, price: 60 });
  assert.deepEqual(nextUpgrade('hatch', { engine: 1, brakes: 0, tyres: 0 }, 'engine'), { tier: 2, price: 150 });
  assert.equal(nextUpgrade('hatch', { engine: 3, brakes: 0, tyres: 0 }, 'engine'), null);
  assert.equal(upgradeLine(STOCK), '');
  assert.equal(upgradeLine({ engine: 2, brakes: 0, tyres: 1 }), 'Engine 2 · Brakes 0 · Tyres 1');
});

test('upgrades multiply VEHICLE_SPECS (never the engine power); a stock vehicle keeps the very same spec', () => {
  for (const k of DRIVE_KINDS) assert.equal(upgradedSpec(k, STOCK), VEHICLE_SPECS[k]);
  for (const k of DRIVE_KINDS) for (let t = 1; t <= 3; t++) {
    const b = VEHICLE_SPECS[k], s = upgradedSpec(k, { engine: t, brakes: t, tyres: t });
    near(s.engine, b.engine * U.effect.engine[t - 1]);
    near(s.maxSpeed, b.maxSpeed * U.effect.topSpeed[t - 1]);
    near(s.brake, b.brake * U.effect.brakes[t - 1]);
    near(s.lateralGrip, b.lateralGrip * U.effect.tyres[t - 1]);
    // the body is the same: size, wheels and the rest
    for (const key of ['halfLen', 'halfWid', 'wheelBase', 'maxReverse', 'handbrake', 'rolling', 'drag'] as const) assert.equal(s[key], b[key]);
    assert.equal(upgradedSpec(k, { engine: t, brakes: t, tyres: t }), s, 'made once');
    assert.ok(Object.isFrozen(s));
  }
  assert.equal(VEHICLE_SPECS.hatch.engine, 5.2, 'the table itself is untouched');
  // only the engine changes the pull and the top speed; brakes and tyres leave them
  const e = upgradedSpec('hatch', { engine: 0, brakes: 3, tyres: 3 });
  assert.equal(e.engine, VEHICLE_SPECS.hatch.engine);
  assert.equal(e.maxSpeed, VEHICLE_SPECS.hatch.maxSpeed);
});

test('measured: a tier-1 engine cuts 0-50 km/h by its factor (within 2.5 %; tiers 2-3 within 5 %), raises the top speed; brakes stop shorter', () => {
  for (const k of DRIVE_KINDS) {
    const base = zeroTo(VEHICLE_SPECS[k], 50);
    for (let t = 1; t <= 3; t++) {
      const up = zeroTo(upgradedSpec(k, { engine: t, brakes: 0, tyres: 0 }), 50), f = U.effect.engine[t - 1];
      const gain = base / up;
      // (the rolling resistance does not grow with the engine, and the top speed rises with it, so the measured gain is a
      // little above the factor: 1.3-1.7 % at tier 1, up to 4.6 % at tier 3; E14: on the lorry, whose resistances take a
      // larger part of a smaller pull and whose 50 km/h is nearer its top speed, 3.6 % at tier 1, 10 % at tier 3)
      const over = k === 'lorry' ? (t === 1 ? 1.045 : 1.12) : t === 1 ? 1.025 : 1.05;
      assert.ok(gain >= f - 0.005 && gain <= f * over, `${k} tier ${t}: 0-50 ${base.toFixed(3)} s -> ${up.toFixed(3)} s, x${gain.toFixed(3)} for factor ${f}`);
    }
    const v0 = topSpeed(VEHICLE_SPECS[k]), v3 = topSpeed(upgradedSpec(k, { engine: 3, brakes: 0, tyres: 0 }));
    assert.ok(v3 > v0 + 0.5, `${k}: top speed ${v0.toFixed(1)} -> ${v3.toFixed(1)} m/s`);
    const s0 = stopping(VEHICLE_SPECS[k], 20), s3 = stopping(upgradedSpec(k, { engine: 0, brakes: 3, tyres: 0 }), 20);
    assert.ok(s3 < s0 * 0.85, `${k}: braking from 20 m/s ${s0.toFixed(1)} -> ${s3.toFixed(1)} m`);
  }
});

test('an upgraded engine with an empty tank still crawls at the cap; damage still takes its share', () => {
  const cap = enginePull(0, 1).cap;
  for (const k of DRIVE_KINDS) {
    const car = new VehicleBody(flat, upgradedSpec(k, { engine: 3, brakes: 3, tyres: 3 }));
    car.place(0, 0, 0);
    Object.assign(car, enginePull(0, 1));
    let top = 0;
    for (let i = 0; i < 15 * 60; i++) { car.update(1 / 60, { ...NEUTRAL, throttle: 1 }); top = Math.max(top, car.vf); }
    assert.ok(top <= cap + 0.05 && top > cap * 0.8, `${k}: ${top} m/s against the ${cap} m/s cap`);
  }
  // a wrecked, upgraded hatch is slower than an undamaged one with the same upgrades
  const s = upgradedSpec('hatch', { engine: 2, brakes: 0, tyres: 0 });
  assert.ok(zeroTo(s, 40, 0.4) > zeroTo(s, 40, 1) * 1.5);
});

/** A save with `n` owned vehicles of the given kinds (the first in use), and `money`. */
function fleet(kinds: DriveKind[], money = 1000): Save2 {
  const s = freshSave2();
  s.money = money;
  s.owned = [];
  for (const k of kinds) s.owned.push({ id: newOwnedId(s, k), kind: k, paint: START_PAINT, damage: 0, fuel: 1, upgrades: { ...STOCK }, at: { x: s.owned.length * 10, z: 0, heading: 0 } });
  s.using = s.owned[0].id;
  return s;
}

const payFrom = (s: Save2) => (price: number) => { if (s.money < price) return false; s.money = Math.round((s.money - price) * 10) / 10; return true; };

test('buying an upgrade: only for the owned vehicle in use, at the price shown, paid once, tier after tier', () => {
  const s = fleet(['hatch', 'hatch', 'kapcai'], 300);
  // two hatches: only the one in use is changed
  assert.deepEqual(buyUpgrade(s, 'hatch-owned', 'engine', 60, payFrom(s)), { ok: true, price: 60 });
  assert.equal(s.owned[0].upgrades.engine, 1);
  assert.equal(s.owned[1].upgrades.engine, 0);
  assert.equal(s.money, 240);
  // a stale price is refused, no money taken
  assert.deepEqual(buyUpgrade(s, 'hatch-owned', 'engine', 60, payFrom(s)), { ok: false, reason: 'changed' });
  assert.equal(s.money, 240);
  // a vehicle that is not the one in use, or not owned: refused
  assert.deepEqual(buyUpgrade(s, 'hatch-owned-2', 'engine', 60, payFrom(s)), { ok: false, reason: 'notOwned' });
  assert.deepEqual(buyUpgrade(s, null, 'engine', 60, payFrom(s)), { ok: false, reason: 'notOwned' });
  // not enough money: nothing changes
  assert.deepEqual(buyUpgrade(s, 'hatch-owned', 'engine', 150, () => false), { ok: false, reason: 'money' });
  assert.equal(s.owned[0].upgrades.engine, 1);
  assert.deepEqual(buyUpgrade(s, 'hatch-owned', 'engine', 150, payFrom(s)), { ok: true, price: 150 });
  s.owned[0].upgrades.engine = 3;
  assert.deepEqual(buyUpgrade(s, 'hatch-owned', 'engine', 350, payFrom(s)), { ok: false, reason: 'top' });
  // a hired vehicle (no owned vehicle in use) is never upgraded
  const h = fleet(['hatch'], 500);
  setCurrentVehicle(h, null, { kind: 'saloon', x: 0, z: 0, heading: 0, damage: 0, paint: 0x334455 });
  assert.deepEqual(buyUpgrade(h, h.using, 'tyres', 50, payFrom(h)), { ok: false, reason: 'notOwned' });
  assert.deepEqual(buyPaint(h, h.using, PAINT_COLOURS[1].hex, payFrom(h)), { ok: false, reason: 'notOwned' });
  assert.equal(h.money, 500);
});

test('paint: a colour from the card, RM 35, on the owned vehicle in use only; not the colour it has', () => {
  assert.equal(paintPrice(), tuning('paint').vehicle);
  assert.equal(new Set(PAINT_COLOURS.map((c) => c.hex)).size, PAINT_COLOURS.length);
  assert.ok(PAINT_COLOURS.some((c) => c.hex === START_PAINT), 'the first car can be painted back');
  assert.equal(colourName(START_PAINT), 'Hornbill yellow');
  assert.equal(colourName(0x123456), '');
  const s = fleet(['kapcai', 'suv'], 100);
  const blue = PAINT_COLOURS.find((c) => c.name === 'River blue')!.hex;
  assert.deepEqual(buyPaint(s, 'kapcai-owned', blue, payFrom(s)), { ok: true, price: 35 });
  assert.equal(s.owned[0].paint, blue);
  assert.equal(s.owned[1].paint, START_PAINT);
  assert.equal(s.money, 65);
  assert.deepEqual(buyPaint(s, 'kapcai-owned', blue, payFrom(s)), { ok: false, reason: 'same' });
  assert.deepEqual(buyPaint(s, 'kapcai-owned', 0x123456, payFrom(s)), { ok: false, reason: 'unknown' });
  assert.deepEqual(buyPaint(s, 'suv-owned', blue, payFrom(s)), { ok: false, reason: 'notOwned' });
  assert.equal(s.money, 65);
});

test('save v2 keeps upgrades and paint for 8 owned vehicles of all six kinds, duplicates included', () => {
  const kinds: DriveKind[] = ['hatch', 'kapcai', 'taxi', 'pickup', 'saloon', 'suv', 'hatch', 'kapcai'];
  const s = fleet(kinds, 5000);
  s.owned.forEach((o, i) => { o.upgrades = { engine: i % 4, brakes: (i + 1) % 4, tyres: (i + 2) % 4 }; o.paint = PAINT_COLOURS[i % PAINT_COLOURS.length].hex; });
  assert.equal(s.owned.length, tuning('vehicles').fleetMax);
  // the vehicle in use, driven and saved: its upgrades stay with it (only its pose, paint, damage and tank are copied)
  s.using = 'hatch-owned-2';
  setCurrentVehicle(s, 'hatch-owned-2', { kind: 'hatch', x: 5, z: 6, heading: 1, damage: 0.2, paint: s.owned[6].paint, fuel: 0.5 });
  const back = parseSave2(JSON.stringify(s))!;
  assert.equal(back.owned.length, 8);
  for (let i = 0; i < 8; i++) {
    assert.deepEqual(back.owned[i].upgrades, s.owned[i].upgrades, kinds[i]);
    assert.equal(back.owned[i].paint, s.owned[i].paint);
    assert.equal(back.owned[i].kind, kinds[i]);
  }
  assert.equal(back.using, 'hatch-owned-2');
  assert.deepEqual(parseSave2(JSON.stringify(back)), back, 'stable');
});

test('migration: an E2a-era save (no upgrade fields, or bad ones) loads with stock vehicles; tiers are held to 0-3', () => {
  const s = fleet(['hatch', 'kapcai', 'pickup']) as any;
  delete s.owned[0].upgrades;
  s.owned[1].upgrades = { engine: 7, brakes: -1, tyres: '2' };
  s.owned[2].upgrades = { engine: 2.6, brakes: 3, tyres: null, nitro: 3 };
  const back = parseSave2(JSON.stringify(s))!;
  assert.deepEqual(back.owned[0].upgrades, STOCK);
  assert.deepEqual(back.owned[1].upgrades, STOCK);
  assert.deepEqual(back.owned[2].upgrades, { engine: 2, brakes: 3, tyres: 0 });
  // a hire carries no upgrades at all; buying it makes a stock owned vehicle with the paint it had
  const h = freshSave2();
  h.money = 2000;
  setCurrentVehicle(h, null, { kind: 'suv', x: 0, z: 0, heading: 0, damage: 0.1, paint: 0x334455, fuel: 0.6 });
  assert.equal('upgrades' in (h.hire as object), false);
  const r = buyHired(h, { price: tuning('vehicles').suv, kind: 'suv' }, { kind: 'suv', paint: 0x334455, damage: 0.1 }, () => true);
  assert.ok(r.ok);
  const own = h.owned.find((o: Owned) => o.id === h.using)!;
  assert.deepEqual(own.upgrades, STOCK);
  assert.equal(own.paint, 0x334455);
});

test('a refund takes the spending back out of its category, never below nothing', () => {
  const l = emptyLedger();
  recordSpending(l, 'repair', 43.9);
  recordSpending(l, 'repair', 10);
  refundSpending(l, 'repair', 43.9);
  near(l.out.repair!, 10);
  refundSpending(l, 'repair', 50);
  assert.equal(l.out.repair, undefined);
  refundSpending(l, 'paint', NaN);
  assert.equal(totalSpending(l), 0);
});
