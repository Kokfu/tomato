// Leaf cards (flag `leaves`; src/world/leaves.ts, trees.ts, VegetationBuilder.ts): the flag, what the cards cost, that
// the core grows back to the crown of before far away, that nothing else of the kit changes, and the atlas's mipmaps
// (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { parseFlags } from '../../src/flags.ts';
import { setTrees, treeKit } from '../../src/world/trees.ts';
import { LEAF_CORE, LEAF_FADE, drawLeafAtlas, leavesEnabled, nextLevel, setLeaves } from '../../src/world/leaves.ts';
import { TREE, treeTriangles } from '../../src/world/VegetationBuilder.ts';

const tris = (g: THREE.BufferGeometry): number => g.index!.count / 3;
/** The kit with the trees on and the leaves on or off. */
function kitWith(leaves: boolean) {
  setTrees(true); setLeaves(leaves);
  try { return treeKit(); } finally { setTrees(null); setLeaves(null); }
}

test('flag: on by default in a browser, off with ?leaves=0, off without the trees and under node', () => {
  assert.equal(parseFlags('').leaves, true);
  assert.equal(parseFlags('?leaves=0').leaves, false);
  assert.equal(parseFlags('?trees=0').leaves, true, 'its own flag');
  assert.equal(leavesEnabled(), false, 'no location under node');
  try {
    setLeaves(true);
    assert.equal(leavesEnabled(), false, 'the cards belong to the trees kit: none with ?trees=0');
    setTrees(true);
    assert.equal(leavesEnabled(), true);
  } finally { setTrees(null); setLeaves(null); }
});

test('budget: a rain tree 666 -> 808 triangles, a round crown 140 -> 192, a tall one 160 -> 210; palms unchanged', () => {
  const of = () => ({ rain: treeTriangles(TREE.rain), round: treeTriangles(TREE.small), tall: treeTriangles(TREE.small, true), palm: treeTriangles(TREE.palm), royal: treeTriangles(TREE.royal) });
  try {
    setTrees(true);
    assert.deepEqual(of(), { rain: 666, round: 140, tall: 160, palm: 134, royal: 408 });
    setLeaves(true);
    assert.deepEqual(of(), { rain: 808, round: 192, tall: 210, palm: 134, royal: 408 });
  } finally { setTrees(null); setLeaves(null); }
});

test('cards: two triangles each, a pivot at their centre, in the atlas, lit from above the crown', () => {
  const k = kitWith(true);
  for (const g of [k.crown, k.crownTall, k.rainCrown]) {
    const p = g.getAttribute('position'), l = g.getAttribute('leaf'), uv = g.getAttribute('uv'), n = g.getAttribute('normal');
    assert.ok(l && uv, 'leaf and uv attributes');
    let cards = 0;
    for (let i = 0; i < p.count; i++) {
      if (l.getW(i) !== 1) continue;
      cards++;
      assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1 && uv.getY(i) >= 0 && uv.getY(i) <= 1, 'a card reads its own atlas cell');
      assert.ok(n.getY(i) >= 0.299, 'a card is lit as the crown there, never from below');
    }
    assert.equal(cards % 4, 0);
    // the four corners of a card share its centre as pivot, and the centre is the corners' mean
    for (let i = 0; i < p.count; i++) {
      if (l.getW(i) !== 1 || (i > 0 && l.getW(i - 1) === 1 && l.getX(i - 1) === l.getX(i) && l.getZ(i - 1) === l.getZ(i))) continue;
      const mx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2) + p.getX(i + 3)) / 4, mz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2) + p.getZ(i + 3)) / 4;
      assert.ok(Math.abs(mx - l.getX(i)) < 1e-5 && Math.abs(mz - l.getZ(i)) < 1e-5);
    }
  }
});

test('far away the core grows back, about each clump, to exactly the crown without cards', () => {
  const on = kitWith(true), off = kitWith(false);
  for (const key of ['crown', 'crownTall', 'rainCrown'] as const) {
    const a = on[key], b = off[key], pa = a.getAttribute('position'), l = a.getAttribute('leaf'), pb = b.getAttribute('position');
    const v = new THREE.Vector3();
    let core = 0;
    for (let i = 0; i < pa.count; i++) {
      const w = l.getW(i);
      if (w === 1) continue;
      assert.ok(Math.abs(w + (1 / LEAF_CORE - 1)) < 1e-6, 'a core vertex grows by 1 / LEAF_CORE');
      // what the vertex shader does at full distance: pivot + (p - pivot) * (1 + g)
      v.set(pa.getX(i), pa.getY(i), pa.getZ(i)).sub(new THREE.Vector3(l.getX(i), l.getY(i), l.getZ(i))).multiplyScalar(1 - w).add(new THREE.Vector3(l.getX(i), l.getY(i), l.getZ(i)));
      assert.ok(Math.abs(v.x - pb.getX(core)) < 1e-4 && Math.abs(v.y - pb.getY(core)) < 1e-4 && Math.abs(v.z - pb.getZ(core)) < 1e-4, `${key} vertex ${core}`);
      core++;
    }
    assert.equal(core, pb.count, `${key}: the core is the crown before, vertex for vertex`);
    // and it keeps the crown's colours and normals (blind round 1: shaded shrunk, the tops read too dark)
    const ca = a.getAttribute('color'), cb = b.getAttribute('color'), na = a.getAttribute('normal'), nb = b.getAttribute('normal');
    for (let i = 0, j = 0; i < pa.count; i++) {
      if (l.getW(i) === 1) continue;
      for (const [x, y] of [[ca, cb], [na, nb]]) assert.ok(Math.abs(x.getX(i) - y.getX(j)) < 1e-4 && Math.abs(x.getY(i) - y.getY(j)) < 1e-4 && Math.abs(x.getZ(i) - y.getZ(j)) < 1e-4, `${key} colour / normal ${j}`);
      j++;
    }
  }
});

test('the rest of the kit is untouched by the cards', () => {
  const on = kitWith(true), off = kitWith(false);
  for (const key of ['trunk', 'palmTrunk', 'fronds', 'rainWood', 'royalTrunk', 'royalFronds'] as const) {
    assert.deepEqual(Array.from(on[key].getAttribute('position').array), Array.from(off[key].getAttribute('position').array), key);
    assert.equal(on[key].getAttribute('leaf'), undefined, `${key} carries no cards`);
  }
});

test('atlas: every cell holds leaves, and the mipmaps keep the share that passes the alpha test', () => {
  const l0 = drawLeafAtlas(256), cov = (a: Float32Array) => a.filter((x) => x >= 0.5).length / a.length;
  for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    let n = 0;
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) if (l0.a[(cy * 128 + y) * 256 + cx * 128 + x] >= 0.5) n++;
    assert.ok(n / 16384 > 0.25 && n / 16384 < 0.7, `cell ${cx},${cy}: ${n / 16384}`);
  }
  // a card cell is clear at its border (no square outline, nothing bleeds from the next cell)
  for (let x = 0; x < 128; x++) assert.equal(l0.a[x], 0);
  const c0 = cov(l0.a);
  let l = l0;
  while (l.w > 4) { l = nextLevel(l, c0); assert.ok(Math.abs(cov(l.a) - c0) < 0.04, `level ${l.w}: ${cov(l.a)} against ${c0}`); }
});

test('fade: the cards are gone well inside the near chunks of every preset', () => {
  for (const [near, far] of Object.values(LEAF_FADE)) { assert.ok(near < far); assert.ok(far <= 256); }
});
