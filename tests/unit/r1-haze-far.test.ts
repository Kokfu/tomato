// R1 fix round (docs/realism/r1/NOTES.md, "Ghost slabs and plain far towers"): the haze takes the sky dome's colour
// in the direction you look, from shared uniforms every hazed program carries; far chunks draw window-marked upper
// storeys on buildings of FAR_WINDOWS storeys or more (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SKY_FOG, meanClouds } from '../../src/world/atmosphere.ts';
import { addTypedBuilding, FAR_WINDOWS } from '../../src/world/arch/TypedBuilding.ts';
import { typedBuildings } from '../../src/world/arch/buildingType.ts';
import { GeoBuf } from '../../src/world/Materials.ts';
import { BUILDING_KINDS, type ChunkData } from '../../src/world/types.ts';
import type { BuildContext } from '../../src/world/ChunkManager.ts';

test('every hazed shader carries the sky-haze uniforms, shared by reference', () => {
  for (const name of ['lambert', 'phong', 'standard', 'physical', 'basic'] as const) {
    const u = THREE.ShaderLib[name].uniforms as Record<string, THREE.IUniform>;
    for (const k of Object.keys(SKY_FOG) as (keyof typeof SKY_FOG)[]) {
      assert.ok(k in u, `${name} lacks ${k}`);
      // three.js clones a material's uniforms from ShaderLib: the value must stay the shared object
      assert.equal(THREE.UniformsUtils.clone(u)[k].value, SKY_FOG[k].value, `${name}.${k} is copied, not shared`);
    }
  }
  const merged = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]);
  assert.equal(merged.fogHorizon.value, SKY_FOG.fogHorizon.value, 'a ShaderMaterial made from UniformsLib.fog shares them too');
  // one packed half-precision varying (colour, distance); the linear sky colour is encoded per pixel off the canvas
  assert.match(THREE.ShaderChunk.fog_pars_vertex, /varying mediump vec4 vFogP;/);
  assert.match(THREE.ShaderChunk.fog_pars_fragment, /varying mediump vec4 vFogP;/);
  assert.match(THREE.ShaderChunk.fog_fragment, /kFogColor = linearToOutputTexel\( vec4\( vFogP\.rgb, 1\.0 \) \)/);
  // canvas path: tone mapped and encoded on the CPU, never per pixel (docs/realism/phone-check) nor per vertex
  // (docs/perf-phone)
  assert.match(THREE.ShaderChunk.fog_fragment, /#ifdef TONE_MAPPING\s+vec3 kFogColor = vFogP\.rgb;/);
  assert.doesNotMatch(THREE.ShaderChunk.fog_fragment, /toneMapping\(/);
  assert.match(THREE.ShaderChunk.fog_vertex, /kFogC = kFogCanvas \? kFogSkyAt\( w, fogHOut, fogZOut, fogGOut, fogKOut \) : kFogSkyAt\( w, fogHorizon, fogZenith\.rgb, fogSunCol \* 0\.41, fogDeck\.rgb \);/);
  assert.match(THREE.ShaderChunk.fog_vertex, /else if \( kFogNear \) kFogC = kFogCanvas \? fogHOut : fogHorizon;/);
  // only a program without the sky uniforms still tone maps in the vertex shader (the old haze)
  assert.equal(THREE.ShaderChunk.fog_vertex.match(/kFogOutput\(/g)?.length, 1);
  assert.match(THREE.ShaderChunk.fog_vertex, /if \( fogHorizon\.r \+ fogHorizon\.g \+ fogHorizon\.b <= 0\.0 \) kFogC = kFogCanvas \? kFogOutput\( fogColor \) : fogColor;/);
  assert.ok(THREE.ShaderChunk.fog_pars_vertex.includes(`fogTone.x == ${THREE.AgXToneMapping}.0 ? AgXToneMapping( color ) : fogTone.x == ${THREE.NeutralToneMapping}.0 ? NeutralToneMapping( color )`));
  // phone fix: only hazed vertices work the sky colour out (under 1 % haze it cannot show)
  assert.match(THREE.ShaderChunk.fog_vertex, /bool kFogNear = fogNear \* kFogD < 0\.1 && kFogD < fogFar \* 0\.6;/);
  assert.match(THREE.ShaderChunk.fog_pars_vertex, /uniform float fogNear;/);
  assert.doesNotMatch(THREE.ShaderChunk.fog_vertex, /kFogNear = false;/, 'the bench switch is off without a page');
  assert.match(THREE.ShaderChunk.fog_pars_vertex, /if \( d\.y <= 0\.0 \) return h;/);
});

test('mean cloud weight of the dome grows with cover and stays within 0..1', () => {
  let last = -1;
  for (let c = 0; c <= 1.0001; c += 0.05) {
    const { weight, lit } = meanClouds(c);
    assert.ok(weight > last && weight <= 1 && lit > 0.7 && lit < 0.85, `cover ${c}: ${weight} ${lit}`);
    last = weight;
  }
  assert.ok(Math.abs(meanClouds(0).weight - 0.138 * 0.85) < 1e-9);
});

function tower(storeysHeight: number): { data: ChunkData; id: number } {
  const r = [[0, 0, 3000, 0, 3000, 2000, 0, 2000]]; // 30 x 20 m
  const data = {
    v: 1, cx: 0, cz: 0, terrain: [], water: [], shore: [], roads: [], areas: [], trees: [], decks: [], pdecks: [], names: [],
    buildings: [{ id: 77, r, h: storeysHeight * 100, hs: 1, k: BUILDING_KINDS.indexOf('commercial') }],
  } as unknown as ChunkData;
  return { data, id: 77 };
}
const ctxAt = (detail: 'high' | 'low') => ({ detail, height: { sample: () => 0 }, quality: { name: 'medium' } }) as unknown as BuildContext;
const marked = (b: GeoBuf) => { let n = 0; for (let i = 1; i < b.uv.length; i += 2) if (b.uv[i] < -0.5) n++; return n; };

test('far chunks mark the upper storeys of tall buildings for the window pattern, and only those', () => {
  const { data, id } = tower(40);
  const t = typedBuildings(data).get(id)!;
  assert.ok(t.storeys >= FAR_WINDOWS, `${t.type} ${t.storeys}`);
  const far = new GeoBuf(true), roofs = new GeoBuf(true);
  addTypedBuilding(t, data.buildings[0].r.map((r) => r.map((v) => v / 100)), 0, 0, ctxAt('low'), far, roofs);
  assert.ok(marked(far) >= 4 * 2, 'four walls, two top and two foot vertices each');
  // storey coordinate: from -1 - 100 x style at the first upper floor to (storeys - 1) less at the top
  const vs = far.uv.filter((_, i) => i % 2 === 1 && far.uv[i] < -0.5), st = Math.floor((-Math.max(...vs) - 0.5) / 100);
  assert.equal(Math.max(...vs), -1 - 100 * st);
  assert.equal(Math.min(...vs), -1 - 100 * st - (t.storeys - 1));
  // near chunks keep the atlas (no marks); a low building in a far chunk stays one plain quad per wall
  const near = new GeoBuf(true);
  addTypedBuilding(t, data.buildings[0].r.map((r) => r.map((v) => v / 100)), 0, 0, ctxAt('high'), near, new GeoBuf(true));
  assert.equal(marked(near), 0);
  const low = tower(7), tl = typedBuildings(low.data).get(low.id)!, lb = new GeoBuf(true);
  assert.ok(tl.storeys < FAR_WINDOWS);
  addTypedBuilding(tl, low.data.buildings[0].r.map((r) => r.map((v) => v / 100)), 0, 0, ctxAt('low'), lb, new GeoBuf(true));
  assert.equal(marked(lb), 0);
  assert.equal(lb.idx.length, 4 * 6, 'one quad per wall');
});

// Phone speed (docs/perf-phone/NOTES.md): the canvas path's sky parts are tone mapped and encoded on the CPU. These
// are the bytes three.js's own GLSL (AgX without v5/pipeline.ts's punch, and Neutral) gave for the day horizon on a GPU.
test('the CPU tone mapping of the haze matches three.js\'s shader functions', async () => {
  const { fogOutput } = await import('../../src/world/atmosphere.ts');
  const h: [number, number, number] = [0.5840784178830671, 0.6866853124288864, 0.7379104087672317];
  const gpu: [number, number, number[]][] = [
    [THREE.AgXToneMapping, 1, [182, 188, 190]], [THREE.AgXToneMapping, 1.05, [184, 190, 192]],
    [THREE.NeutralToneMapping, 1, [195, 210, 218]], [THREE.NeutralToneMapping, 1.05, [199, 215, 223]],
  ];
  assert.ok(!THREE.ShaderChunk.tonemapping_pars_fragment.includes('kPunch'), 'this test runs without the V5 pipeline');
  for (const [tm, e, want] of gpu) {
    const got = fogOutput(h, tm, e).map((x) => x * 255);
    got.forEach((v, i) => assert.ok(Math.abs(v - want[i]) <= 1, `${tm} @${e}: ${got.map((x) => x.toFixed(1))} vs ${want}`));
  }
  // no tone mapping: sRGB encoding only
  assert.ok(Math.abs(fogOutput([0.5, 0.5, 0.5], THREE.NoToneMapping, 1)[0] - 0.7353569) < 1e-4);
});
