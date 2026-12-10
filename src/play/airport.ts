// E11a (PLAN_ECONOMY.md E11; docs/economy/IDEAS_ROUND2.md ideas 1 and 2): work at the airport. Pure (no three.js, no
// DOM), unit-tested under Node; every number is economy.json's `airport`, `fares.airport` and `tips.airport`.
//
// - **The taxi queue** at the Arrival Hall kerb of Kuching International Airport (S3c's mapped kerb roads: the Arrival
//   Hall road, OSM way 233113972, the inner arrival lane and the lay-by under the departure deck). A car with a boot
//   (`BOOT_KINDS`) that stops there joins it behind `queueMin`-`queueMax` invented cars; a kapcai is refused. Flights
//   land in real seconds (one every `flightSeconds`, give or take `flightSpread`, `nightFlights` times fewer at night),
//   each with `paxMin`-`paxMax` passengers for taxis, who take the cars at the front in turn: the queue moves only when a
//   flight lands. The passenger who comes to the player's car is taken to a mapped place in town at the fixed fare of its
//   zone (A up to 4 km by road, B 4-7 km, C 7-10.5 km), as at an airport taxi counter, plus a tip. After a zone A fare
//   the player goes back to the head of the queue if they return within `returnSeconds`.
// - **The arrivals board** on the phone: "From Kuala Lumpur · lands in 1:40". Place names only, never an airline.
// - **Deadline transfers**: a traveller at a hotel near the player for the Departure Hall (zones B and C: a fixed zone
//   fare), the 17:30 sunset cruise (the road at the gate of the mapped cruise jetty, OSM node 4227733033) or the 20:30 fountain show (the
//   mapped "Water and Lightshow", OSM node 6874457285; the drop-off is the Waterfront road nearest it), the last two on
//   the taxi meter. The deadline is counted down in real seconds from the pick-up: the road time at `deadlinePace` plus
//   `deadlineExtra`. On time pays the on-time bonus; late pays without it and costs the rating its `late` step (E3b).
//   No fail screen. The game clock only decides which transfers are offered (the cruise until 17:30, the show until
//   20:30): a game hour lasts 45 real seconds by day, too short for an appointment (IDEAS_ROUND2 section 0.2).
// The travellers, the flights' passengers and the cars ahead are invented (docs/LIMITATIONS.md).
import { tuning } from './economy.ts';
import { fareFor, sen } from './missions.ts';
import type { Offer } from './missions.ts';
import type { Site } from './sites.ts';
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';
import { PARK_ROADS } from '../world/district/airportData.ts';

/**
 * Which vehicles take an airport passenger's luggage: every car (the hatchback's and saloon's boot, the SUV's and the
 * taxi's, the pickup's bed). The kapcai does not: "two suitcases do not fit on a kapcai".
 */
export const BOOT_KINDS: readonly DriveKind[] = ['hatch', 'saloon', 'suv', 'taxi', 'pickup'];
export const hasBoot = (kind: DriveKind, driving: boolean): boolean => driving && BOOT_KINDS.includes(kind);

// ------------------------------------------------------------------------------------------------- the kerb frame
// S3c's frame (src/world/district/airport.ts `FRONT`, rebuilt here from the same mapped way so this module stays free of
// the renderer): origin at the east end of the covered Departure Hall viaduct (way 842851036), `t` along it, `s` across
// it, positive toward the terminal. The Arrival Hall road runs at s = -15, the inner arrival lane at s = -6.5, the lay-by
// where cars wait at s = -2.5 under the deck (t 4-146); the departure deck is the viaduct itself, about 10 m up.
const VIADUCT = PARK_ROADS.find((r) => r.id === 842851036)!.p;
const FRAME = (() => {
  const [ax, az, bx, bz] = VIADUCT, len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
  return { ox: ax, oz: az, dx, dz, nx: dz, nz: -dx, len };
})();
export const kerbT = (x: number, z: number): number => (x - FRAME.ox) * FRAME.dx + (z - FRAME.oz) * FRAME.dz;
export const kerbS = (x: number, z: number): number => (x - FRAME.ox) * FRAME.nx + (z - FRAME.oz) * FRAME.nz;
export const kerbXZ = (t: number, s: number): [number, number] => [FRAME.ox + FRAME.dx * t + FRAME.nx * s, FRAME.oz + FRAME.dz * t + FRAME.nz * s];
/** The departure deck's height along t (S3c `deckY`: the viaduct's chunk data, 31.3 m at its east end, 29.5 m at its west end). */
export const deckY = (t: number): number => 31.3 + (29.47 - 31.3) * Math.max(0, Math.min(1, t / FRAME.len));

/** The queue's stretch of kerb: along the hall front, from the Arrival Hall road to the kerb stones, at ground level. */
export const QUEUE_ZONE = { t0: 0, t1: 150, s0: -19, s1: 0, belowDeck: 4 };
/** At the Arrival Hall kerb (on its three lanes, below the departure deck): where the queue is joined. */
export function atArrivalKerb(x: number, y: number, z: number): boolean {
  const t = kerbT(x, z), s = kerbS(x, z), q = QUEUE_ZONE;
  return t >= q.t0 && t <= q.t1 && s >= q.s0 && s <= q.s1 && y < deckY(t) - q.belowDeck;
}
/** Up on the departure deck: where a Departure Hall transfer ends (the arrival lanes run below it). */
export function onDepartureDeck(x: number, y: number, z: number): boolean {
  const t = kerbT(x, z), s = kerbS(x, z);
  return t >= -20 && t <= FRAME.len + 20 && Math.abs(s) <= 12 && y > deckY(t) - 3;
}

/** A point on a mapped way where it crosses `t` (the way's own polyline; null when it does not). */
function wayAt(id: number, t: number): [number, number] | null {
  const p = PARK_ROADS.find((r) => r.id === id)?.p ?? [];
  for (let k = 0; k + 3 < p.length; k += 2) {
    const ta = kerbT(p[k], p[k + 1]), tb = kerbT(p[k + 2], p[k + 3]);
    if ((ta - t) * (tb - t) > 0 || ta === tb) continue;
    const f = (t - ta) / (tb - ta);
    return [p[k] + (p[k + 2] - p[k]) * f, p[k + 1] + (p[k + 3] - p[k + 1]) * f];
  }
  return null;
}
/**
 * Where along the hall front the GPS aims: the middle of the lay-by for the queue; for the Departure Hall, the east end
 * of the covered deck, where the ramp (way 232514898) comes up: the covered stretch itself is a bridge in the drive
 * graph, where no route may end, so a route to the hall ends at the top of the ramp.
 */
const KERB_T = 75, DEPARTURE_T = 8;
const [KX, KZ] = wayAt(233113972, KERB_T)!;
const [DX, DZ] = wayAt(842851036, DEPARTURE_T)!;

/**
 * The places of airport work. The kerb and the Departure Hall are points on their mapped roads (OSM ways 233113972
 * "Arrival Hall" and 842851036 "Departure Hall"), so the GPS ends on the right one of the two levels. The cruise jetty is
 * OSM node 4227733033 ("Cruise Boat Service", 1.5594285 N 110.3467358 E), on the pontoon over the river, where the GPS
 * cannot end a drive (its hop to the road crosses water): the drop-off is the point of Jalan Main Bazaar nearest it, 38 m
 * off, at the jetty's gate. The fountain show's drop-off is where Jalan
 * Main Bazaar comes nearest the mapped "Water and Lightshow" (node 6874457285, in the river 196 m off; no road nearer):
 * the Waterfront promenade is between.
 */
export const KERB: Site = { x: KX, z: KZ, group: 'landmark', name: 'Arrival Hall kerb, Kuching International Airport' };
export const DESTINATIONS = {
  departure: { x: DX, z: DZ, group: 'landmark', name: 'Departure Hall, Kuching International Airport' },
  cruise: { x: 227.1, z: -71.7, group: 'landmark', name: 'the cruise jetty, Kuching Waterfront' },
  fountain: { x: 169, z: -112, group: 'landmark', name: 'Kuching Waterfront, for the fountain show' },
} as const satisfies Record<string, Site>;
export type TransferTo = keyof typeof DESTINATIONS;
export const TRANSFERS: readonly TransferTo[] = ['departure', 'cruise', 'fountain'];
/** The mapped points the destinations were taken from (unit-tested against the drive graph). */
export const MAPPED = { cruiseJetty: { x: 248.8, z: -102.7 }, fountainShow: { x: 281.3, z: -273.2 } } as const;

/** What a transfer's countdown is called on the phone and the HUD. */
export const DEADLINE_WORD: Record<TransferTo, string> = { departure: 'Check-in closes', cruise: 'The 17:30 cruise leaves', fountain: 'The 20:30 show starts' };
export const TRANSFER_TITLE: Record<TransferTo, string> = { departure: 'Flight transfer', cruise: 'Sunset cruise transfer', fountain: 'Fountain show transfer' };

// ----------------------------------------------------------------------------------------------------- the flights
/**
 * Where flights to Kuching come from: place names only (cities and towns with scheduled flights to Kuching), never an
 * airline. Repeats weight the busy routes.
 */
export const ORIGINS: readonly string[] = [
  'Kuala Lumpur', 'Kuala Lumpur', 'Kuala Lumpur', 'Kota Kinabalu', 'Kota Kinabalu', 'Miri', 'Miri', 'Sibu', 'Sibu',
  'Bintulu', 'Johor Bahru', 'Penang', 'Singapore', 'Mukah', 'Subang',
];

export interface Flight { id: number; from: string; /** Play time (real seconds) it lands. */ lands: number; /** Passengers who want a taxi. */ pax: number }
export interface Arrivals {
  /** Flights to come, soonest first. */
  flights: Flight[];
  /** Flights landed in the last `landedSeconds` (for the board). */
  landed: Flight[];
  nextId: number;
}
export const arrivals = (): Arrivals => ({ flights: [], landed: [], nextId: 1 });

const nightHour = (hour: number): boolean => { const a = tuning('airport'); return a.nightFrom > a.nightTo ? hour >= a.nightFrom || hour < a.nightTo : hour >= a.nightFrom && hour < a.nightTo; };
const between = (lo: number, hi: number, rand: () => number): number => lo + Math.floor(rand() * (hi - lo + 1)) % (hi - lo + 1);

/** Real seconds from one landing to the next, at this game hour. */
export function flightGap(hour: number, rand: () => number): number {
  const a = tuning('airport');
  return a.flightSeconds * (nightHour(hour) ? a.nightFlights : 1) * (1 - a.flightSpread + 2 * a.flightSpread * rand());
}

/** Keep `board` flights to come on the board, each a gap after the one before (the first a gap after `now`). */
export function schedule(s: Arrivals, now: number, hour: number, rand: () => number): void {
  const a = tuning('airport');
  while (s.flights.length < a.board) {
    const after = s.flights.length ? s.flights[s.flights.length - 1].lands : now;
    s.flights.push({ id: s.nextId++, from: ORIGINS[Math.floor(rand() * ORIGINS.length) % ORIGINS.length], lands: after + flightGap(hour, rand), pax: between(a.paxMin, a.paxMax, rand) });
  }
}

/** The flights that have landed by `now`, taken off the board's list to come (and kept a while as landed). */
export function land(s: Arrivals, now: number): Flight[] {
  const out: Flight[] = [];
  while (s.flights.length && s.flights[0].lands <= now) out.push(s.flights.shift()!);
  s.landed = [...s.landed, ...out].filter((f) => f.lands > now - tuning('airport').landedSeconds);
  return out;
}

/** "1:40" (whole seconds, rounded up, so "0:00" only when it is over). */
export const clockLeft = (seconds: number): string => { const s = Math.max(0, Math.ceil(seconds)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** The arrivals board: what is to come and what has just landed. */
export function boardLines(s: Arrivals, now: number): { id: number; from: string; when: string; landed: boolean }[] {
  return [
    ...s.landed.map((f) => ({ id: f.id, from: f.from, when: `landed · ${f.pax} for taxis`, landed: true })),
    ...s.flights.map((f) => ({ id: f.id, from: f.from, when: `lands in ${clockLeft(f.lands - now)}`, landed: false })),
  ];
}

// ------------------------------------------------------------------------------------------------------- the queue
export interface Queue { /** Invented cars in front of the player. */ ahead: number; /** Play time joined. */ since: number }

/** Join the queue: behind a few cars, or at its head when back within `returnSeconds` of a zone A fare (`headUntil`). */
export function joinQueue(now: number, headUntil: number, rand: () => number): Queue {
  const a = tuning('airport');
  return { ahead: now <= headUntil ? 0 : between(a.queueMin, a.queueMax, rand), since: now };
}

/** A flight landed: its passengers take the cars at the front in turn. True when one is left for the player. */
export function serve(q: Queue, pax: number): boolean {
  if (q.ahead >= pax) { q.ahead -= pax; return false; }
  q.ahead = 0;
  return true;
}

// ------------------------------------------------------------------------------------------------------- the zones
export type Zone = 'A' | 'B' | 'C';
export const ZONES: readonly Zone[] = ['A', 'B', 'C'];

/** The zone of a trip by road from the kerb (null: beyond zone C, not taken). */
export function zoneOf(tripMetres: number): Zone | null {
  const a = tuning('airport'), km = tripMetres / 1000;
  if (!(km > 0)) return null;
  return km <= a.zoneAKm ? 'A' : km <= a.zoneBKm ? 'B' : km <= a.zoneCKm ? 'C' : null;
}
/** A zone's road distances, metres: [over, up to]. */
export function zoneRange(z: Zone): [number, number] {
  const a = tuning('airport');
  return z === 'A' ? [0, a.zoneAKm * 1000] : z === 'B' ? [a.zoneAKm * 1000, a.zoneBKm * 1000] : [a.zoneBKm * 1000, a.zoneCKm * 1000];
}
/** The fixed fare of a zone. */
export const zoneFare = (z: Zone): number => tuning('fares').airport[z === 'A' ? 'zoneA' : z === 'B' ? 'zoneB' : 'zoneC'];

/** Which zone a passenger wants, by the zones' weights. */
export function pickZone(rand: () => number): Zone {
  const a = tuning('airport'), w = [a.weightA, a.weightB, a.weightC], sum = w[0] + w[1] + w[2];
  let r = rand() * sum;
  for (let k = 0; k < 3; k++) { if (r < w[k] || k === 2) return ZONES[k]; r -= w[k]; }
  return 'C';
}

/** Where an arriving passenger may be going: hotels, offices, shops, clinics, places to visit and the public landmarks. */
export const PASSENGER_TO: readonly string[] = ['stay', 'office', 'shop', 'care', 'sight', 'landmark'];

export interface PlaceOptions {
  /** Road metres between two points, or null when no mapped road joins them. */
  road: (ax: number, az: number, bx: number, bz: number) => number | null;
  rand: () => number;
  nextId: number;
}

/**
 * The passenger a landed flight gives the car at the front: a place in town by the zones' weights (its zone by road from
 * the kerb), at that zone's fixed fare. Up to `tries` places are tried for the zone drawn, then any zone will do; null
 * when none can be reached.
 */
export function passengerOffer(flight: Flight, sites: readonly Site[], o: PlaceOptions): Offer | null {
  const a = tuning('airport'), want = pickZone(o.rand), [lo, hi] = zoneRange(want);
  const to = sites.filter((s) => PASSENGER_TO.includes(s.group));
  const near = (min: number, max: number) => to.filter((s) => { const d = Math.hypot(s.x - KERB.x, s.z - KERB.z); return d >= min && d <= max; });
  const inZone = near(lo / a.stretch, hi), any = near(150, a.zoneCKm * 1000);
  for (let t = 0; t < a.tries * 2; t++) {
    const list = t < a.tries && inZone.length ? inZone : any;
    if (!list.length) return null;
    const site = list[Math.floor(o.rand() * list.length) % list.length], trip = o.road(KERB.x, KERB.z, site.x, site.z);
    const zone = trip === null ? null : zoneOf(trip);
    if (!zone || (t < a.tries && zone !== want)) continue;
    return { id: o.nextId, kind: 'airport', from: KERB, to: site, approach: 0, trip: trip!, fare: zoneFare(zone), zone, flight: flight.from };
  }
  return null;
}

// ----------------------------------------------------------------------------------------------- deadline transfers
/** The transfers the game hour allows now: the Departure Hall at any hour; the cruise and the show before they begin. */
export function transfersOpen(hour: number): TransferTo[] {
  const a = tuning('airport');
  return TRANSFERS.filter((t) => t === 'departure' || (t === 'cruise' ? hour >= a.cruiseFrom && hour < a.cruiseTo : hour >= a.fountainFrom && hour < a.fountainTo));
}
/** Real seconds from the pick-up to the deadline: the road time at `deadlinePace`, plus `deadlineExtra`. */
export const deadlineFor = (tripMetres: number): number => { const a = tuning('airport'); return Math.round(Math.max(0, tripMetres) / a.deadlinePace + a.deadlineExtra); };
/** A transfer's fare: the zone's fixed fare to the Departure Hall; the taxi meter (with the long-trip taper) to the Waterfront. */
export function transferFare(to: TransferTo, tripMetres: number): number | null {
  if (to !== 'departure') return fareFor('taxi', tripMetres);
  const zone = zoneOf(tripMetres);
  return zone ? zoneFare(zone) : null;
}
export const transferBonus = (to: TransferTo): number => (to === 'departure' ? tuning('fares').airport.onTimeDeparture : tuning('fares').airport.onTimeShow);
/** Is this trip one a transfer of this kind is offered for? Flights from zones B and C (zone A is the queue's); shows from a drive away. */
export function transferTrip(to: TransferTo, tripMetres: number): boolean {
  const a = tuning('airport');
  if (to === 'departure') { const z = zoneOf(tripMetres); return z === 'B' || z === 'C'; }
  return tripMetres >= a.showTripMin && tripMetres <= a.showTripMax;
}

/**
 * Up to one transfer of each kind open at this hour, from a hotel within `hotelM` of the player (straight). Each is
 * checked on the road network.
 */
export function transferOffers(sites: readonly Site[], px: number, pz: number, hour: number, o: PlaceOptions): Offer[] {
  const a = tuning('airport'), out: Offer[] = [], used = new Set<Site>();
  const hotels = sites.filter((s) => s.group === 'stay' && Math.hypot(s.x - px, s.z - pz) <= a.hotelM);
  let id = o.nextId;
  for (const to of transfersOpen(hour)) {
    const dest = DESTINATIONS[to];
    for (let t = 0; t < a.tries; t++) {
      const free = hotels.filter((h) => !used.has(h));
      if (!free.length) break;
      const from = free[Math.floor(o.rand() * free.length) % free.length];
      const trip = o.road(from.x, from.z, dest.x, dest.z);
      if (trip === null || !transferTrip(to, trip)) continue;
      const approach = o.road(px, pz, from.x, from.z), fare = transferFare(to, trip);
      if (approach === null || fare === null) continue;
      used.add(from);
      out.push({ id: id++, kind: 'airport', from, to: dest, approach, trip, fare, transfer: to, deadline: deadlineFor(trip), bonus: transferBonus(to), ...(to === 'departure' ? { zone: zoneOf(trip)! } : {}) });
      break;
    }
  }
  return out;
}

/** Real seconds left of a transfer's deadline (negative: late), counted from the pick-up. */
export const secondsLeft = (deadline: number, time: number): number => deadline - time;

/** sen-rounded, for the sim: what a zone fare pays with its full tip. */
export const fullZonePay = (z: Zone): number => sen(zoneFare(z) * (1 + tuning('tips').airport));
