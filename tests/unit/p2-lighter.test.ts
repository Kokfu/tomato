// P2 (PLAN_SOUTH.md, "Lighter frames"): the Low-tier helpers that can run outside the browser (node --test).
// The material twins themselves compile only in a WebGL context; the desktop tour and the phone tour check their look.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Kit, hex } from '../../src/v5/kit.ts';
import { tubesToLines, frontToBack, lowMatEnabled, wireLinesEnabled, mergeEnabled, lowSortEnabled, LOW_TIER_UNIFORMS } from '../../src/v5/lowTier.ts';
import { SKY_LAST_ORDER, lighterFrames } from '../../src/world/lighterFrames.ts';

function geometryOf(kit: Kit, name: string): THREE.BufferGeometry {
  const b = kit.bufs.get(name)!;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  return g;
}

test('tubesToLines: a cable (3-sided tube) becomes one line per span, other wire parts stay triangles', () => {
  const kit = new Kit(0);
  kit.use('wire');
  // a cable far from the origin, as in the old town (float32 precision there is about 15 micrometres)
  const path: [number, number, number][] = [];
  for (let i = 0; i <= 6; i++) path.push([160 + i, 13 - 0.1 * i * (6 - i) / 9, 20 + i * 0.5]);
  kit.tube(path, 0.009, 3, hex(0x1b1b1b));
  // a box in the same material (a car part): not a tube
  kit.box(150, 150.4, 8, 8.3, 20, 20.6, hex(0x222222));
  const g = geometryOf(kit, 'wire');
  const tubeTris = 6 * 3 * 2, all = g.index!.count / 3;
  const r = tubesToLines(g);
  assert.ok(r, 'tube found');
  assert.equal(r.lines.getAttribute('position').count, 6 * 2, 'six segments');
  assert.equal(r.rest!.index!.count / 3, all - tubeTris, 'the box keeps its triangles');
  // the segments run through the ring centres, from the first path point to the last
  const p = r.lines.getAttribute('position');
  const xs = Array.from({ length: p.count }, (_, i) => p.getX(i));
  assert.ok(Math.abs(Math.min(...xs) - 160) < 0.01 && Math.abs(Math.max(...xs) - 166) < 0.01);
});

test('tubesToLines: thick tubes (poles, rails) are left alone', () => {
  const kit = new Kit(0);
  kit.use('wire');
  kit.tube([[0, 0, 0], [0, 3, 0]], 0.05, 3, hex(0x333333));
  assert.equal(tubesToLines(geometryOf(kit, 'wire')), null);
});

test('frontToBack: render order first, then nearest, then material', () => {
  const m1 = new THREE.MeshBasicMaterial(), m2 = new THREE.MeshBasicMaterial();
  const it = (renderOrder: number, z: number, material: THREE.Material, id = 0) => ({ groupOrder: 0, renderOrder, z, id, material });
  const list = [it(0, 0.9, m1), it(0, 0.2, m2), it(1e6, 0.1, m1), it(-1, 0.99, m2)];
  list.sort(frontToBack);
  assert.deepEqual(list.map((x) => [x.renderOrder, x.z]), [[-1, 0.99], [0, 0.2], [0, 0.9], [1e6, 0.1]]);
});

test('flags: Low-tier switches default on (sorting off) outside a browser', () => {
  assert.equal(lowMatEnabled(), true);
  assert.equal(wireLinesEnabled(), true);
  assert.equal(mergeEnabled(), true);
  assert.equal(lowSortEnabled(), false);
  assert.equal(LOW_TIER_UNIFORMS.uLowEnvI.value, 1);
});

test('lighterFrames: the sky is drawn after every other opaque surface', () => {
  const sky = new THREE.Mesh();
  sky.renderOrder = -10;
  lighterFrames({ sky });
  assert.equal(sky.renderOrder, SKY_LAST_ORDER);
  assert.ok(SKY_LAST_ORDER > 1000);
});
