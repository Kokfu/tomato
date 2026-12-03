// Street cars, step 2: buying the vehicle on hire (src/play/ownership.ts). Prices, ownership, no double charge, and the
// bought vehicle kept across a reload (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { tuning } from '../../src/play/economy.ts';
import { buyHired, buyPrice, fleetFull, hirePurchasePrice, newOwnedId } from '../../src/play/ownership.ts';
import { freshSave2, parseSave2, setCurrentVehicle } from '../../src/play/save2.ts';
import type { Save2 } from '../../src/play/save2.ts';

const onHire = (kind: 'hatch' | 'kapcai' | 'taxi' | 'pickup', paint = 0x22427a): Save2 => {
  const s = freshSave2();
  setCurrentVehicle(s, null, { kind, x: 10, z: 20, heading: 1, damage: 0.1, paint });
  return s;
};

test('prices: the garage list of economy.json, the kapcai a used one, the hatchback buyable too', () => {
  const v = tuning('vehicles');
  assert.equal(buyPrice('kapcai'), v.usedKapcai);
  assert.equal(buyPrice('hatch'), v.hatch);
  assert.equal(buyPrice('taxi'), v.taxi);
  assert.equal(buyPrice('pickup'), v.pickup);
  // (the ladder stays sensible: a used kapcai < a hatchback < a taxi, a pickup)
  assert.ok(v.usedKapcai < v.hatch && v.hatch < v.taxi && v.taxi <= v.pickup);
});

test('a price only for a vehicle on hire, and only while the fleet has room', () => {
  const s = freshSave2();
  assert.equal(hirePurchasePrice(s), null);
  const h = onHire('hatch');
  // (the player owns a hatchback already: a second one, in its own paint, can be bought)
  assert.equal(hirePurchasePrice(h), buyPrice('hatch'));
  while (h.owned.length < tuning('vehicles').fleetMax) h.owned.push({ ...h.owned[0], id: `x${h.owned.length}` });
  assert.ok(fleetFull(h));
  assert.equal(hirePurchasePrice(h), null);
});

test('ids: one per vehicle, never one in use', () => {
  const s = freshSave2();
  assert.equal(newOwnedId(s, 'kapcai'), 'kapcai-owned');
  s.owned.push({ ...s.owned[0], id: 'kapcai-owned', kind: 'kapcai' });
  assert.equal(newOwnedId(s, 'kapcai'), 'kapcai-owned-2');
  s.owned.push({ ...s.owned[0], id: 'kapcai-owned-2', kind: 'kapcai' });
  assert.equal(newOwnedId(s, 'kapcai'), 'kapcai-owned-3');
  assert.equal(newOwnedId(s, 'hatch'), 'hatch-owned');
});

test('buying: charged once at the shown price; the hire ends; the vehicle keeps its paint and place', () => {
  const s = onHire('pickup', 0x9e1f1f), price = buyPrice('pickup');
  let charged = 0;
  const pay = (p: number) => { charged += p; return true; };
  const r = buyHired(s, { price, kind: 'pickup' }, { kind: 'pickup', paint: 0x9e1f1f, damage: 0.1 }, pay);
  assert.deepEqual(r, { ok: true, id: 'pickup-owned', price });
  assert.equal(charged, price);
  assert.equal(s.hire, null);
  assert.equal(s.using, 'pickup-owned');
  const own = s.owned.find((o) => o.id === 'pickup-owned')!;
  assert.deepEqual({ kind: own.kind, paint: own.paint, damage: own.damage, at: own.at }, { kind: 'pickup', paint: 0x9e1f1f, damage: 0.1, at: { x: 10, z: 20, heading: 1 } });
  // a second press (a double tap, a stale confirmation) finds nothing on hire: no second charge, no second vehicle
  const again = buyHired(s, { price, kind: 'pickup' }, { kind: 'pickup', paint: 0x9e1f1f, damage: 0.1 }, pay);
  assert.deepEqual(again, { ok: false, reason: 'nothing' });
  assert.equal(charged, price);
  assert.equal(s.owned.filter((o) => o.kind === 'pickup').length, 1);
});

test('refused without a charge: a changed price or kind, a short wallet, a full fleet', () => {
  const pay = () => { throw new Error('must not be charged'); };
  const s = onHire('taxi');
  assert.deepEqual(buyHired(s, { price: 1, kind: 'taxi' }, { kind: 'taxi', paint: 0, damage: 0 }, pay), { ok: false, reason: 'changed' });
  assert.deepEqual(buyHired(s, { price: buyPrice('taxi'), kind: 'hatch' }, { kind: 'taxi', paint: 0, damage: 0 }, pay), { ok: false, reason: 'changed' });
  assert.deepEqual(buyHired(s, { price: buyPrice('taxi'), kind: 'taxi' }, { kind: 'kapcai', paint: 0, damage: 0 }, pay), { ok: false, reason: 'changed' });
  assert.deepEqual(buyHired(s, { price: buyPrice('taxi'), kind: 'taxi' }, { kind: 'taxi', paint: 0, damage: 0 }, () => false), { ok: false, reason: 'money' });
  assert.ok(s.hire);
  assert.equal(s.owned.length, 1);
  while (s.owned.length < tuning('vehicles').fleetMax) s.owned.push({ ...s.owned[0], id: `x${s.owned.length}` });
  assert.deepEqual(buyHired(s, { price: buyPrice('taxi'), kind: 'taxi' }, { kind: 'taxi', paint: 0, damage: 0 }, pay), { ok: false, reason: 'full' });
});

test('a bought vehicle survives a save and reload, beside the first one, in use', () => {
  const s = onHire('kapcai', 0x2f5a4a);
  buyHired(s, { price: buyPrice('kapcai'), kind: 'kapcai' }, { kind: 'kapcai', paint: 0x2f5a4a, damage: 0 }, () => true);
  const back = parseSave2(JSON.stringify(s))!;
  assert.deepEqual(back.owned.map((o) => [o.id, o.kind, o.paint]), [['hatch', 'hatch', s.owned[0].paint], ['kapcai-owned', 'kapcai', 0x2f5a4a]]);
  assert.equal(back.using, 'kapcai-owned');
  assert.equal(back.hire, null);
});
