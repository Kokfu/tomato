// P3 (PLAN_SOUTH.md): the Low version of the player's car, as far as it runs outside the browser (node --test). The
// shader compiles only in a WebGL context; screenshots check its look.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LowCar, mergeParts } from '../../src/vehicle/lowCar.ts';

function car(): { root: THREE.Group; mats: THREE.MeshStandardMaterial[]; meshes: THREE.Mesh[] } {
  const root = new THREE.Group(), body = new THREE.Group(), wheel = new THREE.Group();
  root.add(body, wheel);
  const mats = [new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.25, color: 0x3366ff }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 })];
  const box = () => { const g = new THREE.BoxGeometry(1, 1, 1); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.getAttribute('position').count * 3).fill(0.5), 3)); return g; };
  const meshes = [body, body, wheel, wheel].map((p, i) => { const m = new THREE.Mesh(box(), mats[i % 2]); p.add(m); return m; });
  const lamp = new THREE.Mesh(box(), new THREE.MeshBasicMaterial());
  body.add(lamp);
  return { root, mats, meshes };
}

test('mergeParts keeps every triangle and gives each vertex its material', () => {
  const { mats, meshes } = car();
  const g = mergeParts(meshes.slice(0, 2), mats);
  assert.equal(g.index!.count, 72);
  const pbr = g.getAttribute('aPbr');
  assert.deepEqual([pbr.getX(0), pbr.getY(0), pbr.getZ(0)].map((v) => +v.toFixed(2)), [0.38, 0.25, 0]);
  const last = pbr.count - 1;
  assert.deepEqual([pbr.getX(last), pbr.getY(last), pbr.getZ(last)].map((v) => +v.toFixed(2)), [0.9, 0, 1]);
});

test('on Low one mesh per moving part; another preset shows the originals again; paint changes follow', () => {
  const { root, mats, meshes } = car(), low = new LowCar(), scene = new THREE.Scene();
  low.update(root, true, scene);
  const merged: THREE.Mesh[] = [];
  root.traverse((o) => { if (o.name === 'low-car') merged.push(o as THREE.Mesh); });
  assert.equal(merged.length, 2, 'body and wheel');
  assert.ok(merged.every((m) => m.visible) && meshes.every((m) => !m.visible));
  const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: '#include <common>\n#include <color_vertex>', fragmentShader: '#include <common>\n#include <emissivemap_fragment>' };
  (merged[0].material as THREE.Material).onBeforeCompile(shader as never, null as never);
  assert.equal((shader.uniforms.uTint.value as THREE.Color[])[0], mats[0].color, 'the paint colour is shared, not copied');
  low.update(root, false, scene);
  assert.ok(merged.every((m) => !m.visible) && meshes.every((m) => m.visible));
  low.update(root, true, scene);
  let count = 0;
  root.traverse((o) => { if (o.name === 'low-car') count++; });
  assert.equal(count, 2, 'made once');
});
