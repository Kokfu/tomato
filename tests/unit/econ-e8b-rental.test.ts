// PLAN_ECONOMY.md E8b, renting out an owned vehicle (src/play/rental.ts; IDEAS_ROUND2 idea 14): only at a car rental
// office, never the vehicle in use, at most `maxListed`; each game day pays its kind's price and adds the wear (never past
// `maxWear`); taken back it is the player's again; the save reads `rented` strictly; car rental offices are in
// services.json; the flag (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canRentOut, payRentals, rentedOut, rentOut, rentPerDay, takeBack } from '../../src/play/rental.ts';
import { parseEconomy, tuning } from '../../src/play/economy.ts';
import { freshSave2, parseSave2 } from '../../src/play/save2.ts';
import type { Owned, Save2 } from '../../src/play/save2.ts';
import { parseServices } from '../../src/play/services.ts';
import { parseFlags } from '../../src/flags.ts';
import { INCOME } from '../../src/play/ledger.ts';

const R = tuning('rental');

const vehicle = (id: string, kind: Owned['kind'], damage = 0): Owned => ({ id, kind, paint: 0x336699, damage, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: { x: 10, z: 20, heading: 0 } });

/** A player with the hatch in use, a saloon, a kapcai and a pickup, on game day 6. */
function book(): Save2 {
  const s = freshSave2();
  s.day = 6;
  s.owned.push(vehicle('saloon-owned', 'saloon'), vehicle('kapcai-owned', 'kapcai'), vehicle('pickup-owned', 'pickup'));
  return s;
}

test('the idea\'s prices: the prices (the E8b balance pass: half those of the idea, as vehicles cost about half): kapcai RM 1, car, saloon and taxi RM 2.50, pickup and SUV RM 3.50 a game day; 3 % wear; two at most', () => {
  assert.deepEqual([rentPerDay('kapcai'), rentPerDay('hatch'), rentPerDay('saloon'), rentPerDay('taxi'), rentPerDay('pickup'), rentPerDay('suv')], [1, 2.5, 2.5, 2.5, 3.5, 3.5]);
  assert.equal(R.wear, 0.03);
  assert.equal(R.maxListed, 2);
});

test('rented out at an office only, never the vehicle in use, never twice, at most two at once', () => {
  const s = book();
  assert.deepEqual(canRentOut(s, 'saloon-owned', false), { ok: false, reason: 'office' });
  assert.deepEqual(canRentOut(s, 'hatch', true), { ok: false, reason: 'using' });
  assert.deepEqual(canRentOut(s, 'nobody', true), { ok: false, reason: 'none' });
  assert.equal(s.owned.find((o) => o.id === 'saloon-owned')!.rented, undefined, 'asking changes nothing');
  assert.deepEqual(rentOut(s, 'saloon-owned', true), { ok: true, perDay: 2.5 });
  const saloon = s.owned.find((o) => o.id === 'saloon-owned')!;
  assert.equal(saloon.rented, 6, 'rented since today');
  assert.equal(saloon.at, null, 'the office has it: no place in the world');
  assert.deepEqual(rentOut(s, 'saloon-owned', true), { ok: false, reason: 'rented' });
  assert.deepEqual(rentOut(s, 'kapcai-owned', true), { ok: true, perDay: 1 });
  assert.deepEqual(rentOut(s, 'pickup-owned', true), { ok: false, reason: 'full' });
  assert.equal(s.owned.find((o) => o.id === 'pickup-owned')!.rented, undefined);
  assert.deepEqual(rentedOut(s).map((o) => o.id), ['saloon-owned', 'kapcai-owned']);
});

test('each game day pays the kinds\' prices and wears them 3 %, never past the cap; the rest are untouched', () => {
  const s = book();
  rentOut(s, 'saloon-owned', true);
  rentOut(s, 'kapcai-owned', true);
  assert.deepEqual(payRentals(s), { total: 3.5, count: 2 });
  assert.deepEqual(payRentals(s), { total: 3.5, count: 2 });
  const by = (id: string) => s.owned.find((o) => o.id === id)!;
  assert.equal(by('saloon-owned').damage, 0.06);
  assert.equal(by('kapcai-owned').damage, 0.06);
  assert.equal(by('pickup-owned').damage, 0, 'not rented out: no wear');
  assert.equal(by('hatch').damage, 0);
  by('saloon-owned').damage = R.maxWear - 0.01;
  payRentals(s);
  assert.equal(by('saloon-owned').damage, R.maxWear, 'up to the cap');
  payRentals(s);
  assert.equal(by('saloon-owned').damage, R.maxWear, 'and no further');
  by('kapcai-owned').damage = 0.9;
  payRentals(s);
  assert.equal(by('kapcai-owned').damage, 0.9, 'damage above the cap is neither raised nor repaired');
  assert.deepEqual(payRentals(freshSave2()), { total: 0, count: 0 }, 'nothing rented out: nothing paid');
});

test('taken back it is the player\'s again (and its slot is free); a vehicle not rented out cannot be taken back', () => {
  const s = book();
  rentOut(s, 'saloon-owned', true);
  rentOut(s, 'kapcai-owned', true);
  assert.equal(takeBack(s, 'pickup-owned'), false);
  assert.equal(takeBack(s, 'saloon-owned'), true);
  assert.equal(s.owned.find((o) => o.id === 'saloon-owned')!.rented, undefined);
  assert.equal(takeBack(s, 'saloon-owned'), false, 'once');
  assert.deepEqual(rentOut(s, 'pickup-owned', true), { ok: true, perDay: 3.5 });
});

test('the save keeps `rented`; reads it strictly; the vehicle in use is never rented out; never after today', () => {
  const s = book();
  rentOut(s, 'saloon-owned', true);
  const back = parseSave2(JSON.stringify(s))!;
  assert.equal(back.owned.find((o) => o.id === 'saloon-owned')!.rented, 6);
  assert.equal(back.owned.find((o) => o.id === 'kapcai-owned')!.rented, undefined);
  const raw = JSON.parse(JSON.stringify(s));
  raw.owned.find((o: Owned) => o.id === 'kapcai-owned').rented = 'yes';
  raw.owned.find((o: Owned) => o.id === 'pickup-owned').rented = -2;
  raw.owned.find((o: Owned) => o.id === 'hatch').rented = 3;
  raw.owned.find((o: Owned) => o.id === 'saloon-owned').rented = 99;
  const r = parseSave2(JSON.stringify(raw))!;
  assert.equal(r.owned.find((o) => o.id === 'kapcai-owned')!.rented, undefined);
  assert.equal(r.owned.find((o) => o.id === 'pickup-owned')!.rented, undefined);
  assert.equal(r.using, 'hatch');
  assert.equal(r.owned.find((o) => o.id === 'hatch')!.rented, undefined, 'the vehicle in use is the player\'s');
  assert.equal(r.owned.find((o) => o.id === 'saloon-owned')!.rented, 6, 'never rented out after today');
  assert.ok(!('rented' in parseSave2(JSON.stringify(freshSave2()))!.owned[0]), 'a save from before E8b: nothing rented out');
});

test('the tuning file is checked: a fractional maxListed, or wear out of range, is refused', () => {
  const raw = JSON.parse(readFileSync('src/play/economy.json', 'utf8'));
  assert.throws(() => parseEconomy({ ...raw, rental: { ...raw.rental, maxListed: 1.5 } }), /maxListed/);
  assert.throws(() => parseEconomy({ ...raw, rental: { ...raw.rental, wear: 0.5 } }), /rental\.wear/);
});

test('services.json has mapped car rental offices; the Wallet has a line for rental; the flag needs the economy', () => {
  const s = parseServices(JSON.parse(readFileSync('public/data/kuching/services.json', 'utf8')));
  assert.ok((s.byGroup.get('car_rental') ?? []).length >= 3);
  assert.ok(INCOME.includes('rental'));
  assert.equal(parseFlags('').rental, true);
  assert.equal(parseFlags('?rental=0').rental, false);
  assert.equal(parseFlags('?econ=0').rental, false);
});
