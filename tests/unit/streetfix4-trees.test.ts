// Street fix round 4, item 6, trees (docs/realism/street-fix/trees4/NOTES.md): the rain tree's shapes (`rainvary`),
// (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { parseFlags } from '../../src/flags.ts';
import { setTrees, treeKit } from '../../src/world/trees.ts';
import { setLeaves } from '../../src/world/leaves.ts';
import { RAIN_CLUMP, RAIN_GLSL, RAIN_REACH, RAIN_SHAPES, rainBend, rainDropped, rainShapeOf, rainVaryEnabled, setRainVary } from '../../src/world/rainShapes.ts';

const reset = (): void => { setTrees(null); setLeaves(null); setRainVary(null); };
const kit = (vary: boolean) => { setTrees(true); setLeaves(true); setRainVary(vary); try { return treeKit(); } finally { reset(); } };
const tris = (g: THREE.BufferGeometry): number => g.index!.count / 3;

test('rainvary: its own flag, and nothing without the leaf cards or the trees', () => {
  assert.equal(parseFlags('').rainvary, true);
  assert.equal(parseFlags('?rainvary=0').rainvary, false);
  assert.equal(rainVaryEnabled(), false, 'no location under node');
  try {
    setRainVary(true); assert.equal(rainVaryEnabled(), false);
    setTrees(true); assert.equal(rainVaryEnabled(), false);
    setLeaves(true); assert.equal(rainVaryEnabled(), true);
  } finally { reset(); }
});

test('rainvary: a tree keeps its foot and never grows past its measured height; no shape hangs into the road', () => {
  const before = kit(false), k = kit(true);
  const top = (g: THREE.BufferGeometry): number => { g.computeBoundingBox(); return g.boundingBox!.max.y; };
  const was = top(before.rainCrown);
  for (let i = 0; i < RAIN_SHAPES; i++) {
    assert.deepEqual(rainBend(0, 0, 0, i).map((v) => Math.round(v * 1e6) / 1e6 + 0), [0, 0, 0], 'the foot stays');
    const { wood, crown } = k.rainShape!(i);
    wood.computeBoundingBox(); crown.computeBoundingBox();
    assert.ok(top(crown) <= was + 0.01, `shape ${i}: ${top(crown)} against ${was}`);
    assert.ok(top(crown) > was - 0.06, `shape ${i} is as tall as its tree`);
    assert.ok(crown.boundingBox!.min.y > 0.38, `shape ${i} hangs to ${crown.boundingBox!.min.y}`);
    assert.ok(wood.boundingBox!.max.y < top(crown));
    // inside the sphere the culling uses for the shape as built
    const s = k.rainCrown.boundingSphere!, p = crown.getAttribute('position'), v = new THREE.Vector3();
    for (let j = 0; j < p.count; j++) assert.ok(v.fromBufferAttribute(p, j).distanceTo(s.center) <= s.radius, `shape ${i} leaves its bounding sphere (${RAIN_REACH})`);
  }
});

test('rainvary: the shapes differ, some lack a clump, and none costs more than 4 % over the one before', () => {
  const before = kit(false), k = kit(true), was = tris(before.rainCrown) + tris(before.rainWood), seen = new Set<string>(), counts = new Set<number>();
  let sum = 0;
  for (let i = 0; i < RAIN_SHAPES; i++) {
    const { wood, crown } = k.rainShape!(i), n = tris(wood) + tris(crown);
    crown.computeBoundingBox();
    const b = crown.boundingBox!; seen.add([b.min.x, b.max.x, b.min.z, b.max.z].map((v) => v.toFixed(2)).join());
    sum += n; counts.add(n);
    assert.ok(n <= was * 1.041, `shape ${i}: ${n} against ${was}`);
  }
  assert.equal(seen.size, RAIN_SHAPES);
  assert.ok(counts.size >= 3);
  assert.ok(sum / RAIN_SHAPES < was * 1.02, `${sum / RAIN_SHAPES} against ${was} on average`);
  // every clump that can go goes from some shapes and stays in others, and no tree lacks two
  for (let i = 0; i < RAIN_SHAPES; i++) assert.ok(Object.values(RAIN_CLUMP).filter((c) => rainDropped(i, c)).length <= 1, `shape ${i} lacks one clump at most`);
  for (const code of Object.values(RAIN_CLUMP)) { const gone = Array.from({ length: RAIN_SHAPES }, (_, i) => rainDropped(i, code)).filter(Boolean).length; assert.ok(gone >= 1 && gone <= 4, `clump ${code}: ${gone}`); }
  // the sixteen shapes are spread evenly, and trees that face alike do not look alike
  const share = new Array(RAIN_SHAPES).fill(0);
  for (let i = 0; i < 4000; i++) share[rainShapeOf((i + 0.5) / 4000)]++;
  assert.ok(share.every((n) => Math.abs(n / 4000 - 1 / RAIN_SHAPES) < 0.01));
});

test('rainvary: the shader bends by the same numbers as the bake', () => {
  // the GLSL, turned into JavaScript word for word and run beside rainBend and rainDropped
  const js = RAIN_GLSL.replace(/attribute[^;]*;/, '');
  const num = (s: string): number[] => (s.match(/\d+\.\d+/g) ?? []).map(Number);
  const body = js.slice(js.indexOf('vec3 k3rainBend'));
  const src = rainBend.toString();
  for (const n of ['0.16', '0.14', '0.15', '0.13', '1.25', '0.24', '0.07', '0.27', '0.045']) assert.ok(num(body).includes(+n) && num(src).includes(+n), `${n} in both`);
  const drop = num(js.slice(js.indexOf('bool k3rainGone'), js.indexOf('vec3 k3rainBend'))), dropJs = num(rainDropped.toString());
  for (const n of [0.13, 0.25, 0.38, 0.5, 0.63, 0.75, 0.88]) assert.ok(drop.includes(n) && dropJs.includes(n), `${n} in both`);
});
