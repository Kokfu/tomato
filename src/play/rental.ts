// E8b (PLAN_ECONOMY.md; IDEAS_ROUND2 idea 14): renting out an owned vehicle. Pure (no three.js, no DOM): the prices
// and wear come from economy.json (`rental`), and the saved progress is changed only here.
//
// The rules:
// - Listed at a mapped car rental office: the player stands within `officeM` of one. The office collects the vehicle
//   wherever it stands, so it leaves the world. The vehicle in use is never listed (get out and switch first), nor more
//   than `maxListed` at once.
// - At each game day's start (Play.passDay: midnight in play, or a night slept through) every listed vehicle earns its
//   kind's price and comes back a little worn: `wear` damage a game day, never past `maxWear` (and never repaired).
//   There is no income while the game is closed, as the city's clock runs only in play.
// - Taken back from the phone at any time, free: the caller parks it at a safe kerb near the player, as "bring it
//   here" does, or it stays listed.
import { tuning } from './economy.ts';
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';
import type { Owned, Save2 } from './save2.ts';

/** Ringgit a game day for a rented-out vehicle of this kind. */
export const rentPerDay = (kind: DriveKind): number => tuning('rental')[kind];

/** The owned vehicles rented out now. */
export const rentedOut = (s: Pick<Save2, 'owned'>): Owned[] => s.owned.filter((o) => o.rented !== undefined);

export type RentOutWhy = 'none' | 'using' | 'rented' | 'full' | 'office';
export type RentOutResult = { ok: true; perDay: number } | { ok: false; reason: RentOutWhy };

/** Whether this vehicle may be rented out now (nothing changes). `atOffice`: the player stands at a car rental office. */
export function canRentOut(s: Pick<Save2, 'owned' | 'using'>, id: string, atOffice: boolean): RentOutResult {
  const o = s.owned.find((v) => v.id === id);
  if (!o) return { ok: false, reason: 'none' };
  if (o.rented !== undefined) return { ok: false, reason: 'rented' };
  if (o.id === s.using) return { ok: false, reason: 'using' };
  if (rentedOut(s).length >= tuning('rental').maxListed) return { ok: false, reason: 'full' };
  if (!atOffice) return { ok: false, reason: 'office' };
  return { ok: true, perDay: rentPerDay(o.kind) };
}

/** Rent the vehicle out from today: it is the office's until it is taken back. On failure nothing changes. */
export function rentOut(s: Pick<Save2, 'owned' | 'using' | 'day'>, id: string, atOffice: boolean): RentOutResult {
  const r = canRentOut(s, id, atOffice);
  if (!r.ok) return r;
  const o = s.owned.find((v) => v.id === id)!;
  o.rented = s.day;
  o.at = null;
  return r;
}

/** Take a rented-out vehicle back (it has no place until the caller parks it). False when it was not rented out. */
export function takeBack(s: Pick<Save2, 'owned'>, id: string): boolean {
  const o = s.owned.find((v) => v.id === id);
  if (!o || o.rented === undefined) return false;
  delete o.rented;
  return true;
}

/**
 * A game day has started: what the rented-out vehicles earned (the caller credits it) and their wear. Each gains `wear`
 * damage, never past `maxWear` (damage that is already higher stays as it is).
 */
export function payRentals(s: Pick<Save2, 'owned'>): { total: number; count: number } {
  const { wear, maxWear } = tuning('rental');
  let total = 0, count = 0;
  for (const o of rentedOut(s)) {
    total += rentPerDay(o.kind);
    count++;
    if (o.damage < maxWear) o.damage = Math.min(maxWear, Math.round((o.damage + wear) * 1000) / 1000);
  }
  return { total: Math.round(total * 100) / 100, count };
}

/** What the phone says when a vehicle cannot be rented out. */
export const RENT_OUT_WHY: Record<RentOutWhy, string> = {
  none: 'That vehicle is not yours.',
  rented: 'It is rented out already.',
  using: 'Not the vehicle you are using: switch to another first.',
  full: `At most ${tuning('rental').maxListed} vehicles can be rented out at once.`,
  office: 'Rent it out at a car rental office: the phone\'s Find app knows where.',
};
