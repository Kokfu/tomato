// E1a (PLAN_ECONOMY.md): the places to spend on as the game reads them (src/play/services.ts): reading services.json,
// the labels, the grid lookup behind the minimap's icons, and "Find the nearest..." (nearest by road).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';
import {
  FINDABLE, SERVICE_GROUPS, SERVICE_KINDS, ServiceGrid, describeService, nearestByRoad, nearestStraight, parseServices,
} from '../../src/play/services.ts';
import type { ServicePlace } from '../../src/play/services.ts';
import { SERVICE_GROUPS as TOOL_GROUPS } from '../../tools/generate-world/services.ts';

const D = new URL('../../public/data/kuching/', import.meta.url);
const read = (f: string) => JSON.parse(readFileSync(new URL(f, D), 'utf8'));

const small = { v: 1, groups: ['fuel', 'clothes', 'spaceport'], streets: ['Jalan Tun Razak', 'Jalan Padungan'], sites: [10, 20, 0, 0, -5, 7, 1, -1, 3, 3, 2, 1, 40, -40, 0, 1] };

test('services.json is read strictly; unknown groups are skipped; a missing street is empty', () => {
  const s = parseServices(small);
  assert.deepEqual(s.places.map((p) => [p.i, p.x, p.z, p.group, p.street]), [
    [0, 10, 20, 'fuel', 'Jalan Tun Razak'], [1, -5, 7, 'clothes', ''], [3, 40, -40, 'fuel', 'Jalan Padungan'],
  ]);
  assert.deepEqual(s.byGroup.get('fuel')!.map((p) => p.i), [0, 3]);
  for (const bad of [null, {}, { ...small, v: 2 }, { ...small, sites: [1, 2, 3] }, { ...small, sites: [1, 2, 0.5, 0] }, { ...small, sites: [1, Number.NaN, 0, 0] }]) {
    assert.throws(() => parseServices(bad));
  }
});

test('the generator and the game share one group list', () => {
  assert.equal(TOOL_GROUPS, SERVICE_GROUPS);
  for (const g of SERVICE_GROUPS) assert.equal(SERVICE_KINDS[g].group, g);
  assert.ok(!FINDABLE.includes('terrace'));
});

test('a place is labelled by its category and mapped street only', () => {
  assert.equal(describeService({ group: 'fuel', street: 'Jalan Tun Razak' }), 'a petrol station, Jalan Tun Razak');
  assert.equal(describeService({ group: 'fuel', street: '' }), 'a petrol station');
  assert.equal(describeService({ group: 'courier', street: 'Jalan Padungan' }), 'a post office or courier depot, Jalan Padungan');
  for (const g of SERVICE_GROUPS) assert.match(SERVICE_KINDS[g].one, /^(a |terrace)/);
});

/** Places scattered over a few km, in a fixed pseudo-random pattern. */
function scatter(n: number, seed = 1): ServicePlace[] {
  let s = seed;
  const r = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  return Array.from({ length: n }, (_, i) => ({ i, x: Math.round(r() * 6000 - 3000), z: Math.round(r() * 5000 - 2000), group: FINDABLE[i % FINDABLE.length], street: '' }));
}

test('the grid lookup finds the same places as a full search, nearest first, at most max', () => {
  const places = scatter(900), grid = new ServiceGrid(places, 200), out: ServicePlace[] = [];
  const queries = scatter(60, 7).map((p) => [p.x, p.z] as const).concat([[-3000, -2000], [3100, 3100], [0, 0], [99999, 0]]);
  for (const [x, z] of queries) for (const r of [50, 400, 900]) for (const max of [5, 24, 1000]) {
    const n = grid.near(x, z, r, out, max);
    const want = places.map((p) => ({ p, d: Math.hypot(p.x - x, p.z - z) })).filter((q) => q.d <= r).sort((a, b) => a.d - b.d).slice(0, max);
    assert.equal(n, want.length);
    assert.deepEqual(out.map((p) => Math.hypot(p.x - x, p.z - z)), want.map((q) => q.d), `at ${x},${z} r ${r} max ${max}`);
  }
  // the same array is reused: its old content is replaced
  grid.near(99999, 0, 10, out);
  assert.equal(out.length, 0);
  assert.equal(new ServiceGrid([]).near(0, 0, 100, out), 0);
});

test('nearestStraight sorts by straight-line distance', () => {
  const places = parseServices(small).byGroup.get('fuel')!;
  assert.deepEqual(nearestStraight(places, 35, -30, 5).map((c) => [c.place.i, Math.round(c.d)]), [[3, 11], [0, 56]]);
  assert.deepEqual(nearestStraight(places, 0, 0, 1).map((c) => c.place.i), [0]);
});

test('the nearest by road: the shortest road wins, unreachable places are skipped, and the search stops early', async () => {
  const c = [{ id: 'a', d: 100 }, { id: 'b', d: 150 }, { id: 'c', d: 400 }, { id: 'd', d: 900 }];
  const asked: string[] = [];
  const road = (lens: Record<string, number | null>) => (x: { id: string }) => { asked.push(x.id); return lens[x.id]; };
  // a is far round by road; b is nearer by road; c's straight line (400) is beyond b's road (300): not asked
  let r = await nearestByRoad(c, road({ a: 800, b: 300, c: 420, d: 950 }));
  assert.deepEqual([r?.best.id, r?.length, r?.routes, asked], ['b', 300, 2, ['a', 'b']]);
  // no road to a: b wins
  asked.length = 0;
  r = await nearestByRoad(c, road({ a: null, b: 160, c: 500, d: 1000 }));
  assert.deepEqual([r?.best.id, asked], ['b', ['a', 'b']]);
  // at most maxRoutes are asked; nothing reachable: null
  asked.length = 0;
  assert.equal(await nearestByRoad(c, road({ a: null, b: null, c: null, d: null }), 3), null);
  assert.deepEqual(asked, ['a', 'b', 'c']);
  assert.equal(await nearestByRoad([], road({})), null);
  // an asynchronous road (one a frame in the game)
  r = await nearestByRoad(c, (x) => Promise.resolve(x.id === 'a' ? 120 : 1e4));
  assert.deepEqual([r?.best.id, r?.routes], ['a', 1]);
});

test('the generated file: every kind on the phone is mapped, and the nearest petrol station from the start is reached by road', async () => {
  const s = parseServices(read('services.json'));
  // 913 on E1b's map; 940 after the merge with S1's grown map; 982 with E3a's 42 malls; 1,024 with E3c's 42 bus stops;
  // 1,029 with E4b's 5 markets; 1,033 with E8b's 4 car rental offices (appended: every older place keeps its index)
  assert.equal(s.places.length, 1033);
  assert.deepEqual(s.byGroup.get('car_rental')?.map((p) => p.i), [1029, 1030, 1031, 1032]);
  assert.ok(!FINDABLE.includes('car_rental'), 'car rental offices are on the phone list and the minimap only with the rental flag (Play.findable)');
  assert.equal(s.byGroup.get('market')?.length, 5);
  assert.ok(!FINDABLE.includes('market'), 'markets are the dawn market run only (they are findable as cargo places)');
  assert.equal(s.byGroup.get('mall')?.length, 42);
  assert.equal(s.byGroup.get('bus_stop')?.length, 42);
  assert.ok(!FINDABLE.includes('mall'), 'malls only raise the e-hail surge: not on the phone list or the minimap');
  assert.ok(!FINDABLE.includes('bus_stop'), 'bus stops are e-hail hot spots only: not on the phone list or the minimap');
  // (E3c: the bus stops come last, so every older place keeps its index; each stands on a named street)
  assert.ok(s.byGroup.get('bus_stop')!.every((p) => p.i >= 982 && p.street));
  for (const g of FINDABLE) assert.ok((s.byGroup.get(g)?.length ?? 0) > 0, g);
  assert.ok(s.places.filter((p) => p.street).length >= 920);

  const g = new RouteGraph(read('drive-graph.json') as GraphFile);
  const stopping = (e: number) => isStoppingEdge(g, e);
  const { x, z } = CAR_START;
  const cands = nearestStraight(s.byGroup.get('fuel')!, x, z, 6);
  const found = await nearestByRoad(cands, (c) => g.route(x, z, c.place.x, c.place.z, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null, 6);
  assert.ok(found, 'a petrol station is reachable');
  assert.equal(found.best.place.group, 'fuel');
  assert.ok(found.length >= found.best.d - 1, 'a road is never shorter than the straight line');
  // every other candidate is either unreachable or no nearer by road
  for (const c of cands) {
    const len = g.route(x, z, c.place.x, c.place.z, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length;
    if (len !== undefined) assert.ok(len >= found.length - 1e-6, `candidate ${c.place.i}`);
  }
  assert.match(describeService(found.best.place), /^a petrol station(, .+)?$/);
});
