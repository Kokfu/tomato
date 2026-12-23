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
import { FREIGHT_BANDS, FREIGHT_FROM, FREIGHT_TO, freightBlock, freightFare, freightPlaces, lorryLoadedSpec, makeFreightOffers } from '../../src/play/freight.ts';
import type { FreightFile } from '../../src/play/freight.ts';
import { FREIGHT_GROUPS, FREIGHT_LABEL, describeSite } from '../../src/play/sites.ts';
import { JOB_KINDS, arrive, isLoad, parTime, readJob } from '../../src/play/missions.ts';
import type { Job } from '../../src/play/missions.ts';
import { conditionAfter } from '../../src/play/cargo.ts';
import { levelOffer } from '../../src/play/rating.ts';
import { INCOME, INCOME_LABEL } from '../../src/play/ledger.ts';
import { JOB_NAMES } from '../../src/play/save2.ts';
import { ECON_SYSTEMS, parseFlags } from '../../src/flags.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import { fuelPerMinute } from '../../src/play/fuel.ts';
import { earningRate, progression, sampleCargoOffers, sampleExpressOffers, sampleFreightOffers, sampleOffers } from '../../tools/dev/earn-rate.ts';
import { RIDE_KINDS } from '../../src/play/rides.ts';
import { BOOT_KINDS } from '../../src/play/airport.ts';
import { DRIVE_TO_KIND, KIND_TO_DRIVE } from '../../src/play/parked.ts';
import { boxOverlap } from '../../src/play/crash.ts';
import { KIND, SIZE, Traffic, bodyCircles } from '../../src/life/traffic.ts';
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

test('sold at a share of the car dealers, priced as the second purchase (owner, 2026-12-13: after the used kapcai, before the taxi); bought like any other kind', () => {
  const services = parseServices(JSON.parse(readFileSync('public/data/kuching/services.json', 'utf8')));
  const cars = services.byGroup.get('car_dealer') ?? [];
  const selling = cars.filter((p) => stockAt(p).includes('lorry'));
  assert.ok(selling.length >= 10 && selling.length < cars.length, `${selling.length} of ${cars.length}`);
  const v = tuning('vehicles');
  assert.ok(buyPrice('lorry') === v.lorry && v.lorry > v.usedKapcai && v.lorry < v.taxi && v.lorry < v.pickup, `RM ${v.lorry}`);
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

// ---- the places, the offers, the pay -----------------------------------------------------------------------------------

const file = JSON.parse(readFileSync('src/play/freightSites.json', 'utf8')) as FreightFile;
const places = freightPlaces(file);
const graph = new RouteGraph(JSON.parse(readFileSync('public/data/kuching/drive-graph.json', 'utf8')));

test('freightSites.json: the two port roads, yards and factories to load at; warehouses, building sites, merchants and markets to unload at', () => {
  assert.deepEqual(file.groups, FREIGHT_GROUPS);
  const by = (g: string) => [...places.yards, ...places.drops].filter((s) => s.group === g);
  assert.deepEqual(by('port').map((s) => s.street).sort(), ['Jalan Bako', 'Jalan Pending']);
  assert.deepEqual(by('port').map((s) => describeSite(s)).sort(), ['the road in from Pending, Jalan Pending', 'the road in from Senari and Demak Laut, Jalan Bako']);
  for (const g of FREIGHT_FROM) assert.ok(by(g).length >= 2, `${g}: ${by(g).length}`);
  for (const g of FREIGHT_TO) assert.ok(by(g).length >= 2, `${g}: ${by(g).length}`);
  assert.ok(places.yards.length >= 20 && places.drops.length >= 20, `${places.yards.length} yards, ${places.drops.length} drops`);
  // (each on a road of the main network, within a metre of it after rounding to whole metres; never a name but a port's)
  for (const s of [...places.yards, ...places.drops]) {
    assert.ok(graph.snap(s.x, s.z, 2).length, `${describeSite(s)} at ${s.x}, ${s.z}`);
    if (s.group !== 'port') assert.equal(s.name, undefined);
    assert.ok(describeSite(s).startsWith(FREIGHT_LABEL[s.group as keyof typeof FREIGHT_LABEL]), describeSite(s));
  }
});

const road = (ax: number, az: number, bx: number, bz: number) => graph.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: (e) => isStoppingEdge(graph, e) })?.length ?? null;
test('each port road\'s hand-over point is both reached from the city and left for it (not a one-way carriageway\'s)', () => {
  for (const p of places.yards.filter((s) => s.group === 'port')) {
    assert.ok(road(-152, -217, p.x, p.z) !== null && road(p.x, p.z, -152, -217) !== null, describeSite(p));
  }
});

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

test('freight offers: up to three hauls, yard to drop-off, the longer the more pallets; each priced by road distance and load', () => {
  let n = 0;
  for (const [x, z] of [[0, 0], [2500, 800], [-500, 2000]]) for (const seed of [1, 2, 3]) {
    const list = makeFreightOffers(places, x, z, { road, rand: rng(seed) });
    assert.ok(list.length <= FREIGHT_BANDS.length);
    n += list.length;
    const used = new Set<string>();
    list.forEach((o, i) => {
      assert.equal(o.kind, 'freight');
      assert.ok(FREIGHT_FROM.includes(o.from.group as never) && FREIGHT_TO.includes(o.to.group as never));
      assert.ok(o.units! >= 1 && o.units! <= tuning('freight').maxPallets);
      assert.equal(o.fare, freightFare(o.trip, o.units!));
      assert.ok(o.approach <= FREIGHT_BANDS[2].near[1] * 1.6 + 400);
      for (const s of [o.from, o.to]) { const k = `${s.x},${s.z}`; assert.ok(!used.has(k)); used.add(k); }
      if (i > 0) assert.ok(o.units! >= list[i - 1].units! - 1);
    });
  }
  assert.ok(n >= 18, `${n} offers on 9 screens`);
});

test('the fare: base + a km (tapered above 5 km as every kind) + a pallet; paid times the load\'s condition, no tip; a lorry\'s own par', () => {
  const f = tuning('fares').freight;
  assert.equal(freightFare(3000, 4), Math.round((f.base + f.perKm * 3 + f.perPallet * 4) * 10) / 10);
  assert.ok(freightFare(8000, 4) < freightFare(8000, 4, false), 'tapered');
  const offer = { id: 1, kind: 'freight' as const, from: places.yards[0], to: places.drops[0], approach: 1000, trip: 4000, units: 4, fare: freightFare(4000, 4) };
  const job: Job = { offer, stage: 'pickup', time: 0, crashes: 0 };
  assert.equal(arrive(job), null);
  assert.equal(job.condition, 1);
  job.condition = conditionAfter(1, 0.2);
  job.time = parTime(4000, 'freight') - 1;
  const p = arrive(job)!;
  assert.equal(p.tip, 0);
  assert.equal(p.total, Math.round(offer.fare * job.condition * 10) / 10);
  assert.ok(p.onTime);
  const fp = tuning('tips').freightPar;
  assert.equal(parTime(4000, 'freight'), fp.seconds + 4000 / fp.metresPerSecond);
  assert.ok(parTime(4000, 'freight') > parTime(4000), 'a lorry is given longer than a car');
});

test('a saved freight run reads back strictly: whole pallets 1 to the deck\'s most, no dawn rate, its condition on the drop-off leg', () => {
  const offer = { id: 3, kind: 'freight' as const, from: places.yards[0], to: places.drops[1], approach: 500, trip: 3000, units: 3, fare: 60 };
  const job = { offer, stage: 'dropoff' as const, time: 12, crashes: 1, condition: 0.8 };
  const back = readJob(JSON.parse(JSON.stringify(job)))!;
  assert.equal(back.offer.kind, 'freight');
  assert.equal(back.offer.units, 3);
  assert.equal(back.condition, 0.8);
  assert.equal(back.offer.from.name, places.yards[0].name);
  for (const bad of [{ units: 0 }, { units: tuning('freight').maxPallets + 1 }, { units: 2.5 }, { units: undefined }, { dawn: true }]) {
    assert.equal(readJob(JSON.parse(JSON.stringify({ ...job, offer: { ...offer, ...bad } }))), null, JSON.stringify(bad));
  }
});

test('freight is hauled in an owned lorry, at its wheel; the kind is counted, rated and saved as every job', () => {
  assert.match(freightBlock(false, false), /buy one/);
  assert.match(freightBlock(true, false), /drive it/);
  assert.equal(freightBlock(true, true), '');
  assert.ok(JOB_KINDS.includes('freight') && JOB_NAMES.includes('freight') && INCOME.includes('freight'));
  assert.equal(INCOME_LABEL.freight, 'Lorry freight');
  assert.ok(isLoad('freight') && isLoad('cargo') && !isLoad('delivery'));
  const s = freshSave2();
  s.jobs.freight = 4; s.clean.freight = 3;
  const back = parseSave2(JSON.stringify(s))!;
  assert.equal(back.jobs.freight, 4);
  assert.equal(back.clean.freight, 3);
  // (a save from before E14 reads none)
  const old = JSON.parse(JSON.stringify(s));
  delete old.jobs.freight; delete old.clean.freight;
  assert.equal(parseSave2(JSON.stringify(old))!.jobs.freight, 0);
  // (a skill level raises the fare as for every kind)
  const o = { id: 1, kind: 'freight' as const, from: places.yards[0], to: places.drops[0], approach: 0, trip: 3000, units: 2, fare: 50 };
  assert.ok(levelOffer({ ...o }, 2).fare > 50);
});

test('the flag: `freight` is one of the economy systems (`?freight=0` and `?econ=0` turn it off)', () => {
  assert.ok((ECON_SYSTEMS as readonly string[]).includes('freight'));
  assert.equal(parseFlags('').freight, true);
  assert.equal(parseFlags('?freight=0').freight, false);
  assert.equal(parseFlags('?econ=0').freight, false);
});

// ---- the balance (tools/dev/earn-rate.ts) ------------------------------------------------------------------------------

const offers = sampleOffers();
const delivery = earningRate(offers.delivery), taxi = earningRate(offers.taxi), ride = earningRate(offers.ride);
const express = earningRate(sampleExpressOffers()), cargo = earningRate(sampleCargoOffers());
const freightOffers = sampleFreightOffers(), freight = earningRate(freightOffers);
const path = progression({ delivery, ride, taxi, express, cargo, freight });
const median5 = [delivery.perMinute, taxi.perMinute, ride.perMinute, express.perMinute, cargo.perMinute].sort((a, b) => a - b)[2];

test('the balance: freight pays about twice the median kind a minute (owner, 2026-12-13: above the 1.5x rule); fuel and repairs take a tenth', () => {
  assert.ok(new Set(freightOffers.map((o) => o.screen)).size >= 15, 'most of the 18 screens have hauls');
  // (the long heavy haul comes in from the port roads: measured 18 of 50 hauls)
  assert.ok(freightOffers.filter((o) => o.from.group === 'port').length >= 10, 'hauls from the port roads');
  const vs = freight.perMinute / median5;
  assert.ok(vs >= 1.9 && vs <= 2.4, `freight ${freight.perMinute} a minute, ${vs.toFixed(2)}x the median ${median5}`);
  const fuel = fuelPerMinute('lorry', freight.kmPerMinute), repairs = freight.perMinute - freight.perMinuteAfterRepairs;
  assert.ok((fuel + repairs) / freight.perMinute < 0.15, `fuel ${fuel}, repairs ${repairs.toFixed(2)} a minute`);
});

test("the balance: with the lorry bought after the kapcai, five hours earn near RM 1,000 and the first hour no more than RM 150 (measured 2026-12-13: RM 989 and 126; before E14, 671 and 126)", () => {
  assert.ok(path.minutes.kapcai < path.minutes.lorry! && path.minutes.lorry! < path.minutes.taxi && path.minutes.taxi < path.minutes.pickup, JSON.stringify(path.minutes));
  assert.ok(path.earned.hour1 <= 150, `RM ${path.earned.hour1} in the first hour`);
  assert.ok(Math.abs(path.earned.hour5 / 1000 - 1) <= 0.05, `RM ${path.earned.hour5} by five hours`);
  // (pinned at the measured values ±10 %, so a tuning edit shows here)
  assert.ok(Math.abs(path.earned.hour5 / 989 - 1) <= 0.1 && Math.abs(path.earned.hour1 / 126 - 1) <= 0.1);
  assert.ok(path.later === path.stages.lorry, 'the hauls are the later rate');
});

test('the traffic sees the whole lorry: a driver stops clear of its tail, behind it or across the road; the cars and the pickup are seen as before', () => {
  for (const kind of ['hatch', 'kapcai', 'taxi', 'pickup', 'saloon', 'suv'] as const) assert.deepEqual(bodyCircles(VEHICLE_SPECS[kind].halfLen), [1, -1], kind);
  const graph = new RouteGraph(JSON.parse(readFileSync('public/data/kuching/drive-graph.json', 'utf8'))), L = SIZE[KIND.lorry];
  /**
   * Drivers with 40 m of straight road ahead come up to a lorry standing at 30 m, seen as `circles`: along the road, or
   * (`across`) square to it with its middle that far to the side, so that only its tail is in the way. For each driver the
   * gap left when it stopped (m, bumper to lorry), or null when it drove into the lorry.
   */
  const meet = (circles: readonly number[], across = 0): (number | null)[] => {
    const out: (number | null)[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      const t = new Traffic(graph, { ground: () => 0, loaded: () => true, width: () => null, signal: () => false }, seed);
      const fill = { want: 20, rMin: 60, rMax: 220, far: 300, kinds: [3, 3, 2, 0, 1, 2], tints: 8 };
      for (let i = 0; i < 300; i++) t.update(1 / 30, -1600, 900, fill, [], i < 40);
      const P = { x: 0, z: 0, tx: 0, tz: 1 }, Q = { ...P };
      const v = t.vehicles.find((q) => { if (q.v < 5) return false; t.pathPoint(q, 0, Q); t.pathPoint(q, 40, P); return Math.hypot(P.x - q.x, P.z - q.z) > 39.8 && P.tx * Q.tx + P.tz * Q.tz > 0.999; });
      if (!v) continue;
      t.pathPoint(v, 30, P);
      const tx = P.tx, tz = P.tz, at = { x: P.x + tz * across, z: P.z - tx * across }, dx = across ? tz : tx, dz = across ? -tx : tz;
      const lorry = { ...at, heading: Math.atan2(dx, dz), half: L.half, hw: L.hw }, body = circles.map((a) => ({ x: at.x + dx * a, z: at.z + dz * a, r: 1, vx: 0, vz: 0 }));
      let hit = false;
      for (let i = 0; i < 30 * 10 && !hit && !(v.v < 0.05 && v.held > 0.5); i++) { t.update(1 / 30, -1600, 900, fill, body); hit = !!boxOverlap({ x: v.x, z: v.z, heading: v.heading, ...SIZE[v.kind] }, lorry); }
      if (hit) out.push(null);
      else if (v.v < 0.05 && v.held > 0.5) out.push((P.x - v.x) * tx + (P.z - v.z) * tz - (across ? L.hw : L.half) - SIZE[v.kind].half);
    }
    return out;
  };
  const now = bodyCircles(VEHICLE_SPECS.lorry.halfLen), say = (g: (number | null)[]) => g.map((x) => x?.toFixed(2) ?? 'hit').join(', ');
  for (const across of [0, 3.6]) {
    const seen = meet(now, across), asCar = meet([1, -1], across);
    assert.ok(seen.length >= 4 && seen.every((g) => g !== null && g > 1), `across ${across}: ${say(seen)}`);
    // (what it was as a car's two circles: 0.4 m behind it, and into its tail across the road)
    assert.ok(asCar.length >= 4 && asCar.every((g) => (across ? g === null : g !== null && g < 0.6)), `as a car, across ${across}: ${say(asCar)}`);
  }
});
