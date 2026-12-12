// E14 (PLAN_ECONOMY.md): lorry freight. Hauls from the cargo sites to warehouses, markets and building sites, carried as
// pallets on an owned lorry's deck. Pure (no three.js, no DOM): unit-tested under Node.
import { tuning } from './economy.ts';
import type { VehicleSpec } from '../vehicle/VehiclePhysics.ts';

const loaded = new WeakMap<VehicleSpec, Map<number, VehicleSpec>>();

/**
 * The lorry's handling with `pallets` on its deck (0 to `freight.maxPallets`): each pallet takes `engineLoss` of the
 * pull and `brakeLoss` of the brakes, on top of the upgrades (as cargo.ts `loadedSpec` does for a pickup). The same
 * object comes back for the same spec and load, so the physics need not copy it every frame.
 */
export function lorryLoadedSpec(spec: VehicleSpec, pallets: number): VehicleSpec {
  const f = tuning('freight'), n = Math.max(0, Math.min(f.maxPallets, Math.round(pallets)));
  if (!n) return spec;
  let bySpec = loaded.get(spec);
  if (!bySpec) { bySpec = new Map(); loaded.set(spec, bySpec); }
  let s = bySpec.get(n);
  if (!s) {
    s = Object.freeze({ ...spec, engine: spec.engine * (1 - f.engineLoss * n), brake: spec.brake * (1 - f.brakeLoss * n) });
    bySpec.set(n, s);
  }
  return s;
}
