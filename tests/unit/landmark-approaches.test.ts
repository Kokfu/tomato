import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RouteGraph } from '../../src/ui/Router.ts';
import { walkingApproach } from '../../src/ui/landmarkApproaches.ts';
import { CollisionWorld } from '../../src/world/CollisionWorld.ts';
import { HeightMap } from '../../src/world/HeightMap.ts';
import type { Landmark, Manifest } from '../../src/world/types.ts';

const data = 'public/data/kuching/';
const read = (p: string) => JSON.parse(readFileSync(data + p, 'utf8'));
const manifest: Manifest = read('manifest.json');
const landmarks: Landmark[] = read('landmarks.json');
const dun = landmarks.find(l => l.id === 'dun')!;

test('DUN approach is separate from the canonical marker; other destinations are unchanged', () => {
  const view = walkingApproach(dun);
  assert.ok(view);
  assert.match(view.note, /north landing.*not at the Assembly entrance/);
  assert.ok(Math.hypot(view.x - dun.x, view.z - dun.z) > 100);
  assert.equal(walkingApproach({ id: 'dun' }), undefined, 'no override for an unverified/synthetic goal');
  assert.deepEqual(landmarks.filter(l => walkingApproach(l)).map(l => l.id), ['dun']);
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
