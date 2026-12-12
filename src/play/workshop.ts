// E2b (PLAN_ECONOMY.md), flags `workshops` and `paint` (off with `?econ=0`): what a workshop does for a vehicle. Repairs
// at a mapped workshop's bay cost the plan's formula (by kind); the phone's mobile mechanic comes to the vehicle at a
// premium after a wait in real seconds. Upgrades (engine, brakes, tyres; three tiers each, one after another) are
// multipliers on VEHICLE_SPECS, never on the engine's `power`, so the empty-tank crawl (fuel.ts) stays a cap and damage
// (crash.ts `powerAt`) still takes its share. Paint is a solid colour. Upgrades and paint belong to the player's own
// vehicles only (save v2 `owned[]`); a hired or borrowed one is never changed. Pure (no three.js, no DOM): the numbers
// come from economy.json `repair`, `upgrades` and `paint`, the money is taken through the `pay` the game hands in, and the
// saved progress is changed only once the money has been taken.
import { tuning } from './economy.ts';
import { VEHICLE_SPECS } from '../vehicle/VehiclePhysics.ts';
import type { DriveKind, VehicleSpec } from '../vehicle/VehiclePhysics.ts';
import type { Owned, Save2 } from './save2.ts';

export type Part = 'engine' | 'brakes' | 'tyres';
export const PARTS: readonly Part[] = ['engine', 'brakes', 'tyres'];
export interface Upgrades { engine: number; brakes: number; tyres: number }
/** A vehicle as it left the factory (every hired and borrowed vehicle). */
export const STOCK: Readonly<Upgrades> = Object.freeze({ engine: 0, brakes: 0, tyres: 0 });
export const TOP_TIER = 3;
export const PART_NAME: Record<Part, string> = { engine: 'Engine', brakes: 'Brakes', tyres: 'Tyres' };

/** Ringgit to 10 sen (the wallet's step), with a hair added so 0.05 rounds up the same in binary as in decimal. */
const tenSen = (v: number) => Math.round(v * 10 + 1e-6) / 10;

// ---- where ----------------------------------------------------------------------------------------------------------

export type WorkshopGroup = 'car_workshop' | 'moto_workshop' | 'paint';
export const WORKSHOP_GROUPS: readonly WorkshopGroup[] = ['car_workshop', 'moto_workshop', 'paint'];

/** The workshop that sees to a vehicle of this kind: a motorcycle workshop for the kapcai, a car workshop for the rest. */
export const workshopFor = (kind: DriveKind): WorkshopGroup => (kind === 'kapcai' ? 'moto_workshop' : 'car_workshop');

export interface Services { repair: boolean; upgrade: boolean; paint: boolean }

/** What a place of this group does for a vehicle of this kind: the right workshop does everything; a spray shop paints any kind. */
export function servicesAt(group: string, kind: DriveKind): Services {
  const own = group === workshopFor(kind);
  return { repair: own, upgrade: own, paint: own || group === 'paint' };
}

/**
 * The bay the point stands in: the nearest place within `repair.bayM` of its mapped point that does something for a
 * vehicle of this kind (a car at a motorcycle workshop is not in a bay), or null.
 */
export function bayAt<P extends { x: number; z: number; group: string }>(places: readonly P[], kind: DriveKind, x: number, z: number): P | null {
  const r = tuning('repair').bayM;
  let best: P | null = null, bd = r * r;
  for (const p of places) {
    const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
    if (d > bd) continue;
    const s = servicesAt(p.group, kind);
    if (s.repair || s.paint) { bd = d; best = p; }
  }
  return best;
}

// ---- repairs --------------------------------------------------------------------------------------------------------

/** The plan's repair factor by kind: a kapcai half, a pickup (and the SUV) dearer, the lorry (E14) dearer still, the rest as the hatch. */
export function repairFactor(kind: DriveKind): number {
  const r = tuning('repair');
  return kind === 'kapcai' ? r.kapcaiFactor : kind === 'pickup' ? r.pickupFactor : kind === 'suv' ? r.suvFactor : kind === 'lorry' ? r.lorryFactor : 1;
}

/** A repair at a workshop: (RM 8 + 52 x damage) x the kind's factor, to 10 sen; 0 below the least damage worth repairing. */
export function workshopRepair(kind: DriveKind, damage: number): number {
  const { base, perDamage, minDamage } = tuning('repair');
  if (!(damage >= minDamage)) return 0;
  return tenSen((base + perDamage * Math.min(1, damage)) * repairFactor(kind));
}

/** The same repair by the mobile mechanic, who comes to the vehicle: the workshop's price times the premium, plus the call-out. */
export function mobileRepair(kind: DriveKind, damage: number): number {
  const w = workshopRepair(kind, damage), r = tuning('repair');
  return w <= 0 ? 0 : tenSen(w * r.mobileFactor + r.mobileFee);
}

/** Real seconds from calling the mobile mechanic to the repair being done (counted while the game is played). */
export const mechanicSeconds = (): number => tuning('repair').mobileSeconds;

export type MechanicCheck = 'ok' | 'pending' | 'none' | 'money';

/** May the mobile mechanic be called for this vehicle now? `none`: nothing to repair; `pending`: one is on the way. */
export function mechanicOrder(kind: DriveKind, damage: number, money: number, pending: boolean): MechanicCheck {
  if (pending) return 'pending';
  const price = mobileRepair(kind, damage);
  if (price <= 0) return 'none';
  return money + 1e-9 < price ? 'money' : 'ok';
}

// ---- upgrades -------------------------------------------------------------------------------------------------------

/** Ringgit for this tier (1-3) of a part on a vehicle of this kind (a kapcai's at the kapcai factor, a lorry's at its own). */
export function upgradePrice(kind: DriveKind, part: Part, tier: number): number {
  const u = tuning('upgrades'), t = Math.min(TOP_TIER, Math.max(1, Math.round(tier)));
  return tenSen(u[part][t - 1] * (kind === 'kapcai' ? u.kapcaiFactor : kind === 'lorry' ? u.lorryFactor : 1));
}

const tierOf = (u: Readonly<Upgrades>, part: Part) => Math.min(TOP_TIER, Math.max(0, Math.floor(u[part] || 0)));

/** The next tier of a part and its price, or null at the top (a tier needs the one before it on that vehicle). */
export function nextUpgrade(kind: DriveKind, u: Readonly<Upgrades>, part: Part): { tier: number; price: number } | null {
  const tier = tierOf(u, part) + 1;
  return tier > TOP_TIER ? null : { tier, price: upgradePrice(kind, part, tier) };
}

/** "Engine 2 · Brakes 0 · Tyres 1" (tiers fitted), or '' for a vehicle as it left the factory. */
export function upgradeLine(u: Readonly<Upgrades>): string {
  return PARTS.every((p) => tierOf(u, p) === 0) ? '' : PARTS.map((p) => `${PART_NAME[p]} ${tierOf(u, p)}`).join(' · ');
}

const specs = new Map<string, VehicleSpec>();

/**
 * The handling of a vehicle of this kind with these upgrades: VEHICLE_SPECS[kind] itself when nothing is fitted (so a
 * stock vehicle's spec object never changes), otherwise a copy with the engine's pull and top speed, the brakes and the
 * tyres' grip multiplied by the tier's factor in economy.json. Made once per kind and set of tiers.
 */
export function upgradedSpec(kind: DriveKind, u: Readonly<Upgrades>): VehicleSpec {
  const e = tierOf(u, 'engine'), b = tierOf(u, 'brakes'), t = tierOf(u, 'tyres'), base = VEHICLE_SPECS[kind];
  if (!e && !b && !t) return base;
  const key = `${kind}:${e}${b}${t}`;
  let s = specs.get(key);
  if (!s) {
    const f = tuning('upgrades').effect, at = (list: readonly number[], n: number) => (n ? list[n - 1] : 1);
    s = Object.freeze({
      ...base,
      engine: base.engine * at(f.engine, e), maxSpeed: base.maxSpeed * at(f.topSpeed, e),
      brake: base.brake * at(f.brakes, b), lateralGrip: base.lateralGrip * at(f.tyres, t),
    });
    specs.set(key, s);
  }
  return s;
}

export type ShopResult = { ok: true; price: number } | { ok: false; reason: 'notOwned' | 'top' | 'changed' | 'same' | 'unknown' | 'money' };

const ownedInUse = (s: Save2, id: string | null): Owned | null => (id !== null && s.using === id ? s.owned.find((o) => o.id === id) ?? null : null);

/**
 * Fit the next tier of a part to the owned vehicle in use (`id`, the save's `using`; null for a hired or borrowed one).
 * `shown`: the price the player was shown (refused when it has changed); `pay(price)` takes the money, false when it cannot.
 * On success the tier is in the save; on failure nothing changes.
 */
export function buyUpgrade(s: Save2, id: string | null, part: Part, shown: number, pay: (price: number) => boolean): ShopResult {
  const o = ownedInUse(s, id);
  if (!o) return { ok: false, reason: 'notOwned' };
  const next = nextUpgrade(o.kind, o.upgrades, part);
  if (!next) return { ok: false, reason: 'top' };
  if (next.price !== shown) return { ok: false, reason: 'changed' };
  if (!pay(next.price)) return { ok: false, reason: 'money' };
  o.upgrades = { ...o.upgrades, [part]: next.tier };
  return { ok: true, price: next.price };
}

// ---- paint ----------------------------------------------------------------------------------------------------------

/** The solid colours a spray shop or workshop has (sRGB hex). Hornbill yellow is the colour the first car came in. */
export const PAINT_COLOURS: readonly { name: string; hex: number }[] = [
  { name: 'Hornbill yellow', hex: 0xf2b632 },
  { name: 'Pearl white', hex: 0xf0efe8 },
  { name: 'Silver', hex: 0xaeb3b8 },
  { name: 'Night black', hex: 0x1a1c20 },
  { name: 'Kek lapis red', hex: 0xa82a2a },
  { name: 'River blue', hex: 0x1f4f8a },
  { name: 'Rainforest green', hex: 0x2f6b3a },
  { name: 'Sunset orange', hex: 0xdf7426 },
];

export const paintPrice = (): number => tuning('paint').vehicle;

/** The colour's name, or '' for one not on the card (a career finish, a hired vehicle's own). */
export const colourName = (hex: number): string => PAINT_COLOURS.find((c) => c.hex === hex)?.name ?? '';

/** Paint the owned vehicle in use (`id`; null for a hired or borrowed one) a colour from the card. As `buyUpgrade`. */
export function buyPaint(s: Save2, id: string | null, hex: number, pay: (price: number) => boolean): ShopResult {
  const o = ownedInUse(s, id);
  if (!o) return { ok: false, reason: 'notOwned' };
  if (!PAINT_COLOURS.some((c) => c.hex === hex)) return { ok: false, reason: 'unknown' };
  if (o.paint === hex) return { ok: false, reason: 'same' };
  const price = paintPrice();
  if (!pay(price)) return { ok: false, reason: 'money' };
  o.paint = hex;
  return { ok: true, price };
}
