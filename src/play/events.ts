// E12a (PLAN_ECONOMY.md): the city's calendar in the job list. Pure (no three.js, no DOM), unit-tested under Node.
//
// The events and their dates and hours are the icons' timed-event table (src/world/icons/calendar.ts `EVENTS`, sourced
// there and in research_notes/Kuching viral sights and river life/festivals_and_events.md). This file adds what the
// economy needs on top: where each event is (its OSM elements' coordinates), which streets it closes as drive-graph road
// names (inside the event's footprint), when they close, and whether a crowd goes home when it ends. While an event runs
// (on the page's date, at its game hours):
// - rides to and from its place pay the event surge (`events.factor`, inside the x2 cap: rides.ts `surgeFor`);
// - its closed streets are out of the GPS's routes (Router `block`) and of the ambient traffic (E7's `Traffic.close`);
// - the Food Fair offers deliveries out of its stalls (`fairOffers`), and in the hour after a parade, the regatta or the
//   New Year countdown its crowd asks for rides home (`crowdOffers`).
// Only events that can still run (dated 2026 or later, or every year) with a mapped place are here; the daily cruises,
// the city-wide and season-long entries (flags, haze, Hungry Ghost month, durian season: that one is durian.ts) are not.
// Which parts are approximate is said per entry and in docs/economy/e12/NOTES.md.
import { activeEvents, EVENTS, eventOnDate } from '../world/icons/calendar.ts';
import type { CityEvent } from '../world/icons/calendar.ts';
import { geoToWorld } from '../world/GeoProjection.ts';
import { fareFor, sen } from './missions.ts';
import type { Offer } from './missions.ts';
import { tuning } from './economy.ts';
import type { Site } from './sites.ts';

/** A street the event closes: a drive-graph road name. */
export interface EventClosure {
  road: string;
}

export interface EventPlace {
  /** The calendar's event id (calendar.ts `EVENTS`). */
  id: string;
  /** What a job calls it ("Kuching Festival Food Fair"): a public city event, never a business. */
  name: string;
  /** Where it is: [lat, lon] of its OSM elements (named in `osm`), the place rides to and from are surged at. */
  at: readonly (readonly [number, number])[];
  osm: string;
  /** Streets closed (drive-graph names), only inside `within` ([lat, lon, metres]). */
  closes: readonly EventClosure[];
  within?: readonly [number, number, number];
  /** The hours the streets are closed when they differ from the event's ([from, to), past 24 into the next day). */
  closeHours?: readonly [number, number];
  /** Its crowd asks for rides home in the `events.crowdHours` after it ends. */
  crowd?: boolean;
  /** The Food Fair: deliveries out of its stalls while it runs. */
  fair?: boolean;
  /** What is approximate here (the notes repeat it). */
  approx: string;
}

// (coordinates: OSM elements as read from data-src/osm in 2026-12; Padang Merdeka way 1296797907, Jubilee Ground way
// 129257601, the DBKS hall way 129257603, the Community Hall way 1299069288, Tun Jugah way 234240273, the Square Tower
// way 817868530, Hiang Thian Siang Ti way 1388134054, Hong San Si way 269780570, the Great Cat node 4332185093, the
// cruise jetty node 4227733033, the Astana way 353344429, Padang Merdeka's waterfront end: the waterfront landmark). The
// first point of a place is where its jobs start, so it is the one nearest a road (the Community Hall on Jalan Padungan
// for the MBKS grounds: the middle of Jubilee Ground is 180 m from one)
const JUBILEE: [number, number] = [1.55055, 110.36166], DBKS: [number, number] = [1.54881, 110.36388], HALL: [number, number] = [1.55203, 110.36316];
const WATERFRONT: [number, number][] = [[1.56047, 110.34313], [1.56031, 110.34551], [1.55943, 110.34674], [1.55850, 110.34950]];
const PADANG: [number, number] = [1.55810, 110.34371];
const SIANG_TI: [number, number] = [1.55829, 110.34555], HONG_SAN_SI: [number, number] = [1.55751, 110.34775];
const GREAT_CAT: [number, number] = [1.55352, 110.35869], TUN_JUGAH: [number, number] = [1.55726, 110.35349];
const SQUARE_TOWER: [number, number] = [1.56031, 110.34551], ASTANA: [number, number] = [1.56342, 110.34591];

export const EVENT_PLACES: readonly EventPlace[] = [
  {
    id: 'food-fair', name: 'Kuching Festival Food Fair', at: [HALL, JUBILEE, DBKS], osm: 'way/129257601, way/1299069288, way/129257603', closes: [], fair: true,
    approx: 'hours 17:00-23:00 ("17:00 to late"); no road closure is published (parking overspill only), so none is modelled',
  },
  {
    id: 'food-fair-fireworks', name: 'the Food Fair fireworks', at: [HALL, JUBILEE], osm: 'way/1299069288, way/129257601', closes: [],
    approx: 'date "about 24 July" and hours not given (U in the calendar)',
  },
  {
    id: 'car-free-morning', name: 'Car Free Morning', at: [PADANG], osm: 'way/1296797907', closes: [{ road: 'Jalan Barrack' }, { road: 'Jalan Pearl' }, { road: 'Jalan Tun Abang Haji Openg' }], within: [1.5577, 110.3437, 330],
    approx: 'the exact road list is not published: the roads round Padang Merdeka are closed; the north-bank part of the loop (Pangkalan Sapi, Ibu Pertiwi) has no matching mapped road and stays open',
  },
  {
    id: 'siang-ti-procession', name: 'the Hiang Thian Siang Ti procession', at: [SIANG_TI], osm: 'way/1388134054', closes: [{ road: 'Jalan Carpenter' }], within: [1.5583, 110.3460, 400],
    approx: 'the whole of Jalan Carpenter is closed for the procession\'s hours (13:00-18:00)',
  },
  {
    id: 'padungan-cny-festival', name: 'the Padungan CNY street festival', at: [[1.5547, 110.3570], GREAT_CAT], osm: 'Jalan Padungan (the AmBank car park stage is not mapped)', closes: [],
    approx: 'one side of Jalan Padungan closes after 17:00; the drive graph has the street as one way each side only in parts, so the closure is not modelled (traffic still runs the other way); its place is the old Padungan stretch west of the Great Cat',
  },
  { id: 'iftar-perdana', name: 'Iftar Perdana', at: WATERFRONT, osm: 'the Kuching Waterfront', closes: [], approx: 'date and hours from a search summary (S)' },
  { id: 'astana-open-house', name: 'the Astana open house', at: [ASTANA], osm: 'way/353344429', closes: [], approx: 'which Astana is U; drop-offs on the north bank only' },
  {
    id: 'seng-ong-kong', name: 'the Seng Ong Kong procession', at: [HONG_SAN_SI], osm: 'way/269780570', closes: [{ road: 'Lebuh Wayang' }], within: [1.5575, 110.3478, 400],
    approx: 'the procession went "through major roads in the city centre": only Wayang Street, its start and end, is closed',
  },
  { id: 'music-festival', name: 'the Kuching Music Festival', at: [PADANG], osm: 'Padang Merdeka (way/1296797907)', closes: [], approx: 'dates and hours from a search summary (S)' },
  {
    id: 'gawai-niti-daun', name: 'the Gawai Niti Daun parade', at: [TUN_JUGAH, SQUARE_TOWER], osm: 'way/234240273, way/817868530',
    closes: [{ road: 'Jalan Tunku Abdul Rahman' }, { road: 'Jalan Main Bazaar' }], within: [1.5587, 110.3495, 540], closeHours: [14.75, 17.5],
    approx: 'no closure list was found: the 1.2 km march route (Tun Jugah to the Square Tower) is closed from 14:45 to 17:30, the evening stage then needs none',
  },
  {
    id: 'kuan-ti-kong', name: 'the Kuan Ti Kong procession', at: [GREAT_CAT], osm: 'node/4332185093',
    closes: [{ road: 'Jalan Petanak' }, { road: 'Lebuh Wayang' }, { road: 'Jalan Abell' }], within: [1.5545, 110.3560, 1500],
    approx: 'a moving procession: its mapped streets (Jalan Petanak, Wayang Street, Abell Road) are closed for all its hours ("afternoon", 13:00-18:00); Lorong Ang Cheng Ho 7C, the Padungan roundabout and "Jalan Central" are not matched',
  },
  { id: 'qiang-gu', name: 'the Qiang Gu offering-grab', at: [SIANG_TI], osm: 'Hiang Thian Siang Ti temple (way/1388134054)', closes: [], approx: 'hours from a search summary (S)' },
  { id: 'malaysia-day-fireworks', name: 'the Malaysia Day fireworks', at: WATERFRONT, osm: 'the Kuching Waterfront', closes: [], approx: 'hours "night": 20:30-22:00' },
  {
    id: 'regatta-tents', name: 'the regatta tents', at: [[1.55862, 110.34151]], osm: 'Jalan Gambier', closes: [{ road: 'Jalan Gambier' }], within: [1.5590, 110.3425, 400],
    approx: 'the tents stand on Jalan Gambier for the three weeks (all day): the whole street is closed',
  },
  { id: 'dragon-boat-regatta', name: 'the Dragon Boat Regatta', at: WATERFRONT, osm: 'the Kuching Waterfront', closes: [], crowd: true, approx: 'hours 08:00-18:00 are the racing day' },
  { id: 'sarawak-regatta', name: 'the Sarawak Regatta', at: WATERFRONT, osm: 'the Kuching Waterfront', closes: [], crowd: true, approx: 'hours 08:00-18:00 are the racing day' },
  { id: 'regatta-drum-night', name: 'the regatta drum night', at: WATERFRONT, osm: 'the Kuching Waterfront', closes: [], approx: 'hours 18:00-23:00' },
  { id: 'raja-sungai-final', name: 'the Raja Sungai final', at: WATERFRONT, osm: 'the Kuching Waterfront', closes: [], approx: '' },
  { id: 'deepavali', name: 'Deepavali at the Great Cat', at: [GREAT_CAT], osm: 'node/4332185093', closes: [], approx: 'the date is not verified (S)' },
  {
    id: 'christmas-parade', name: 'the City Christmas Parade', at: [HALL, JUBILEE], osm: 'way/1299069288, way/129257601',
    closes: [{ road: 'Jalan Padungan' }, { road: 'Jalan Tunku Abdul Rahman' }, { road: 'Lebuh Temple' }, { road: 'Lebuh Wayang' }, { road: 'Jalan Tabuan' }, { road: 'Jalan Ban Hock' }],
    within: [1.5550, 110.3550, 1000], closeHours: [19, 21], crowd: true,
    approx: 'the 2026 date (first Saturday of December, 5 Dec) is inferred from 2025; the loop\'s streets are closed inside 1 km of its middle from 19:00 to 21:00 ("traffic affected 7-9 pm")',
  },
  {
    id: 'new-year-countdown', name: 'the New Year countdown', at: WATERFRONT, osm: 'the Kuching Waterfront',
    closes: [{ road: 'Jalan Main Bazaar' }, { road: 'Jalan Market' }, { road: 'Lebuh Jawa' }, { road: 'Jalan Gambier' }], within: [1.5585, 110.3455, 700], crowd: true,
    approx: 'roads close 16:00 to 02:00 as published (Borneo Post 27 Dec 2025); Jalan Wawasan and the road by Wisma Pelita are not matched; the Darul Hana Bridge is a footbridge (no drive edge)',
  },
];

const BY_ID = new Map(EVENT_PLACES.map((e) => [e.id, e]));
/** The calendar entry of an event place (every id is one: the unit test checks). */
export const calendarOf = (id: string): CityEvent | undefined => EVENTS.find((e) => e.id === id);

/** An event place in world metres: its points, and its footprint for closures. */
export interface EventSite {
  def: EventPlace;
  points: [number, number][];
  /** [x, z, r] in world metres, or null. */
  within: [number, number, number] | null;
}
const sites = new Map<string, EventSite>();
export function siteOf(def: EventPlace): EventSite {
  let s = sites.get(def.id);
  if (!s) {
    const w = def.within ? geoToWorld(def.within[0], def.within[1]) : null;
    s = { def, points: def.at.map(([lat, lon]) => geoToWorld(lat, lon) as [number, number]), within: w ? [w[0], w[1], def.within![2]] : null };
    sites.set(def.id, s);
  }
  return s;
}

/** The previous calendar day of YYYY-MM-DD. */
function dayBefore(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

/** Is `hour` (0..24) inside [a, b) of an event dated `ymd`, or of one dated the day before that runs past midnight? */
function inWindow(e: CityEvent, ymd: string, hour: number, a: number, b: number): boolean {
  return (eventOnDate(e, ymd) && hour >= a && hour < b) || (b > 24 && eventOnDate(e, dayBefore(ymd)) && hour + 24 >= a && hour + 24 < b);
}

/** The event places running on this date at this game hour (the calendar's rule, its hours). */
export function runningEvents(ymd: string, hour: number): EventPlace[] {
  const on = new Set(activeEvents(ymd, hour).map((e) => e.id));
  return EVENT_PLACES.filter((p) => on.has(p.id));
}

/** The events whose streets are closed now (their `closeHours`, else the event's hours; all day when it has none). */
export function closingEvents(ymd: string, hour: number): EventPlace[] {
  return EVENT_PLACES.filter((p) => {
    if (!p.closes.length) return false;
    const e = calendarOf(p.id);
    if (!e) return false;
    const h = p.closeHours ?? e.hours;
    return h ? inWindow(e, ymd, hour, h[0], h[1]) : eventOnDate(e, ymd);
  });
}

/** The events whose crowd is going home now: in the `events.crowdHours` after they end. */
export function crowdEvents(ymd: string, hour: number): EventPlace[] {
  const ch = tuning('events').crowdHours;
  return EVENT_PLACES.filter((p) => {
    const e = p.crowd ? calendarOf(p.id) : undefined;
    return !!e?.hours && inWindow(e, ymd, hour, e.hours[1], e.hours[1] + ch);
  });
}

/** The event (of `list`) whose place is within `events.placeM` of (x, z), or null. */
export function eventAt(x: number, z: number, list: readonly EventPlace[]): EventPlace | null {
  const r = tuning('events').placeM, r2 = r * r;
  for (const p of list) for (const [px, pz] of siteOf(p).points) if ((px - x) * (px - x) + (pz - z) * (pz - z) <= r2) return p;
  return null;
}

/** Is a job to or from a running event's place (either end within `events.placeM`)? */
export const toOrFrom = (o: { from: { x: number; z: number }; to: { x: number; z: number } }, list: readonly EventPlace[]): EventPlace | null =>
  list.length ? eventAt(o.from.x, o.from.z, list) ?? eventAt(o.to.x, o.to.z, list) : null;

/** The part of the drive graph a closure matcher needs (RouteGraph has it). */
export interface NamedGraph {
  edgeCount: number;
  epts: readonly (readonly number[])[];
  nameOf(e: number): string | undefined;
}

/** The drive-graph edges an event closes: its roads, by name, whose middle lies inside its footprint. */
export function closureEdges(g: NamedGraph, def: EventPlace): number[] {
  if (!def.closes.length) return [];
  const names = new Set(def.closes.map((c) => c.road)), w = siteOf(def).within, out: number[] = [];
  for (let e = 0; e < g.edgeCount; e++) {
    const name = g.nameOf(e);
    if (!name || !names.has(name)) continue;
    if (w) {
      const p = g.epts[e], n = p.length / 2, i = Math.floor(n / 2);
      const mx = n % 2 ? p[i * 2] : (p[i * 2 - 2] + p[i * 2]) / 2, mz = n % 2 ? p[i * 2 + 1] : (p[i * 2 - 1] + p[i * 2 + 1]) / 2;
      if (Math.hypot(mx - w[0], mz - w[1]) > w[2]) continue;
    }
    out.push(e);
  }
  return out;
}

/** The event surge's factor (economy.json `events.factor`). */
export const eventFactor = (): number => tuning('events').factor;

export interface EventOfferOptions {
  road: (ax: number, az: number, bx: number, bz: number) => number | null;
  rand: () => number;
  nextId: number;
  /** E3a's long-trip taper (default on). */
  taper?: boolean;
}

/** The road point a job at an event starts from: the first of its points (the unit test checks each is near a road). */
export function eventSite(def: EventPlace, label: string): Site {
  const [x, z] = siteOf(def).points[0];
  return { x, z, group: 'landmark', name: `${label}, ${def.name}` };
}

/**
 * Jobs out of an event to `to` places `events.tripMin`-`tripMax` metres away (straight line), checked on the road
 * network: up to `count`, when the player is within `events.reachM` of the event. Food Fair deliveries (`kind`
 * 'delivery', from "a stall") pay the delivery fare times the event factor; crowd rides home (`kind` 'ride', from "the
 * crowd") are priced by the caller with the ride surge (rides.ts `surgeOffer`, which adds the event factor).
 */
export function eventOffers(kind: 'delivery' | 'ride', def: EventPlace, to: readonly Site[], px: number, pz: number, count: number, o: EventOfferOptions): Offer[] {
  const t = tuning('events'), from = eventSite(def, kind === 'delivery' ? 'a stall' : 'the crowd');
  if (Math.hypot(from.x - px, from.z - pz) > t.reachM || count <= 0) return [];
  const approach = o.road(px, pz, from.x, from.z);
  if (approach === null) return [];
  const pool = to.filter((s) => { const d = Math.hypot(s.x - from.x, s.z - from.z); return d >= t.tripMin && d <= t.tripMax; });
  const out: Offer[] = [], used = new Set<Site>();
  let id = o.nextId;
  for (let tries = 0; out.length < count && tries < t.tries * count && pool.length; tries++) {
    const b = pool[Math.floor(o.rand() * pool.length) % pool.length];
    if (used.has(b)) continue;
    used.add(b);
    const trip = o.road(from.x, from.z, b.x, b.z);
    if (trip === null || trip < 200) continue;
    const base = fareFor(kind, trip, o.taper ?? true);
    out.push({ id: id++, kind, from, to: b, approach, trip, fare: kind === 'delivery' ? sen(base * t.factor) : base, event: def.id });
  }
  return out;
}

/**
 * E12 x E13: a regular's contract order (`regular`, regulars.ts) to or from a running event's place gets the event's
 * factor on the contract's fare, held to `surge.max` times the plain delivery fare (the contract fare without its
 * `regulars.fareFactor`): x1.1 x 1.25 = x1.375 today, inside the x2 cap. Anything else, or no event there: unchanged.
 */
export function eventOrder(o: Offer, list: readonly EventPlace[]): Offer {
  if (o.regular === undefined || o.event || o.kind !== 'delivery') return o;
  const ev = toOrFrom(o, list);
  if (!ev) return o;
  const plain = o.fare / tuning('regulars').fareFactor;
  return { ...o, fare: sen(Math.min(o.fare * eventFactor(), plain * tuning('surge').max)), event: ev.id };
}

/** The event place of an id (the offer's `event`). */
export const eventById = (id: string | undefined): EventPlace | undefined => (id ? BY_ID.get(id) : undefined);
