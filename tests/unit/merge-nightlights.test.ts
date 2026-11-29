// Merge (phone budget): the shaders' packed, view-space copy of N3-M3's night lights (nightRain.ts syncShaderLights).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NL, NLS, NL_MAX, syncShaderLights } from '../../src/world/nightRain.ts';

test('syncShaderLights packs each slot in view space and bounds every lit slot with one sphere', () => {
  for (const p of NL.uNLPos.value) p.w = 0;
  NL.uNLPos.value[0].set(10, 5, -20, 9); NL.uNLCol.value[0].set(1, 0.8, 0.6, 0.8); NL.uNLDir.value[0].set(0, 0, 0, -2);
  NL.uNLPos.value[1].set(-4, 1, 3, 26); NL.uNLCol.value[1].set(2, 2, 2, 0); NL.uNLDir.value[1].set(0, -0.1, 1, 0.8);
  // a slot after an empty one is never read (the shader stops at the first empty slot)
  NL.uNLPos.value[3].set(500, 0, 500, 12);
  const cam = new THREE.PerspectiveCamera();
  cam.position.set(3, 2, 7); cam.lookAt(0, 0, -30); cam.updateMatrixWorld();
  const view = cam.matrixWorldInverse;
  syncShaderLights(view);
  const Q = NLS.uNLP.value;
  assert.equal(Q.length, NL_MAX * 12);
  for (const i of [0, 1]) {
    const v = new THREE.Vector3(NL.uNLPos.value[i].x, NL.uNLPos.value[i].y, NL.uNLPos.value[i].z).applyMatrix4(view);
    assert.ok(Math.abs(Q[i * 12] - v.x) < 1e-4 && Math.abs(Q[i * 12 + 1] - v.y) < 1e-4 && Math.abs(Q[i * 12 + 2] - v.z) < 1e-4);
    assert.equal(Q[i * 12 + 3], NL.uNLPos.value[i].w);
    assert.equal(Q[i * 12 + 7], Math.fround(NL.uNLCol.value[i].w));
  }
  const dv = new THREE.Vector3(0, -0.1, 1).transformDirection(view);
  assert.ok(Math.abs(Q[12 + 8] - dv.x) < 1e-5 && Math.abs(Q[12 + 10] - dv.z) < 1e-5 && Math.abs(Q[12 + 11] - 0.8) < 1e-6);
  assert.equal(Q[2 * 12 + 3], 0, 'slot 2 empty');
  // every point a lit slot can reach lies inside the sphere; the stray slot 3 does not widen it
  const s = NLS.uNLAll.value, c = new THREE.Vector3(s.x, s.y, s.z);
  for (const i of [0, 1]) {
    const p = new THREE.Vector3(Q[i * 12], Q[i * 12 + 1], Q[i * 12 + 2]);
    assert.ok(c.distanceTo(p) + Q[i * 12 + 3] <= s.w);
  }
  assert.ok(s.w < 100);
  for (const p of NL.uNLPos.value) p.w = 0;
  syncShaderLights(view);
  assert.equal(NLS.uNLAll.value.w, 0, 'no light: the loop is skipped everywhere');
});
