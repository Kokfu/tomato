// PLAN_ECONOMY.md E4b: helpers shared by the pickup cargo specs (desktop and touch).
import type { Page } from '@playwright/test';
import { k3d } from './econ-helpers.ts';
import { ECON, save2Rider, tenSen } from './econ-e4a-helpers.ts';

export { ECON, save2Rider, tenSen };

/** The cargo fare for a trip and a load (the taper above 5 km; x1.3 at dawn): the test's own copy of the rule. */
export function cargoFare(trip: number, units: number, dawn = false): number {
  const km = trip / 1000, { fromKm, rate } = ECON.fares.taper, paid = km <= fromKm ? km : fromKm + (km - fromKm) * rate, c = ECON.fares.cargo;
  return tenSen((c.base + c.perKm * paid + c.perLoadUnit * units) * (dawn ? c.dawnFactor : 1));
}

/** The load's condition after a knock at `speed` m/s on a whole load (crash.ts `damageFrom`, cargo.ts `conditionAfter`). */
export function afterKnock(speed: number): number {
  const damage = speed <= 2 ? 0 : Math.min(0.5, (speed - 2) * 0.035);
  return Math.max(0, Math.round((1 - ECON.cargo.knock - ECON.cargo.perDamage * damage) * 1000) / 1000);
}

/** The load in the pickup's bed as the game holds it: units, the handling now, and how many index entries the bed draws. */
export const loadState = (page: Page) => k3d(page, (k) => {
  const d = k.driving, bed = d.model.bedMesh;
  return { load: d.load, engine: d.car.spec.engine, brake: d.car.spec.brake, bedCount: bed ? bed.geometry.drawRange.count : -1, bedFull: bed ? bed.geometry.index.count : -1, condition: k.play.job?.condition ?? null };
});
