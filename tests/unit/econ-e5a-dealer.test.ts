// PLAN_ECONOMY.md E5a, the dealer (src/play/dealer.ts): each mapped dealer's stock (fixed by the place), the forecourt
// rule, the purchase (every check before the money is taken; nothing changes on a refusal), the bought vehicle's place
// kept across a reload (save v2 already keeps `owned[].at`: no new field, no migration), the E5b "bring it home" hook,
// and the owned list's place line (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tuning, parseEconomy } from '../../src/play/economy.ts';
import { bringHome, buyAtDealer, dealerFor, forecourtOf, notStockedAt, stockAt, whereLine } from '../../src/play/dealer.ts';
import { buyPrice } from '../../src/play/ownership.ts';
import { freshSave2, parseSave2 } from '../../src/play/save2.ts';
import { parseServices } from '../../src/play/services.ts';

const services = parseServices(JSON.parse(readFileSync('public/data/kuching/services.json', 'utf8')));
const cars = services.byGroup.get('car_dealer') ?? [], motos = services.byGroup.get('moto_dealer') ?? [];
const spot = { x: 105, z: 210, heading: 0.5 };

test('stock: a motorcycle dealer sells the used kapcai; every car dealer the hatchback and a fixed share of the rest', () => {
  assert.ok(cars.length >= 100 && motos.length >= 10, `${cars.length} car dealers, ${motos.length} motorcycle dealers`);
  for (const p of motos) assert.deepEqual(stockAt(p), ['kapcai']);
  const count: Record<string, number> = {};
  for (const p of cars) {
    const s = stockAt(p);
    // (E14: the lorry, at RM 220, comes before it where it is sold)
    assert.ok(s.includes('hatch'), 'every car dealer has the hatchback');
    assert.ok(!s.includes('kapcai'));
    // (the same stock every time it is asked: fixed by the place)
    assert.deepEqual(stockAt({ i: p.i, group: p.group }), s);
    assert.deepEqual([...s, ...notStockedAt(p)].sort(), ['hatch', 'lorry', 'pickup', 'saloon', 'suv', 'taxi']);
    // (cheapest first, the lorry among them by its price)
    for (let k = 1; k < s.length; k++) assert.ok(buyPrice(s[k - 1]) <= buyPrice(s[k]), s.join());
    for (const k of s) count[k] = (count[k] ?? 0) + 1;
  }
  // (each kind at about its share of economy.json `dealer.car`, and every kind sold somewhere)
  const share: Record<string, number> = tuning('dealer').car;
  for (const k of ['hatch', 'saloon', 'taxi', 'pickup', 'suv', 'lorry']) {
    assert.ok(Math.abs(count[k] / cars.length - share[k]) < 0.12, `${k}: ${count[k]} of ${cars.length}, share ${share[k]}`);
  }
  assert.deepEqual(stockAt({ i: 3, group: 'car_workshop' }), []);
  assert.equal(dealerFor('kapcai'), 'moto_dealer');
  assert.equal(dealerFor('taxi'), 'car_dealer');
});

test('the forecourt: the nearest dealer within dealer.forecourtM of its mapped point; other places do not count', () => {
  const r = tuning('dealer').forecourtM;
  const places = [
    { i: 1, x: 0, z: 0, group: 'car_dealer' }, { i: 2, x: 20, z: 0, group: 'moto_dealer' }, { i: 3, x: 5, z: 0, group: 'car_workshop' },
  ];
  assert.equal(forecourtOf(places, 4, 0)?.i, 1);
  assert.equal(forecourtOf(places, 15, 0)?.i, 2);
  assert.equal(forecourtOf(places, 0, r - 0.5)?.i, 1);
  assert.equal(forecourtOf(places, -r - 1, 0), null);
  assert.equal(forecourtOf([places[2]], 5, 0), null);
});

test('buying a used kapcai at a motorcycle dealer: charged once at the shown price, new, standing on the forecourt; the vehicle in use stays', () => {
  const s = freshSave2(), price = buyPrice('kapcai'), moto = motos[0];
  let charged = 0, calls = 0;
  const pay = (p: number) => { calls++; charged += p; return true; };
  const r = buyAtDealer(s, moto, { kind: 'kapcai', price }, spot, 0x22427a, pay);
  assert.deepEqual(r, { ok: true, id: 'kapcai-owned', price });
  assert.equal(price, tuning('vehicles').usedKapcai);
  assert.equal(charged, price);
  assert.equal(calls, 1);
  assert.equal(s.using, 'hatch');
  assert.equal(s.hire, null);
  const own = s.owned.find((o) => o.id === 'kapcai-owned')!;
  assert.deepEqual(own, { id: 'kapcai-owned', kind: 'kapcai', paint: 0x22427a, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: spot });
  // a second one is a second vehicle, with its own id
  assert.deepEqual(buyAtDealer(s, moto, { kind: 'kapcai', price }, spot, 0x22427a, pay), { ok: true, id: 'kapcai-owned-2', price });
});

test('every refusal comes before the money: not stocked, a full garage, a changed price, no room on the forecourt, a short wallet', () => {
  const car = cars.find((p) => !stockAt(p).includes('suv'))!, moto = motos[0];
  const cases: [string, Parameters<typeof buyAtDealer>, string][] = [];
  const s = freshSave2();
  const never = () => { throw new Error('paid on a refused purchase'); };
  cases.push(['stock', [s, moto, { kind: 'hatch', price: buyPrice('hatch') }, spot, 1, never], 'a car at a motorcycle dealer']);
  cases.push(['stock', [s, car, { kind: 'suv', price: buyPrice('suv') }, spot, 1, never], 'a kind this car dealer does not have']);
  cases.push(['stock', [s, moto, { kind: 'boat', price: 5 }, spot, 1, never], 'a kind that does not exist']);
  cases.push(['changed', [s, moto, { kind: 'kapcai', price: buyPrice('kapcai') - 10 }, spot, 1, never], 'a stale price']);
  cases.push(['room', [s, moto, { kind: 'kapcai', price: buyPrice('kapcai') }, null, 1, never], 'no free place']);
  for (const [reason, args, what] of cases) {
    const before = JSON.stringify(s);
    assert.deepEqual(buyAtDealer(...args), { ok: false, reason }, what);
    assert.equal(JSON.stringify(s), before, `${what}: nothing changed`);
  }
  const full = freshSave2();
  while (full.owned.length < tuning('vehicles').fleetMax) full.owned.push({ ...full.owned[0], id: `x${full.owned.length}` });
  assert.deepEqual(buyAtDealer(full, moto, { kind: 'kapcai', price: buyPrice('kapcai') }, spot, 1, never), { ok: false, reason: 'full' });
  // a wallet that cannot pay: the money is asked for last, and nothing is added
  const poor = freshSave2();
  assert.deepEqual(buyAtDealer(poor, moto, { kind: 'kapcai', price: buyPrice('kapcai') }, spot, 1, () => false), { ok: false, reason: 'money' });
  assert.equal(poor.owned.length, 1);
});

test('the taxi is sold with its permit at a car dealer that stocks it, at the price of the tuning file (RM 400 since E8b)', () => {
  const car = cars.find((p) => stockAt(p).includes('taxi'))!, s = freshSave2();
  const r = buyAtDealer(s, car, { kind: 'taxi', price: tuning('vehicles').taxi }, spot, 0xa8241c, () => true);
  assert.deepEqual(r, { ok: true, id: 'taxi-owned', price: 400 });
  // (an owned taxi: no hire runs on it; the fares' one gate is being in a taxi, as before)
  assert.equal(s.hire, null);
});

test('where it stands survives a reload: save v2 keeps every owned vehicle place (no new field, no migration)', () => {
  const s = freshSave2();
  buyAtDealer(s, motos[0], { kind: 'kapcai', price: buyPrice('kapcai') }, spot, 0x22427a, () => true);
  const back = parseSave2(JSON.stringify(s))!;
  assert.deepEqual(back.owned.find((o) => o.id === 'kapcai-owned')?.at, spot);
  assert.equal(back.using, 'hatch');
  assert.deepEqual(Object.keys(back), Object.keys(freshSave2()));
  // a save from before E5a (an owned kapcai bought by hire, standing somewhere) loads as it is
  const old = JSON.stringify({ ...freshSave2(), owned: [...freshSave2().owned, { id: 'kapcai-owned', kind: 'kapcai', paint: 1, damage: 0, fuel: 0.5, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: { x: 1, z: 2, heading: 0 } }] });
  assert.deepEqual(parseSave2(old)!.owned[1].at, { x: 1, z: 2, heading: 0 });
});

test('E5b hook: "bring it home" has no home to go to yet', () => {
  const s = freshSave2();
  assert.deepEqual(bringHome(s, 'hatch'), { ok: false, reason: 'noHome' });
  assert.deepEqual(bringHome(s, 'nope'), { ok: false, reason: 'notOwned' });
});

test("the owned list's place line: the street and how far, 'here' close by", () => {
  assert.equal(whereLine('Jalan Padungan', 343), 'Jalan Padungan · 340 m');
  assert.equal(whereLine('Jalan Padungan', 9), 'Jalan Padungan · here');
  assert.equal(whereLine('', 2460), '2.5 km');
});

test('economy.json: every dealer must stock something (a share of 1 in each group)', () => {
  const raw = JSON.parse(readFileSync('src/play/economy.json', 'utf8'));
  raw.dealer.car.hatch = 0.9;
  assert.throws(() => parseEconomy(raw), /every dealer must stock/);
  raw.dealer.car.hatch = 1;
  raw.dealer.forecourtM = 1;
  assert.throws(() => parseEconomy(raw), /dealer\.forecourtM/);
});
