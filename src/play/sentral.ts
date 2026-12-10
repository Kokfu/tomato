// E11b (PLAN_ECONOMY.md E11; docs/economy/IDEAS_ROUND2.md idea 3): work at Kuching Sentral, the long-distance bus
// terminal south of the town on the road to the airport. Pure (no three.js, no DOM), unit-tested under Node; every
// number is economy.json's `sentral`, `fares.sentral` and `tips.sentral`.
//
// - **Bus arrivals**: a long-distance bus comes in every `busSeconds` real seconds (fewer at night), "the bus from
//   Sibu": place names only, never a bus company. Each brings 2-3 passengers with bags who want a taxi home to a taman
//   (the blocks of flats and terrace streets of services.json, the homes E4b and E5b use), on the taxi meter, in any car
//   with a boot. They wait `waitSeconds` at the taxi rank for one; then they have found another way. A bus that comes in
//   from 05:00 to 08:00 game time (the overnight buses) has its fares at the dawn rate, x1.2.
// - **The airport shuttle**: at most one passenger of a bus flies on, and pays the fixed shuttle fare to the Departure
//   Hall (priced below the airport queue's zone A fare: the same short road the other way round).
// - **Bus parcels**: the parcel counter at the terminal sends parcels out as delivery jobs, to homes, offices and shops
//   nearby (one among the delivery offers within `parcelM`). E6's courier rounds start here too: `PARCEL_COUNTERS`.
// The game clock only decides the dawn rate and the night's fewer buses; the waits are real seconds (a game hour is 45
// real seconds by day: IDEAS_ROUND2 section 0.2). The passengers, the buses and the parcels are invented
// (docs/LIMITATIONS.md).
import { tuning } from './economy.ts';
import { fareFor, sen } from './missions.ts';
import type { Offer } from './missions.ts';
import type { Site } from './sites.ts';
import { DESTINATIONS, clockLeft } from './airport.ts';

export { BOOT_KINDS, hasBoot, clockLeft } from './airport.ts';

// --------------------------------------------------------------------------------------------------------- the place
/**
 * The mapped bus terminal: OSM node 4394277355 "Kuching Sentral" (amenity=bus_station, 1.481929 N 110.3326374 E), in the
 * terminal building (way 545672101, "Stesen Bus Kuching Sentral", on level 1 of the mall, way 233102161).
 */
export const MAPPED = { station: { x: -1320.1, z: 8466.8 } } as const;
/**
 * The taxi rank: the point of the airport road (Jalan Masuk ke Lapangan Terbang Kuching) nearest the mapped terminal,
 * 57 m off, in front of it. The roads inside the terminal's grounds are service roads, where no GPS route ends.
 */
export const RANK: Site = { x: -1304.8, z: 8411.8, group: 'landmark', name: 'the taxi rank, Kuching Sentral' };
/** The bus parcel counter, in the terminal: parcels are collected at the same kerb. */
export const PARCELS: Site = { x: -1304.8, z: 8411.8, group: 'landmark', name: 'the bus parcel counter, Kuching Sentral' };
/**
 * E6 hook: the bus terminals' parcel counters, as sources of courier rounds (with services.json's `courier` places).
 * One today, at Kuching Sentral; never a bus company's name.
 */
export const PARCEL_COUNTERS: readonly Site[] = [PARCELS];
/** Where the airport shuttle goes: E11a's Departure Hall drop-off, at the top of its ramp. */
export const SHUTTLE_TO: Site = DESTINATIONS.departure;

/** At the rank (within `rankM`). */
export const atRank = (x: number, z: number): boolean => Math.hypot(x - RANK.x, z - RANK.z) <= tuning('sentral').rankM;

// ------------------------------------------------------------------------------------------------------- the buses
/**
 * Where the long-distance buses into Kuching Sentral come from: towns of Sarawak, and Pontianak and Brunei across the
 * borders, by place name only, never a bus company. Repeats weight the busy routes.
 */
export const BUS_ORIGINS: readonly string[] = [
  'Sibu', 'Sibu', 'Sibu', 'Miri', 'Miri', 'Bintulu', 'Bintulu', 'Sri Aman', 'Sarikei', 'Betong', 'Serian', 'Mukah', 'Saratok',
  'Lundu', 'Limbang', 'Pontianak', 'Bandar Seri Begawan',
];

export interface Bus { id: number; from: string; /** Play time (real seconds) it comes in. */ arrives: number; /** Passengers who want a taxi. */ pax: number }
export interface Buses { /** Buses to come, soonest first. */ buses: Bus[]; nextId: number }
export const buses = (): Buses => ({ buses: [], nextId: 1 });

const nightHour = (hour: number): boolean => { const s = tuning('sentral'); return s.nightFrom > s.nightTo ? hour >= s.nightFrom || hour < s.nightTo : hour >= s.nightFrom && hour < s.nightTo; };
const between = (lo: number, hi: number, rand: () => number): number => lo + Math.floor(rand() * (hi - lo + 1)) % (hi - lo + 1);

/** Real seconds from one bus to the next, at this game hour. */
export function busGap(hour: number, rand: () => number): number {
  const s = tuning('sentral');
  return s.busSeconds * (nightHour(hour) ? s.nightBuses : 1) * (1 - s.busSpread + 2 * s.busSpread * rand());
}

/** Keep `board` buses to come on the board, each a gap after the one before (the first a gap after `now`). */
export function schedule(b: Buses, now: number, hour: number, rand: () => number): void {
  const s = tuning('sentral');
  while (b.buses.length < s.board) {
    const after = b.buses.length ? b.buses[b.buses.length - 1].arrives : now;
    b.buses.push({ id: b.nextId++, from: BUS_ORIGINS[Math.floor(rand() * BUS_ORIGINS.length) % BUS_ORIGINS.length], arrives: after + busGap(hour, rand), pax: between(s.paxMin, s.paxMax, rand) });
  }
}

/** The buses that have come in by `now`, taken off the board's list to come. */
export function arrive(b: Buses, now: number): Bus[] {
  const out: Bus[] = [];
  while (b.buses.length && b.buses[0].arrives <= now) out.push(b.buses.shift()!);
  return out;
}

// ------------------------------------------------------------------------------------------------- the passengers
/** The dawn rate: a bus that comes in from `dawnFromHour` to `dawnToHour` game time (the overnight buses). */
export const isDawn = (hour: number): boolean => { const f = tuning('fares').sentral; return hour >= f.dawnFromHour && hour < f.dawnToHour; };

/** A bus passenger waiting at the rank for a taxi, until `until` (play time). `trip`: road metres, once looked up. */
export interface Waiting {
  id: number; bus: string; busId: number; until: number; dawn: boolean; to: Site; shuttle: boolean;
  /** Road metres from the rank (undefined: not looked up yet; null: no road, or out of range: not offered). */
  trip?: number | null;
}

/** Where a bus passenger goes home to: the tamans' blocks of flats and terrace streets (services.json). */
export const HOME_GROUPS: readonly string[] = ['flats', 'terrace'];

/**
 * A bus's passengers for taxis: one home each, drawn from the homes `tripMin / stretch` to `tripMax` metres from the
 * rank in a straight line (no route is searched here: that is done when the phone shows them, `requestOffer`), and, on a
 * share `shuttleShare` of the buses, one for the airport shuttle. Each waits `waitSeconds` from `now`.
 */
export function passengersOf(bus: Bus, homes: readonly Site[], hour: number, now: number, rand: () => number, firstId = 1): Waiting[] {
  const s = tuning('sentral'), dawn = isDawn(hour), out: Waiting[] = [], used = new Set<Site>();
  const near = homes.filter((h) => { if (!HOME_GROUPS.includes(h.group)) return false; const d = Math.hypot(h.x - RANK.x, h.z - RANK.z); return d >= s.tripMin / s.stretch && d <= s.tripMax; });
  // (a share `shuttleShare` of the buses has one passenger who flies on)
  const shuttle = rand() < s.shuttleShare ? Math.floor(rand() * bus.pax) % bus.pax : -1;
  for (let k = 0; k < bus.pax; k++) {
    const base = { id: firstId + out.length, bus: bus.from, busId: bus.id, until: now + s.waitSeconds, dawn };
    if (k === shuttle) { out.push({ ...base, to: SHUTTLE_TO, shuttle: true }); continue; }
    const free = near.filter((h) => !used.has(h));
    if (!free.length) break;
    const to = free[Math.floor(rand() * free.length) % free.length];
    used.add(to);
    out.push({ ...base, to, shuttle: false });
  }
  return out;
}

/** A bus passenger's meter fare: the taxi meter (with the long-trip taper), x`dawnFactor` at dawn. */
export const meterFare = (tripMetres: number, dawn: boolean): number => sen(fareFor('taxi', tripMetres) * (dawn ? tuning('fares').sentral.dawnFactor : 1));
/** The airport shuttle's fixed fare. */
export const shuttleFare = (): number => tuning('fares').sentral.shuttle;

/** Is a home this many road metres from the rank one a bus passenger takes a taxi to? */
export const homeTrip = (tripMetres: number): boolean => { const s = tuning('sentral'); return tripMetres >= s.tripMin && tripMetres <= s.tripMax; };

/**
 * A waiting passenger as a job offer: from the rank, `approach` road metres from the player, `trip` road metres to their
 * home (or the Departure Hall). Null when either has no road, or the home is out of the trip range.
 */
export function requestOffer(w: Waiting, approach: number | null, trip: number | null, id: number): Offer | null {
  if (approach === null || trip === null || !(trip > 0) || (!w.shuttle && !homeTrip(trip))) return null;
  return {
    id, kind: 'sentral', from: RANK, to: w.to, approach, trip, fare: w.shuttle ? shuttleFare() : meterFare(trip, w.dawn), bus: w.bus,
    ...(w.shuttle ? { shuttle: true } : {}), ...(w.dawn && !w.shuttle ? { dawn: true } : {}),
  };
}

/** Passengers still waiting at `now`. */
export const stillWaiting = (list: readonly Waiting[], now: number): Waiting[] => list.filter((w) => w.until > now);

/** The bus board: what is to come, and the passengers of the buses in still waiting. */
export function boardLines(b: Buses, waiting: readonly Waiting[], now: number): { id: number; from: string; when: string; in: boolean }[] {
  const inNow = new Map<number, { from: string; n: number; until: number }>();
  for (const w of waiting) if (w.until > now) { const e = inNow.get(w.busId); if (e) { e.n++; e.until = Math.max(e.until, w.until); } else inNow.set(w.busId, { from: w.bus, n: 1, until: w.until }); }
  return [
    ...[...inNow.entries()].map(([id, e]) => ({ id, from: e.from, when: `in · ${e.n} waiting for a taxi · ${clockLeft(e.until - now)} left`, in: true })),
    ...b.buses.map((x) => ({ id: x.id, from: x.from, when: `arrives in ${clockLeft(x.arrives - now)}`, in: false })),
  ];
}

// ------------------------------------------------------------------------------------------------------ bus parcels
/** Where a bus parcel goes: homes, offices, shops, hotels, clinics and schools. */
export const PARCEL_TO: readonly string[] = ['flats', 'terrace', 'office', 'shop', 'stay', 'care', 'school'];

export interface ParcelOptions {
  road: (ax: number, az: number, bx: number, bz: number) => number | null;
  rand: () => number;
  nextId: number;
}

/**
 * One bus parcel from the counter, when the player is within `parcelM` of it (straight): a delivery job to a place
 * `parcelTripMin`-`parcelTripMax` road metres away, at the delivery fare. Up to `tries` places are tried.
 */
export function parcelOffer(px: number, pz: number, sites: readonly Site[], o: ParcelOptions): Offer | null {
  const s = tuning('sentral'), c = PARCELS;
  if (Math.hypot(px - c.x, pz - c.z) > s.parcelM) return null;
  const to = sites.filter((t) => { if (!PARCEL_TO.includes(t.group)) return false; const d = Math.hypot(t.x - c.x, t.z - c.z); return d >= s.parcelTripMin / s.stretch && d <= s.parcelTripMax; });
  let approach: number | null | undefined;
  for (let t = 0; t < s.tries && to.length; t++) {
    const site = to[Math.floor(o.rand() * to.length) % to.length], trip = o.road(c.x, c.z, site.x, site.z);
    if (trip === null || trip < s.parcelTripMin || trip > s.parcelTripMax) continue;
    approach ??= o.road(px, pz, c.x, c.z);
    if (approach === null) return null;
    return { id: o.nextId, kind: 'delivery', from: c, to: site, approach, trip, fare: fareFor('delivery', trip), parcel: true };
  }
  return null;
}
