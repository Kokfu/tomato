import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { resetFlags } from '../../src/flags.ts';
import { GeoBuf } from '../../src/world/Materials.ts';
import type { BuildContext } from '../../src/world/ChunkManager.ts';
import * as THREE from 'three';
import { car } from '../../src/world/district/IndiaStreetMesh.ts';
import { CAR_PAINT, parkedCar2, parkedCarTriangles } from '../../src/world/district/parkedCar.ts';

// Hashes measured on b2f3b387 with these poses, for hatchback, saloon and MPV respectively.
const oldCars = [
  [0, '9d43bafb3fcf900387be1e62019056abcab5d61405d5ab1e8ac2e7e9406c699c'],
  [48, '8098e857aa4adf46bb2e4c4f498d198e633e16f8baa92e01b50797cc1bf6e5f0'],
  [80, '76081d6cd8eb51a73d0c1ddfdb4b2af5e6be159f18c9aba612ff06f36fcaa41e'],
] as const;

test('parked-car fallback preserves the three old meshes and the new cars stay within their footprint and budget', () => {
  const env = globalThis as { location?: { search: string } };
  const previous = env.location;
  try {
    for (const [h, hash] of oldCars) {
      // Street fix round 4: carfix is on by default (the second revision, district/parkedCar.ts, preferred blind
      // 18 : 2 : 12); ?carfix=0 gives the old mesh. 98 triangles on Low and in far chunks, 112 near the camera at High
      // (8 fewer than when it was judged: the hidden top of each tyre; airport budget, 2026-12-24).
      for (const [search, quality, detail, triangles] of [
        ['?carfix=0', 'low', 'high', 94],
        ['?carfix=0', 'high', 'high', 94],
        ['', 'low', 'high', 98],
        ['?carfix=1', 'low', 'high', 98],
        ['?carfix=1', 'high', 'high', 112],
        ['?carfix=1', 'high', 'low', 98],
      ] as const) {
        env.location = { search };
        resetFlags();
        const ctx = { detail, quality: { name: quality }, height: { sample: () => 5 } } as unknown as BuildContext;
        const b = new GeoBuf();
        car(b, { x: 10, z: 12, tx: 0, tz: 1, kind: 'car', h }, 0, 0, ctx);
        assert.equal(b.idx.length / 3, triangles);
        if (search === '?carfix=0') {
          assert.equal(createHash('sha256').update(JSON.stringify([b.pos, b.nor, b.col, b.idx])).digest('hex'), hash);
          continue;
        }
        assert.equal(b.pos.length, b.nor.length);
        assert.equal(b.pos.length, b.col.length);
        for (let i = 0; i < b.pos.length; i += 3) {
          assert.ok(Math.abs(b.pos[i] - 10) <= 0.881 && Math.abs(b.pos[i + 2] - 12) <= 2.26);
          assert.ok(Math.abs(Math.hypot(b.nor[i], b.nor[i + 1], b.nor[i + 2]) - 1) < 1e-6);
        }
      }
    }
  } finally {
    if (previous === undefined) delete env.location; else env.location = previous;
    resetFlags();
  }
});

// Street fix round 4, the second revision of the shared parked car (district/parkedCar.ts; `?carfix=0` is the old one).
test('second revision: triangles, footprint, wheels inside the arches, windings that agree with the normals', () => {
  const tyre = new THREE.Color(0x151617);
  for (const h of [0, 48, 80, 0x1234, 0xabcde]) {
    for (const [quality, detail, coarse] of [['low', 'high', true], ['high', 'high', false], ['high', 'low', true]] as const) {
      const ctx = { detail, quality: { name: quality }, height: { sample: () => 5 } } as unknown as BuildContext;
      const b = new GeoBuf();
      parkedCar2(b, { x: 10, z: 12, tx: 0, tz: 1, kind: 'car', h }, 0, 0, ctx);
      assert.equal(b.idx.length / 3, parkedCarTriangles(coarse));
      assert.ok(parkedCarTriangles(true) <= 94 * 1.15 && parkedCarTriangles(false) <= 124, 'the car stays near the old one\'s 94 triangles on Low');
      let tyres = 0;
      for (let i = 0; i < b.pos.length; i += 3) {
        const across = Math.abs(b.pos[i] - 10), along = Math.abs(b.pos[i + 2] - 12), up = b.pos[i + 1] - 5;
        assert.ok(across <= 0.881 && along <= 2.26, 'inside the old footprint');
        assert.ok(up >= 0.019 && up <= 1.7, 'on the ground, no taller than an MPV');
        assert.ok(Math.abs(Math.hypot(b.nor[i], b.nor[i + 1], b.nor[i + 2]) - 1) < 1e-6);
        if (Math.abs(b.col[i] - tyre.r) < 1e-6 && Math.abs(b.col[i + 1] - tyre.g) < 1e-6 && Math.abs(b.col[i + 2] - tyre.b) < 1e-6) {
          tyres++;
          // the body's side is at 0.84 m and the arch's top at 0.63 m or higher: the tyre stands behind and below them
          assert.ok(across <= 0.811 && up <= 0.63, 'a tyre inside its arch');
        }
      }
      assert.equal(tyres, 4 * 6);
      // every triangle is wound counter-clockwise about its corners' normal (the material is double sided and turns a
      // back face's normal round, so a wrong winding would light the face from inside)
      const v = (k: number) => new THREE.Vector3(b.pos[k * 3], b.pos[k * 3 + 1], b.pos[k * 3 + 2]);
      for (let t = 0; t < b.idx.length; t += 3) {
        const [i0, i1, i2] = [b.idx[t], b.idx[t + 1], b.idx[t + 2]], p0 = v(i0);
        const n = v(i1).sub(p0).cross(v(i2).sub(p0));
        assert.ok(n.dot(new THREE.Vector3(b.nor[i0 * 3], b.nor[i0 * 3 + 1], b.nor[i0 * 3 + 2])) > 0, `triangle ${t / 3}`);
      }
    }
  }
  // a big car park's rows (the airport's 322 cars in one chunk) have the simpler arches near the camera at High
  const row = new GeoBuf();
  parkedCar2(row, { x: 10, z: 12, tx: 0, tz: 1, kind: 'car', h: 0, row: true }, 0, 0, { detail: 'high', quality: { name: 'high' }, height: { sample: () => 5 } } as unknown as BuildContext);
  assert.equal(row.idx.length / 3, parkedCarTriangles(false, true));
  assert.equal(CAR_PAINT.length, 13, 'the old car\'s thirteen paints');
});
