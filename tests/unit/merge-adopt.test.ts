// Merge (icons into P1): an object a chunk builder tags for the main thread is handed to its adopter again when the
// main thread rebuilds it from the worker's data (the bronze crocodiles' jets were never switched on otherwise).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { serializeObjects, deserializeObjects } from '../../src/world/worker/serialize.ts';
import type { MaterialSource } from '../../src/world/worker/serialize.ts';
import { adopt, adopter } from '../../src/world/worker/adopt.ts';
import '../../src/world/landmarks/crocodiles.ts';

test('a tagged chunk object reaches its adopter on the thread that built it and again on the main thread', () => {
  const seen: string[] = [];
  adopter('test-thing', (o) => seen.push(o.name));
  const mat = new THREE.Material(); mat.userData.k3dKey = 'lampGlow';
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  const jet = new THREE.Mesh(g, mat); jet.name = 'jet';
  const group = new THREE.Group(); group.name = 'pair'; group.add(jet);
  adopt(jet, 'test-thing');
  assert.deepEqual(seen, ['jet']);
  const s = serializeObjects([group], [], new WeakMap(), new Set(), { id: 1 });
  const src: MaterialSource = { shared: (k) => new THREE.MeshBasicMaterial({ name: k }), terrain: () => new THREE.MeshBasicMaterial(), labels: () => new THREE.MeshBasicMaterial() };
  const [back] = deserializeObjects(s, src);
  assert.deepEqual(seen, ['jet', 'jet']);
  assert.equal(back.children[0].userData.k3dAdopt, 'test-thing');
});

test('an object tagged with a name no module registered is left as it was built', () => {
  // (the crocodiles' jets, the first user of adopt(), were dropped in icons round 3: no module registers 'croc-jets' now)
  const o = new THREE.Mesh(new THREE.BufferGeometry());
  o.visible = true;
  adopt(o, 'croc-jets');
  assert.equal(o.visible, true);
  assert.equal(o.userData.k3dAdopt, 'croc-jets');
});
