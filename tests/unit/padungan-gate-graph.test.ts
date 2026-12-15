import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EDGE_ONEWAY, loadRouteGraph, RouteGraph } from '../../src/ui/Router.ts';
import type { DriveProfile, GraphFile } from '../../src/ui/Router.ts';
import type { ChunkData } from '../../src/world/types.ts';
import { Traffic } from '../../src/life/traffic.ts';
import { patchPadunganGateGraph } from '../../src/world/district/padunganGateGraph.ts';
import { setM5 } from '../../src/world/district/m5.ts';
import { setStreetFix } from '../../src/world/district/streetfix.ts';

const read = (file: string) => JSON.parse(readFileSync('public/data/kuching/' + file + '.json', 'utf8'));
const raw: GraphFile = read('drive-graph'), chunk: ChunkData = read('chunks/6_2');
const before = new RouteGraph(raw), fixed = structuredClone(raw);
setM5(true);
try { patchPadunganGateGraph(fixed); } finally { setM5(null); }
const drive = new RouteGraph(fixed);
const east = before.edgeCount, west = east + 1;
const portals = [
  { edge: east, osm: 69063574, first: 1, length: 13.48, reverse: 602.01 },
  { edge: west, osm: 68023796, first: 2, length: 28.68, reverse: 1101.04 },
];
const via = (g: RouteGraph, a: number, b: number, c: number, d: number, profile: DriveProfile = 'car') =>
  g.route(a, b, c, d, { maxSnap: 0.3, profile });

test('Padungan gate restores only the two directed, consecutive vertices of the mapped carriageways', () => {
  assert.equal(drive.edgeCount, east + 2);
  assert.deepEqual({ ...fixed, edges: fixed.edges.slice(0, raw.edges.length) }, raw);
  for (const { edge, osm, first, length, reverse } of portals) {
    const road = chunk.roads.find(r => r.id === osm)!;
    assert.equal(road.f & 8, 8, 'mapped one-way');
    const packed = road.p.slice(first * 2, first * 2 + 4).map((n, k) =>
      Math.round((k % 2 ? chunk.cz : chunk.cx) * 2560 + n / 10) / 10);
    assert.deepEqual(drive.epts[edge], packed);
    assert.equal(drive.eflags[edge], EDGE_ONEWAY);
    assert.equal(drive.typeOf(edge), 'secondary');
    assert.equal(drive.nameOf(edge), 'Jalan Padungan');
    const [x, z, u, v] = packed;
    for (const profile of ['car', 'kapcai'] as const) {
      assert.equal(via(before, x, z, u, v, profile), null);
      const forward = via(drive, x, z, u, v, profile)!;
      assert.deepEqual(forward.edges, [edge]);
      assert.ok(Math.abs(forward.length - length) < 0.01);
      const back = via(drive, u, v, x, z, profile)!;
      assert.deepEqual(back, via(before, u, v, x, z, profile));
      assert.ok(back.length > 600 && !back.edges.includes(edge));
      if (profile === 'car') assert.ok(Math.abs(back.length - reverse) < 0.01);
    }
  }
});

test('service spur can exit eastbound, cannot be entered backwards, and stays off ambient traffic', () => {
  const out = [1555.8, 524.6, 1575.3, 541.1] as const;
  const back = [1575.3, 541.1, 1555.8, 524.6] as const;
  assert.equal(via(before, ...out), null);
  const route = via(drive, ...out)!;
  assert.ok(Math.abs(route.length - 34.906) < 0.01);
  assert.deepEqual(route.edges, [2795, east, 607]);
  assert.deepEqual(via(drive, ...back), via(before, ...back));
  const cars = new Traffic(drive, { ground: () => 0, loaded: () => true, width: () => 6.6, signal: () => false });
  for (const e of [2794, east, 607, 610, west, 2793]) {
    assert.equal(cars.good[e * 2], 1);
    assert.equal(cars.good[e * 2 + 1], 0);
  }
  assert.equal(cars.good[2795 * 2], 0);
  assert.equal(cars.good[2795 * 2 + 1], 0);
  const closed = new RouteGraph(fixed);
  closed.block('qa', [east]);
  assert.equal(via(closed, ...out), null);
  assert.deepEqual(via(closed, 1569.6, 556.2, 1543.5, 544.3)?.edges, [west]);
  closed.unblock('qa');
  assert.deepEqual(via(closed, ...out), route);
});

test('neither link added on a solid gate, profile mismatch, repeated call, drift or ambiguous junction', () => {
  function unchanged(f: GraphFile) {
    const original = JSON.stringify(f);
    patchPadunganGateGraph(f);
    assert.ok(JSON.stringify(f) === original);
  }
  setM5(false);
  try {
    unchanged(structuredClone(raw));
    setM5(true);
    unchanged(read('graph'));
    unchanged(structuredClone(fixed));
    for (const mutate of [
      (g: GraphFile) => { delete g.profile; },
      (g: GraphFile) => { g.scale = 100; },
      (g: GraphFile) => { g.nodes[658 * 2]++; },
      (g: GraphFile) => { g.nodes.splice(0, 2, 15517, 5339); },
      (g: GraphFile) => { g.edges[2793 * 6 + 3] = 0; },
      (g: GraphFile) => { g.edges[607 * 6 + 4] = -1; },
      (g: GraphFile) => { g.edges[610 * 6 + 2] = g.types.indexOf('service'); },
      (g: GraphFile) => { g.edges[2795 * 6] = 2931; },
      (g: GraphFile) => { g.edges[2795 * 6 + 1] = 2930; },
      (g: GraphFile) => { g.edges.splice(0, 6, ...fixed.edges.slice(-12, -6)); },
    ]) {
      const candidate = structuredClone(raw);
      mutate(candidate);
      unchanged(candidate);
    }
  } finally { setM5(null); }
});

test('drive loader composes with Ewe Hai, caches the patched graph, and closes both gaps on M5 opt-out', async () => {
  const saved = globalThis.fetch;
  let reads = 0;
  globalThis.fetch = async () => { reads++; return Response.json(raw); };
  setStreetFix(true);
  setM5(true);
  try {
    const url = '/drive-graph.json?v=padungan';
    const [a, b] = await Promise.all([loadRouteGraph(url), loadRouteGraph(url)]);
    assert.equal(a, b);
    assert.equal(reads, 1);
    assert.equal(a.edgeCount, drive.edgeCount);
    for (const { edge } of portals) assert.deepEqual(a.epts[edge], drive.epts[edge]);
    setM5(false);
    const off = await loadRouteGraph(url + '-closed');
    assert.equal(off.edgeCount, before.edgeCount);
    assert.equal(via(off, 1551.7, 533.9, 1564.3, 538.7), null);
    assert.equal(via(off, 1569.6, 556.2, 1543.5, 544.3), null);
  } finally { setM5(null); setStreetFix(null); globalThis.fetch = saved; }
});
