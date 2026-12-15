import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ChunkData } from '../../src/world/types.ts';
import type { BuildContext } from '../../src/world/ChunkManager.ts';
import { CHUNK_SIZE, QUANT } from '../../src/world/config.ts';
import { setHeights, patchMeasuredHeights } from '../../src/world/heights.ts';
import { GeoBuf } from '../../src/world/Materials.ts';
import { addTypedBuilding } from '../../src/world/arch/TypedBuilding.ts';
import { typedBuildings } from '../../src/world/arch/buildingType.ts';
import { wismaFront, wismaScreen } from '../../src/world/arch/wismaElica.ts';

const tile = () => JSON.parse(readFileSync(new URL('../../public/data/kuching/chunks/2_24.json', import.meta.url), 'utf8')) as ChunkData;
const id = 234063601;

test('Wisma Elica: require the exact north wall, source, chunk and measured-height variant', () => {
  const d = tile(), b = d.buildings.find(b => b.id === id)!;
  assert.equal(wismaFront(b, 2, 24), false);
  setHeights(true);
  try { patchMeasuredHeights(d); } finally { setHeights(null); }
  assert.deepEqual(d.buildings.filter(b => wismaFront(b, d.cx, d.cz)).map(b => b.id), [id]);
  assert.ok(!wismaFront(b, 2, 23) && !wismaFront({ ...b, s: 1 }, 2, 24));
  assert.equal(wismaFront({ ...b, r: [[...b.r[0].slice(2), ...b.r[0].slice(0, 2)]] }, 2, 24), false);
});

test('Wisma Elica: only edge 5 changes near, retaining roof, far geometry and panel winding', () => {
  const d = tile();
  setHeights(true);
  try { patchMeasuredHeights(d); } finally { setHeights(null); }
  const b = d.buildings.find(b => b.id === id)!, t = typedBuildings(d).get(id)!;
  assert.equal(t.type, 'midrise');
  assert.equal(t.storeys, 10);
  const rings = b.r.map(r => r.map(v => v / QUANT)), r = rings[0];
  const ax = r[10], az = r[11], len = Math.hypot(r[0] - ax, r[1] - az);
  const nx = (az - r[1]) / len, nz = (r[0] - ax) / len;
  assert.ok(nz < -0.999);
  const render = (name: string, detail: string, enabled: boolean) => {
    const ctx = { height: { sample: () => 0 }, quality: { name }, detail } as unknown as BuildContext;
    const walls = new GeoBuf(true), roofs = new GeoBuf(true);
    addTypedBuilding(t, rings, d.cx * CHUNK_SIZE, d.cz * CHUNK_SIZE, ctx, walls, roofs, undefined, false, undefined, enabled);
    return { walls, roofs };
  };
  for (const name of ['medium', 'low']) {
    assert.deepEqual(render(name, 'low', true), render(name, 'low', false));
    const before = render(name, 'high', false), after = render(name, 'high', true);
    assert.deepEqual(after.roofs, before.roofs);
    const raised = new GeoBuf(true);
    wismaScreen(raised, ax, az, len, nx, nz, -0.3, t.ground, t.height, name !== 'low');
    assert.ok(raised.idx.length / 3 <= (name === 'low' ? 140 : 380));
    assert.equal(after.walls.idx.length - before.walls.idx.length, raised.idx.length);
    // Edge 5 is the closing edge, emitted first. Exactly ten storeys precede the decorative screen.
    const v: number = t.storeys * 4, w: number = v + raised.count;
    assert.deepEqual(after.walls.pos.slice(v * 3, w * 3), raised.pos);
    assert.deepEqual([...after.walls.pos.slice(0, v * 3), ...after.walls.pos.slice(w * 3)], before.walls.pos);
    assert.notDeepEqual(after.walls.uv.slice(8, v * 2), before.walls.uv.slice(8, v * 2));
    assert.deepEqual(after.walls.uv.slice(w * 2), before.walls.uv.slice(v * 2));
    for (let i = 0; i < raised.pos.length; i += 3) {
      const x = raised.pos[i] - ax, z = raised.pos[i + 2] - az;
      const out = x * nx + z * nz, along = x * nz - z * nx;
      assert.ok(out > -1e-5 && out < 0.381 && along > -1e-5 && along < len + 1e-5);
      assert.ok(raised.pos[i + 1] >= -0.3 && raised.pos[i + 1] < t.height + 1.1);
    }
    for (let k = 0; k < raised.idx.length; k += 3) {
      const a = 3 * raised.idx[k], b = 3 * raised.idx[k + 1], c = 3 * raised.idx[k + 2];
      const sub = (i: number, j: number) => raised.pos[i + j] - raised.pos[a + j];
      const x = sub(b, 1) * sub(c, 2) - sub(b, 2) * sub(c, 1);
      const z = sub(b, 0) * sub(c, 1) - sub(b, 1) * sub(c, 0);
      assert.ok(x * raised.nor[a] + z * raised.nor[a + 2] > 0);
    }
  }
});
