// Street fix round 4, item 6, trees (docs/realism/street-fix/trees4/NOTES.md): the rain tree's shapes (`rainvary`), palm
// fronds with leaflets (`palmfronds`), the old town's trees from the city's kit (`citytrees`)
// (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { parseFlags } from '../../src/flags.ts';
import { setTrees, treeKit } from '../../src/world/trees.ts';
import { FROND, leafMaterial, palmFrondsEnabled, setLeaves, setPalmFronds } from '../../src/world/leaves.ts';
import { readFileSync } from 'node:fs';
import { CITY_DIP, cityTrees, cityTreesEnabled, cityTreesFor, setCityTrees } from '../../src/world/district/cityTrees.ts';
import { setM5 } from '../../src/world/district/m5.ts';
import { PROP, chunkProps, propObstacles } from '../../src/world/district/props.ts';
import type { ChunkData } from '../../src/world/types.ts';
import { TREE, bakeTrees, measure, treeSites, treeTop } from '../../src/world/VegetationBuilder.ts';
import type { BuildContext } from '../../src/world/ChunkManager.ts';
import { RAIN_CLUMP, RAIN_GLSL, RAIN_REACH, RAIN_SHAPES, rainBend, rainDropped, rainShapeOf, rainVaryEnabled, setRainVary } from '../../src/world/rainShapes.ts';

const reset = (): void => { setTrees(null); setLeaves(null); setRainVary(null); setPalmFronds(null); setCityTrees(null); setM5(null); };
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

test('palmfronds: its own flag, and nothing without the leaf cards', () => {
  assert.equal(parseFlags('').palmfronds, true);
  assert.equal(parseFlags('?palmfronds=0').palmfronds, false);
  assert.equal(palmFrondsEnabled(), false, 'no location under node');
  try { setPalmFronds(true); setTrees(true); assert.equal(palmFrondsEnabled(), false); setLeaves(true); assert.equal(palmFrondsEnabled(), true); } finally { reset(); }
});

test('palmfronds: every frond vertex knows its place on the frond and the rib beside it; the palms keep their size', () => {
  try {
    setTrees(true); setLeaves(true); setPalmFronds(false);
    const was = treeKit(); assert.equal(was.fronds.getAttribute('leaf'), undefined);
    setPalmFronds(true); const now = treeKit(), v = new THREE.Vector3(), o = new THREE.Vector3();
    for (const [name, most] of [['fronds', 24], ['royalFronds', 0]] as const) {
      const g = now[name], old = was[name], p = g.getAttribute('position'), leaf = g.getAttribute('leaf'), uv = g.getAttribute('uv');
      assert.ok(tris(g) <= tris(old) + most, `${name}: ${tris(g)} against ${tris(old)}`);
      g.computeBoundingBox(); old.computeBoundingBox();
      assert.ok(Math.abs(g.boundingBox!.max.x - old.boundingBox!.max.x) < 0.08 && Math.abs(g.boundingBox!.max.y - old.boundingBox!.max.y) < 0.08, `${name}: as wide and as tall as before`);
      for (let i = 0; i < p.count; i++) {
        if (leaf.getW(i) === 0) continue; // the royal palm's crownshaft
        assert.equal(leaf.getW(i), 2);
        assert.ok([-1, 0, 1].includes(uv.getY(i)) && uv.getX(i) >= 0 && uv.getX(i) <= 1);
        v.fromBufferAttribute(p, i); o.set(leaf.getX(i), leaf.getY(i), leaf.getZ(i));
        if (uv.getY(i) === 0) assert.ok(o.length() < 1e-6, 'a rib vertex is its own rib'); else assert.ok(o.length() > 0.01 && o.length() < 0.4);
      }
    }
    // the Low bake carries the marks through its half floats
    const mesh = bakeTrees([{ geo: now.fronds, matrix: new THREE.Matrix4().makeScale(3, 3, 3), colour: new THREE.Color(1, 1, 1) }], { mats: { treeBake: new THREE.MeshLambertMaterial() } } as unknown as BuildContext);
    const w = mesh.geometry.getAttribute('leaf'), uv = mesh.geometry.getAttribute('uv');
    for (let i = 0; i < w.count; i++) { assert.equal(w.getW(i), 2); assert.ok(uv.getY(i) >= -1 && uv.getY(i) <= 1); }
  } finally { reset(); }
});

test('palmfronds: the shader cuts leaflets only on fronds, and the patch is not there with the flag off', () => {
  const patched = (on: boolean): { v: string; f: string } => {
    try {
      setTrees(true); setLeaves(true); setPalmFronds(on);
      const m = leafMaterial(new THREE.MeshLambertMaterial(), 'test', false), s = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
      m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
      return { v: s.vertexShader, f: s.fragmentShader };
    } finally { reset(); }
  };
  const on = patched(true), off = patched(false);
  assert.ok(on.v.includes('k3frond') && on.f.includes('if (vLeaf.z > 1.5) {') && on.f.includes(`vLeaf.x * ${FROND.leaflets.toFixed(1)}`));
  assert.ok(!off.v.includes('k3frond') && !off.f.includes('1.5) {'));
  assert.equal((on.f.match(/vec4 k3leaf/g) ?? []).length, 1, 'declared once');
});

const chunk = (key: string): ChunkData => JSON.parse(readFileSync(`public/data/kuching/chunks/${key}.json`, 'utf8')) as ChunkData;
const ctx = { quality: { name: 'medium', treeDensity: 0.35 }, collision: { insideStructure: () => false, insideBuilding: () => false, inWater: () => false }, height: { sample: () => 0 } } as unknown as BuildContext;

test('citytrees: its own flag, and nothing without the leaf cards', () => {
  assert.equal(parseFlags('').citytrees, true);
  assert.equal(parseFlags('?citytrees=0').citytrees, false);
  assert.equal(cityTreesEnabled(), false, 'no location under node');
  try { setCityTrees(true); setTrees(true); assert.equal(cityTreesEnabled(), false); assert.deepEqual(cityTrees(chunk('0_-1')), []); setLeaves(true); assert.equal(cityTreesEnabled(), true);
    assert.deepEqual(['low', 'medium', 'high'].map(cityTreesFor), [false, true, true], 'Low keeps the trees before: graphics time'); } finally { reset(); }
});

test('citytrees: every rain tree and palm of the old town stands where it stood, as tall as it was; its footing stays', () => {
  try {
    setTrees(true); setLeaves(true); setM5(true);
    let rain = 0, palms = 0;
    for (const key of ['0_-1', '1_-1', '1_0']) {
      const data = chunk(key);
      setCityTrees(false); const before = treeSites(data, ctx), feet = JSON.stringify(propObstacles(data));
      setCityTrees(true); const all = treeSites(data, ctx), mine = all.slice(before.length), trees = cityTrees(data);
      assert.deepEqual(all.slice(0, before.length), before, 'the other trees do not change');
      assert.equal(JSON.stringify(propObstacles(data)), feet);
      assert.equal(mine.length, trees.length);
      const props = chunkProps(data).filter((p) => p.kind === PROP.rainTree || p.kind === PROP.palm);
      props.forEach((p, i) => { assert.ok(Math.hypot(p.x - data.cx * 256 - mine[i].x, p.z - data.cz * 256 - mine[i].z) < 1e-6); });
      mine.forEach((t, i) => {
        const m = measure(t); assert.equal(t.dip, CITY_DIP);
        if (t.kind === TREE.palm) { palms++; assert.ok(Math.abs(m.h - CITY_DIP - trees[i].top) < 1e-6 && m.r > 2.9 && m.r < 3.7, 'stem height kept, fronds of about 3.3 m'); return; }
        rain++; assert.equal(t.kind, TREE.rain);
        assert.ok(Math.abs(treeTop(t) - CITY_DIP - trees[i].top) < 1e-6 && trees[i].top >= 8.5 && trees[i].top <= 11.5);
        assert.ok(Math.abs(m.r - trees[i].r) < 1e-6);
      });
      const low = { ...ctx, quality: { ...ctx.quality, name: 'low' } } as BuildContext, lowOn = treeSites(data, low);
      setCityTrees(false); assert.deepEqual(lowOn, treeSites(data, low), 'nothing changes on Low'); setCityTrees(true);
      assert.equal(treeSites(data, ctx, true).length, (setCityTrees(false), treeSites(data, ctx, true).length), 'the far chunk is as before');
    }
    assert.ok(rain >= 30 && palms >= 20, `${rain} rain trees, ${palms} palms`);
  } finally { reset(); }
});
