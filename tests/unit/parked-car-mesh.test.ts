import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { resetFlags } from '../../src/flags.ts';
import { GeoBuf } from '../../src/world/Materials.ts';
import type { BuildContext } from '../../src/world/ChunkManager.ts';
import { car } from '../../src/world/district/IndiaStreetMesh.ts';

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
      // Street fix round 4: carfix is off by default (not preferred blind, 7:8:13), so the default and ?carfix=0 both
      // give the old mesh; the revised car needs ?carfix=1.
      for (const [search, quality, detail, triangles] of [
        ['', 'low', 'high', 94],
        ['?carfix=0', 'low', 'high', 94],
        ['?carfix=1', 'low', 'high', 120],
        ['?carfix=1', 'high', 'high', 124],
        ['?carfix=1', 'high', 'low', 120],
      ] as const) {
        env.location = { search };
        resetFlags();
        const ctx = { detail, quality: { name: quality }, height: { sample: () => 5 } } as unknown as BuildContext;
        const b = new GeoBuf();
        car(b, { x: 10, z: 12, tx: 0, tz: 1, kind: 'car', h }, 0, 0, ctx);
        assert.equal(b.idx.length / 3, triangles);
        if (search !== '?carfix=1') {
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
