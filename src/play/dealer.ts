// E5a (PLAN_ECONOMY.md), flag `dealer`: buying a vehicle at a mapped car or motorcycle dealer, without hiring it first.
// Pure (no three.js, no DOM): which dealer's forecourt the player stands on (the rule of E2b's workshop bays, its
// distance in economy.json `dealer.forecourtM`), what each dealer stocks (economy.json `dealer.car` / `dealer.moto`: a
// share of the dealers of the group stocks each kind, chosen by the place's index, so a dealer always shows the same
// stock), and the purchase itself, which checks everything before `pay()` is called and changes the saved progress only
// once the money has been taken (as ownership.ts `buyHired`). The prices are economy.json `vehicles` (`buyPrice`).
//
// The bought vehicle is handed over on the forecourt: the game finds the nearest safe kerb (callCar.ts, the same tests
// as "call your car") before the money is taken, and the vehicle joins the owned list standing there. The vehicle in use
// stays the one in use. A dealer shows no business name: "a car dealer, Jalan ..." (open question 3).
import { tuning } from './economy.ts';
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';
import { buyPrice, fleetFull, newOwnedId } from './ownership.ts';
import type { Owned, Pose, Save2 } from './save2.ts';

export type DealerGroup = 'car_dealer' | 'moto_dealer';
export const DEALER_GROUPS: readonly DealerGroup[] = ['car_dealer', 'moto_dealer'];

/** The order a dealer's stock is shown in: the cheapest first. */
const CAR_ORDER: readonly DriveKind[] = ['hatch', 'saloon', 'taxi', 'pickup', 'suv'];

/** A number in [0, 1) fixed by the place and the kind (a small integer hash: the same stock every time, every build). */
function pick(place: number, kind: number): number {
  let h = Math.imul(place + 1, 0x9e3779b1) ^ Math.imul(kind + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** What a dealer sells, cheapest first: a motorcycle dealer the used kapcai, a car dealer a share of the five car kinds. */
export function stockAt(place: { i: number; group: string }): DriveKind[] {
  const d = tuning('dealer');
  if (place.group === 'moto_dealer') return d.moto.kapcai > 0 ? ['kapcai'] : [];
  if (place.group !== 'car_dealer') return [];
  const shares: Record<string, number> = d.car;
  return CAR_ORDER.filter((kind, k) => pick(place.i, k) < shares[kind]);
}

/** The kinds of its group a dealer does not stock (the phone says other dealers have them). */
export function notStockedAt(place: { i: number; group: string }): DriveKind[] {
  const have = stockAt(place);
  return (place.group === 'moto_dealer' ? (['kapcai'] as DriveKind[]) : CAR_ORDER).filter((k) => !have.includes(k));
}

/** The dealer group that sells a kind. */
export const dealerFor = (kind: DriveKind): DealerGroup => (kind === 'kapcai' ? 'moto_dealer' : 'car_dealer');

/** The forecourt the point stands on: the nearest dealer within `dealer.forecourtM` of its mapped point, or null. */
export function forecourtOf<P extends { x: number; z: number; group: string }>(places: readonly P[], x: number, z: number): P | null {
  const r = tuning('dealer').forecourtM;
  let best: P | null = null, bd = r * r;
  for (const p of places) {
    if (p.group !== 'car_dealer' && p.group !== 'moto_dealer') continue;
    const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
    if (d <= bd) { bd = d; best = p; }
  }
  return best;
}

export type DealResult = { ok: true; id: string; price: number } | { ok: false; reason: 'stock' | 'changed' | 'full' | 'room' | 'money' };

/**
 * Buy a vehicle of `shown.kind` at the dealer `place`, at the price the phone showed (`shown.price`; refused when it has
 * changed since). `spot`: where the game would hand it over (null: no safe place on the forecourt now); `paint`: its
 * colour. Every check comes before `pay(price)`, which takes the money (false when it cannot). On success the vehicle
 * joins the owned list standing at `spot`, new (no damage, a full tank, no upgrades); the vehicle in use does not change.
 * On failure nothing changes.
 */
export function buyAtDealer(
  s: Save2, place: { i: number; group: string }, shown: { kind: string; price: number }, spot: Pose | null, paint: number, pay: (price: number) => boolean,
): DealResult {
  const kind = stockAt(place).find((k) => k === shown.kind);
  if (!kind) return { ok: false, reason: 'stock' };
  if (fleetFull(s)) return { ok: false, reason: 'full' };
  const price = buyPrice(kind);
  if (shown.price !== price) return { ok: false, reason: 'changed' };
  if (!spot) return { ok: false, reason: 'room' };
  if (!pay(price)) return { ok: false, reason: 'money' };
  const id = newOwnedId(s, kind);
  const own: Owned = { id, kind, paint, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: { x: spot.x, z: spot.z, heading: spot.heading } };
  s.owned.push(own);
  return { ok: true, id, price };
}

/**
 * E5b HOOK, "bring it home": an owned vehicle fetched to the player's home for a fee (PLAN_ECONOMY.md section 2, Spend).
 * E5a builds no home, so there is never one to bring it to: the answer is always `noHome` (or `notOwned`). E5b replaces
 * the body (the fee in economy.json `home`, the home's parking places, the vehicle's `at` set to the home's) and adds the
 * phone's row (`Play.bringHome` is the game's side, not shown on the phone yet).
 */
export function bringHome(s: Pick<Save2, 'home' | 'owned'>, id: string): { ok: false; reason: 'noHome' | 'notOwned' } {
  if (!s.owned.some((o) => o.id === id)) return { ok: false, reason: 'notOwned' };
  return { ok: false, reason: 'noHome' };
}

/** "Jalan Padungan · 340 m" (or "· here" within 15 m), the line the owned list shows under a vehicle. */
export function whereLine(place: string, metres: number): string {
  const d = metres < 15 ? 'here' : metres < 1000 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toFixed(1)} km`;
  return place ? `${place} · ${d}` : d;
}
