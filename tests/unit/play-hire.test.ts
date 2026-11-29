// E1b (PLAN_ECONOMY.md): hire and own. The unlock fee, the meter, and a hire in progress kept across a reload
// (node --test). The prices come from economy.json; the earn-rate tool shows what a hire does to RM a minute.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tuning } from '../../src/play/economy.ts';
import { METER_STEP, canHire, hirePrice, hiredRate, meterOwed, meterStep, meterView, perMinute, unlockFee } from '../../src/play/hire.ts';
import { emptyLedger, recordSpending, spendingRows } from '../../src/play/ledger.ts';
import { freshSave2, loadProgress, parseSave2, setCurrentVehicle, toV1, writeSave2 } from '../../src/play/save2.ts';
import type { Store } from '../../src/play/save.ts';
import { earningRate, sampleOffers } from '../../tools/dev/earn-rate.ts';

const memory = (): Store & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: (k) => { data.delete(k); } } as Store & { data: Map<string, string> };
};

test('the prices come from economy.json: the unlock fee, and a minute dearer in the taxi', () => {
  const h = tuning('hire');
  for (const kind of ['hatch', 'kapcai', 'pickup', 'taxi'] as const) assert.equal(unlockFee(kind), h.unlock);
  assert.equal(perMinute('kapcai'), h.perMinute);
  assert.equal(perMinute('pickup'), h.perMinute);
  assert.equal(perMinute('taxi'), h.taxiPerMinute);
  assert.ok(perMinute('taxi') > perMinute('kapcai'));
  assert.equal(hirePrice('kapcai'), `RM ${h.unlock.toFixed(2)} + RM ${h.perMinute.toFixed(2)} a minute`);
});

test('the fee: a wallet that holds it can hire, one sen short cannot', () => {
  const fee = unlockFee('kapcai');
  assert.ok(canHire(fee, 'kapcai'));
  assert.ok(canHire(fee + 5, 'kapcai'));
  assert.ok(!canHire(fee - 0.01, 'kapcai'));
  assert.ok(!canHire(0, 'taxi'));
});

test('the meter: the price a minute times the minutes, taken 10 sen at a time, never more than is owed', () => {
  const rate = perMinute('kapcai');
  assert.equal(meterOwed('kapcai', 0), 0);
  assert.equal(meterOwed('kapcai', -3), 0);
  assert.equal(meterOwed('kapcai', Number.NaN), 0);
  assert.equal(meterOwed('kapcai', 1), rate);
  assert.equal(meterOwed('kapcai', 2), 2 * rate);
  assert.equal(meterOwed('taxi', 10), Math.floor(10 * perMinute('taxi') * 10 + 1e-6) / 10);
  // (in between steps it shows the last whole step, so the player is never charged ahead)
  for (let m = 0; m <= 30; m += 0.07) {
    const owed = meterOwed('kapcai', m);
    assert.ok(owed <= m * rate + 1e-9 && owed > m * rate - METER_STEP - 1e-9, `${m} min: ${owed}`);
    assert.equal(Math.round(owed * 10), Math.round(owed * 10 * 1e6) / 1e6, 'whole steps of 10 sen');
  }
});

test('the meter taken step by step, as the game checks it four times a second, adds up to what is owed', () => {
  for (const kind of ['kapcai', 'taxi'] as const) {
    let minutes = 0, taken = 0, steps = 0;
    for (let t = 0; t < 5 * 60 * 4; t++) {
      const before = minutes;
      minutes += 0.25 / 60;
      const step = meterStep(kind, before, minutes);
      if (step > 0) { steps++; taken = Math.round((taken + step) * 10) / 10; assert.ok(Math.abs(step - METER_STEP) < 1e-9, `${kind}: one step at a time, not ${step}`); }
    }
    // (five minutes, less the part of a step not yet reached: RM 2.25 in the taxi shows RM 2.20)
    assert.equal(taken, Math.floor(5 * perMinute(kind) * 10 + 1e-6) / 10, `${kind}: five minutes`);
    assert.equal(steps, Math.round(taken / METER_STEP));
  }
  // (time out of the vehicle adds nothing: the minutes do not move)
  assert.equal(meterStep('kapcai', 3, 3), 0);
});

test('the phone shows the meter: what it has run up, for how long, at what rate', () => {
  assert.deepEqual(meterView('kapcai', 0.5), { owed: 'RM 0.10', time: 'under a minute', rate: `RM ${perMinute('kapcai').toFixed(2)} a minute` });
  assert.deepEqual(meterView('kapcai', 3.2).time, '3 min');
  assert.equal(meterView('taxi', 2).owed, `RM ${(2 * perMinute('taxi')).toFixed(2)}`);
});

test('hire is its own category in the Wallet', () => {
  const l = emptyLedger();
  recordSpending(l, 'hire', unlockFee('kapcai'));
  recordSpending(l, 'hire', 0.1);
  assert.deepEqual(spendingRows(l, l), [{ id: 'hire', label: 'Vehicle hire', session: unlockFee('kapcai') + 0.1, all: unlockFee('kapcai') + 0.1 }]);
});

test('a hire in progress survives a reload: its kind, its minutes and the owned car left behind', () => {
  const s = freshSave2();
  s.money = 7.3;
  // (the hatch is left at the start's place, a kapcai taken on hire)
  setCurrentVehicle(s, 'hatch', { kind: 'hatch', x: 205, z: -55, heading: 0.5, damage: 0, paint: 0x123456 });
  setCurrentVehicle(s, null, { kind: 'kapcai', x: 228.3, z: -75.85, heading: 0.961, damage: 0.1, paint: 0x334455 });
  s.hire!.minutes = 4.75;
  const store = memory();
  assert.ok(writeSave2(s, store));
  const back = loadProgress(store).save;
  assert.equal(back.using, null);
  assert.deepEqual(back.hire, { kind: 'kapcai', paint: 0x334455, damage: 0.1, fuel: 1, minutes: 4.75, at: { x: 228.3, z: -75.85, heading: 0.961 } });
  assert.deepEqual(back.owned.map((o) => [o.id, o.at]), [['hatch', { x: 205, z: -55, heading: 0.5 }]]);
  assert.equal(back.money, 7.3);
  // (saving again at the wheel keeps the minutes: the hire is the same vehicle)
  setCurrentVehicle(back, null, { kind: 'kapcai', x: 300, z: -80, heading: 1, damage: 0.1, paint: 0x334455 });
  assert.equal(back.hire!.minutes, 4.75);
  // (getting back into the owned car ends the hire)
  setCurrentVehicle(back, 'hatch', { kind: 'hatch', x: 205, z: -55, heading: 0.5, damage: 0, paint: 0x123456 });
  assert.equal(back.hire, null);
  assert.equal(back.using, 'hatch');
});

test('a damaged hire gives no hire, never a crash, and never loses the money', () => {
  const s = freshSave2();
  s.money = 51.2;
  for (const hire of [{ kind: 'boat', paint: 1, damage: 0, minutes: 2, at: { x: 1, z: 2, heading: 0 } }, { kind: 'kapcai', paint: 1, damage: 0, minutes: 2 }, 'kapcai', 7, { kind: 'kapcai', paint: 1, damage: 5, at: { x: 0, z: 0, heading: 0 } }]) {
    const back = parseSave2(JSON.stringify({ ...s, using: null, hire }));
    assert.ok(back, JSON.stringify(hire));
    assert.equal(back.hire, null);
    assert.equal(back.money, 51.2);
    // (and the player is at the wheel of their own hatch, not of a second, unowned one beside it)
    assert.equal(back.using, 'hatch');
  }
  // (minutes that are not a sensible number read as a hire just begun)
  for (const minutes of [-1, 'ten', Number.MAX_VALUE, null]) {
    const back = parseSave2(JSON.stringify({ ...s, using: null, hire: { kind: 'taxi', paint: 1, damage: 0, minutes, at: { x: 0, z: 0, heading: 0 } } }));
    assert.equal(back?.hire?.minutes, 0, String(minutes));
    assert.equal(back?.money, 51.2);
  }
});

test('?econ=0 still stores a hired vehicle as version 1 does (the vehicle in use, no meter)', () => {
  const s = freshSave2();
  setCurrentVehicle(s, null, { kind: 'taxi', x: 233.36, z: -72.67, heading: 0.961, damage: 0, paint: 0xffcc00 });
  s.hire!.minutes = 3;
  assert.deepEqual(toV1(s).vehicle, { kind: 'taxi', x: 233.36, z: -72.67, heading: 0.961, damage: 0, paint: 0xffcc00 });
});

test('what hire does to RM a minute, next to the E0 baseline (an hour on hire, the meter running throughout)', () => {
  const offers = sampleOffers();
  const delivery = earningRate(offers.delivery).perMinute, taxi = earningRate(offers.taxi).perMinute;
  const kapcai = hiredRate(delivery, 'kapcai', 60), hiredTaxi = hiredRate(taxi, 'taxi', 60);
  // (the own hatch earns the baseline; a hire costs its rate a minute and a sixtieth of the fee)
  assert.equal(kapcai, Math.round((delivery - perMinute('kapcai') - unlockFee('kapcai') / 60) * 100) / 100);
  assert.equal(hiredTaxi, Math.round((taxi - perMinute('taxi') - unlockFee('taxi') / 60) * 100) / 100);
  // a hire must still leave most of the pay: the plan puts hire at up to 15 % of the money going out... and well
  // under a third of what comes in
  assert.ok(kapcai > delivery * 0.7 && kapcai < delivery, `kapcai deliveries ${kapcai} against ${delivery}`);
  assert.ok(hiredTaxi > taxi * 0.7 && hiredTaxi < taxi, `hired taxi fares ${hiredTaxi} against ${taxi}`);
  console.log(`# RM a minute: deliveries own ${delivery}, on a hired kapcai ${kapcai}; fares in a hired taxi ${hiredTaxi} (gross ${taxi})`);
});
