// E2a (PLAN_ECONOMY.md), flag `fuel` (off with `?econ=0`): every vehicle has a tank of its own. Driving empties it by
// the distance driven; an empty tank limps at a crawl (the vehicle is never stranded); a petrol station's forecourt
// fills it for its price; the phone can have a can brought, dearer, after a short wait. Pure (no three.js, no DOM): the
// numbers come from economy.json `fuel`, and Play.ts takes the money through the ledger.
//
// A tank is a number from 0 (empty) to 1 (full) and goes with its vehicle everywhere: the vehicle in use, the owned ones
// left standing (save v2 `owned[].fuel`), the one on hire (`hire.fuel`), a borrowed one, and the parked vehicles for hire,
// whose levels the hire company leaves part full (`hireMin` to `hireMax`, fixed per parking place).
import { tuning } from './economy.ts';
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';

/** A tank's range and what a kilometre of it costs at the pump. */
export interface Tank { rangeKm: number; perKm: number }

export const tankOf = (kind: DriveKind): Tank => tuning('fuel')[kind];

const clamp01 = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
/** Ringgit to 10 sen (the wallet's step), with a hair added so 0.05 rounds up the same in binary as in decimal. */
const tenSen = (v: number) => Math.round(v * 10 + 1e-6) / 10;

/** Ringgit of fuel in a whole tank of this kind. */
export const fullTankPrice = (kind: DriveKind): number => tankOf(kind).rangeKm * tankOf(kind).perKm;

/** The tank after driving `metres`. */
export function burn(kind: DriveKind, fuel: number, metres: number): number {
  if (!(metres > 0)) return clamp01(fuel);
  return clamp01(fuel - metres / (tankOf(kind).rangeKm * 1000));
}

/** Kilometres a tank at this level still goes. */
export const kmLeft = (kind: DriveKind, fuel: number): number => clamp01(fuel) * tankOf(kind).rangeKm;

export type FuelLevel = 'empty' | 'low' | 'ok';

/** Empty (it limps), low (it warns), or fine. */
export function fuelLevel(fuel: number): FuelLevel {
  return fuel <= 0 ? 'empty' : fuel <= tuning('fuel').lowShare ? 'low' : 'ok';
}

/** What the gauge says: "Fuel 62%" (never 0 % while there is some left, never 100 % while it is not full). */
export function fuelText(fuel: number): string {
  const f = clamp01(fuel), pc = f <= 0 ? 0 : f >= 1 ? 100 : Math.min(99, Math.max(1, Math.round(f * 100)));
  return `Fuel ${pc}%`;
}

/**
 * How the engine pulls: as damage leaves it (`damagePower`, crash.ts `powerAt`); with an empty tank never faster than
 * `limpKmh`, forward or back (`cap`, in m/s). The pull itself is not cut: below the crawl it still beats rolling, grass and
 * the steepest ramp, so an empty vehicle is never stranded.
 */
export function enginePull(fuel: number, damagePower: number): { power: number; cap: number } {
  return { power: damagePower, cap: fuel > 0 ? Infinity : tuning('fuel').limpKmh / 3.6 };
}

/** What filling the tank right up costs now (0: it is full, to the last 10 sen). */
export const fillCost = (kind: DriveKind, fuel: number): number => tenSen((1 - clamp01(fuel)) * fullTankPrice(kind));

/**
 * Filling up at a forecourt with `money` in the wallet: the whole tank when the wallet has its price, otherwise as much as
 * the wallet buys, in 10-sen steps (the plan allows no debt). `cost` 0: nothing bought (a full tank, or an empty wallet).
 */
export function fillUp(kind: DriveKind, fuel: number, money: number): { cost: number; fuel: number } {
  const full = fillCost(kind, fuel);
  if (full <= 0) return { cost: 0, fuel: clamp01(fuel) };
  if (money + 1e-9 >= full) return { cost: full, fuel: 1 };
  const cost = Math.floor(Math.max(0, money) * 10 + 1e-6) / 10;
  if (cost <= 0) return { cost: 0, fuel: clamp01(fuel) };
  return { cost, fuel: clamp01(fuel + cost / fullTankPrice(kind)) };
}

/** Is a vehicle stopped enough to fill (m/s)? */
export const STOPPED_TO_FILL = 0.5;

/** The petrol station whose forecourt the point stands on (the nearest within `forecourtM` of its mapped point), or null. */
export function forecourtAt<P extends { x: number; z: number }>(stations: readonly P[], x: number, z: number): P | null {
  const r = tuning('fuel').forecourtM;
  let best: P | null = null, bd = r * r;
  for (const p of stations) {
    const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
    if (d <= bd) { bd = d; best = p; }
  }
  return best;
}

// ---- the can, by phone -------------------------------------------------------------------------------------------

/** Ringgit for a can for a vehicle of this kind: its share of a tank at the pump price, times the premium, plus the call-out. */
export function canPrice(kind: DriveKind): number {
  const c = tuning('fuel').can;
  return tenSen(c.share * fullTankPrice(kind) * c.factor + c.fee);
}

export type CanCheck = 'ok' | 'pending' | 'full' | 'money';

/**
 * May a can be ordered for this vehicle now? Only for a low or empty tank (a can is for reaching a petrol station).
 * `pending`: one is already on its way; `full`: the tank is not low.
 */
export function canOrder(kind: DriveKind, fuel: number, money: number, pending: boolean): CanCheck {
  if (pending) return 'pending';
  if (fuel > tuning('fuel').lowShare + 1e-9) return 'full';
  if (money + 1e-9 < canPrice(kind)) return 'money';
  return 'ok';
}

/** The tank once a can has been poured in. */
export const pourCan = (fuel: number): number => clamp01(fuel + tuning('fuel').can.share);

/** Real seconds from ordering a can to its being poured in (counted while the game is played, never game time). */
export const canSeconds = (): number => tuning('fuel').can.seconds;

// ---- tanks of vehicles that are not the player's ---------------------------------------------------------------------

/**
 * The tank of a vehicle the player finds (a parked one for hire, a traffic one they borrow): part full, the same every
 * time for the same place or vehicle (`key`), from `hireMin` to `hireMax`.
 */
export function foundTank(key: string): number {
  const { hireMin, hireMax } = tuning('fuel');
  // FNV-1a over the key: a fixed level per key, spread evenly
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return Math.round((hireMin + ((h % 1000) / 999) * (hireMax - hireMin)) * 1000) / 1000;
}

// ---- what fuel costs a working player ----------------------------------------------------------------------------

/** Ringgit of fuel a real minute for a player who drives `kmPerMinute` (tools/dev/earn-rate.ts) in this kind. */
export const fuelPerMinute = (kind: DriveKind, kmPerMinute: number): number => Math.round(kmPerMinute * tankOf(kind).perKm * 1000) / 1000;
