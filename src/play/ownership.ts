// Street cars, step 2: buying the vehicle the player has on hire (or has borrowed). Pure (no three.js, no DOM): the
// prices come from economy.json (`vehicles`), the money is taken through the `pay` the game hands in (Play.debit, which
// takes nothing when the wallet is short), and the saved progress is changed only once the money has been taken.
//
// The rules: a vehicle is bought once (the hire it came from ends with the purchase, so a second press finds nothing to
// buy); the price is the one the player was shown (a stale confirmation is refused, never charged at a new price); the
// fleet has a ceiling (`vehicles.fleetMax`); several vehicles of one kind may be owned, each with its own id and paint.
import { tuning } from './economy.ts';
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';
import type { Owned, Save2 } from './save2.ts';

/** Ringgit to buy a vehicle of this kind (the kapcai is a used one). */
export function buyPrice(kind: DriveKind): number {
  const v = tuning('vehicles');
  return kind === 'kapcai' ? v.usedKapcai : v[kind];
}

/** True when the player owns as many vehicles as they may. */
export const fleetFull = (s: Pick<Save2, 'owned'>): boolean => s.owned.length >= tuning('vehicles').fleetMax;

/** What buying the vehicle on hire costs now, or null: nothing on hire, or no room in the fleet. */
export function hirePurchasePrice(s: Pick<Save2, 'owned' | 'hire'>): number | null {
  return s.hire && !fleetFull(s) ? buyPrice(s.hire.kind) : null;
}

/** A new id for an owned vehicle of this kind: `kapcai-owned`, then `kapcai-owned-2`, `-3`... (never one in use). */
export function newOwnedId(s: Pick<Save2, 'owned'>, kind: DriveKind): string {
  const taken = new Set(s.owned.map((o) => o.id));
  let id = `${kind}-owned`;
  for (let n = 2; taken.has(id); n++) id = `${kind}-owned-${n}`;
  return id;
}

export type BuyResult = { ok: true; id: string; price: number } | { ok: false; reason: 'nothing' | 'changed' | 'full' | 'money' };

/**
 * Buy the vehicle on hire. `shown`: the price and kind the confirmation showed (refused when either has changed since);
 * `now`: the vehicle as it is (its paint and damage go with it); `pay(price)`: takes the money, false when it cannot.
 * On success the vehicle joins the owned list as the one in use and the hire ends; on failure nothing changes.
 */
export function buyHired(s: Save2, shown: { price: number; kind: string }, now: { kind: DriveKind; paint: number; damage: number }, pay: (price: number) => boolean): BuyResult {
  const hire = s.hire;
  if (!hire) return { ok: false, reason: 'nothing' };
  if (fleetFull(s)) return { ok: false, reason: 'full' };
  const price = buyPrice(hire.kind);
  if (hire.kind !== now.kind || shown.kind !== hire.kind || shown.price !== price) return { ok: false, reason: 'changed' };
  if (!pay(price)) return { ok: false, reason: 'money' };
  const id = newOwnedId(s, hire.kind);
  const own: Owned = { id, kind: hire.kind, paint: now.paint, damage: now.damage, fuel: hire.fuel, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: { ...hire.at } };
  s.owned.push(own);
  s.using = id;
  s.hire = null;
  return { ok: true, id, price };
}
