// PLAN_ECONOMY.md E5b, a home (src/play/home.ts): which home the player stands at, renting a room or a terrace house and
// buying one (every check before the money; nothing changes on a refusal), the rent of each game day and what happens
// when it cannot be paid, sleeping to the morning, "bring it home" (E5a's hook), and the save: the new `home` and
// `rentOnTime` read strictly, and a save from before E5b loads with no home yet (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tuning, parseEconomy } from '../../src/play/economy.ts';
import {
  atHome, bringFee, bringHome, doorOf, freePlaces, homePlaceOf, houseGate, houseNeeds, newDay, owedDays, parkingOf, rentOf, settleRent, sleepFrom, takeHome, tierOf,
} from '../../src/play/home.ts';
import { bringHome as dealerBringHome } from '../../src/play/dealer.ts';
import { freshSave2, migrateV1, parseSave2, readHome } from '../../src/play/save2.ts';
import type { Save2 } from '../../src/play/save2.ts';
import { parseServices } from '../../src/play/services.ts';

const services = parseServices(JSON.parse(readFileSync('public/data/kuching/services.json', 'utf8')));
const flats = services.byGroup.get('flats') ?? [], terraces = services.byGroup.get('terrace') ?? [];
const door = { x: 100, y: 3.2, z: 200, heading: 1 };
const lot = [{ x: 110, z: 200, heading: 0 }, { x: 118, z: 200, heading: 0 }];
const wallet = (s: { money: number }) => (p: number) => { if (s.money < p) return false; s.money = Math.round((s.money - p) * 100) / 100; return true; };
/** The tuning file's home prices (E8b's balance pass set them: a room RM 3 a game day, a terrace house RM 5, buying one RM 1,400). */
const ROOM = rentOf('room'), HOUSE_RENT = rentOf('house'), HOUSE = tuning('home').house;

/** A player with money and (optionally) three game weeks of rent paid on time. */
function player(money: number, onTime = 0): Save2 & { money: number } {
  const s = freshSave2();
  s.money = money;
  s.rentOnTime = onTime;
  return s;
}

test('the prices (E8b\'s balance pass; section 3 had RM 6, 10 and 4,500): a room RM 3 a game day (one place), a terrace house RM 5 (two), buying one RM 1,400; three game weeks gate it', () => {
  assert.equal(rentOf('room'), 3);
  assert.equal(rentOf('house'), 5);
  assert.equal(tuning('home').house, 1400);
  assert.equal(parkingOf('room'), 1);
  assert.equal(parkingOf('house'), 2);
  assert.equal(houseNeeds(), 21);
  assert.equal(tierOf('flats'), 'room');
  assert.equal(tierOf('terrace'), 'house');
  assert.equal(tierOf('car_dealer'), null);
  // (the map has blocks of flats and terrace streets to choose from)
  assert.ok(flats.length >= 22 && terraces.length >= 100, `${flats.length} blocks of flats, ${terraces.length} terrace streets`);
});

test('the door: the nearest block of flats or terrace street within home.doorM; other places do not count', () => {
  const r = tuning('home').doorM;
  const places = [{ i: 1, x: 0, z: 0, group: 'flats' }, { i: 2, x: 30, z: 0, group: 'terrace' }, { i: 3, x: 5, z: 0, group: 'car_dealer' }];
  assert.equal(doorOf(places, 4, 0)?.i, 1);
  assert.equal(doorOf(places, 25, 0)?.i, 2);
  assert.equal(doorOf(places, -r - 1, 0), null);
  assert.equal(doorOf([places[2]], 5, 0), null);
  assert.equal(doorOf(flats, flats[0].x + 3, flats[0].z)?.i, flats[0].i);
});

test('renting a room: the first day paid now, the door and one parking place kept, on time counted', () => {
  const s = player(20);
  const r = takeHome(s, flats[0], 'rent', ROOM, door, lot, wallet(s));
  assert.deepEqual(r, { ok: true, price: ROOM, tier: 'room', owned: false, left: 0 });
  assert.equal(s.money, 20 - ROOM);
  assert.deepEqual(s.home, { site: flats[0].i, x: 100, y: 3.2, z: 200, heading: 1, tier: 'room', owned: false, paidTo: 0, parking: [lot[0]] });
  assert.equal(s.rentOnTime, 1);
  assert.ok(atHome(s, 105, 210));
  assert.ok(!atHome(s, 100 + tuning('home').doorM + 1, 200));
});

test('every refusal comes before the money, and nothing changes', () => {
  const check = (s: Save2 & { money: number }, place: { i: number; group: string }, how: 'rent' | 'buy', price: number, reason: string, parking = lot) => {
    const before = JSON.stringify(s);
    let asked = false;
    const r = takeHome(s, place, how, price, door, parking, (p) => { asked = true; return wallet(s)(p); });
    assert.deepEqual(r, { ok: false, reason });
    if (reason !== 'money') assert.ok(!asked, `${reason}: the money was not asked for`);
    assert.equal(JSON.stringify(s), before, `${reason}: nothing changed`);
  };
  check(player(100), { i: 9, group: 'car_dealer' }, 'rent', ROOM, 'place');
  check(player(9000, 30), flats[0], 'buy', HOUSE, 'place');
  check(player(100), terraces[0], 'rent', HOUSE_RENT, 'gate');
  check(player(9000), terraces[0], 'buy', HOUSE, 'gate');
  check(player(100), flats[0], 'rent', ROOM - 1, 'changed');
  check(player(100), flats[0], 'rent', ROOM, 'parking', []);
  check(player(ROOM - 1), flats[0], 'rent', ROOM, 'money');
  const owner = player(9000, 21);
  assert.equal(takeHome(owner, terraces[0], 'buy', HOUSE, door, lot, wallet(owner)).ok, true);
  check(owner, flats[0], 'rent', ROOM, 'owner');
  const tenant = player(100);
  takeHome(tenant, flats[0], 'rent', ROOM, door, lot, wallet(tenant));
  check(tenant, flats[0], 'rent', ROOM, 'same');
});

test('a game day: the rent taken at midnight; an owned house and no home cost nothing', () => {
  const s = player(20);
  takeHome(s, flats[0], 'rent', ROOM, door, lot, wallet(s));
  assert.deepEqual(newDay(s, wallet(s)), { kind: 'paid', rent: ROOM });
  assert.equal(s.money, 20 - 2 * ROOM);
  assert.equal(s.day, 1);
  assert.equal(s.home!.paidTo, 1);
  assert.equal(s.rentOnTime, 2);
  const none = player(5);
  assert.deepEqual(newDay(none, wallet(none)), { kind: 'none' });
  assert.equal(none.day, 1);
  assert.equal(none.money, 5);
  const owner = player(HOUSE, 21);
  takeHome(owner, terraces[0], 'buy', HOUSE, door, lot, wallet(owner));
  assert.deepEqual(newDay(owner, wallet(owner)), { kind: 'none' });
});

test('the wallet short: the day is owed and paid late when it can be; after home.graceDays the home is let go, nothing kept owed', () => {
  const s = player(ROOM);
  takeHome(s, flats[0], 'rent', ROOM, door, lot, wallet(s));
  assert.equal(s.money, 0);
  assert.deepEqual(newDay(s, wallet(s)), { kind: 'owed', rent: ROOM, days: 1, late: 0 });
  assert.equal(owedDays(s), 1);
  // money comes in: the owed day is paid, late (not on time)
  s.money = 10;
  assert.equal(settleRent(s, wallet(s)), 1);
  assert.equal(s.money, 10 - ROOM);
  assert.equal(owedDays(s), 0);
  assert.equal(s.rentOnTime, 1, 'a late day is not on time');
  // three days unpaid: the landlord lets it go
  s.money = 0;
  assert.equal(newDay(s, wallet(s)).kind, 'owed');
  assert.equal(newDay(s, wallet(s)).kind, 'owed');
  assert.deepEqual(newDay(s, wallet(s)), { kind: 'lost', tier: 'room', days: tuning('home').graceDays });
  assert.equal(s.home, null);
  assert.equal(owedDays(s), 0);
  assert.equal(s.money, 0, 'no debt is kept');
  // (with arrears and money for some of it, the oldest days are paid first)
  const t = player(ROOM);
  takeHome(t, flats[0], 'rent', ROOM, door, lot, wallet(t));
  newDay(t, wallet(t));
  t.money = ROOM;
  assert.deepEqual(newDay(t, wallet(t)), { kind: 'owed', rent: ROOM, days: 1, late: 1 });
});

test('three game weeks of rent on time open terrace houses; moving leaves the old home\'s vehicles where they stand; buying ends the rent', () => {
  const s = player(30);
  takeHome(s, flats[0], 'rent', ROOM, door, lot, wallet(s));
  s.owned[0].at = { ...lot[0] };
  assert.equal(homePlaceOf(s, s.owned[0]), 0);
  for (let d = 1; d < houseNeeds(); d++) { s.money += ROOM; assert.equal(newDay(s, wallet(s)).kind, 'paid'); }
  assert.deepEqual(houseGate(s), { ok: true, paid: 21, need: 21 });
  s.money += HOUSE_RENT;
  const t = takeHome(s, terraces[0], 'rent', HOUSE_RENT, { x: 900, y: 1, z: 900, heading: 0 }, [{ x: 905, z: 900, heading: 0 }, { x: 912, z: 900, heading: 0 }, { x: 920, z: 900, heading: 0 }], wallet(s));
  assert.deepEqual(t, { ok: true, price: HOUSE_RENT, tier: 'house', owned: false, left: 1 });
  assert.equal(s.home!.parking.length, 2, 'a terrace house keeps two places');
  assert.equal(homePlaceOf(s, s.owned[0]), -1, 'the hatch at the old room is no longer at home');
  assert.deepEqual(s.owned[0].at, lot[0], 'and stands where it was');
  // buying the house rented keeps its door and parking, and ends the rent
  s.money = HOUSE;
  const b = takeHome(s, terraces[0], 'buy', HOUSE, door, [], wallet(s));
  assert.deepEqual(b, { ok: true, price: HOUSE, tier: 'house', owned: true, left: 0 });
  assert.equal(s.home!.x, 900);
  assert.equal(s.home!.parking.length, 2);
  assert.equal(s.money, 0);
  const day = s.day;
  assert.deepEqual(newDay(s, wallet(s)), { kind: 'none' });
  assert.equal(owedDays(s), 0);
  assert.equal(s.day, day + 1);
});

test('sleeping: only at night (20:00-07:00), to 07:00, a game day passing unless it is already after midnight', () => {
  assert.deepEqual(sleepFrom(22.5), { ok: true, wake: 7, bed: 20, nextDay: true });
  assert.deepEqual(sleepFrom(20), { ok: true, wake: 7, bed: 20, nextDay: true });
  assert.deepEqual(sleepFrom(3), { ok: true, wake: 7, bed: 20, nextDay: false });
  assert.equal(sleepFrom(7).ok, false, 'not straight after waking');
  assert.equal(sleepFrom(14).ok, false);
});

test('"bring it home": a fee by distance to a free parking place; E5a\'s hook answers the same', () => {
  const s = player(50);
  assert.deepEqual(bringHome(s, 'hatch'), { ok: false, reason: 'noHome' });
  assert.deepEqual(dealerBringHome(s, 'hatch'), { ok: false, reason: 'noHome' });
  assert.deepEqual(bringHome(s, 'nope'), { ok: false, reason: 'notOwned' });
  takeHome(s, flats[0], 'rent', ROOM, door, lot, wallet(s));
  assert.equal(bringFee(0), tuning('home').bringBase);
  assert.equal(bringFee(2500), 6.5);
  const from = { x: 100, z: 2200 };
  assert.deepEqual(bringHome(s, 'hatch', from, 5, wallet(s)), { ok: false, reason: 'changed' });
  const r = bringHome(s, 'hatch', from, bringFee(2000), wallet(s));
  assert.deepEqual(r, { ok: true, fee: 6, at: lot[0] });
  assert.equal(s.money, 50 - ROOM - 6);
  assert.equal(homePlaceOf(s, s.owned[0]), 0);
  assert.deepEqual(bringHome(s, 'hatch', lot[0], null, wallet(s)), { ok: false, reason: 'already' });
  // a room's one place taken: a second vehicle cannot come
  s.owned.push({ ...s.owned[0], id: 'kapcai-owned', kind: 'kapcai', at: { x: 0, z: 0, heading: 0 } });
  assert.deepEqual(freePlaces(s, 'kapcai-owned'), []);
  assert.deepEqual(bringHome(s, 'kapcai-owned', { x: 0, z: 0 }, null, wallet(s)), { ok: false, reason: 'full' });
  const poor = player(3);
  takeHome(poor, flats[0], 'rent', ROOM, door, lot, () => true);
  assert.deepEqual(bringHome(poor, 'hatch', { x: 0, z: 0 }, null, wallet(poor)), { ok: false, reason: 'money' });
});

test('save: home and rentOnTime read back; a save from before E5b (and v1) loads with no home yet', () => {
  const s = player(30);
  takeHome(s, flats[0], 'rent', ROOM, door, lot, wallet(s));
  newDay(s, wallet(s));
  const back = parseSave2(JSON.stringify(s))!;
  assert.deepEqual(back.home, s.home);
  assert.equal(back.rentOnTime, 2);
  assert.equal(back.day, 1);
  assert.deepEqual(Object.keys(back), Object.keys(freshSave2()));
  // from before E5b: the reserved home shape (no build wrote one) and no rentOnTime
  const old = { ...freshSave2(), money: 12, home: { x: 1, z: 2, tier: 'room', owned: false, paidTo: 3 } } as Record<string, unknown>;
  delete old.rentOnTime;
  const read = parseSave2(JSON.stringify(old))!;
  assert.equal(read.home, null);
  assert.equal(read.rentOnTime, 0);
  assert.equal(read.money, 12);
  const e5a = { ...freshSave2() } as Record<string, unknown>;
  delete e5a.rentOnTime;
  assert.equal(parseSave2(JSON.stringify(e5a))!.home, null);
  assert.equal(migrateV1({ v: 1, money: 5, earned: 9, delivery: 1, taxi: 0, vehicle: null }).home, null);
});

test('save: a damaged home reads as none; never more parking than the tier, never owned unless a house, never paid beyond today', () => {
  const good = { site: 4, x: 1, y: 2, z: 3, heading: 0, tier: 'room', owned: false, paidTo: 0, parking: [{ x: 1, z: 1, heading: 0 }] };
  assert.ok(readHome(good));
  for (const bad of [null, 7, [], { ...good, site: -1 }, { ...good, site: 1.5 }, { ...good, tier: 'castle' }, { ...good, y: undefined }, { ...good, parking: [] }, { ...good, parking: [{ x: 'a' }] }, { ...good, x: Infinity }]) {
    assert.equal(readHome(bad), null, JSON.stringify(bad));
  }
  assert.equal(readHome({ ...good, parking: [good.parking[0], good.parking[0], good.parking[0]] })!.parking.length, 1);
  assert.equal(readHome({ ...good, tier: 'house', parking: [good.parking[0], good.parking[0], good.parking[0]] })!.parking.length, 2);
  assert.equal(readHome({ ...good, owned: true })!.owned, false);
  assert.equal(readHome({ ...good, tier: 'house', owned: true })!.owned, true);
  const ahead = parseSave2(JSON.stringify({ ...freshSave2(), day: 2, home: { ...good, paidTo: 40 } }))!;
  assert.equal(ahead.home!.paidTo, 2);
  assert.equal(parseSave2(JSON.stringify({ ...freshSave2(), rentOnTime: -3 }))!.rentOnTime, 0);
});

test('economy.json: a room may not cost more than a terrace house; the home numbers are checked', () => {
  const raw = JSON.parse(readFileSync('src/play/economy.json', 'utf8'));
  raw.home.roomPerDay = 12;
  assert.throws(() => parseEconomy(raw), /a room may not cost more/);
  raw.home.roomPerDay = 6;
  raw.home.wakeHour = 20;
  assert.throws(() => parseEconomy(raw), /home\.wakeHour/);
});
