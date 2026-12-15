import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRouteGraph, RouteGraph, EDGE_TUNNEL } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { patchLorongSempitGraph } from '../../src/world/district/lorongSempitGraph.ts';
import { setM5 } from '../../src/world/district/m5.ts';

const read = (file: string) => JSON.parse(readFileSync('public/data/kuching/' + file + '.json', 'utf8'));
const raw: GraphFile = read('graph');
const baseline = new RouteGraph(raw);
const patched = structuredClone(raw);
setM5(true);
patchLorongSempitGraph(patched);
setM5(null);
const walk = new RouteGraph(patched);
const chunk = read('chunks/-1_-1');
const way = chunk.roads.find((r: { id: number }) => r.id === 196047762);
const p = way.p.map((v: number) => v / 100 - 256) as number[];
const india = read('landmarks').find((l: { id: string }) => l.id === 'india-street');

test('GPS follows the packed way both ways, including its interior, not the mosque gate', () => {
  assert.equal(walk.edgeCount, baseline.edgeCount + 2);
  assert.equal(walk.nodeCount, baseline.nodeCount + 1);
  const before = baseline.route(p[0], p[1], p[8], p[9])!;
  assert.ok(before.length > 500);
  const route = walk.route(p[0], p[1], p[8], p[9], { maxSnap: 0.1 })!;
  assert.ok(route.length > 82 && route.length < 83);
  const reverse = walk.route(p[8], p[9], p[0], p[1])!;
  assert.ok(Math.abs(reverse.length - route.length) < 0.01);
  const lane = walk.edgeCount - 1;
  assert.equal(walk.nameOf(lane), chunk.names[way.n]);
  assert.equal(walk.typeOf(lane), 'footway');
  assert.equal(walk.eflags[lane], EDGE_TUNNEL);
  assert.deepEqual(walk.epts[lane], p.slice(0, -2).map(v => Math.round(v * 10) / 10));
  assert.equal(walk.snap(p[4], p[5], 0.1)[0].edge, lane);
  assert.deepEqual(baseline.snap(p[4], p[5], 18), []);
});

test('India Street pin stays fixed; plaza bend stays on the packed paved area', () => {
  const route = walk.route(-107.1, -212.4, india.x, india.z)!;
  assert.ok(route.length > 96 && route.length < 97);
  assert.deepEqual(route.points.slice(-2), [india.x, india.z]);
  const cross = walk.epts[walk.edgeCount - 2];
  assert.equal(walk.typeOf(walk.edgeCount - 2), 'pedestrian');
  const area = chunk.areas.find((a: { k: number; r: number[][] }) => a.k === 6 && a.r[0].includes(way.p[0]));
  const ring = area.r[0].map((v: number) => v / 100 - 256) as number[];
  for (let i = 2; i < cross.length; i += 2) {
    for (let t = 0.01; t < 1; t += 0.01) {
      const x = cross[i - 2] * (1 - t) + cross[i] * t, z = cross[i - 1] * (1 - t) + cross[i + 1] * t;
      let inside = false;
      for (let a = 0, b = ring.length - 2; a < ring.length; b = a, a += 2) {
        if ((ring[a + 1] > z) !== (ring[b + 1] > z) &&
          x < ring[a] + (ring[b] - ring[a]) * (z - ring[a + 1]) / (ring[b + 1] - ring[a + 1])) inside = !inside;
      }
      assert.ok(inside);
    }
  }
});

test('closing the restored footway forces the detour; no drive file or unknown extraction is patched', () => {
  const w = new RouteGraph(patched);
  w.block('test', [w.edgeCount - 1]);
  assert.ok(w.route(-107.1, -212.4, india.x, india.z)!.length > 500);
  w.unblock('test');
  assert.ok(w.route(-107.1, -212.4, india.x, india.z)!.length < 97);
  setM5(true);
  try {
    for (const f of [read('drive-graph'), { ...structuredClone(raw), profile: 'drive' },
      { ...structuredClone(raw), scale: 100 }, structuredClone(patched)]) {
      const original = JSON.stringify(f);
      patchLorongSempitGraph(f);
      assert.equal(JSON.stringify(f) === original, true);
    }
  } finally { setM5(null); }
});

test('versioned loader caches one graph per URL, without routing cars through the footway', async () => {
  const saved = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async url => { requests++; return Response.json(String(url).includes('drive-graph') ? read('drive-graph') : raw); };
  setM5(true);
  try {
    const url = '/graph.json?v=lorong';
    const [a, b, drive] = await Promise.all([loadRouteGraph(url), loadRouteGraph(url), loadRouteGraph('/drive-graph.json?v=lorong')]);
    assert.equal(a, b);
    assert.equal(requests, 2);
    assert.equal(a.edgeCount, walk.edgeCount);
    const r = drive.route(p[0], p[1], p[8], p[9])!;
    assert.deepEqual(r, new RouteGraph(read('drive-graph')).route(p[0], p[1], p[8], p[9]));
    assert.ok(r.length > 1600);
    assert.ok(r.edges.every(e => drive.typeOf(e) !== 'footway' && drive.typeOf(e) !== 'pedestrian'));
  } finally { setM5(null); globalThis.fetch = saved; }
});
