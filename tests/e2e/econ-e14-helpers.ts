// PLAN_ECONOMY.md E14: helpers shared by the lorry freight specs (desktop and touch).
import { START_PAINT } from '../../src/vehicle/VehiclePhysics.ts';
import { ECON, tenSen } from './econ-e3a-helpers.ts';

export { ECON, tenSen };

/**
 * A version 2 save of a player with `jobs` deliveries done who owns a lorry and a hatchback; `using` is the one at the
 * wheel (the lorry by default).
 */
export const save2Hauler = (using: 'lorry' | 'hatch' = 'lorry', jobs = 6, money = 20): string => JSON.stringify({
  v: 2, money, earned: money, spent: 0, ledger: { in: { delivery: money }, out: {} }, jobs: { delivery: jobs }, clean: { delivery: jobs }, rating: 4.5,
  owned: (['lorry', 'hatch'] as const).map((kind) => ({ id: kind, kind, paint: START_PAINT, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: null })),
  using, hire: null, home: null, day: 0, photos: [], trials: {}, fines: [], outfit: {}, walker: null,
});

/** The freight fare for a haul and its pallets (the taper above 5 km): the test's own copy of the rule. */
export function freightFare(trip: number, pallets: number): number {
  const km = trip / 1000, { fromKm, rate } = ECON.fares.taper, paid = km <= fromKm ? km : fromKm + (km - fromKm) * rate, f = ECON.fares.freight;
  return tenSen(f.base + f.perKm * paid + f.perPallet * pallets);
}

export const FREIGHT_FROM = ['port', 'estate', 'yard', 'factory'];
export const FREIGHT_TO = ['warehouse', 'site', 'merchant', 'market'];
