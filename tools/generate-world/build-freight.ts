// E14 (PLAN_ECONOMY.md): the places of lorry freight, as one small file the game bundles, src/play/freightSites.json.
// Where a load is picked up (src/play/freight.ts FREIGHT_FROM):
//   - port: the roads in from the ports beyond the map's box. Pending, Senari and the Demak Laut industrial area all lie
//     east of the data box, so a haul from them is handed over where their road comes into the map (GATES below): the
//     mapped road's end nearest the box's edge, `GATE_IN_M` metres in along it;
//   - estate: OSM industrial land (landuse=industrial, building=industrial);
//   - yard: Overture freight and cargo services (the forwarders along Jalan Pending, the airport's cargo sheds);
//   - factory: Overture manufacturers and industrial companies.
// Where it goes (FREIGHT_TO): Overture warehouses and wholesalers; OSM building sites (landuse=construction,
// building=construction); builders' merchants (Overture building_supply_store, OSM shop=doityourself); OSM markets.
// Every place is moved onto the nearest road of the main drive network a lorry can stop on (no alley, no service road),
// so a run's arrival point is on the road. No name is written: only position, group, street, and for a port road the
// place it comes in from.
// Usage: node tools/generate-world/build-freight.ts   (reads data-src/osm, data-src/overture and the drive graph)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { DATA_BBOX, DATA_ROOT, SPAWN_GEO } from '../../src/world/config.ts';
import { geoToWorld } from '../../src/world/GeoProjection.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import { cleanRing, isClosedWay, project } from './osm.ts';
import type { OsmEl } from './osm.ts';
import { ringCentroid } from './overture.ts';
import { mainComponent } from './services.ts';
import { FREIGHT_GROUPS } from '../../src/play/sites.ts';
import type { FreightGroup } from '../../src/play/sites.ts';
import type { FreightFile } from '../../src/play/freight.ts';

const ROOT = `public/${DATA_ROOT}`, OUT = 'src/play/freightSites.json';
const OSM_WAYS = 'data-src/osm/kuching.json', OSM_POIS = 'data-src/osm/pois.json', OVERTURE = 'data-src/overture/places.geojsonl';
for (const f of [OSM_WAYS, OSM_POIS, OVERTURE, `${ROOT}/drive-graph.json`]) if (!existsSync(f)) throw new Error(`${f} is missing: run npm run data:fetch and data:graph first`);

/**
 * The roads in from the ports. `road`: the mapped name of the road that leaves the box toward them; `from`: what the
 * job says the load comes in from. Kuching Port's Pending terminal is on Jalan Pending; Senari and Demak Laut are east
 * along Jalan Bako (owner's decision, 2026-12-13: hand-over points on the real roads, the ports themselves off the map).
 */
export const GATES: readonly { road: string; from: string }[] = [
  { road: 'Jalan Pending', from: 'Pending' },
  { road: 'Jalan Bako', from: 'Senari and Demak Laut' },
];
/**
 * How far in along the road from the box's edge a port road's hand-over point is at least (m): room to stop and turn.
 * Further in where the road there is one carriageway of a pair (the point must be reached from the city and left for
 * it, by the game's own route search), in steps of `GATE_STEP_M`, at most `GATE_MAX_M`.
 */
const GATE_IN_M = 90, GATE_STEP_M = 30, GATE_MAX_M = 2500;
/** Overture confidence kept for these few categories (lower than the services' 0.75: each is checked onto a road). */
const MIN_CONFIDENCE = 0.7;
/** How far (m) a mapped point, or the centre of a mapped area, may be from the road it is moved onto. */
const POINT_ROAD_M = 80, AREA_ROAD_M = 250;
/** Two places of one group closer than this (m) are one place. */
const SAME_M = 150;

const OVERTURE_GROUPS: Record<string, FreightGroup> = {
  freight_and_cargo_service: 'yard',
  manufacturer: 'factory', industrial_company: 'factory', industrial_equipment_manufacturer: 'factory',
  storage_facility: 'warehouse', wholesale_grocer: 'warehouse', meat_wholesaler: 'warehouse',
  building_supply_store: 'merchant',
};
function osmGroup(t: Record<string, string> | undefined): FreightGroup | null {
  if (!t) return null;
  if (t.landuse === 'industrial' || t.building === 'industrial') return 'estate';
  if (t.landuse === 'construction' || t.building === 'construction') return 'site';
  if (t.shop === 'doityourself') return 'merchant';
  if (t.amenity === 'marketplace') return 'market';
  return null;
}

const graph = new RouteGraph(JSON.parse(readFileSync(`${ROOT}/drive-graph.json`, 'utf8')));
const main = mainComponent(graph);
/** A road a lorry can stop on: a public stopping road, no alley, no living street or track. */
const lorryRoad = (e: number) => isStoppingEdge(graph, e) && !graph.isAlley(e) && !['living_street', 'track', 'pedestrian'].includes(graph.typeOf(e));
const named = (e: number) => lorryRoad(e) && !!graph.nameOf(e);

interface Place { id: string; group: FreightGroup; x: number; z: number; street: string | null; port: string | null }
/** The point on the nearest lorry road of the main network within `max` metres, and its street; null when none. */
function onRoad(x: number, z: number, max: number): { x: number; z: number; street: string | null } | null {
  const s = graph.snap(x, z, max, undefined, lorryRoad).find((q) => q.component === main);
  if (!s) return null;
  const n = graph.snap(s.x, s.z, 80, undefined, named).find((q) => q.component === main);
  return { x: s.x, z: s.z, street: n ? graph.nameOf(n.edge) ?? null : null };
}

const inBbox = (lat: number, lon: number) => lat >= DATA_BBOX.south && lat <= DATA_BBOX.north && lon >= DATA_BBOX.west && lon <= DATA_BBOX.east;
const found: Place[] = [];
let dropped = 0;
const add = (id: string, group: FreightGroup, x: number, z: number, max: number) => {
  const r = onRoad(x, z, max);
  if (!r) { dropped++; return; }
  found.push({ id, group, x: r.x, z: r.z, street: r.street, port: null });
};

// ---- the port roads: the named road's end nearest the box's edge, then GATE_IN_M in along it
const b = graph.bounds;
// (routes as the game searches them: Play's offers and GPS)
const route = (ax: number, az: number, bx: number, bz: number) => graph.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: (e) => isStoppingEdge(graph, e) });
const [cx, cz] = geoToWorld(SPAWN_GEO.lat, SPAWN_GEO.lon), gateIn = new Map<string, number>();
const edgeGap = (n: number) => Math.min(graph.nx[n] - b.minX, b.maxX - graph.nx[n], graph.nz[n] - b.minZ, b.maxZ - graph.nz[n]);
for (const gate of GATES) {
  const edges: number[] = [];
  for (let e = 0; e < graph.edgeCount; e++) if (graph.nameOf(e) === gate.road && graph.comp[graph.ea[e]] === main) edges.push(e);
  if (!edges.length) throw new Error(`no mapped road ${gate.road} on the main network`);
  let start = -1;
  for (const e of edges) for (const n of [graph.ea[e], graph.eb[e]]) if (start < 0 || edgeGap(n) < edgeGap(start)) start = n;
  if (edgeGap(start) > 200) throw new Error(`${gate.road} does not reach the box's edge (${edgeGap(start).toFixed(0)} m from it)`);
  // (the road's own edges in from the edge, as one line of points)
  const line: [number, number][] = [[graph.nx[start], graph.nz[start]]];
  for (let node = start, prev = -1, walked = 0; walked < GATE_MAX_M;) {
    const e = [...graph.edgesAt(node)].find((q) => q !== prev && graph.nameOf(q) === gate.road);
    if (e === undefined) break;
    const p = graph.epts[e], fwd = graph.ea[e] === node, pts: [number, number][] = [];
    for (let i = 0; i < p.length; i += 2) pts.push([p[i], p[i + 1]]);
    if (!fwd) pts.reverse();
    line.push(...pts.slice(1));
    walked += graph.elen[e];
    prev = e; node = fwd ? graph.eb[e] : graph.ea[e];
  }
  const along = (m: number): [number, number] | null => {
    for (let i = 1, left = m; i < line.length; i++) {
      const d = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      if (d >= left) { const t = left / d; return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]; }
      left -= d;
    }
    return null;
  };
  // (the first point both reached from the city's centre and left for it)
  let at: [number, number] | null = null, inM = GATE_IN_M;
  for (; inM <= GATE_MAX_M && !at; inM += GATE_STEP_M) {
    const q = along(inM);
    if (!q) break;
    if (route(cx, cz, q[0], q[1]) && route(q[0], q[1], cx, cz)) at = q;
  }
  if (!at) throw new Error(`${gate.road}: no point within ${GATE_MAX_M} m of the box's edge is both reached from the city and left for it`);
  found.push({ id: `gate:${gate.road}`, group: 'port', x: at[0], z: at[1], street: gate.road, port: gate.from });
  gateIn.set(gate.from, inM - GATE_STEP_M);
}

// ---- OpenStreetMap: industrial land, building sites, builders' merchants, markets
const seen = new Set<string>();
for (const file of [OSM_POIS, OSM_WAYS]) {
  for (const el of JSON.parse(readFileSync(file, 'utf8')).elements as (OsmEl & { center?: { lat: number; lon: number } })[]) {
    const id = `osm:${el.type}/${el.id}`, group = osmGroup(el.tags);
    if (!group || seen.has(id)) continue;
    seen.add(id);
    const point = el.lat !== undefined ? { lat: el.lat, lon: el.lon! } : el.center;
    if (point) { if (inBbox(point.lat, point.lon)) { const [x, z] = geoToWorld(point.lat, point.lon); add(id, group, x, z, POINT_ROAD_M); } continue; }
    if (!el.geometry?.length) continue;
    const pts = project(el.geometry), [x, z] = ringCentroid(isClosedWay(el) ? cleanRing(pts) : pts);
    add(id, group, x, z, AREA_ROAD_M);
  }
}

// ---- Overture Maps Places: freight yards, factories, warehouses and wholesalers, builders' merchants
for (const line of readFileSync(OVERTURE, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const f = JSON.parse(line), p = f.properties ?? {};
  const [lon, lat] = f.geometry?.coordinates ?? [];
  const group = OVERTURE_GROUPS[p.taxonomy?.primary ?? p.categories?.primary ?? p.basic_category ?? ''];
  if (!group || lat === undefined || !inBbox(lat, lon) || (p.operating_status && p.operating_status !== 'open') || (p.confidence ?? 0) < MIN_CONFIDENCE) continue;
  const [x, z] = geoToWorld(lat, lon);
  add(`overture:${f.id ?? p.id}`, group, x, z, POINT_ROAD_M);
}

// ---- one place per group within SAME_M (the port roads first, then by id: the same file every run)
found.sort((a, c) => FREIGHT_GROUPS.indexOf(a.group) - FREIGHT_GROUPS.indexOf(c.group) || (a.id < c.id ? -1 : a.id > c.id ? 1 : 0));
const kept: Place[] = [];
for (const p of found) if (!kept.some((q) => q.group === p.group && Math.hypot(q.x - p.x, q.z - p.z) < SAME_M)) kept.push(p);
// (a place a haul cannot reach from the city, or leave for it, by the game's route search is left out: a one-way end)
const stuck = kept.filter((p) => !route(cx, cz, p.x, p.z) || !route(p.x, p.z, cx, cz));
for (const p of stuck) kept.splice(kept.indexOf(p), 1);

// ---- the file: whole metres, a fixed order, only the streets and ports used
kept.sort((a, c) => FREIGHT_GROUPS.indexOf(a.group) - FREIGHT_GROUPS.indexOf(c.group) || Math.round(a.x) - Math.round(c.x) || Math.round(a.z) - Math.round(c.z));
const streets = [...new Set(kept.flatMap((p) => (p.street ? [p.street] : [])))].sort();
const ports = [...new Set(kept.flatMap((p) => (p.port ? [p.port] : [])))].sort();
const out: FreightFile = {
  v: 1, groups: FREIGHT_GROUPS, streets, ports,
  sites: kept.flatMap((p) => [Math.round(p.x) || 0, Math.round(p.z) || 0, FREIGHT_GROUPS.indexOf(p.group), p.street ? streets.indexOf(p.street) : -1, p.port ? ports.indexOf(p.port) : -1]),
};
writeFileSync(OUT, `${JSON.stringify(out)}\n`);
const count = Object.fromEntries(FREIGHT_GROUPS.map((g) => [g, kept.filter((p) => p.group === g).length]));
console.log(`${OUT}: ${kept.length} places (${found.length} on a road before merging, ${dropped} too far from a lorry road, ${stuck.length} cut off)`, count);
for (const p of kept.filter((q) => q.group === 'port')) console.log(`  the road in from ${p.port}: ${p.street} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}, ${gateIn.get(p.port!)} m in from the box's edge`);
if (stuck.length) console.warn(`left out, not both reached from and left for the city by road: ${stuck.map((p) => `${p.group} ${p.street ?? ''} (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`).join('; ')}`);
