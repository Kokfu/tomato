// Street fix round 2, the trees package (flag `trees`; src/world/trees.ts, royalPalms.ts, VegetationBuilder.ts):
// the shapes and what they cost, the colours baked into them, the royal palm rows, and that `?trees=0` is the
// planting and the kit of before (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as THREE from 'three';
import { parseFlags } from '../../src/flags.ts';
import { ROYAL_HEAD, setTrees, treeKit, treesEnabled } from '../../src/world/trees.ts';
import { ROYAL_CLEAR, ROYAL_ROWS, royalPalmSites } from '../../src/world/royalPalms.ts';
import { TREE, measure, tallCrown, treeSites, treeTop, treeTriangles, type TreeSite } from '../../src/world/VegetationBuilder.ts';
import { setCanopy } from '../../src/world/canopy.ts';
import type { BuildContext } from '../../src/world/ChunkManager.ts';
import type { ChunkData } from '../../src/world/types.ts';

const tris = (g: THREE.BufferGeometry): number => g.index!.count / 3;
const verts = (g: THREE.BufferGeometry): number => g.getAttribute('position').count;
const box = (g: THREE.BufferGeometry): THREE.Box3 => { g.computeBoundingBox(); return g.boundingBox!; };
const chunkFile = (cx: number, cz: number): ChunkData => JSON.parse(fs.readFileSync(`public/data/kuching/chunks/${cx}_${cz}.json`, 'utf8'));
const ctx = (name: 'low' | 'medium' | 'high') => ({ quality: { name, treeDensity: 1 }, collision: { insideStructure: () => false, inWater: () => false }, height: { sample: () => 0 } }) as unknown as BuildContext;

test('flag: on by default in a browser, off with ?trees=0 and under node', () => {
  assert.equal(parseFlags('').trees, true);
  assert.equal(parseFlags('?trees=0').trees, false);
  assert.equal(parseFlags('?streetfix=0').trees, true, 'its own flag: the street fix off leaves the trees on');
  assert.equal(treesEnabled(), false, 'no location under node');
  try { setTrees(true); assert.equal(treesEnabled(), true); } finally { setTrees(null); }
});

test('budget: what one tree of each form costs, flag off and on', () => {
  const of = () => ({ rain: treeTriangles(TREE.rain), palm: treeTriangles(TREE.palm), round: treeTriangles(TREE.small), tall: treeTriangles(TREE.small, true), royal: treeTriangles(TREE.royal) });
  assert.deepEqual(of(), { rain: 516, palm: 114, round: 112, tall: 112, royal: 114 }, 'the kit before (a royal palm is drawn as a coconut palm, a tall crown as a round one)');
  try {
    setTrees(true);
    const k = treeKit(), on = of();
    // the round-headed tree is the most numerous thing in view: 20 triangles of trunk, 20 a lobe, six or seven lobes
    assert.equal(tris(k.trunk), 20);
    assert.equal(tris(k.crown), 6 * 20);
    assert.equal(tris(k.crownTall), 7 * 20);
    assert.equal(verts(k.crown), 6 * 12, 'welded: a lobe of 20 triangles has 12 vertices');
    assert.equal(on.round, 140);
    assert.equal(on.tall, 160);
    // rain tree: 11 clumps of 50 triangles (domes), a bole of three rings of six, five limbs of two rings of four
    assert.equal(tris(k.rainCrown), 11 * 50);
    assert.equal(verts(k.rainCrown), 11 * 27);
    assert.equal(tris(k.rainWood), 3 * 12 + 5 * 2 * 8);
    assert.equal(on.rain, 666);
    assert.equal(on.palm, 30 + 13 * 8);
    assert.equal(on.royal, 4 * 12 + 2 * 10 + 17 * 20);
    assert.deepEqual(on, { rain: 666, palm: 134, round: 140, tall: 160, royal: 408 });
  } finally { setTrees(null); }
});

test('shapes: every part has normals and colours, stands in the frame measure() scales, and no normal is degenerate', () => {
  const k = treeKit();
  for (const [name, g] of Object.entries(k)) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color');
    assert.ok(n && c && n.count === p.count && c.count === p.count, `${name}: normal and colour on every vertex (a mesh without normals draws black on High)`);
    for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, `${name}: unit normal`);
    for (let i = 0; i < c.count; i++) assert.ok(c.getX(i) > 0.2 && c.getY(i) > 0.2 && c.getZ(i) > 0.2, `${name}: no black vertex`);
    for (let i = 0; i < g.index!.count; i++) assert.ok(g.index!.getX(i) < p.count);
  }
  // round crowns: about a unit across, between 0.75 below and 0.95 above the centre (measure() puts the centre at cy)
  for (const g of [k.crown, k.crownTall]) {
    const b = box(g);
    assert.ok(b.max.y > 0.7 && b.max.y < 1.0 && b.min.y < -0.5 && b.min.y > -0.9, `crown heights ${b.min.y} .. ${b.max.y}`);
    assert.ok(b.max.x > 0.8 && b.max.x < 1.35 && b.min.x < -0.8 && b.min.x > -1.35 && b.max.z > 0.8 && b.min.z < -0.7, 'crown width');
  }
  assert.ok(box(k.crownTall).max.x - box(k.crownTall).min.x < box(k.crown).max.x - box(k.crown).min.x, 'the tall crown is the narrower one');
  // trunks: the unit of height, wider at the root than above it
  // (a palm's stem leans a little, so its top ring is tilted: a centimetre over)
  for (const g of [k.trunk, k.palmTrunk, k.royalTrunk]) { const b = box(g); assert.ok(Math.abs(b.min.y) < 1e-6 && Math.abs(b.max.y - 1) < 0.02, `stem ${b.min.y} .. ${b.max.y}`); }
  assert.ok(box(k.trunk).max.x > 0.35, 'root flare');
  // rain tree: wood and crown share one frame; the crown's top is the tree's height, its rim at the canopy radius
  const rc = box(k.rainCrown), rw = box(k.rainWood);
  assert.ok(rc.max.y > 0.95 && rc.max.y < 1.06, `rain crown top ${rc.max.y}`);
  assert.ok(rc.min.y > 0.55, 'the crown is an umbrella: nothing hangs below 0.55 of the height');
  assert.ok(rc.max.x > 1 && rc.max.x < 1.3 && rc.min.x < -0.95 && rc.max.z > 1 && rc.min.z < -1, 'rain crown spread');
  assert.ok(Math.abs(rw.min.y) < 1e-6 && rw.max.y < rc.max.y && rw.max.y > 0.7, 'limbs end inside the crown');
  assert.ok(rw.max.x < rc.max.x && rw.min.x > rc.min.x, 'no limb pokes out of the crown');
  // royal palm: head height as treeTop() counts it
  const rf = box(k.royalFronds);
  assert.ok(rf.max.y <= ROYAL_HEAD + 0.5 && rf.max.y > ROYAL_HEAD - 0.1, `royal head ${rf.max.y}`);
});

test('colour: sunlit above, darker and cooler below, and an underside is never black', () => {
  const k = treeKit();
  for (const [name, g] of [['crown', k.crown], ['crownTall', k.crownTall], ['rainCrown', k.rainCrown]] as const) {
    const p = g.getAttribute('position'), c = g.getAttribute('color'), n = g.getAttribute('normal'), b = box(g);
    let top = [0, 0, 0], bottom = [0, 0, 0], nt = 0, nb = 0, minUp = 1;
    for (let i = 0; i < p.count; i++) {
      const f = (p.getY(i) - b.min.y) / (b.max.y - b.min.y);
      if (f > 0.8) { top = [top[0] + c.getX(i), top[1] + c.getY(i), top[2] + c.getZ(i)]; nt++; }
      if (f < 0.2) { bottom = [bottom[0] + c.getX(i), bottom[1] + c.getY(i), bottom[2] + c.getZ(i)]; nb++; }
      minUp = Math.min(minUp, n.getY(i));
    }
    top = top.map((v) => v / nt); bottom = bottom.map((v) => v / nb);
    assert.ok(top[1] > bottom[1] * 1.4, `${name}: the top is lighter (${top[1].toFixed(2)} against ${bottom[1].toFixed(2)})`);
    assert.ok(top[0] / top[2] > 1.15 && bottom[0] / bottom[2] < top[0] / top[2] - 0.15, `${name}: warm above (red over blue ${(top[0] / top[2]).toFixed(2)}), cool below (${(bottom[0] / bottom[2]).toFixed(2)})`);
    assert.ok(bottom[1] > 0.3 && bottom[1] > bottom[0] * 1.1 && bottom[1] > bottom[2] * 1.1, `${name}: the underside keeps its green (${bottom.map((v) => v.toFixed(2))})`);
    // the stored normals never face down: lit from above, an underside still takes some of the sun
    assert.ok(minUp > 0.25, `${name}: lowest normal ${minUp.toFixed(2)}`);
  }
  // wood: the root is darker than the stem
  for (const g of [k.trunk, k.palmTrunk, k.royalTrunk, k.rainWood]) {
    const p = g.getAttribute('position'), c = g.getAttribute('color');
    let root = 1, stem = 0;
    for (let i = 0; i < p.count; i++) { if (p.getY(i) < 1e-6) root = Math.min(root, c.getX(i)); if (p.getY(i) > 0.3) stem = Math.max(stem, c.getX(i)); }
    assert.ok(root < 0.61 && stem >= 1, `root ${root}, stem ${stem}`);
  }
});

test('measure: a royal palm is 9 to 12 m of stem under a head of 3.4 to 4 m fronds; other forms are unchanged by the flag', () => {
  const royal: TreeSite = { x: 0, z: 0, kind: TREE.royal, a: 0.5, b: 0.5 };
  const m = measure(royal);
  assert.ok(m.h >= 9 && m.h <= 12 && m.r >= 3.4 && m.r <= 4 && m.girth > 0.8 && m.girth < 1);
  assert.ok(Math.abs(treeTop(royal) - (m.h + ROYAL_HEAD * m.r)) < 1e-9);
  // the stem is 0.5 to 0.6 m thick at chest height (ring 2 of the kit, radius 0.32)
  assert.ok(0.32 * 2 * m.girth > 0.5 && 0.32 * 2 * m.girth < 0.65);
  const others: TreeSite[] = [TREE.rain, TREE.palm, TREE.small, TREE.forest].flatMap((kind) => [{ x: 0, z: 0, kind, a: 0.3, b: 0.7 }, { x: 0, z: 0, kind, a: 0.8, b: 0.1, top: 11 }]);
  const off = others.map(measure);
  try { setTrees(true); assert.deepEqual(others.map(measure), off); } finally { setTrees(null); }
  // two crown shapes: about a third of the street trees and two thirds of the forest trees take the tall one
  const share = (kind: number) => Array.from({ length: 1000 }, (_, i) => tallCrown({ x: 0, z: 0, kind, a: (i * 0.618034) % 1, b: 0 })).filter(Boolean).length / 1000;
  assert.ok(Math.abs(share(TREE.small) - 0.3) < 0.05 && Math.abs(share(TREE.forest) - 0.65) < 0.05);
});

test('royal palm rows: the three mapped ways exist, palms stand beside them at the row\'s spacing, and two chunks agree', () => {
  const all = fs.readdirSync('public/data/kuching/chunks').filter((f) => f.endsWith('.json'));
  const byWay = new Map<number, { x: number; z: number; s: number }[]>();
  for (const f of all) {
    const d = JSON.parse(fs.readFileSync(`public/data/kuching/chunks/${f}`, 'utf8')) as ChunkData;
    if (!d.roads?.some((r) => ROYAL_ROWS.some((row) => row.way === r.id))) continue;
    for (const row of ROYAL_ROWS) {
      const only = { ...d, roads: d.roads.filter((r) => r.id === row.way) };
      for (const p of royalPalmSites(only)) { const list = byWay.get(row.way) ?? []; list.push({ x: d.cx * 256 + p.x, z: d.cz * 256 + p.z, s: p.s }); byWay.set(row.way, list); }
    }
  }
  for (const row of ROYAL_ROWS) {
    const list = byWay.get(row.way) ?? [];
    assert.ok(list.length >= 6, `way ${row.way}: ${list.length} palms`);
    // no palm twice (a way crosses chunk edges: each chunk holds its own part of the way)
    const keys = new Set(list.map((p) => `${Math.round(p.x * 2)},${Math.round(p.z * 2)}`));
    assert.equal(keys.size, list.length, `way ${row.way}: a palm is planted once`);
    // every palm's nearest neighbour: never closer than half a step (two palms in one place where the way bends),
    // and for most of them a step away (a row, not scattered palms)
    const near = list.map((p) => Math.min(...list.filter((q) => q !== p).map((q) => Math.hypot(p.x - q.x, p.z - q.z))));
    for (const g of near) assert.ok(g >= row.step * 0.5, `way ${row.way}: two palms ${g.toFixed(1)} m apart`);
    assert.ok(near.filter((g) => g < row.step * 1.2).length >= list.length * 0.85, `way ${row.way}: a row`);
    if (row.x) for (const p of list) assert.ok(p.x >= row.x[0] && p.x <= row.x[1]);
  }
  assert.ok((byWay.get(647453016) ?? []).length <= 40, 'the Padungan row is the stretch in front of the towers only');
});

test('planting: with the flag the rows are royal palms with nothing else within reach; without it the planting is as before', () => {
  // the chunk with the most palms of the Petra Jaya median
  let best: ChunkData | null = null, most = 0;
  for (const f of fs.readdirSync('public/data/kuching/chunks')) {
    const d = JSON.parse(fs.readFileSync(`public/data/kuching/chunks/${f}`, 'utf8')) as ChunkData;
    const n = d.roads?.some((r) => r.id === 234058852) ? royalPalmSites(d).length : 0;
    if (n > most) { most = n; best = d; }
  }
  assert.ok(best && most >= 8, `${most} palms in the fullest chunk`);
  const d = best!;
  for (const canopy of [true, false]) {
    try {
      setCanopy(canopy);
      setTrees(false);
      const off = treeSites(d, ctx('high'));
      assert.ok(off.every((t) => t.kind !== TREE.royal));
      setTrees(true);
      const on = treeSites(d, ctx('high')), royal = on.filter((t) => t.kind === TREE.royal), rest = on.filter((t) => t.kind !== TREE.royal);
      assert.equal(royal.length, most);
      for (const t of rest) for (const p of royal) assert.ok(Math.hypot(t.x - p.x, t.z - p.z) >= ROYAL_CLEAR, 'no other tree stands in a palm');
      // every other tree is one of the trees of before, where it was
      const key = (t: TreeSite) => `${t.x},${t.z},${t.kind},${t.a},${t.b},${t.top}`, before = new Set(off.map(key));
      assert.ok(rest.every((t) => before.has(key(t))), 'the flag adds palms and removes what stood in them, nothing else');
      assert.ok(off.length - rest.length <= most * 3);
      // the same on every preset: the rows are not thinned as the canopy trees are
      assert.equal(treeSites(d, ctx('low')).filter((t) => t.kind === TREE.royal).length, most);
    } finally { setCanopy(null); setTrees(null); }
  }
  // a chunk without a row: the flag changes no site
  const plain = chunkFile(0, 0);
  try {
    setTrees(false); const off = treeSites(plain, ctx('high'));
    setTrees(true); assert.deepEqual(treeSites(plain, ctx('high')), off);
  } finally { setTrees(null); }
});
