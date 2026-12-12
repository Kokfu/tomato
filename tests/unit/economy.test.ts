// E0 (PLAN_ECONOMY.md): the tuning file, the ledger and saved progress version 2 (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { night2Of, parseEconomy, tuning } from '../../src/play/economy.ts';
import { resetFlags } from '../../src/flags.ts';
import { emptyLedger, incomeRows, parseLedger, recordIncome, recordSpending, spendingRows, totalIncome, totalSpending } from '../../src/play/ledger.ts';
import { SAVE_KEY, parseSave, writeSave } from '../../src/play/save.ts';
import type { SaveState, Store } from '../../src/play/save.ts';
import { SAVE2_KEY, currentVehicle, freshSave2, loadProgress, migrateV1, parseSave2, setCurrentVehicle, toV1, writeSave2 } from '../../src/play/save2.ts';
import { fareFor, parTime, payout } from '../../src/play/missions.ts';
import { repairCost } from '../../src/play/crash.ts';
import { START_PAINT } from '../../src/vehicle/VehiclePhysics.ts';

const file = () => JSON.parse(readFileSync('src/play/economy.json', 'utf8'));

// ---- the tuning file ------------------------------------------------------------------------------------------------

test('economy.json passes its own check and holds every section of the plan', () => {
  const e = parseEconomy(file());
  assert.deepEqual(Object.keys(e), ['fares', 'tips', 'surge', 'rating', 'skill', 'express', 'cargo', 'freight', 'hotspots', 'airport', 'sentral', 'courier', 'fuel', 'repair', 'upgrades', 'paint', 'hire', 'vehicles', 'dealer', 'home', 'fines', 'photo', 'trials', 'events', 'durian', 'ferry', 'tour', 'upkeep', 'unlocks', 'regulars', 'rental', 'night2']);
  assert.ok(Object.isFrozen(e) && Object.isFrozen(e.fares.taxi) && Object.isFrozen(e.upgrades.engine));
  assert.equal(tuning('vehicles').usedKapcai, 80); // (E8b's balance pass; the plan's table said RM 180)
});

test("a bad edit is refused, naming the value: missing, unknown, not a number, out of range or in the wrong order", () => {
  const bad: [string, (e: any) => void, RegExp][] = [
    ['a missing price', (e) => delete e.fares.taxi.perKm, /fares\.taxi\.perKm/],
    ['a missing section', (e) => delete e.hire, /hire is missing/],
    ['a misspelt key', (e) => { e.repair.perDamge = 52; }, /repair\.perDamge is not a known value/],
    ['a string', (e) => { e.fares.delivery.base = '3'; }, /fares\.delivery\.base/],
    ['a negative price', (e) => { e.paint.vehicle = -35; }, /paint\.vehicle/],
    ['a share above one', (e) => { e.tips.taxi = 1.3; }, /tips\.taxi/],
    ['a slip of the decimal point', (e) => { e.fares.taxi.perKm = 3200; }, /fares\.taxi\.perKm/],
    ['two tiers', (e) => { e.upgrades.engine = [60, 150]; }, /upgrades\.engine/],
    ['falling tiers', (e) => { e.upgrades.brakes = [100, 40, 220]; }, /upgrades\.brakes/],
    ['a surge over its cap', (e) => { e.surge.rain = 2.5; }, /surge\.max/],
    ['medals out of order', (e) => { e.trials.silver = 50; }, /medals/],
  ];
  for (const [what, edit, message] of bad) {
    const e = file();
    edit(e);
    assert.throws(() => parseEconomy(e), message, what);
  }
  assert.throws(() => parseEconomy(null));
});

test('E0 changes no behaviour: with ?econ=0 the fares, the par time, the tips and the repair price are those of night 2 (E8b: from economy.json `night2`)', (t) => {
  (globalThis as any).location = { search: '?econ=0' }; resetFlags();
  t.after(() => { delete (globalThis as any).location; resetFlags(); });
  for (const m of [0, 180, 1000, 1663, 3200]) {
    assert.equal(fareFor('delivery', m), Math.round((3 + (2.6 * m) / 1000) * 10) / 10);
    assert.equal(fareFor('taxi', m), Math.round((4 + (3.2 * m) / 1000) * 10) / 10);
    assert.equal(parTime(m), 25 + m / 7);
  }
  const at = { x: 0, z: 0, group: 'food' as const };
  const tip = (kind: 'delivery' | 'taxi', crashes: number) => payout({ offer: { id: 1, kind, from: at, to: at, approach: 0, trip: 700, fare: 10 }, stage: 'dropoff', time: 1, crashes }).tip;
  assert.deepEqual([tip('delivery', 0), tip('taxi', 0), tip('delivery', 1), tip('taxi', 5)], [4, 3, 3.2, 0]);
  assert.deepEqual([repairCost(0), repairCost(0.019), repairCost(0.02), repairCost(0.5), repairCost(1), repairCost(3)], [0, 0, 9, 34, 60, 60]);
});

test('E8b: the economy has its own fares, tips and repair price; night2 holds night 2\'s, and only ?econ=0 reads them', () => {
  const e = parseEconomy(file()), n = night2Of(e);
  assert.deepEqual([n.fares.delivery, n.fares.taxi], [{ base: 3, perKm: 2.6 }, { base: 4, perKm: 3.2 }]);
  assert.deepEqual([n.tips.delivery, n.tips.taxi, n.tips.perCrash, n.tips.par], [0.4, 0.3, 0.2, { seconds: 25, metresPerSecond: 7 }]);
  assert.deepEqual([n.repair.base, n.repair.perDamage, n.repair.minDamage], [8, 52, 0.02]);
  assert.equal(n.fares.ride, e.fares.ride, 'what night 2 did not have is the economy\'s');
  assert.equal(n.repair.kapcaiFactor, e.repair.kapcaiFactor);
  // (no page, as here: the economy's own; the balance pass moved them)
  assert.notDeepEqual(tuning('fares').delivery, n.fares.delivery);
  assert.notEqual(tuning('repair').perDamage, n.repair.perDamage);
  assert.equal(fareFor('delivery', 0), e.fares.delivery.base);
});

// ---- the ledger -----------------------------------------------------------------------------------------------------

test('the ledger adds money in and out by category, exactly, and lists only what has money in it', () => {
  const session = emptyLedger(), all = emptyLedger();
  recordIncome(all, 'earlier', 20);
  for (let i = 0; i < 3; i++) for (const l of [session, all]) recordIncome(l, 'delivery', 0.1);
  for (const l of [session, all]) { recordIncome(l, 'taxi', 8.7); recordSpending(l, 'repair', 22.6); }
  for (const bad of [0, -5, NaN, Infinity]) recordIncome(all, 'photo', bad);
  assert.equal(totalIncome(session), 9);
  assert.equal(totalIncome(all), 29);
  assert.equal(totalSpending(all), 22.6);
  assert.deepEqual(incomeRows(session, all).map((r) => [r.id, r.session, r.all]), [['delivery', 0.3, 0.3], ['taxi', 8.7, 8.7], ['earlier', 0, 20]]);
  assert.deepEqual(spendingRows(session, all), [{ id: 'repair', label: 'Repairs', session: 22.6, all: 22.6 }]);
  assert.deepEqual(incomeRows(emptyLedger(), emptyLedger()), []);
});

test('a stored ledger keeps only known categories with sensible amounts', () => {
  assert.deepEqual(parseLedger({ in: { taxi: 4, loot: 100, delivery: -1, photo: '5', tour: 1e12 }, out: { repair: 8 }, extra: 1 }), { in: { taxi: 4 }, out: { repair: 8 } });
  for (const bad of [null, 7, 'x', [], { in: 3 }]) assert.deepEqual(parseLedger(bad), emptyLedger());
});

// ---- saved progress, version 2 --------------------------------------------------------------------------------------

function memory(start: Record<string, string> = {}): Store & { map: Map<string, string>; writes: string[] } {
  const map = new Map(Object.entries(start)), writes: string[] = [];
  return { map, writes, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => { writes.push(k); map.set(k, v); }, removeItem: (k) => { writes.push(k); map.delete(k); } };
}

/** Real version 1 values, as the game of night 2 writes them. */
const V1_HATCH = '{"v":1,"money":5.7,"earned":5.7,"delivery":1,"taxi":0,"vehicle":{"kind":"hatch","x":233.1,"z":-40.25,"heading":2.41,"damage":0,"paint":15905330}}';
const V1_TAXI = '{"v":1,"money":12.4,"earned":42.2,"delivery":2,"taxi":3,"vehicle":{"kind":"taxi","x":-120.5,"z":18,"heading":-1.2,"damage":0.28,"paint":13369344}}';
const V1_WAITING = '{"v":1,"money":0,"earned":0,"delivery":0,"taxi":0,"vehicle":null}';

test('a new player: no money, and the car in Jalan China is theirs', () => {
  const { save, migrated } = loadProgress(memory());
  assert.equal(migrated, false);
  assert.deepEqual(save, freshSave2());
  assert.deepEqual(currentVehicle(save), { id: 'hatch', kind: 'hatch', paint: START_PAINT, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: null });
  assert.equal(save.walker, null);
});

test('migration: money, earned, job counts and the vehicle carry over; the vehicle is owned, with a full tank', () => {
  const store = memory({ [SAVE_KEY]: V1_TAXI });
  const { save, migrated } = loadProgress(store);
  assert.equal(migrated, true);
  assert.deepEqual([save.money, save.earned, save.spent, save.jobs.delivery, save.jobs.taxi, save.jobs.ride], [12.4, 42.2, 29.8, 2, 3, 0]);
  assert.deepEqual(save.ledger, { in: { earlier: 42.2 }, out: { earlier: 29.8 } });
  assert.deepEqual(save.owned, [{ id: 'taxi', kind: 'taxi', paint: 13369344, damage: 0.28, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: { x: -120.5, z: 18, heading: -1.2 } }]);
  assert.deepEqual([save.using, save.hire, save.home], ['taxi', null, null]);
  assert.deepEqual(store.writes, [], 'loading writes nothing itself');
  assert.deepEqual(migrateV1(parseSave(V1_HATCH)!).owned.map((o) => [o.id, o.kind, o.at?.x]), [['hatch', 'hatch', 233.1]]);
  assert.deepEqual(migrateV1(parseSave(V1_WAITING)!), freshSave2());
});

test('version 1 is read once and never written: a stored version 2 wins, and writing touches only its own key', () => {
  const store = memory({ [SAVE_KEY]: V1_TAXI });
  const first = loadProgress(store).save;
  first.money = 99;
  assert.equal(writeSave2(first, store), true);
  const second = loadProgress(store);
  assert.deepEqual([second.migrated, second.save.money], [false, 99]);
  assert.deepEqual(second.save, first);
  assert.deepEqual(store.writes, [SAVE2_KEY]);
  assert.equal(store.map.get(SAVE_KEY), V1_TAXI);
});

test('a damaged version 1 value gives a fresh version 2, as does a damaged version 2 (version 1 is not read again)', () => {
  for (const bad of ['', '{', 'null', '{"v":1,"money":"lots"', '{"v":9,"money":1}']) assert.deepEqual(loadProgress(memory({ [SAVE_KEY]: bad })), { save: freshSave2(), migrated: false }, bad);
  for (const bad of ['', '{', '[]', '{"v":1,"money":1,"earned":1,"spent":0}', '{"v":2,"money":-1,"earned":0,"spent":0}', '{"v":2,"money":1}']) {
    assert.equal(parseSave2(bad), null, bad);
    assert.deepEqual(loadProgress(memory({ [SAVE_KEY]: V1_TAXI, [SAVE2_KEY]: bad })), { save: freshSave2(), migrated: false }, bad);
  }
});

test('nothing in a stored version 2 value is trusted: unknown fields are dropped and every value has a range', () => {
  const car = { id: 'a', kind: 'kapcai', paint: 255.4, damage: 0.5, fuel: 7, upgrades: { engine: 9, brakes: 2.9 }, at: { x: 1, z: 'far', heading: 0 } };
  const s = parseSave2(JSON.stringify({
    v: 2, money: 7.26, earned: 9, spent: 1.7, cheat: true, jobs: { delivery: 2.9, taxi: -4, heist: 3 }, rating: 77,
    owned: [car, { ...car, kind: 'pickup' }, { ...car, id: '__proto__' }, { ...car, id: 'b', kind: 'tank' }, 4],
    using: 'nobody', hire: { kind: 'taxi', paint: 1, damage: 0, fuel: 0.5, minutes: -3 }, home: { x: 1, z: 2, tier: 'palace' },
    day: 3.7, photos: ['cat-statue', 'cat-statue', 5, '<b>'], trials: { padang: 61.5, __proto__x: 1, slow: 'x' }, fines: [{ kind: 'redLight', amount: 15, day: 2 }, { kind: 'jail', amount: 1 }],
    outfit: { shirt: 255, hat: 1e9 }, walker: { x: 1, y: 2, z: 3, heading: 99999 },
  }))!;
  assert.deepEqual(Object.keys(s), Object.keys(freshSave2()));
  assert.deepEqual([s.money, s.jobs.delivery, s.jobs.taxi, s.rating, s.day], [7.3, 2, 0, tuning('rating').start, 3]);
  assert.deepEqual(s.owned, [{ id: 'a', kind: 'kapcai', paint: 255, damage: 0.5, fuel: 1, upgrades: { engine: 0, brakes: 2, tyres: 0 }, at: null }]);
  assert.deepEqual([s.hire, s.home, s.walker], [null, null, null], 'a hire with no place, a home of no kind and an impossible walker are dropped');
  // (E1b: with no hire and no readable vehicle in use, the player is at the wheel of their first own one)
  assert.equal(s.using, 'a');
  assert.deepEqual([s.photos, s.trials, s.outfit], [['cat-statue'], { padang: 61.5 }, { shirt: 255 }]);
  assert.deepEqual(s.fines, [{ kind: 'redLight', amount: 15, day: 2, street: '' }]);
});

test('taking another vehicle keeps the owned one where it was left; the one in use is saved and read back', () => {
  const s = freshSave2();
  const mine = { kind: 'hatch' as const, x: 10, z: 20, heading: 1, damage: 0.1, paint: START_PAINT };
  setCurrentVehicle(s, 'hatch', mine);
  setCurrentVehicle(s, null, { kind: 'kapcai', x: 1, z: 2, heading: 0, damage: 0, paint: 5 });
  assert.deepEqual([s.using, s.hire?.kind, s.hire?.at, currentVehicle(s)?.kind], [null, 'kapcai', { x: 1, z: 2, heading: 0 }, 'kapcai']);
  assert.deepEqual([s.owned[0].at, s.owned[0].damage], [{ x: 10, z: 20, heading: 1 }, 0.1]);
  s.walker = { x: 4, y: 1.5, z: 5, heading: 2 };
  assert.deepEqual(parseSave2(JSON.stringify(s)), s);
  setCurrentVehicle(s, 'hatch', mine);
  assert.deepEqual([s.using, s.hire], ['hatch', null]);
});

test('?econ=0 stores version 1 exactly as night 2 does, from the same state', () => {
  for (const text of [V1_HATCH, V1_TAXI, V1_WAITING]) {
    const old: SaveState = parseSave(text)!;
    const store = memory();
    assert.equal(writeSave(toV1(migrateV1(old)), store), true);
    // (a fresh start's car has no place until the game saves it: version 1 holds null for that, as before)
    assert.equal(store.map.get(SAVE_KEY), text);
    assert.deepEqual(store.writes, [SAVE_KEY]);
  }
});

test('storage that throws or is missing: loading gives a fresh start, saving gives false, nothing escapes', () => {
  const broken: Store = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); }, removeItem: () => { throw new Error('no'); } };
  for (const store of [broken, null]) {
    assert.deepEqual(loadProgress(store), { save: freshSave2(), migrated: false });
    assert.equal(writeSave2(freshSave2(), store), false);
  }
});
