// R2 trees from measured canopy (docs/realism/r2/NOTES.md): the chunk encoding, crown extraction on synthetic height
// grids, the keep-out raster, and what the game plants with the flag on and off (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { canopyUnseen, crownRadius, decodeCanopy, encodeCanopy, encodeCells, canopyEnabled, setCanopy } from '../../src/world/canopy.ts';
import { CANOPY_RULES, Mask, findCrowns, spacing, type CanopyGrid } from '../../tools/generate-world/canopy.ts';
import { CANOPY_FAR, CANOPY_SHARE, CANOPY_WOOD, TREE, canopySites, measure, treeSites, treeTop } from '../../src/world/VegetationBuilder.ts';
import type { BuildContext } from '../../src/world/ChunkManager.ts';
import { lonLatToMercator, mercatorQuadkey } from '../../tools/geo/raster.ts';
import { parseFlags } from '../../src/flags.ts';
import { KEEP_RULES, keepZones, keptPlace } from '../../tools/generate-world/canopy-keep.ts';
import { SPRING_WALK } from '../../src/world/district/malls.ts';
import { SARADISE_PLOTS } from '../../src/world/district/saradise.ts';
import type { ChunkData } from '../../src/world/types.ts';

const N = 80;
/** An empty 80 x 80 m grid, everything allowed. */
const grid = (): CanopyGrid => ({ n: N, h: new Uint8Array(N * N), allowed: new Uint8Array(N * N).fill(1) });
/** A round crown: a paraboloid of height `top` and radius `r` round (x, z). */
function crown(g: CanopyGrid, x: number, z: number, r: number, top: number): void {
  for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) {
    const d = Math.hypot(i - x, j - z) / r;
    if (d <= 1) g.h[j * g.n + i] = Math.max(g.h[j * g.n + i], Math.round(top * (1 - 0.5 * d * d)));
  }
}
const find = (g: CanopyGrid, cap = 1000) => findCrowns(g, 0, g.n, cap);

test('mercator helpers: the Kuching tile of the canopy data', () => {
  assert.equal(mercatorQuadkey(1.5585, 110.3445, 10), '1322333023');
  assert.equal(mercatorQuadkey(1.5585, 110.3445, 9), '132233302');
  const [x, y] = lonLatToMercator(0, 180);
  assert.ok(Math.abs(x - 20037508.3428) < 0.001 && Math.abs(y) < 1e-6);
});

test('chunk encoding: four characters a tree, half metres and whole metres, and the unobserved cells', () => {
  const trees = [{ x: 0, z: 0, h: 3 }, { x: 255.5, z: 128, h: 63 }, { x: 17.5, z: 200.5, h: 12 }];
  const s = encodeCanopy(trees);
  assert.equal(s.length, 12);
  assert.deepEqual(decodeCanopy(s), trees);
  assert.deepEqual(decodeCanopy(''), []);
  assert.deepEqual(decodeCanopy(undefined), []);
  assert.equal(encodeCells(new Array(256).fill(false)), '', 'nothing unobserved: no field');
  const bits = new Array(256).fill(false);
  bits[0] = bits[17] = bits[255] = true; // cells (0,0), (1,1) and (15,15)
  const cm = encodeCells(bits);
  assert.equal(cm.length, 43);
  assert.ok(canopyUnseen(cm, 3, 3) && canopyUnseen(cm, 20, 30) && canopyUnseen(cm, 255, 255));
  assert.ok(!canopyUnseen(cm, 20, 3) && !canopyUnseen(cm, 100, 100) && !canopyUnseen(undefined, 3, 3));
});

test('crown extraction: one tree per separate crown, at its centre, with the raster height; bare ground is empty', () => {
  const g = grid();
  assert.equal(find(g).crowns.length, 0);
  crown(g, 20, 20, 5, 14);
  crown(g, 55, 40, 3, 6);
  crown(g, 30, 62, 3, 2); // under 3 m: nothing grows there
  g.h[70 * N + 70] = 20; // one noisy pixel is no tree
  const c = find(g).crowns.sort((a, b) => b.h - a.h);
  assert.equal(c.length, 2, JSON.stringify(c));
  assert.deepEqual(c.map((t) => t.h), [14, 6]);
  assert.ok(Math.hypot(c[0].i - 20, c[0].j - 20) <= 1.5 && Math.hypot(c[1].i - 55, c[1].j - 40) <= 1.5);
});

test('crown extraction: a closed canopy is packed at the height-dependent spacing, and a cap thins it evenly', () => {
  const g = grid();
  g.h.fill(10);
  const full = find(g);
  assert.equal(full.spread, 1);
  assert.ok(full.crowns.length > 130 && full.crowns.length < 330, `${full.crowns.length}`);
  for (let a = 0; a < full.crowns.length; a++) for (let b = a + 1; b < full.crowns.length; b++) {
    const p = full.crowns[a], q = full.crowns[b];
    assert.ok(Math.hypot(p.i - q.i, p.j - q.j) >= spacing(10) - 1e-9);
  }
  const capped = find(g, 40);
  assert.ok(capped.crowns.length <= 40 && capped.crowns.length >= 25, `${capped.crowns.length}`);
  assert.ok(capped.spread > 1.5);
  assert.equal(capped.candidates, full.crowns.length);
  // the first quarter of the priority order already covers every quarter of the grid
  const head = full.crowns.slice(0, Math.ceil(full.crowns.length / 4));
  for (const [x, z] of [[0, 0], [40, 0], [0, 40], [40, 40]]) assert.ok(head.some((t) => t.i >= x && t.i < x + 40 && t.j >= z && t.j < z + 40));
  assert.deepEqual(find(g), full, 'deterministic');
});

test('crown extraction: nothing stands where the keep-out raster forbids it', () => {
  const g = grid(), mask = new Mask(N, 0, 0);
  g.h.fill(8);
  mask.line([0, 40, 80, 40], 6); // a road
  mask.polygon([[10, 10, 30, 10, 30, 30, 10, 30]], 1.5); // a building
  g.allowed = mask.allowed;
  const c = find(g).crowns;
  assert.ok(c.length > 50);
  for (const t of c) {
    assert.ok(Math.abs(t.j + 0.5 - 40) >= 6, `on the road at ${t.i},${t.j}`);
    assert.ok(!(t.i + 0.5 > 8.5 && t.i + 0.5 < 31.5 && t.j + 0.5 > 8.5 && t.j + 0.5 < 31.5) || (Math.hypot(Math.max(10 - t.i - 0.5, 0, t.i + 0.5 - 30), Math.max(10 - t.j - 0.5, 0, t.j + 0.5 - 30)) >= 1.5), `in the building at ${t.i},${t.j}`);
  }
  const holes = new Mask(20, 100, 200);
  holes.polygon([[100, 200, 120, 200, 120, 220, 100, 220], [105, 205, 115, 205, 115, 215, 105, 215]], 0);
  assert.equal(holes.allowed[10 * 20 + 10], 1, 'a courtyard stays open');
  assert.equal(holes.allowed[2 * 20 + 2], 0);
});

test('drawn size: a canopy tree is exactly its measured height, in every form', () => {
  for (const kind of [TREE.rain, TREE.palm, TREE.small, TREE.forest]) {
    for (const top of [3, 6, 11, 18, 30]) {
      const t = { x: 0, z: 0, kind, a: 0.4, b: 0.7, top, wide: 1.3 };
      assert.ok(Math.abs(treeTop(t) - top) < (kind === TREE.palm && top < 4 ? 1.5 : 0.01), `kind ${kind} height ${top}: ${treeTop(t)}`);
      const m = measure(t);
      assert.ok(m.h > 0 && m.r > 0);
      if (kind === TREE.small || kind === TREE.forest) assert.ok(m.cy - 0.64 * m.ry > 0, 'the crown is off the ground');
    }
  }
  assert.ok(crownRadius(20) > crownRadius(8) && CANOPY_RULES.minHeight === 3);
});

/** A chunk with a residential road, one mapped tree and canopy trees; no buildings, no water. */
function chunk(extra: Partial<ChunkData> = {}): ChunkData {
  return { v: 1, cx: 20, cz: 20, terrain: null as never, water: [], shore: [], buildings: [], areas: [], decks: [], pdecks: [], names: [], trees: [5000, 5000], ptrees: [9000, 9000, 20000, 20000], roads: [{ id: 7, t: 7, w: 600, f: 0, p: [0, 12800, 25600, 12800] } as never], ...extra };
}
const ctx = (name: 'low' | 'medium' | 'high') => ({ quality: { name, treeDensity: 1 }, collision: { insideStructure: () => false, inWater: () => false }, height: { sample: () => 0 } }) as unknown as BuildContext;

test('flag: off, the planting is unchanged by the canopy fields; on, canopy trees and mapped trees only', () => {
  const ct = encodeCanopy(Array.from({ length: 200 }, (_, k) => ({ x: 4 + (k % 20) * 12, z: 4 + Math.floor(k / 20) * 11, h: 4 + (k % 12) })));
  assert.equal(parseFlags('').canopy, true);
  assert.equal(parseFlags('?canopy=0').canopy, false);
  try {
    setCanopy(false);
    assert.equal(canopyEnabled(), false);
    const before = treeSites(chunk(), ctx('high'));
    assert.deepEqual(treeSites(chunk({ ct, cm: undefined, cs: 2 }), ctx('high')), before, '?canopy=0 is the previous planting');
    assert.ok(before.length > 4 && before.every((t) => t.top === undefined));
    setCanopy(true);
    const on = treeSites(chunk({ ct }), ctx('high'));
    assert.equal(on.filter((t) => t.top !== undefined).length, 200);
    assert.equal(on.filter((t) => t.top === undefined).length, 1, 'only the mapped tree besides the canopy');
    assert.equal(treeSites(chunk({ ct: '' }), ctx('high')).length, 1, 'no canopy, no invented trees');
    assert.deepEqual(treeSites(chunk(), ctx('high')), before, 'a chunk without the field keeps the old planting');
    // unobserved cells keep the old planting, and nothing else does
    const bits = new Array(256).fill(false).map((_, k) => k % 16 < 8); // the western half
    const half = treeSites(chunk({ ct: '', cm: encodeCells(bits) }), ctx('high'));
    assert.ok(half.length > 1 && half.length < before.length);
    assert.ok(half.every((t) => t.x < 128 || (t.x === 50 && t.z === 50)));
  } finally { setCanopy(null); }
});

test('woods: trees among others are drawn uneven, with crowns reaching low away from roads; open ones keep the measured height', () => {
  const wood = chunk({ ct: encodeCanopy(Array.from({ length: 100 }, (_, k) => ({ x: 20 + (k % 10) * 5.5, z: 20 + Math.floor(k / 10) * 5.5, h: 14 }))) });
  const open = chunk({ ct: encodeCanopy(Array.from({ length: 100 }, (_, k) => ({ x: 5 + (k % 10) * 24, z: 5 + Math.floor(k / 10) * 24, h: 14 }))) });
  assert.ok(canopySites(open, 'high').every((t) => t.wood === undefined));
  const inside = canopySites(wood, 'high').filter((t) => t.wood === 1 && t.kind === TREE.forest);
  assert.ok(inside.length > 40, `${inside.length}`);
  const tops = inside.map(treeTop);
  const lo = 14 * (1 - CANOPY_WOOD.spread), hi = 14 * (1 + CANOPY_WOOD.spread), mean = tops.reduce((s, v) => s + v, 0) / tops.length;
  assert.ok(Math.max(...tops) <= hi + 0.001 && Math.min(...tops) >= lo - 0.001 && Math.max(...tops) - Math.min(...tops) > 2);
  assert.ok(Math.abs(mean - 14) < 0.7, `mean height ${mean}`);
  for (const t of inside) {
    const m = measure(t), clear = m.cy - 0.64 * m.ry;
    assert.ok(clear > 0 && clear < 0.35 * treeTop(t), `clear trunk ${clear} of ${treeTop(t)}`);
  }
  assert.deepEqual(canopySites(wood, 'low')[0], { ...canopySites(wood, 'high')[0], wide: canopySites(wood, 'low')[0].wide }, 'a wood on every preset');
  // the same wood astride the chunk's road: by the carriageway the clear trunk stays as in the open
  const astride = canopySites(chunk({ ct: encodeCanopy(Array.from({ length: 100 }, (_, k) => ({ x: 20 + (k % 10) * 5.5, z: 103 + Math.floor(k / 10) * 5.5, h: 14 }))) }), 'high');
  const kerb = astride.filter((t) => t.wood !== undefined && Math.abs(t.z - 128) <= CANOPY_WOOD.kerb);
  assert.ok(kerb.length > 5 && kerb.every((t) => t.wood === 0));
  assert.ok(astride.some((t) => t.wood !== undefined && t.wood > 0.5));
  for (const t of kerb.filter((q) => q.kind === TREE.forest)) assert.ok(measure(t).ry <= treeTop(t) * 0.461);
});

test('hand-built places that keep their planting: inside a ring or near it, near an open line, and nowhere else', () => {
  const zones = keepZones([[1000, 1000, 1100, 1000]], [[500, 500]]);
  const [x0, z0, x1, z1] = KEEP_RULES.gambierLawn;
  assert.equal(keptPlace(zones, (x0 + x1) / 2, (z0 + z1) / 2), 'waterfront');
  assert.equal(keptPlace(zones, x0 - 1, (z0 + z1) / 2), null, 'the lawn has no margin');
  assert.equal(keptPlace(zones, 1050, 1000 + KEEP_RULES.walk - 1), 'waterfront');
  assert.equal(keptPlace(zones, 1050, 1000 + KEEP_RULES.walk + 1), null);
  assert.equal(keptPlace(zones, 500, 500 + KEEP_RULES.plaza - 1), 'plaza-merdeka');
  assert.equal(keptPlace(zones, SPRING_WALK[0], SPRING_WALK[1]), 'the-spring');
  assert.equal(keptPlace(zones, SARADISE_PLOTS[0][0], SARADISE_PLOTS[0][1] - KEEP_RULES.saradise + 5), 'saradise');
  assert.equal(keptPlace(zones, -5000, -5000), null);
});

test('presets and far chunks draw an even prefix and widen the crowns that remain', () => {
  const trees = Array.from({ length: 300 }, (_, k) => ({ x: (k % 20) * 12, z: Math.floor(k / 20) * 16, h: 8 }));
  const d = chunk({ ct: encodeCanopy(trees) });
  const high = canopySites(d, 'high'), medium = canopySites(d, 'medium'), low = canopySites(d, 'low'), far = canopySites(d, 'medium', true);
  assert.deepEqual([high.length, medium.length, low.length, far.length], [300, Math.ceil(300 * CANOPY_SHARE.medium), Math.ceil(300 * CANOPY_SHARE.low), CANOPY_FAR.medium]);
  assert.equal(high[0].wide, 1);
  assert.ok(low[0].wide! > medium[0].wide! && medium[0].wide! > 1 && low[0].wide! <= 1.25 && far[0].wide! <= 1.6);
  // palms only where a crown stands alone: none in a clump 4 m apart, some among crowns 12 m apart
  const clump = chunk({ ct: encodeCanopy(Array.from({ length: 100 }, (_, k) => ({ x: 20 + (k % 10) * 4, z: 20 + Math.floor(k / 10) * 4, h: 8 }))) });
  assert.equal(canopySites(clump, 'high').filter((t) => t.kind === TREE.palm).length, 0);
  assert.ok(high.filter((t) => t.kind === TREE.palm).length > 60);
  assert.deepEqual(low.map((t) => [t.x, t.z]), high.slice(0, low.length).map((t) => [t.x, t.z]));
});
