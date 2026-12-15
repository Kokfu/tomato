// Vivacity's planted frontage is decorative. Test the emitted palms against the
// mapped entrance edge, not just the road mask used to choose a planting site.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { BuildContext } from '../../src/world/ChunkManager.ts';
import type { ChunkData } from '../../src/world/types.ts';
import { CHUNK_SIZE } from '../../src/world/config.ts';
import { mallObstacles, ringEdge, setMalls, VIVACITY_ID, VIVACITY_PORTE } from '../../src/world/district/malls.ts';
import { Model } from '../../src/world/landmarks/kit.ts';
import { buildVivacity } from '../../src/world/landmarks/vivacity.ts';
import { Mesh } from 'three';

test('Vivacity: the drop-off canopy and approach stay clear of trunks and fronds', (t) => {
  const data: ChunkData = JSON.parse(readFileSync(new URL('../../public/data/kuching/chunks/10_13.json', import.meta.url), 'utf8'));
  const { edge, half, depth } = VIVACITY_PORTE;
  const e = ringEdge(data, VIVACITY_ID, edge)!;
  setMalls(true);
  t.after(() => setMalls(null));
  const obstacles = mallObstacles(data);
  const trunks = t.mock.method(Model.prototype, 'tube');
  // Flat ground makes the roof levels explicit; street and building footprints are the real tile.
  const ctx = { height: { sample: () => 0 }, detail: 'high', mats: {} } as unknown as BuildContext;
  const near = buildVivacity({ data, ctx });
  assert.ok(near instanceof Mesh);
  const originX = e.x - data.cx * CHUNK_SIZE, originZ = e.z - data.cz * CHUNK_SIZE;
  const pos = near.geometry.getAttribute('position');
  // The fix must leave the full roof in place, not trim it to fit the palms.
  for (const s of [-half, half]) for (const y of [6.2, 7.1]) {
    const x = originX + e.ex * s + e.nx * depth, z = originZ + e.ez * s + e.nz * depth;
    let found = false;
    for (let i = 0; i < pos.count; i++) {
      if (Math.hypot(pos.getX(i) - x, pos.getZ(i) - z, pos.getY(i) - y) < 0.001) { found = true; break; }
    }
    assert.ok(found, 'the outer canopy corners still span the original roof');
  }
  const palms = trunks.mock.calls.filter(({ arguments: a }) => a[2] === 0.2 && a[3] === 0.15);
  assert.equal(palms.length, 36, 'keep the other 36 frontage palms');
  for (const { arguments: [base, crown] } of palms) {
    for (const [[x, , z], radius] of [[base, 0.2], [crown, 3.7]] as const) {
      const dx = x - originX, dz = z - originZ;
      const along = dx * e.ex + dz * e.ez, out = dx * e.nx + dz * e.nz;
      const gap = Math.hypot(Math.max(0, Math.abs(along) - half), Math.max(0, -out, out - depth));
      assert.ok(gap > radius, `palm at ${along},${out} overlaps the drop-off`);
    }
  }
  trunks.mock.resetCalls();
  const far = buildVivacity({ data, ctx: { ...ctx, detail: 'low' } });
  assert.ok(far instanceof Mesh);
  assert.equal(trunks.mock.callCount(), 0, 'no palms in the distant silhouette');
  assert.deepEqual(mallObstacles(data), obstacles);
  near.geometry.dispose();
  far.geometry.dispose();
});
