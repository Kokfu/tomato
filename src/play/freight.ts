// E14 (PLAN_ECONOMY.md): lorry freight. Hauls from the cargo sites to warehouses, markets and building sites, carried as
// pallets on an owned lorry's deck. Pure (no three.js, no DOM): unit-tested under Node.
import { tuning } from './economy.ts';
import { ROAD_STRETCH, paidKm, sen } from './missions.ts';
import type { Offer } from './missions.ts';
import { FREIGHT_GROUPS } from './sites.ts';
import type { FreightGroup, Site } from './sites.ts';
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

// ---- the places (src/play/freightSites.json, made by tools/generate-world/build-freight.ts) -------------------------

/** Where freight loads: the roads in from the ports beyond the map, industrial land, freight yards and factories. */
export const FREIGHT_FROM: readonly FreightGroup[] = ['port', 'estate', 'yard', 'factory'];
/** Where it goes: warehouses, building sites, builders' merchants and markets. */
export const FREIGHT_TO: readonly FreightGroup[] = ['warehouse', 'site', 'merchant', 'market'];

/**
 * freightSites.json: every place as [x, z, group index, street index or -1, port index or -1] in whole metres, each on
 * a road a lorry can stop on; `ports`, the places beyond the map a port road comes in from (said, never a business).
 */
export interface FreightFile { v: 1; groups: readonly string[]; streets: readonly string[]; ports: readonly string[]; sites: readonly number[] }

/** The places of a freight file, split into loading places and drop-offs (unknown groups skipped). */
export function freightPlaces(file: FreightFile): FreightPlaces {
  const yards: Site[] = [], drops: Site[] = [];
  for (let i = 0; i + 4 < file.sites.length; i += 5) {
    const g = file.groups[file.sites[i + 2]] as FreightGroup | undefined;
    if (!g || !(FREIGHT_GROUPS as readonly string[]).includes(g)) continue;
    const street = file.streets[file.sites[i + 3]], name = file.ports[file.sites[i + 4]];
    const s: Site = { x: file.sites[i], z: file.sites[i + 1], group: g, ...(street ? { street } : {}), ...(name && g === 'port' ? { name } : {}) };
    if (FREIGHT_FROM.includes(g)) yards.push(s); else if (FREIGHT_TO.includes(g)) drops.push(s);
  }
  return { yards, drops };
}

/** Where freight runs start and end. */
export interface FreightPlaces { yards: readonly Site[]; drops: readonly Site[] }

// ---- the pay, the offers and the gate -------------------------------------------------------------------------------

/**
 * Straight-line bands of the three freight offers: how far the yard is, how long the haul, and the pallets. The yards
 * are few and the port roads at the map's edge, so the reach is wider than cargo's; the longer the haul, the bigger the
 * load. `port`: the long heavy haul comes in from a port road when one is in reach (half its tries).
 */
export const FREIGHT_BANDS: readonly { near: [number, number]; trip: [number, number]; pallets: [number, number]; port?: boolean }[] = [
  { near: [0, 2500], trip: [1500, 3500], pallets: [2, 3] },
  { near: [0, 3500], trip: [2500, 5000], pallets: [3, 5] },
  { near: [500, 5000], trip: [4000, 7500], pallets: [4, 6], port: true },
];

/**
 * The pay of a freight run before the load's condition: `fares.freight` base + a km (tapered above 5 km, as every kind)
 * + a pallet, to ten sen (`taper` false: no taper, as `?econ=0` would have it).
 */
export function freightFare(tripMetres: number, pallets: number, taper = true): number {
  const f = tuning('fares').freight, km = taper ? paidKm(tripMetres) : Math.max(0, tripMetres) / 1000;
  return sen(f.base + f.perKm * km + f.perPallet * pallets);
}

export interface FreightOptions {
  /** Road distance between two points in metres, or null when no mapped road connects them. */
  road: (ax: number, az: number, bx: number, bz: number) => number | null;
  rand: () => number;
  nextId?: number;
  /** E3a's long-trip taper (default on). */
  taper?: boolean;
}

/**
 * Up to three freight offers from where the player is: a short haul, a middling one and a long heavy one, each checked
 * on the road network (up to `freight.tries` pairs an offer).
 */
export function makeFreightOffers(places: FreightPlaces, x: number, z: number, o: FreightOptions): Offer[] {
  const out: Offer[] = [], used = new Set<Site>(), f = tuning('freight');
  let id = o.nextId ?? 1;
  const pick = <T>(list: readonly T[]): T | null => (list.length ? list[Math.floor(o.rand() * list.length) % list.length] : null);
  for (const band of FREIGHT_BANDS) {
    const starts = places.yards.filter((s) => { const d = Math.hypot(s.x - x, s.z - z); return d >= band.near[0] && d <= band.near[1] && !used.has(s); });
    const ports = band.port ? starts.filter((s) => s.group === 'port') : [];
    for (let t = 0; t < f.tries; t++) {
      const a = pick(t < f.tries / 2 && ports.length ? ports : starts);
      if (!a) break;
      const b = pick(places.drops.filter((s) => { const d = Math.hypot(s.x - a.x, s.z - a.z); return d >= band.trip[0] && d <= band.trip[1] && !used.has(s); }));
      if (!b) continue;
      const length = o.road(a.x, a.z, b.x, b.z);
      if (length === null || length < 300 || length > band.trip[1] * ROAD_STRETCH) continue;
      const approach = o.road(x, z, a.x, a.z);
      // (the drive to the yard is unpaid: by road at most 1.6 times the band's reach, and 400 m)
      if (approach === null || approach > band.near[1] * 1.6 + 400) continue;
      used.add(a); used.add(b);
      const [lo, hi] = band.pallets, n = Math.min(f.maxPallets, lo + (Math.floor(o.rand() * (hi - lo + 1)) % (hi - lo + 1)));
      out.push({ id: id++, kind: 'freight', from: a, to: b, approach, trip: length, units: n, fare: freightFare(length, n, o.taper ?? true) });
      break;
    }
  }
  return out;
}

/** Why freight runs cannot be taken now ('' when they can): an owned lorry, and at its wheel. */
export function freightBlock(ownsLorry: boolean, inLorry: boolean): string {
  if (!ownsLorry) return 'Freight is hauled in your own lorry: buy one at a car dealer.';
  if (!inLorry) return 'Freight is hauled in your lorry: drive it.';
  return '';
}
