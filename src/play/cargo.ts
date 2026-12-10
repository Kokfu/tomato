// E4b (PLAN_ECONOMY.md): pickup cargo. Loads from the mapped hardware shops, markets and freight yards (services.json
// group `cargo`) to homes (blocks of flats, terrace streets), shops and restaurants, carried in a pickup's bed. A heavy,
// careful drive: the load takes some of the engine's pull and of the brakes, and every knock on the way costs it a share
// of its condition, which is what it pays. A dawn market run (05:00 to 08:00 game time) from the mapped markets (group
// `market`) to restaurants pays more.
// Pure (no three.js, no DOM): the offers, the pay, the load's handling and condition, unit-tested under Node.
import { ROAD_STRETCH, paidKm, sen } from './missions.ts';
import type { Offer } from './missions.ts';
import { tuning } from './economy.ts';
import type { Site } from './sites.ts';
import type { VehicleSpec } from '../vehicle/VehiclePhysics.ts';

/** Where loads come from, and where they go: homes, shops and restaurants. */
export const CARGO_FROM: readonly Site['group'][] = ['cargo'];
export const CARGO_TO: readonly Site['group'][] = ['flats', 'terrace', 'shop', 'food'];

/**
 * Straight-line bands of the three cargo offers: how far the source is, how long the run, and the load's units. The
 * sources are few (82 in the city), so the reach is wider than a delivery's; the longer the run, the bigger the load.
 */
export const CARGO_BANDS: readonly { near: [number, number]; trip: [number, number]; units: [number, number] }[] = [
  { near: [0, 1200], trip: [400, 1500], units: [1, 2] },
  { near: [0, 2200], trip: [1200, 3000], units: [2, 3] },
  { near: [300, 3500], trip: [2500, 5000], units: [3, 4] },
];

/** Is the game hour inside the dawn market run's window (`fares.cargo.dawnFromHour` to `dawnToHour`)? */
export function isDawn(hour: number): boolean {
  const { dawnFromHour, dawnToHour } = tuning('fares').cargo;
  return hour >= dawnFromHour && hour < dawnToHour;
}

/**
 * The pay of a cargo run before the load's condition: RM 6 + 3.50 a km (tapered above 5 km, as every kind) + RM 2 a load
 * unit, times 1.3 for a dawn market run, to ten sen (`taper` false: no taper, as `?econ=0` would have it).
 */
export function cargoFare(tripMetres: number, units: number, dawn = false, taper = true): number {
  const c = tuning('fares').cargo, km = taper ? paidKm(tripMetres) : Math.max(0, tripMetres) / 1000;
  return sen((c.base + c.perKm * km + c.perLoadUnit * units) * (dawn ? c.dawnFactor : 1));
}

// (what a run pays at the drop-off, its fare times the load's condition, is missions.ts `payout`'s)

/**
 * The load's condition after a knock that does `damage` (0..0.5, crash.ts `damageFrom`) to the pickup: `cargo.knock`
 * plus `cargo.perDamage` times the damage is lost, never below nothing.
 */
export function conditionAfter(condition: number, damage: number): number {
  const { knock, perDamage } = tuning('cargo');
  return Math.max(0, Math.round((condition - knock - perDamage * Math.max(0, damage)) * 1000) / 1000);
}

/** "82 %": the load's condition as the HUD and the toasts show it. */
export const conditionText = (condition: number): string => `${Math.round(Math.min(1, Math.max(0, condition)) * 100)} %`;

const loaded = new WeakMap<VehicleSpec, Map<number, VehicleSpec>>();

/**
 * The handling of a pickup carrying `units` of load: the engine's pull and the brakes scaled down by `cargo.engineLoss`
 * and `brakeLoss` a unit, on top of whatever upgrades made `spec` (workshop.ts `upgradedSpec`). `spec` itself with no
 * load, so an empty pickup's handling never changes; otherwise a frozen copy, made once per spec and load.
 */
export function loadedSpec(spec: VehicleSpec, units: number): VehicleSpec {
  const n = Math.max(0, Math.min(tuning('cargo').maxUnits, Math.round(units)));
  if (!n) return spec;
  let bySpec = loaded.get(spec);
  if (!bySpec) { bySpec = new Map(); loaded.set(spec, bySpec); }
  let s = bySpec.get(n);
  if (!s) {
    const { engineLoss, brakeLoss } = tuning('cargo');
    s = Object.freeze({ ...spec, engine: spec.engine * (1 - engineLoss * n), brake: spec.brake * (1 - brakeLoss * n) });
    bySpec.set(n, s);
  }
  return s;
}

export interface CargoOptions {
  /** Road distance between two points in metres, or null when no mapped road connects them. */
  road: (ax: number, az: number, bx: number, bz: number) => number | null;
  rand: () => number;
  nextId?: number;
  /** The game hour now: from `dawnFromHour` to `dawnToHour`, a dawn market run comes first when a market is near. */
  hour: number;
  /** E3a's long-trip taper (default on). */
  taper?: boolean;
}

/** Where a cargo run can start and end: sources (`cargo`), the markets of the dawn run, and the drop-offs. */
export interface CargoPlaces { sources: readonly Site[]; markets: readonly Site[]; drops: readonly Site[] }

/**
 * Up to three cargo offers from where the player is (a short light load, a middling one and a long heavy one), and in
 * the dawn window one dawn market run before them: a market to a restaurant, at x1.3. Each is checked on the road
 * network (up to `cargo.tries` pairs an offer).
 */
export function makeCargoOffers(places: CargoPlaces, x: number, z: number, o: CargoOptions): Offer[] {
  const out: Offer[] = [], used = new Set<Site>(), c = tuning('cargo');
  let id = o.nextId ?? 1;
  const pick = <T>(list: readonly T[]): T | null => (list.length ? list[Math.floor(o.rand() * list.length) % list.length] : null);
  const units = ([lo, hi]: [number, number]) => Math.min(c.maxUnits, lo + Math.floor(o.rand() * (hi - lo + 1)) % (hi - lo + 1));
  const offer = (from: readonly Site[], to: readonly Site[], near: [number, number], trip: [number, number], load: [number, number], dawn: boolean): void => {
    const starts = from.filter((s) => { const d = Math.hypot(s.x - x, s.z - z); return d >= near[0] && d <= near[1] && !used.has(s); });
    for (let t = 0; t < c.tries; t++) {
      const a = pick(starts);
      if (!a) return;
      const b = pick(to.filter((s) => { const d = Math.hypot(s.x - a.x, s.z - a.z); return s !== a && d >= trip[0] && d <= trip[1] && !used.has(s); }));
      if (!b) continue;
      const length = o.road(a.x, a.z, b.x, b.z);
      if (length === null || length < 80 || length > trip[1] * ROAD_STRETCH) continue;
      const approach = o.road(x, z, a.x, a.z);
      if (approach === null || approach > near[1] * 3 + 400) continue;
      used.add(a); used.add(b);
      const n = units(load);
      out.push({ id: id++, kind: 'cargo', from: a, to: b, approach, trip: length, units: n, ...(dawn ? { dawn: true } : {}), fare: cargoFare(length, n, dawn, o.taper ?? true) });
      return;
    }
  };
  if (isDawn(o.hour)) offer(places.markets, places.drops.filter((s) => s.group === 'food'), [0, c.dawnNearM], [c.dawnTripMin, c.dawnTripMax], [2, c.maxUnits], true);
  for (const band of CARGO_BANDS) offer(places.sources, places.drops, band.near, band.trip, band.units, false);
  return out;
}

/**
 * Why cargo runs cannot be taken now ('' when they can): the unlock (`unlocks.cargoJobs` jobs done) and a pickup (hired,
 * owned or borrowed) at the wheel.
 */
export function cargoBlock(jobsDone: number, inPickup: boolean): string {
  const need = tuning('unlocks').cargoJobs;
  if (jobsDone < need) return `Opens after ${need} jobs done: ${need - jobsDone} to go.`;
  if (!inPickup) return 'Cargo is carried in a pickup: hire one (walk up to a parked pickup) or drive your own.';
  return '';
}
