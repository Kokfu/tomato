// PLAN_ECONOMY.md E14, lorry freight: the lorry as a vehicle kind (handling, the model and its budget, the dealer, fuel,
// the workshop, renting out, home parking and save v2), and its loaded handling (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tuning } from '../../src/play/economy.ts';
import { buyAtDealer, stockAt } from '../../src/play/dealer.ts';
import { buyPrice } from '../../src/play/ownership.ts';
import { freshSave2, parseSave2 } from '../../src/play/save2.ts';
import { parseServices } from '../../src/play/services.ts';
import { bringHome, fitsHome } from '../../src/play/home.ts';
import { repairFactor, upgradePrice } from '../../src/play/workshop.ts';
import { rentPerDay } from '../../src/play/rental.ts';
import { burn } from '../../src/play/fuel.ts';
import { lorryLoadedSpec } from '../../src/play/freight.ts';
import { RIDE_KINDS } from '../../src/play/rides.ts';
import { BOOT_KINDS } from '../../src/play/airport.ts';
import { DRIVE_TO_KIND, KIND_TO_DRIVE } from '../../src/play/parked.ts';
import { KIND, SIZE } from '../../src/life/traffic.ts';
import { Kit } from '../../src/v5/kit.ts';
import { LORRY, lorryDeck, vehicle, vehicleSize, vehicleWheels } from '../../src/v5/vehicles.ts';
import { NEUTRAL, VEHICLE_SPECS, VehicleBody } from '../../src/vehicle/VehiclePhysics.ts';
import type { DriveKind, VehicleEnv, VehicleSpec } from '../../src/vehicle/VehiclePhysics.ts';

const flat: VehicleEnv = {
  ground: () => ({ h: 0, deck: false }), loaded: () => true, hasData: () => true, water: () => false, boxContact: () => null,
  road: (x, z) => ({ id: 1, name: 'Test Road', type: 'primary', width: 12, dist: Math.abs(x), x: 0, z, dx: 0, dz: 1, oneWay: false, bridge: false }),
};
/** Seconds from rest to `kmh` (econ-e2b-workshop.test.ts's measurement). */
function zeroTo(spec: VehicleSpec, kmh: number): number {
  const car = new VehicleBody(flat, spec);
  car.place(0, 0, 0);
  let t = 0;
  while (car.vf * 3.6 < kmh && t < 60) { car.update(1 / 120, { ...NEUTRAL, throttle: 1 }); t += 1 / 120; }
  return t;
}
/** Speed after `seconds` flat out from rest, and the metres to stop from `from` m/s. */
function flatOut(kind: DriveKind, seconds: number): number {
  const car = new VehicleBody(flat, VEHICLE_SPECS[kind]);
  car.place(0, 0, 0);
  for (let i = 0; i < seconds * 60; i++) car.update(1 / 60, { ...NEUTRAL, throttle: 1 });
  return car.vf;
}
function stopping(kind: DriveKind, from: number): number {
  const car = new VehicleBody(flat, VEHICLE_SPECS[kind]);
  car.place(0, 0, 0);
  car.vf = from;
  const z0 = car.z;
  for (let i = 0; i < 30 * 120 && car.vf > 0.05; i++) car.update(1 / 120, { ...NEUTRAL, throttle: -1 });
  return car.z - z0;
}
const triangles = (kind: 'lorry' | 'pickup' | 'hatch', bare = false) => {
  const k = new Kit(1);
  vehicle(k, kind, [1, 1, 1], null, '', bare);
  let n = 0;
  for (const [name, b] of k.bufs) if (name !== 'contact') n += b.idx.length / 3;
  return n;
};

test('the lorry: one size in physics, traffic and the model; wheels on its wheelbase; the freight deck inside its body', () => {
  const s = VEHICLE_SPECS.lorry, t = SIZE[KIND.lorry], m = vehicleSize('lorry'), w = vehicleWheels('lorry');
  assert.ok(Math.abs(s.halfLen - t.half) < 0.02 && Math.abs(s.halfWid - t.hw) < 0.02);
  assert.deepEqual(m, { half: t.half, hw: t.hw });
  assert.ok(Math.abs(w.axles[1] - w.axles[0] - s.wheelBase) < 0.01 && Math.abs(w.rw - s.wheelRadius) < 0.01);
  const d = lorryDeck();
  assert.ok(d.x0 > -LORRY.half && d.x1 < LORRY.cabX && d.bw < LORRY.hw && d.y > w.rw * 2, JSON.stringify(d));
  // (the traffic never drives one, the street never parks one: the kind maps back to itself)
  assert.equal(DRIVE_TO_KIND.lorry, KIND.lorry);
  assert.equal(KIND_TO_DRIVE[KIND.lorry], 'lorry');
});

test('the lorry handles as a heavy vehicle: slower off the mark and flat out than the pickup, longer to stop, less grip', () => {
  assert.ok(flatOut('lorry', 2) < flatOut('pickup', 2) * 0.85, 'off the mark');
  const top = flatOut('lorry', 90) * 3.6;
  assert.ok(top < flatOut('pickup', 90) * 3.6 - 10 && top > 70, `flat out ${top.toFixed(0)} km/h`);
  assert.ok(stopping('lorry', 20) > stopping('pickup', 20) * 1.15, 'stopping from 20 m/s');
  const L = VEHICLE_SPECS.lorry, P = VEHICLE_SPECS.pickup;
  assert.ok(L.lateralGrip < P.lateralGrip && L.maxSteer < P.maxSteer && L.steerRate < P.steerRate);
  // 0-50 km/h in about 6 s (the pickup about 4)
  const t = zeroTo(L, 50);
  assert.ok(t > 5 && t < 7.5, `0-50 in ${t.toFixed(2)} s`);
});

test('a load slows the lorry: each pallet takes engineLoss of the pull and brakeLoss of the brakes; the same object for the same load', () => {
  const f = tuning('freight'), L = VEHICLE_SPECS.lorry;
  assert.equal(lorryLoadedSpec(L, 0), L);
  const full = lorryLoadedSpec(L, f.maxPallets);
  assert.ok(Math.abs(full.engine - L.engine * (1 - f.engineLoss * f.maxPallets)) < 1e-9);
  assert.ok(Math.abs(full.brake - L.brake * (1 - f.brakeLoss * f.maxPallets)) < 1e-9);
  assert.equal(lorryLoadedSpec(L, 3), lorryLoadedSpec(L, 3));
  assert.equal(lorryLoadedSpec(L, 99), full);
  assert.ok(zeroTo(full, 50) > zeroTo(L, 50) * 1.15, 'a full deck is felt');
});

test('the model in the V5 kit: within the parked budget of the kit\'s cars (about 1,500 triangles with its wheels)', () => {
  const lorry = triangles('lorry'), pickup = triangles('pickup');
  assert.ok(lorry <= 1800 && lorry <= pickup * 1.3, `lorry ${lorry}, pickup ${pickup}`);
  assert.ok(triangles('lorry', true) < lorry - 500, 'the driven body leaves its wheels to CarModel');
});

test('not a passenger vehicle, not on the street: no rides, no airport luggage; never rule-parked or hired', () => {
  assert.ok(!RIDE_KINDS.includes('lorry') && !BOOT_KINDS.includes('lorry'));
  assert.equal(Object.values(KIND).filter((k) => k === KIND.lorry).length, 1);
});

test('sold at a share of the car dealers, after the car and pickup tier in price; bought like any other kind', () => {
  const services = parseServices(JSON.parse(readFileSync('public/data/kuching/services.json', 'utf8')));
  const cars = services.byGroup.get('car_dealer') ?? [];
  const selling = cars.filter((p) => stockAt(p).includes('lorry'));
  assert.ok(selling.length >= 10 && selling.length < cars.length, `${selling.length} of ${cars.length}`);
  for (const k of ['hatch', 'saloon', 'taxi', 'pickup'] as const) assert.ok(buyPrice('lorry') > buyPrice(k), k);
  const s = freshSave2();
  const r = buyAtDealer(s, selling[0], { kind: 'lorry', price: buyPrice('lorry') }, { x: 10, z: 20, heading: 1 }, 0x2f5a4a, () => true);
  assert.deepEqual(r, { ok: true, id: 'lorry-owned', price: buyPrice('lorry') });
  // (kept across a reload, as every owned vehicle)
  const back = parseSave2(JSON.stringify(s))!;
  assert.deepEqual(back.owned.find((o) => o.id === 'lorry-owned'), s.owned.find((o) => o.id === 'lorry-owned'));
});

test('upkeep: a bigger tank that costs more a km; dearer repairs and upgrades; it rents out for more than a pickup', () => {
  const f = tuning('fuel');
  assert.ok(f.lorry.rangeKm > f.pickup.rangeKm && f.lorry.perKm > f.pickup.perKm);
  assert.ok(Math.abs(burn('lorry', 1, 1000) - (1 - 1 / f.lorry.rangeKm)) < 1e-9);
  assert.ok(repairFactor('lorry') > repairFactor('pickup'));
  assert.ok(upgradePrice('lorry', 'engine', 1) > upgradePrice('pickup', 'engine', 1));
  assert.ok(rentPerDay('lorry') > rentPerDay('pickup'));
});

test('too long for a home\'s parking place: "bring it home" refuses it before any fee; other kinds as before', () => {
  assert.equal(fitsHome('lorry'), false);
  for (const k of ['hatch', 'kapcai', 'taxi', 'pickup', 'saloon', 'suv']) assert.equal(fitsHome(k), true, k);
  const s = freshSave2();
  s.home = { site: 1, x: 0, y: 0, z: 0, heading: 0, tier: 'room', owned: false, paidTo: 0, parking: [{ x: 5, z: 5, heading: 0 }] };
  s.owned.push({ id: 'lorry-owned', kind: 'lorry', paint: 0x2f5a4a, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: { x: 300, z: 0, heading: 0 } });
  let paid = 0;
  assert.deepEqual(bringHome(s, 'lorry-owned', null, null, (fee) => { paid += fee; return true; }), { ok: false, reason: 'tooLong' });
  assert.equal(paid, 0);
});
