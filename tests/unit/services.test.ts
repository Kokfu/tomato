// E1-prep: the rules behind services.json (tools/generate-world/services.ts) and the generated file itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RouteGraph, GRAPH_VERSION, EDGE_TUNNEL } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import {
  ROAD_MAX_M, SERVICE_GROUPS, dedupe, encodeServices, isDuplicate, mainComponent, namesMatch, nearPublicRoad, osmGroups,
  overtureGroups, streetAt, terraceStreets,
} from '../../tools/generate-world/services.ts';
import type { Candidate, ServicesFile } from '../../tools/generate-world/services.ts';

test('OpenStreetMap tags map to service groups', () => {
  const none: Record<string, string>[] = [{ amenity: 'car_wash' }, { man_made: 'pier' }, { building: 'house' }, { shop: 'shoes' }];
  assert.deepEqual(osmGroups({ amenity: 'fuel' }), ['fuel']);
  for (const shop of ['car_repair', 'tyres', 'car_parts']) assert.deepEqual(osmGroups({ shop }), ['car_workshop']);
  assert.deepEqual(osmGroups({ shop: 'motorcycle_repair' }), ['moto_workshop']);
  assert.deepEqual(osmGroups({ shop: 'car' }), ['car_dealer']);
  assert.deepEqual(osmGroups({ shop: 'motorcycle' }), ['moto_dealer']);
  assert.deepEqual(osmGroups({ shop: 'clothes' }), ['clothes']);
  assert.deepEqual(osmGroups({ building: 'apartments' }), ['flats']);
  for (const shop of ['hardware', 'doityourself']) assert.deepEqual(osmGroups({ shop }), ['cargo']);
  // (E4b: a marketplace is a cargo source and, on its own, a market of the dawn run)
  assert.deepEqual(osmGroups({ amenity: 'marketplace' }), ['cargo', 'market']);
  assert.deepEqual(osmGroups({ amenity: 'post_office' }), ['courier']);
  assert.deepEqual(osmGroups({ amenity: 'ferry_terminal' }), ['jetty']);
  // E3c: bus stops, the pole and the platform (a platform only when it is for buses)
  assert.deepEqual(osmGroups({ highway: 'bus_stop' }), ['bus_stop']);
  assert.deepEqual(osmGroups({ highway: 'bus_stop', public_transport: 'platform', bus: 'yes' }), ['bus_stop']);
  assert.deepEqual(osmGroups({ public_transport: 'platform', bus: 'yes' }), ['bus_stop']);
  assert.deepEqual(osmGroups({ public_transport: 'platform', railway: 'platform' }), []);
  assert.deepEqual(osmGroups({ shop: 'car;car_repair' }), ['car_workshop', 'car_dealer']);
  assert.deepEqual(osmGroups({ amenity: 'fuel', disused: 'yes' }), []);
  for (const tags of none) assert.deepEqual(osmGroups(tags), []);
  assert.deepEqual(osmGroups(undefined), []);
});

test('Overture categories map to service groups', () => {
  assert.deepEqual(overtureGroups('gas_station'), ['fuel']);
  assert.deepEqual(overtureGroups('fueling_station'), ['fuel']);
  assert.deepEqual(overtureGroups('tire_dealer_and_repair'), ['car_workshop']);
  assert.deepEqual(overtureGroups('auto_detailing'), ['paint']);
  assert.deepEqual(overtureGroups('used_auto_dealer'), ['car_dealer']);
  assert.deepEqual(overtureGroups('fashion_boutique'), ['clothes']);
  assert.deepEqual(overtureGroups('freight_and_cargo_service'), ['cargo', 'courier']);
  assert.deepEqual(overtureGroups('post_office'), ['courier']);
  assert.deepEqual(overtureGroups('public_market'), ['cargo', 'market']);
  for (const c of ['car_wash', 'auto_parts_store', 'automotive_service', 'jewelry_store', 'warehouse_club_store', undefined]) assert.deepEqual(overtureGroups(c), []);
});

const cand = (id: string, x: number, o: Partial<Candidate> = {}): Candidate => ({ id, src: id.startsWith('osm') ? 'osm' : 'overture', group: 'clothes', x, z: 0, ...o });

test('de-duplication: distance, source and name', () => {
  assert.ok(isDuplicate(cand('osm:a', 0), cand('osm:b', 11)));
  assert.ok(!isDuplicate(cand('osm:a', 0), cand('osm:b', 13)));
  assert.ok(isDuplicate(cand('osm:a', 0), cand('overture:b', 29)));
  assert.ok(!isDuplicate(cand('osm:a', 0), cand('overture:b', 31)));
  assert.ok(isDuplicate(cand('osm:a', 0, { name: 'Wong Hardware Sdn Bhd' }), cand('overture:b', 90, { name: 'Wong Hardware' })));
  assert.ok(!isDuplicate(cand('osm:a', 0, { name: 'Wong Hardware' }), cand('overture:b', 110, { name: 'Wong Hardware' })));
  assert.ok(!isDuplicate(cand('osm:a', 0), cand('overture:b', 1, { group: 'cargo' })), 'two groups are two entries');
  assert.ok(!isDuplicate(cand('osm:a', 0, { group: 'flats', name: 'Block A' }), cand('osm:b', 5, { group: 'flats', name: 'Block A' })));
  assert.ok(!namesMatch(undefined, 'x'));
  assert.ok(!namesMatch('Shop', 'Kedai'), 'names made only of generic words never match');
});

test('de-duplication: petrol stations of two companies stay two', () => {
  const fuel = (id: string, x: number, name?: string) => cand(id, x, { group: 'fuel', name });
  assert.ok(isDuplicate(fuel('osm:a', 0, 'Shell'), fuel('overture:b', 55, 'Shell')));
  assert.ok(isDuplicate(fuel('osm:a', 0), fuel('overture:b', 55, 'Shell')));
  assert.ok(!isDuplicate(fuel('osm:a', 0, 'Shell Jalan Astana'), fuel('overture:b', 40, 'PETRONAS Station')));
  assert.ok(!isDuplicate(fuel('osm:a', 0, 'Petron'), fuel('osm:b', 40, 'Petronas')));
  assert.ok(isDuplicate(fuel('osm:a', 0, 'Shell'), fuel('overture:b', 9, 'Petronas')), 'one forecourt');
});

test('de-duplication keeps OpenStreetMap first, then the most confident, whatever the input order', () => {
  const list = [cand('overture:low', 0, { conf: 0.8 }), cand('overture:high', 5, { conf: 0.99 }), cand('osm:way/1', 100)];
  const ids = (c: Candidate[]) => c.map((x) => x.id);
  assert.deepEqual(ids(dedupe(list)), ['osm:way/1', 'overture:high']);
  assert.deepEqual(ids(dedupe([...list].reverse())), ['osm:way/1', 'overture:high']);
});

// A residential street along z = 0 (named), a service lane at z = 200, a tunnel at z = 400 and a separate short road.
const road: GraphFile = {
  v: GRAPH_VERSION, scale: 1, bounds: { minX: 0, maxX: 1000, minZ: 0, maxZ: 1000 }, types: ['residential', 'service', 'primary'], names: ['Jalan Satu', 'Jalan Dua'],
  nodes: [0, 0, 500, 0, 0, 200, 0, 400, 500, 400, 800, 800, 850, 800],
  edges: [0, 1, 0, 0, 0, 0, /**/ 0, 2, 1, 0, 1, 0, /**/ 2, 3, 2, 0, -1, 0, /**/ 3, 4, 0, EDGE_TUNNEL, 1, 0, /**/ 5, 6, 0, 0, 1, 0],
  geom: [], ways: {},
};

test('road filter: an open public road of the main network within the limit', () => {
  const g = new RouteGraph(road), main = mainComponent(g);
  assert.ok(nearPublicRoad(g, main, 250, ROAD_MAX_M));
  assert.ok(!nearPublicRoad(g, main, 250, ROAD_MAX_M + 1));
  assert.ok(!nearPublicRoad(g, main, 250, 420), 'a tunnel is not a place to stop');
  assert.ok(!nearPublicRoad(g, main, 825, 800), 'a road cut off from the main network');
  assert.equal(streetAt(g, main, 250, 70), 'Jalan Satu');
  assert.equal(streetAt(g, main, 250, 90), null);
  assert.equal(streetAt(g, main, 5, 100, 80, 'residential'), null, 'service roads never name a street');
});

test('terrace streets: one real footprint per street with enough of them', () => {
  const row = (street: string, ...xs: number[]) => xs.map((x) => ({ x, z: 0, street }));
  const houses = [...row('Lorong B', 0, 10, 20, 200), ...row('Lorong A', 5, 6, 7)];
  assert.deepEqual(terraceStreets(houses, 4), [{ x: 10, z: 0, street: 'Lorong B' }]);
  assert.deepEqual(terraceStreets([...houses].reverse(), 4), [{ x: 10, z: 0, street: 'Lorong B' }]);
  assert.deepEqual(terraceStreets(houses, 3).map((h) => h.street), ['Lorong A', 'Lorong B']);
});

test('encoding: fixed order, whole metres, only the streets used', () => {
  const sites = [
    { x: 10.4, z: -0.2, group: 'jetty' as const, street: null },
    { x: 3.6, z: 2, group: 'fuel' as const, street: 'Jalan B' },
    { x: -1, z: 2, group: 'fuel' as const, street: 'Jalan A' },
  ];
  const out = encodeServices(sites);
  assert.deepEqual(out.streets, ['Jalan A', 'Jalan B']);
  assert.deepEqual(out.sites, [-1, 2, 0, 0, 4, 2, 0, 1, 10, 0, SERVICE_GROUPS.indexOf('jetty'), -1]);
  assert.equal(JSON.stringify(encodeServices([...sites].reverse())), JSON.stringify(out));
});

test('services.json: positions, groups and street indexes only, every place by a public road, under 30 kB', () => {
  const DATA = 'public/data/kuching';
  const text = readFileSync(`${DATA}/services.json`, 'utf8');
  assert.ok(Buffer.byteLength(text) < 30_000);
  const file = JSON.parse(text) as ServicesFile;
  assert.deepEqual(Object.keys(file), ['v', 'groups', 'streets', 'sites']);
  assert.deepEqual(file.groups, [...SERVICE_GROUPS]);
  assert.equal(file.sites.length % 4, 0);
  const g = new RouteGraph(JSON.parse(readFileSync(`${DATA}/drive-graph.json`, 'utf8'))), main = mainComponent(g);
  const mapped = new Set(g.names), count = new Array<number>(SERVICE_GROUPS.length).fill(0);
  for (const s of file.streets) assert.ok(mapped.has(s), `${s} is a mapped road name`);
  for (let i = 0; i < file.sites.length; i += 4) {
    const [x, z, group, street] = file.sites.slice(i, i + 4);
    assert.ok(Number.isInteger(x) && Number.isInteger(z) && group >= 0 && group < SERVICE_GROUPS.length);
    assert.ok(Number.isInteger(street) && street >= -1 && street < file.streets.length);
    // positions are rounded to whole metres after the filter, hence the 1 m of slack
    assert.ok(g.snap(x, z, ROAD_MAX_M + 1).some((s) => s.component === main), `place at ${x}, ${z} is by a road`);
    count[group]++;
  }
  for (const [i, n] of count.entries()) assert.ok(n > 0, `${SERVICE_GROUPS[i]} has places`);
});
