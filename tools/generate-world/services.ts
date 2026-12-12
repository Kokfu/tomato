// E1-prep (PLAN_ECONOMY.md): the pure rules behind public/data/kuching/services.json, the places where money can be
// spent or picked up: which mapped categories belong to which group, which entries are one place listed twice, which
// can be reached by road and which streets count as terrace streets. No file access (build-services.ts does that).
//
// Only mapped categories decide a group; names are read to recognise a place listed twice and are never written.
import { isStoppingEdge } from '../../src/ui/Router.ts';
import type { RouteGraph } from '../../src/ui/Router.ts';
import { normName } from '../../src/world/places/associate.ts';

// (E1a: the group list and the file's type are shared with the game, in src/play/services.ts)
import { SERVICE_GROUPS } from '../../src/play/services.ts';
import type { ServiceGroup, ServicesFile } from '../../src/play/services.ts';
export { SERVICE_GROUPS };
export type { ServiceGroup, ServicesFile };

/** Overture confidence below which a place is not used (the same limit as the place files, build-places.ts). */
export const MIN_CONFIDENCE = 0.75;
/** A place is kept only this close (m) to an open public road of the main road network (the same as jobs.json). */
export const ROAD_MAX_M = 60;
/** The street of a place is the nearest named public road within this distance (m), as Play.street() does. */
export const STREET_MAX_M = 80;
/** A residential street is a terrace street when at least this many terrace footprints stand on it. */
export const TERRACE_MIN_HOUSES = 4;

// ---- category mapping --------------------------------------------------------------------------------------------

const OSM_RULES: readonly [key: string, values: string, group: ServiceGroup][] = [
  ['amenity', 'fuel', 'fuel'],
  ['shop', 'car_repair tyres car_parts', 'car_workshop'],
  ['shop', 'motorcycle_repair', 'moto_workshop'],
  ['shop', 'car', 'car_dealer'],
  ['shop', 'motorcycle', 'moto_dealer'],
  ['shop', 'clothes', 'clothes'],
  ['building', 'apartments', 'flats'],
  ['shop', 'hardware doityourself', 'cargo'],
  ['amenity', 'marketplace', 'cargo'],
  ['amenity', 'post_office', 'courier'],
  ['amenity', 'ferry_terminal', 'jetty'],
  ['shop', 'mall department_store', 'mall'],
  // E3c: bus stops (data-src/osm/street.json: highway=bus_stop nodes, and public_transport=platform nodes with bus=yes)
  ['highway', 'bus_stop', 'bus_stop'],
  ['public_transport', 'platform', 'bus_stop'],
  // E4b: marketplaces again, on their own, for the dawn market run (they stay in `cargo` too)
  ['amenity', 'marketplace', 'market'],
  // E8b: car rental offices, where an owned vehicle is rented out
  ['amenity', 'car_rental', 'car_rental'],
];

/** The groups of an OpenStreetMap element by its tags (a tag may list several values, "car;car_repair"). */
export function osmGroups(tags: Record<string, string> | undefined): ServiceGroup[] {
  if (!tags || tags.disused === 'yes' || tags.abandoned === 'yes') return [];
  const out: ServiceGroup[] = [];
  for (const [key, values, group] of OSM_RULES) {
    const wanted = values.split(' ');
    if (tags[key]?.split(';').some((v) => wanted.includes(v.trim())) && !out.includes(group)) out.push(group);
  }
  // (E3c: a platform is a bus stop only when it is one for buses)
  if (out.includes('bus_stop') && tags.highway !== 'bus_stop' && tags.bus !== 'yes') out.splice(out.indexOf('bus_stop'), 1);
  return out;
}

const OVERTURE_RULES: readonly [categories: string, group: ServiceGroup][] = [
  ['gas_station fueling_station', 'fuel'],
  ['automotive_repair tire_dealer_and_repair', 'car_workshop'],
  ['motorcycle_repair', 'moto_workshop'],
  ['auto_detailing auto_body_shop', 'paint'],
  ['auto_dealer used_auto_dealer', 'car_dealer'],
  ['motorcycle_dealer', 'moto_dealer'],
  ['clothing_store fashion_boutique mens_clothing_store womens_clothing_store childrens_clothing_store', 'clothes'],
  ['hardware_store building_supply_store public_market freight_and_cargo_service', 'cargo'],
  ['post_office shipping_center freight_and_cargo_service', 'courier'],
  ['shopping_mall shopping_center department_store', 'mall'],
  ['public_market', 'market'],
  ['car_rental_service', 'car_rental'],
];

/** The groups of an Overture place category (the taxonomy's primary category, else the basic one). */
export function overtureGroups(category: string | undefined | null): ServiceGroup[] {
  if (!category) return [];
  return OVERTURE_RULES.filter(([cats]) => cats.split(' ').includes(category)).map(([, g]) => g);
}

// ---- de-duplication ----------------------------------------------------------------------------------------------

export interface Candidate {
  /** Stable source id: "osm:way/123", "overture:<uuid>". */
  id: string;
  src: 'osm' | 'overture';
  group: ServiceGroup;
  x: number;
  z: number;
  /** Used only to recognise the same place listed twice. */
  name?: string;
  conf?: number;
}

/** How close (m) two entries of a group must be to count as one place. */
export interface DedupeRule {
  /** Two entries of the same source. */
  same: number;
  /** One from each source (their positions disagree more). */
  cross: number;
  /** Entries with matching names (0 = names are not compared). */
  name: number;
}
const SHOPFRONT: DedupeRule = { same: 12, cross: 30, name: 100 };
export const DEDUPE_RULES: Record<ServiceGroup, DedupeRule> = {
  // a forecourt is large, and its two listings may sit on different pumps or on the shop
  fuel: { same: 60, cross: 60, name: 100 },
  car_workshop: SHOPFRONT, moto_workshop: SHOPFRONT, paint: SHOPFRONT, car_dealer: SHOPFRONT, moto_dealer: SHOPFRONT,
  clothes: SHOPFRONT, cargo: SHOPFRONT, courier: SHOPFRONT,
  // mapped building by building: neighbouring blocks with one name are still separate blocks
  flats: { same: 0, cross: 0, name: 0 },
  terrace: { same: 0, cross: 0, name: 0 },
  jetty: { same: 12, cross: 30, name: 0 },
  // a mall is a whole block: its listings (and a department store inside it) are one place
  mall: { same: 120, cross: 150, name: 300 },
  // a stop is often mapped twice (the pole and the platform), and the two sides of a road are one place to wait
  bus_stop: { same: 40, cross: 40, name: 0 },
  // a market hall or a row of stalls is mapped as one area, and its listings sit anywhere on it
  market: { same: 60, cross: 80, name: 200 },
  car_rental: SHOPFRONT,
};

/** True when the two names are the same business name (as build-places.ts matches Overture against OSM). */
export function namesMatch(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  const p = normName(a), q = normName(b);
  if (!p || !q) return false;
  return p === q || (p.length > 4 && q.length > 4 && (p.includes(q) || q.includes(p)));
}

/** Petrol companies as their mapped names spell them: two listings of different companies are two stations. */
const FUEL_COMPANIES = /\b(petronas|petron|petros|shell|caltex|bhp)\b/i;
/** Below this distance (m) even two different company names are one forecourt (a station that changed hands). */
export const FUEL_SAME_SPOT_M = 15;
function otherCompany(a: Candidate, b: Candidate): boolean {
  const p = a.name?.match(FUEL_COMPANIES)?.[1].toLowerCase(), q = b.name?.match(FUEL_COMPANIES)?.[1].toLowerCase();
  return !!p && !!q && p !== q;
}

export function isDuplicate(a: Candidate, b: Candidate): boolean {
  if (a.group !== b.group) return false;
  if (a.id === b.id) return true;
  const rule = DEDUPE_RULES[a.group], d = Math.hypot(a.x - b.x, a.z - b.z);
  if (a.group === 'fuel' && d >= FUEL_SAME_SPOT_M && otherCompany(a, b)) return false;
  if (d < (a.src === b.src ? rule.same : rule.cross)) return true;
  return d < rule.name && namesMatch(a.name, b.name);
}

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * One entry per place: OpenStreetMap entries are taken first, then Overture by falling confidence (ties by id), and
 * an entry that duplicates one already taken is dropped. The result does not depend on the input order.
 */
export function dedupe(candidates: readonly Candidate[]): Candidate[] {
  const order = [...candidates].sort((a, b) =>
    (a.src === b.src ? 0 : a.src === 'osm' ? -1 : 1) || (b.conf ?? 0) - (a.conf ?? 0) || byText(a.id, b.id) || byText(a.group, b.group));
  const kept = new Map<ServiceGroup, Candidate[]>();
  const out: Candidate[] = [];
  for (const c of order) {
    let list = kept.get(c.group);
    if (!list) kept.set(c.group, (list = []));
    if (list.some((k) => isDuplicate(k, c))) continue;
    list.push(c);
    out.push(c);
  }
  return out;
}

// ---- roads -------------------------------------------------------------------------------------------------------

/** The largest connected part of the drive graph by edge length. */
export function mainComponent(g: RouteGraph): number {
  const size = new Map<number, number>();
  for (let e = 0; e < g.edgeCount; e++) size.set(g.comp[g.ea[e]], (size.get(g.comp[g.ea[e]]) ?? 0) + g.elen[e]);
  return [...size].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
}

/** True when a car can stop within ROAD_MAX_M of the point: an open public road of the main network. */
export function nearPublicRoad(g: RouteGraph, main: number, x: number, z: number): boolean {
  return g.snap(x, z, ROAD_MAX_M, undefined, (e) => isStoppingEdge(g, e)).some((s) => s.component === main);
}

/** The name of the nearest named public road (optionally of one road type), or null. */
export function streetAt(g: RouteGraph, main: number, x: number, z: number, maxDist = STREET_MAX_M, type?: string): string | null {
  const snap = g.snap(x, z, maxDist, undefined, (e) => isStoppingEdge(g, e) && !!g.nameOf(e) && (!type || g.typeOf(e) === type))
    .find((s) => s.component === main);
  return snap ? g.nameOf(snap.edge) ?? null : null;
}

// ---- terrace streets ---------------------------------------------------------------------------------------------

export interface House { x: number; z: number; street: string }

/**
 * One home place per terrace street: a street with at least `min` terrace footprints, placed at the footprint that is
 * closest to all the others (so it is always a real building, never a point between them).
 */
export function terraceStreets(houses: readonly House[], min = TERRACE_MIN_HOUSES): House[] {
  const by = new Map<string, House[]>();
  for (const h of houses) {
    const list = by.get(h.street);
    if (list) list.push(h); else by.set(h.street, [h]);
  }
  const out: House[] = [];
  for (const street of [...by.keys()].sort(byText)) {
    const list = by.get(street)!.sort((a, b) => a.x - b.x || a.z - b.z);
    if (list.length < min) continue;
    let best = list[0], bestSum = Infinity;
    for (const a of list) {
      let sum = 0;
      for (const b of list) sum += Math.hypot(a.x - b.x, a.z - b.z);
      if (sum < bestSum) { best = a; bestSum = sum; }
    }
    out.push(best);
  }
  return out;
}

// ---- output ------------------------------------------------------------------------------------------------------

export interface ServiceSite { x: number; z: number; group: ServiceGroup; street: string | null }

/** The file's content: whole metres, a fixed order (group, x, z) and only the street names that are used. */
export function encodeServices(sites: readonly ServiceSite[]): ServicesFile {
  const rows = sites.map((s) => ({ x: Math.round(s.x) || 0, z: Math.round(s.z) || 0, g: SERVICE_GROUPS.indexOf(s.group), street: s.street }));
  rows.sort((a, b) => a.g - b.g || a.x - b.x || a.z - b.z || byText(a.street ?? '', b.street ?? ''));
  const streets = [...new Set(rows.flatMap((r) => (r.street ? [r.street] : [])))].sort(byText);
  const index = new Map(streets.map((s, i) => [s, i]));
  return { v: 1, groups: SERVICE_GROUPS, streets, sites: rows.flatMap((r) => [r.x, r.z, r.g, r.street ? index.get(r.street)! : -1]) };
}
