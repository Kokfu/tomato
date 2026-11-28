// N3-M3: night and rain done properly (node --test). The light picker, the light sources the builders record, the
// flag, and the phone variant of the wet road (no light streaks).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { parseFlags } from '../../src/flags.ts';
import { LIGHT_KIND, LIGHT_STRIDE, LOW_LIGHTS, NL, NL_MAX, nightLightEnabled, setNightLight, wetGround } from '../../src/world/nightRain.ts';
import { NightLights } from '../../src/world/NightLights.ts';
import { GeoBuf } from '../../src/world/Materials.ts';
import { headlightGeometry, lightPool } from '../../src/world/StreetFurniture.ts';

test('flag: on by default in a browser, ?nightlight=0 turns it off, off without a location', () => {
  assert.equal(parseFlags('').nightlight, true);
  assert.equal(parseFlags('?nightlight=0').nightlight, false);
  assert.equal(parseFlags('', false).nightlight, false);
  assert.equal(nightLightEnabled(), false); // node: no location
});

test('a lamp pool records its lamp (above the pool, range from its size) only with the flag on', () => {
  const ground = () => 2;
  const off = new GeoBuf();
  lightPool(off, ground, 10, 20, 8, false);
  assert.equal(off.lights, null);
  setNightLight(true);
  try {
    const on = new GeoBuf();
    lightPool(on, ground, 10, 20, 8, false);
    lightPool(on, ground, 30, 20, 11, true, 0.5, LIGHT_KIND.festoon);
    assert.equal(on.lights!.length, 2 * LIGHT_STRIDE);
    assert.deepEqual(on.lights!.slice(0, 6).map((v) => +v.toFixed(2)), [10, 7.9, 20, 11.2, 1, LIGHT_KIND.lamp]);
    assert.deepEqual(on.lights!.slice(6).map((v) => +v.toFixed(2)), [30, 10.6, 20, 15.4, 0.5, LIGHT_KIND.festoon]);
    // the headlight patch fades to the sides too (4 vertices per row instead of 2)
    assert.equal(headlightGeometry().getAttribute('position').count, 12);
  } finally { setNightLight(null); }
  assert.equal(headlightGeometry().getAttribute('position').count, 6);
});

/** A chunk group at the origin holding one lamp every 25 m along +x (z = 6, 6 m up, range 11). */
function street(): THREE.Group {
  const root = new THREE.Group(), chunk = new THREE.Group(), pools = new THREE.Object3D();
  const lights: number[] = [];
  for (let x = -100; x <= 400; x += 25) lights.push(x, 6, 6, 11, 1, LIGHT_KIND.lamp);
  pools.userData.lights = lights;
  chunk.add(pools);
  root.add(chunk);
  return root;
}
const camAt = (x: number): THREE.PerspectiveCamera => {
  const c = new THREE.PerspectiveCamera();
  c.position.set(x, 1.7, 0);
  c.lookAt(x + 10, 1.7, 0);
  c.updateMatrixWorld();
  return c;
};
/** Weight of every lit slot by the lamp's x (colour red / gain: lamps are red 1.0, strength 1). */
const weights = (nl: NightLights): Map<number, number> => {
  const m = new Map<number, number>();
  for (let i = 0; i < NL_MAX; i++) {
    const p = NL.uNLPos.value[i];
    if (p.w <= 0) break;
    m.set(Math.round(p.x), NL.uNLCol.value[i].x / nl.gain[LIGHT_KIND.lamp]);
  }
  return m;
};

test('the picker: empty by day; at night the lamps nearest the point ahead, in order, no more than the slots', () => {
  const nl = new NightLights(street());
  nl.update(1, camAt(0), 0);
  assert.equal(NL.uNLPos.value[0].w, 0, 'by day every slot is empty');
  nl.update(1, camAt(0), 1);
  assert.ok(nl.gathered > 0 && nl.gathered <= 15, `gathered within 90 m: ${nl.gathered}`);
  const w = weights(nl);
  assert.ok(w.size <= NL_MAX - nl.maxHeads);
  assert.ok(w.has(0) && w.has(25), 'the lamps beside and ahead of the camera are lit');
  nl.setLow(true);
  nl.update(1, camAt(0), 1);
  assert.ok(weights(nl).size <= LOW_LIGHTS - nl.maxHeads, 'Low: fewer slots');
});

test('the picker never pops a light: walking along the street, no weight jumps', () => {
  const nl = new NightLights(street());
  let prev = new Map<number, number>(), worst = 0;
  for (let x = 0; x <= 150; x += 0.25) {
    nl.update(0.6, camAt(x), 1); // (0.6 s: the lamps are gathered again at every step)
    const w = weights(nl);
    if (x > 0) for (const k of new Set([...w.keys(), ...prev.keys()])) worst = Math.max(worst, Math.abs((w.get(k) ?? 0) - (prev.get(k) ?? 0)));
    prev = w;
  }
  assert.ok(worst < 0.1, `largest change of a lamp's weight between two steps 0.25 m apart: ${worst.toFixed(3)}`);
});

test('headlights: the player\'s car always gets the first slot, as a beam pointing its way', () => {
  const nl = new NightLights(street());
  nl.heads.push(40, 0, 0, 0, 0, /* traffic */ 300, 0, 300, 0, 0, /* the player's car, far away */ 5, 0.2, 1, Math.PI / 2, 1);
  nl.update(1, camAt(0), 1);
  const p = NL.uNLPos.value[0], d = NL.uNLDir.value[0];
  assert.deepEqual([+p.x.toFixed(2), +p.z.toFixed(2)], [7.1, 1]);
  assert.ok(d.x > 0.99 && d.w > -1, 'a beam along +x');
  assert.ok(NL.uNLPos.value[1].w > 0 && NL.uNLDir.value[1].w > -1, 'then the traffic in front');
});

test('traffic headlights never pop either: two cars passing each other on the way to the camera', () => {
  const nl = new NightLights(new THREE.Group());
  nl.setLow(true); // one headlight slot
  let prev = -1, worst = 0;
  for (let t = 0; t <= 1; t += 0.01) {
    nl.heads.length = 0;
    nl.heads.push(10 + 30 * t, 0, 1, 0, 0, 40 - 30 * t, 0, -1, 0, 0); // car A drives away, car B comes closer
    nl.update(1, camAt(0), 1);
    const w = NL.uNLPos.value[0].w > 0 && NL.uNLDir.value[0].w > -1.5 ? NL.uNLCol.value[0].x / nl.gain.head : 0;
    const x = NL.uNLPos.value[0].x;
    if (prev >= 0 && Math.abs(x - prev) < 1) worst = Math.max(worst, 0); // same car
    else if (prev >= 0) worst = Math.max(worst, w); // the slot changed hands: the new car must start from (near) 0
    prev = w > 0 ? x : -1;
  }
  assert.ok(worst < 0.15, `a car took the slot at weight ${worst.toFixed(2)}`);
});

test('the wet road on the phone (Low) has no light streaks and no drop rings: no reflection of any kind', () => {
  assert.ok(wetGround(false).includes('uNLPos') && wetGround(false).includes('uRain'));
  assert.ok(!wetGround(true).includes('uNLPos') && !wetGround(true).includes('uRain'));
});
