// E12b (PLAN_ECONOMY.md): durian season runs. Pure (no three.js, no DOM), unit-tested under Node.
//
// In durian season (the calendar's `durian-season`, 1 November to 31 December every year, confidence S: "roadside
// trucks", src/world/icons/calendar.ts) pickup cargo (E4b, cargo.ts) has a second source: one more offer, a durian load
// of `durian.units` from a fruit seller (src/play/fruitSellers.json: OSM greengrocers and Overture farmers' markets, by
// category only) or a mapped market (services.json `market`) to a home (a block of flats, terrace houses) or a
// restaurant. Never to a hotel: many hotels in Malaysia do not allow durians (common knowledge, not sourced here). It is
// priced and carried as every cargo run (cargo.ts `cargoFare`, no dawn rate), and it bruises as every load does: a
// knock costs the load its share of condition (`conditionAfter`), and the run pays its fare times the condition left.
import { EVENTS, eventOnDate } from '../world/icons/calendar.ts';
import { cargoFare } from './cargo.ts';
import { ROAD_STRETCH } from './missions.ts';
import type { Offer } from './missions.ts';
import { tuning } from './economy.ts';
import type { Site } from './sites.ts';
import fruit from './fruitSellers.json' with { type: 'json' };

/** Where a durian load may go: homes and restaurants (never a hotel, `stay`, nor any other kind of place). */
export const DURIAN_TO: readonly Site['group'][] = ['flats', 'terrace', 'food'];

const SEASON = EVENTS.find((e) => e.id === 'durian-season')!;
/** Is this date (YYYY-MM-DD) in durian season? */
export const durianSeason = (ymd: string): boolean => eventOnDate(SEASON, ymd);

/**
 * E12b x E13: does a paid job count toward a regulars contract (regulars.ts `delivered`)? Not a durian load: the
 * season's fruit is a one-off run from a fruit seller, not a place's regular order (the contract's orders are food
 * deliveries), so durian drops never make a place offer a contract. Every other job: as E13 counts it.
 */
export const countsForRegulars = (o: { durian?: boolean }): boolean => o.durian !== true;

/** The fruit sellers of fruitSellers.json as job places (group `fruit`, with their mapped street). */
export function fruitSellers(file: { sites: number[]; streets: string[] } = fruit): Site[] {
  const out: Site[] = [];
  for (let i = 0; i + 2 < file.sites.length; i += 3) {
    const si = file.sites[i + 2];
    out.push({ x: file.sites[i], z: file.sites[i + 1], group: 'fruit', street: si >= 0 ? file.streets[si] ?? '' : '' });
  }
  return out;
}

export interface DurianOptions {
  road: (ax: number, az: number, bx: number, bz: number) => number | null;
  rand: () => number;
  nextId: number;
  /** E3a's long-trip taper (default on). */
  taper?: boolean;
  /** Draws before giving up (default `cargo.tries`). */
  tries?: number;
}

/**
 * One durian load from where the player is: a seller within `durian.nearM` to a home or restaurant `tripMin`-`tripMax`
 * metres from it, checked on the road network; null when none is found. `drops` may hold any places: only homes and
 * restaurants are used.
 */
export function durianOffer(sellers: readonly Site[], drops: readonly Site[], x: number, z: number, o: DurianOptions): Offer | null {
  const d = tuning('durian'), tries = o.tries ?? tuning('cargo').tries;
  const near = sellers.filter((s) => Math.hypot(s.x - x, s.z - z) <= d.nearM);
  const to = drops.filter((s) => DURIAN_TO.includes(s.group));
  if (!near.length || !to.length) return null;
  for (let t = 0; t < tries; t++) {
    const a = near[Math.floor(o.rand() * near.length) % near.length];
    const pool = to.filter((s) => { const m = Math.hypot(s.x - a.x, s.z - a.z); return m >= d.tripMin && m <= d.tripMax; });
    if (!pool.length) continue;
    const b = pool[Math.floor(o.rand() * pool.length) % pool.length];
    const trip = o.road(a.x, a.z, b.x, b.z);
    if (trip === null || trip < 80 || trip > d.tripMax * ROAD_STRETCH) continue;
    const approach = o.road(x, z, a.x, a.z);
    if (approach === null) continue;
    return { id: o.nextId, kind: 'cargo', from: a, to: b, approach, trip, units: d.units, durian: true, fare: cargoFare(trip, d.units, false, o.taper ?? true) };
  }
  return null;
}
