// E5b (PLAN_ECONOMY.md), flag `home`: a home. A room in a mapped block of flats (services.json `flats`) or a terrace
// house with a car porch (services.json `terrace`, the buildings classifier's terrace streets), rented by the game day,
// and at last a terrace house bought. Pure (no three.js, no DOM): which home the player stands at, what taking one
// costs and checks, the rent of each game day (and what happens when the wallet cannot pay it), sleeping to the next
// morning, and "bring it home" (E5a's hook, dealer.ts). Every check comes before `pay()`; nothing changes on a refusal.
// Numbers in economy.json `home` (prices from section 3's table) and `unlocks.houseWeeksRentPaid`.
//
// A game day is the clock passing midnight while the game is played (or a night slept through). The rent of a rented
// home falls due then. When the wallet cannot pay, the day is owed: owed days are paid, late, as soon as the wallet can,
// and after `home.graceDays` owed days the landlord lets the place go: no fail screen, no debt kept, the vehicles stay
// where they stand. An owned house costs nothing by the day.
//
// The home's parking places (one for a room, two for a terrace house) are found by the game when the home is taken
// (the tests of "call your car", while its street is loaded) and kept in the save. A vehicle of the player's own is
// "at home" while it stands on one of them: no flag of its own, so a vehicle driven away is simply no longer at home.
import { tuning } from './economy.ts';
import type { Owned, Pose, Save2 } from './save2.ts';

export type HomeGroup = 'flats' | 'terrace';
export const HOME_GROUPS: readonly HomeGroup[] = ['flats', 'terrace'];
export type Tier = 'room' | 'house';

/** A block of flats lets rooms; terrace streets let (and sell) houses. */
export const tierOf = (group: string): Tier | null => (group === 'flats' ? 'room' : group === 'terrace' ? 'house' : null);

/** The rent of a game day. */
export const rentOf = (tier: Tier): number => (tier === 'room' ? tuning('home').roomPerDay : tuning('home').housePerDay);

/** How many vehicles the home keeps: one in a room's car park, two under a terrace house's porch. */
export const parkingOf = (tier: Tier): number => (tier === 'room' ? tuning('home').roomParking : tuning('home').houseParking);

/** Game days of rent paid on time that a terrace house needs (section 3's unlocks: three game weeks). */
export const houseNeeds = (): number => tuning('unlocks').houseWeeksRentPaid * tuning('upkeep').daysPerWeek;

/** The terrace house's one gate, as the phone shows it. */
export function houseGate(s: Pick<Save2, 'rentOnTime'>): { ok: boolean; paid: number; need: number } {
  const need = houseNeeds();
  return { ok: s.rentOnTime >= need, paid: Math.min(s.rentOnTime, need), need };
}

/** The block of flats or terrace street the point stands at: the nearest within `home.doorM` of its mapped point, or null. */
export function doorOf<P extends { x: number; z: number; group: string }>(places: readonly P[], x: number, z: number): P | null {
  const r = tuning('home').doorM;
  let best: P | null = null, bd = r * r;
  for (const p of places) {
    if (p.group !== 'flats' && p.group !== 'terrace') continue;
    const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
    if (d <= bd) { bd = d; best = p; }
  }
  return best;
}

/** True at the home's door: within `home.doorM` of where the player stood when it was taken. */
export function atHome(s: Pick<Save2, 'home'>, x: number, z: number): boolean {
  const h = s.home, r = tuning('home').doorM;
  return !!h && (h.x - x) * (h.x - x) + (h.z - z) * (h.z - z) <= r * r;
}

/** Game days of rent owed (0 for an owned house, or rent paid up). */
export const owedDays = (s: Pick<Save2, 'home' | 'day'>): number => (s.home && !s.home.owned ? Math.max(0, s.day - s.home.paidTo) : 0);

/** Within this many metres of a parking place a vehicle stands on it. */
const ON_PLACE = 3;

/** The parking place an owned vehicle stands on, or -1 (not at home). */
export function homePlaceOf(s: Pick<Save2, 'home'>, o: Pick<Owned, 'at'>): number {
  const h = s.home, at = o.at;
  if (!h || !at) return -1;
  return h.parking.findIndex((p) => Math.hypot(p.x - at.x, p.z - at.z) <= ON_PLACE);
}

/** The home's parking places no vehicle of the player's own stands on (`except`: one that does not count). */
export function freePlaces(s: Pick<Save2, 'home' | 'owned'>, except: string | null = null): Pose[] {
  const h = s.home;
  if (!h) return [];
  const taken = new Set(s.owned.filter((o) => o.id !== except).map((o) => homePlaceOf(s, o)));
  return h.parking.filter((_, k) => !taken.has(k));
}

export type TakeResult =
  | { ok: true; price: number; tier: Tier; owned: boolean; /** vehicles that were at the home left behind (they stay where they stand) */ left: number }
  | { ok: false; reason: 'place' | 'owner' | 'same' | 'gate' | 'changed' | 'parking' | 'money' };

/**
 * Take the home at `place` (a block of flats: a room; terrace houses: a house): `how` 'rent' pays the first game day's
 * rent now; 'buy' (terrace houses only) pays the house's price and ends the rent for good. `shown`: the price the phone
 * showed (refused when it has changed). `door`: where the player stands (the game starts there after a reload);
 * `parking`: the safe places the game found for the home's vehicles (at least one; the tier's number are kept).
 * Every check before `pay(price)`; on success the old home (if any) is given up: its vehicles stay where they stand.
 */
export function takeHome(
  s: Save2, place: { i: number; group: string }, how: 'rent' | 'buy', shown: number,
  door: { x: number; y: number; z: number; heading: number }, parking: readonly Pose[], pay: (price: number) => boolean,
): TakeResult {
  const tier = tierOf(place.group);
  if (!tier || (how === 'buy' && tier !== 'house')) return { ok: false, reason: 'place' };
  const old = s.home;
  if (old?.owned) return { ok: false, reason: 'owner' };
  const same = !!old && old.site === place.i;
  if (same && how === 'rent') return { ok: false, reason: 'same' };
  if (tier === 'house' && !houseGate(s).ok) return { ok: false, reason: 'gate' };
  const price = how === 'buy' ? tuning('home').house : rentOf(tier);
  if (shown !== price) return { ok: false, reason: 'changed' };
  // (buying the house already rented keeps its door and parking; owed rent there is settled by the purchase)
  const keep = same && old ? old : null;
  if (!keep && !parking.length) return { ok: false, reason: 'parking' };
  if (!pay(price)) return { ok: false, reason: 'money' };
  const left = old && !keep ? s.owned.filter((o) => homePlaceOf(s, o) >= 0).length : 0;
  if (how === 'rent') s.rentOnTime++;
  s.home = {
    site: place.i, tier, owned: how === 'buy', paidTo: s.day,
    x: keep?.x ?? door.x, y: keep?.y ?? door.y, z: keep?.z ?? door.z, heading: keep?.heading ?? door.heading,
    parking: (keep?.parking ?? parking).slice(0, parkingOf(tier)).map((p) => ({ x: p.x, z: p.z, heading: p.heading })),
  };
  return { ok: true, price, tier, owned: how === 'buy', left };
}

/** Pay owed days, oldest first, while the wallet can (late: they do not count as on time). Returns how many were paid. */
export function settleRent(s: Save2, pay: (price: number) => boolean): number {
  const h = s.home;
  if (!h || h.owned) return 0;
  let n = 0;
  while (h.paidTo < s.day && pay(rentOf(h.tier))) { h.paidTo++; n++; }
  return n;
}

export type DayResult =
  | { kind: 'none' }
  | { kind: 'paid'; rent: number }
  | { kind: 'owed'; rent: number; days: number; late: number }
  | { kind: 'lost'; tier: Tier; days: number };

/**
 * A game day has passed (the clock passed midnight in play, or a night was slept through): the day count goes up, and
 * the rent of a rented home falls due. Paid now if the wallet can and nothing is owed (a day paid on time); else the
 * owed days are paid late while the wallet can, and once `home.graceDays` are owed the home is let go.
 */
export function newDay(s: Save2, pay: (price: number) => boolean): DayResult {
  s.day++;
  const h = s.home;
  if (!h || h.owned) return { kind: 'none' };
  const rent = rentOf(h.tier);
  if (h.paidTo === s.day - 1 && pay(rent)) {
    h.paidTo = s.day;
    s.rentOnTime++;
    return { kind: 'paid', rent };
  }
  const late = settleRent(s, pay), days = s.day - h.paidTo;
  if (days >= tuning('home').graceDays) {
    s.home = null;
    return { kind: 'lost', tier: h.tier, days };
  }
  return { kind: 'owed', rent, days, late };
}

/**
 * Sleeping from `hour`: only at night, from `home.bedHour` until `home.wakeHour` (so a night can be slept through once
 * a game day, and the days of rent that open terrace houses are days played). The clock moves to `wakeHour`, past
 * midnight (a game day passes) unless it is already after it.
 */
export function sleepFrom(hour: number): { ok: boolean; wake: number; bed: number; nextDay: boolean } {
  const { wakeHour: wake, bedHour: bed } = tuning('home');
  return { ok: hour >= bed || hour < wake, wake, bed, nextDay: hour >= wake };
}

/** What bringing a vehicle home costs from `metres` away (straight line): a base and a rate a km, to 10 sen. */
export function bringFee(metres: number): number {
  const h = tuning('home');
  return Math.round((h.bringBase + h.bringPerKm * Math.max(0, metres) / 1000) * 10) / 10;
}

export type BringResult =
  | { ok: true; fee: number; at: Pose }
  | { ok: false; reason: 'noHome' | 'notOwned' | 'tooLong' | 'already' | 'full' | 'changed' | 'money' };

/** E14: a lorry is too long for a home's parking place (a flats' car-park bay or a terrace house's porch). */
export const fitsHome = (kind: string): boolean => kind !== 'lorry';

/**
 * "Bring it home" (E5a's hook): an owned vehicle fetched to a free parking place of the home for a fee by distance.
 * `from`: where it stands now; `shown`: the fee the phone showed (null: not checked). On success its `at` is the place.
 */
export function bringHome(
  s: Pick<Save2, 'home' | 'owned'>, id: string, from: { x: number; z: number } | null = null, shown: number | null = null,
  pay: (fee: number) => boolean = () => false,
): BringResult {
  const o = s.owned.find((v) => v.id === id);
  if (!o) return { ok: false, reason: 'notOwned' };
  const h = s.home;
  if (!h) return { ok: false, reason: 'noHome' };
  if (!fitsHome(o.kind)) return { ok: false, reason: 'tooLong' };
  if (homePlaceOf(s, o) >= 0 && (!from || Math.hypot(from.x - o.at!.x, from.z - o.at!.z) <= ON_PLACE)) return { ok: false, reason: 'already' };
  const free = freePlaces(s, id);
  if (!free.length) return { ok: false, reason: 'full' };
  const p = from ?? o.at ?? { x: h.x, z: h.z };
  const fee = bringFee(Math.hypot(p.x - h.x, p.z - h.z));
  if (shown !== null && shown !== fee) return { ok: false, reason: 'changed' };
  if (!pay(fee)) return { ok: false, reason: 'money' };
  o.at = { ...free[0] };
  return { ok: true, fee, at: o.at };
}
