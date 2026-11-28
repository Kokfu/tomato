// Merge (icons into P1): an object a chunk builder tags for the main thread is handed to its adopter again when the
// main thread rebuilds it from the worker's data (the bronze crocodiles' jets were never switched on otherwise).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { serializeObjects, deserializeObjects } from '../../src/world/worker/serialize.ts';
import type { MaterialSource } from '../../src/world/worker/serialize.ts';
import { adopt, adopter } from '../../src/world/worker/adopt.ts';
import { CROC_KEY } from '../../src/world/icons/places.ts';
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

test('the crocodiles module registers the adopter for its jets (main thread)', () => {
  assert.ok(CROC_KEY);
  const o = new THREE.Mesh(new THREE.BufferGeometry());
  o.visible = true;
  // 09:40, the clock's start: no fountain show, so an adopted jet is hidden
  adopt(o, 'croc-jets');
  assert.equal(o.visible, false);
});
