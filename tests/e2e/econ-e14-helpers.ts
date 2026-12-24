// PLAN_ECONOMY.md E14: helpers shared by the lorry freight specs (desktop and touch).
import type { Page } from '@playwright/test';
import { k3d } from './econ-helpers.ts';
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

/**
 * Seconds from rest to 30 km/h at full throttle, on the vehicle's own body in the world from the pose `at`, then put back there;
 * `impact`: the hardest wall contact on the way. (Not E2b's 0-50 km/h: that needs 30 m clear, and a lorry takes 42-61 m
 * to reach 50 km/h; 30 km/h takes it 13-18 m.)
 * The body is placed in the same step as it is measured: this save's second vehicle comes back at the same start point, and
 * in any frame between the two the game pushes the lorry 1.9 m aside from it, in line with a parked car of Jalan China.
 */
export const zeroToThirty = (page: Page, at: { x: number; z: number; heading: number }): Promise<{ t: number; impact: number }> => page.evaluate(({ x, z, heading: h }) => {
  const car = (window as any).__k3d.driving.car;
  car.place(x, z, h);
  let t = 0, impact = 0;
  while (car.vf * 3.6 < 30 && t < 30) { car.update(1 / 120, { throttle: 1, steer: 0, handbrake: false }); t += 1 / 120; impact = Math.max(impact, car.impact); }
  car.place(x, z, h);
  return { t, impact };
}, { x: at.x, z: at.z, heading: at.heading });

export const FREIGHT_FROM = ['port', 'estate', 'yard', 'factory'];
export const FREIGHT_TO = ['warehouse', 'site', 'merchant', 'market'];
