import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RouteGraph } from '../../src/ui/Router.ts';
import { approachOptions, walkingApproach } from '../../src/ui/landmarkApproaches.ts';
import { CollisionWorld } from '../../src/world/CollisionWorld.ts';
import { HeightMap } from '../../src/world/HeightMap.ts';
import type { Landmark, Manifest } from '../../src/world/types.ts';

const data = 'public/data/kuching/';
const read = (p: string) => JSON.parse(readFileSync(data + p, 'utf8'));
const manifest: Manifest = read('manifest.json');
const landmarks: Landmark[] = read('landmarks.json');
const dun = landmarks.find(l => l.id === 'dun')!;

test('DUN approach is separate from the canonical marker; only verified landmarks have approaches', () => {
  const view = walkingApproach(dun);
  assert.ok(view);
  assert.match(view.note, /north landing.*not at the Assembly entrance/);
  assert.ok(Math.hypot(view.x - dun.x, view.z - dun.z) > 100);
  assert.equal(walkingApproach({ id: 'dun' }), undefined, 'no override for an unverified/synthetic goal');
  assert.deepEqual(landmarks.filter(l => walkingApproach(l)).map(l => l.id).sort(), ['dun', 'the-spring']);
});

test('DUN walk ends dry on the exact north bridge approach without a connector into the building', () => {
  const g = new RouteGraph(read('graph.json'));
  const view = walkingApproach(dun)!;
  const heightFile = readFileSync(data + manifest.height.file);
  const height = new HeightMap(manifest.height, new Int16Array(heightFile.buffer, heightFile.byteOffset, heightFile.byteLength / 2));
  const collision = new CollisionWorld(height);
  for (const k of ['0_-1', '0_-2', '1_-2']) collision.addChunk(read('chunks/' + k + '.json'));
  const ground = height.sample(view.x, view.z);
  assert.equal(collision.inWater(view.x, view.z), false);
  assert.equal(collision.insideBuilding(view.x, view.z, ground + 1), false);
  assert.ok(g.snap(view.x, view.z, 0.25).some(s => g.wayOf(s.edge) === view.endWay && s.dist < 0.01), 'existing waypoint, not a new connector');
  const r = g.route(manifest.spawn.x, manifest.spawn.z, view.x, view.z, {
    maxSnap: 2, endEdge: e => g.wayOf(e) === view.endWay,
    blocked: (ax, az, bx, bz) => {
      const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / 3));
      for (let i = 0; i <= n; i++) if (collision.inWater(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return true;
      return false;
    },
  });
  assert.ok(r);
  assert.deepEqual(r.points.slice(-2), [view.x, view.z]);
  assert.equal(g.wayOf(r.segEdge.at(-1)!), view.endWay);
  assert.ok(r.length >= 450 && r.length <= 485, `measured ${r.length} m`);
  assert.deepEqual([...new Set(r.edges.filter(e => g.isBridge(e)).map(e => g.wayOf(e)))], [634697570, 779037132, 568501299]);
  for (let i = 0; i < r.segEdge.length; i++) {
    const p = r.points.slice(i * 2, i * 2 + 4);
    if (collision.inWater((p[0] + p[2]) / 2, (p[1] + p[3]) / 2)) assert.ok(g.isBridge(r.segEdge[i]), 'wet midpoint only on bridge');
  }
});

test('The Spring: route to the mapped outdoor footway instead of the blocked mall interior', () => {
  const mall = landmarks.find(l => l.id === 'the-spring')!;
  const path = walkingApproach(mall)!;
  assert.equal(walkingApproach({ id: mall.id }), undefined);
  assert.equal(walkingApproach({ id: mall.id, osm: dun.osm }), undefined);
  assert.equal(walkingApproach({ id: 'job', osm: mall.osm }), undefined);
  const g = new RouteGraph(read('graph.json'));
  const opts = approachOptions(g, path);
  const heights = readFileSync(data + manifest.height.file);
  const h = new HeightMap(manifest.height, new Int16Array(heights.buffer, heights.byteOffset, heights.byteLength / 2));
  const c = new CollisionWorld(h);
  for (const k of ['4_9', '5_9', '5_10', '6_9', '6_10']) c.addChunk(read('chunks/' + k + '.json'));
  const old = g.route(manifest.spawn.x, manifest.spawn.z, mall.x, mall.z)!;
  assert.ok(old.end.dist > 65 && c.insideBuilding(mall.x, mall.z, h.sample(mall.x, mall.z) + 1));
  const city = g.route(manifest.spawn.x, manifest.spawn.z, path.x, path.z, opts)!;
  const bridge = g.route(1321.6, 2490.4, path.x, path.z, opts)!;
  assert.ok(city.length > 3200 && city.length < 3300);
  assert.ok(bridge.length > 130 && bridge.length < 140);
  assert.ok(bridge.edges.some(e => g.wayOf(e) === 232328847));
  assert.ok(bridge.edges.some(e => g.typeOf(e) === 'steps'));
  assert.equal(opts.endEdge!(city.segEdge.at(-2)!), false, 'do not snap to Persiaran Spring');
  for (const r of [city, bridge]) {
    assert.deepEqual(r.points.slice(-2), [1404.3, 2467.5]);
    assert.ok(r.end.dist < 0.01);
    assert.equal(g.typeOf(r.segEdge.at(-1)!), 'footway');
    // Last ~135 m. Compare against static collision, including the car-park props.
    for (let i = 0; i < r.segEdge.length; i++) {
      if (r.cum[i + 1] < r.length - 135) continue;
      const [ax, az, bx, bz] = r.points.slice(i * 2, i * 2 + 4);
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 4);
      for (let j = 0; j <= n; j++) {
        const x = ax + (bx - ax) * j / n, z = az + (bz - az) * j / n, y = h.sample(x, z);
        assert.ok(c.isLoaded(x, z));
        assert.ok(!c.inWater(x, z) && !c.insideBuilding(x, z, y));
        assert.deepEqual(c.resolve(x, z, 0.36, y), [x, z]);
      }
    }
  }
});
