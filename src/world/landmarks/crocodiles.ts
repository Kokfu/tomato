// Icons Q1: the pair of bronze crocodiles on the Kuching Waterfront that spout water during the Darul Hana musical
// fountain show. Procedural model; positions and their basis in src/world/icons/places.ts, sources and labels in
// docs/night2/icons/NOTES.md. Registered only with the `icons` flag (landmarks/index.ts).
//
// VERIFIED FORM (from the written description only; Sticky Mango Rice 2023, stock-photo captions): two bronze,
// stylised, ornate crocodiles, propped up on two legs with their heads raised and their jaws wide open, with long
// bodies like lantaka cannons, shooting long jets of water from their mouths during the show. APPROXIMATE: everything
// else (size, the cannon rings, the scutes, the plinths, the jets' arc). No photograph was copied or traced.
import * as THREE from 'three';
import type { LandmarkBuilder } from '../LandmarkManager.ts';
import { CHUNK_SIZE, WATER_LEVEL } from '../config.ts';
import { CLOCK, clockListeners } from '../env.ts';
import { CROC, CROC_KEY, crocodiles } from '../icons/places.ts';
import { pageCalendar, showOn } from '../icons/calendar.ts';
import { Model, col, type V3 } from './kit.ts';
import { adopt, adopter } from '../worker/adopt.ts';

const BRONZE = col(0x7a5930), BRONZE_DARK = col(0x553d22), BRONZE_HI = col(0xa47c45), TEETH = col(0xc8a66a), EYE = col(0x241a10);
const GRANITE = col(0x8b8882), GRANITE_TOP = col(0xa29e96), JET = col(0x8cc8ff);

/** The water jets of every built pair, shown while a fountain show runs (one listener for all of them). */
const jets = new Set<THREE.Mesh>();
const showJets = (hour: number) => { const on = showOn(hour, pageCalendar().day); for (const j of jets) j.visible = on; };
clockListeners.push((hour) => showJets(hour));
// (the chunk worker builds this model: the main thread keeps the jets it rebuilds, src/world/worker/adopt.ts)
adopter('croc-jets', (o) => {
  const m = o as THREE.Mesh;
  jets.add(m);
  m.geometry.addEventListener('dispose', () => jets.delete(m));
  m.visible = showOn(CLOCK.hour, pageCalendar().day);
});

/** Body spine of one crocodile above its plinth top: [along, up, radius]. Tail on the plinth, head raised. */
const SPINE: [number, number, number][] = [
  [-2.1, 0.06, 0.035], [-1.5, 0.12, 0.09], [-0.9, 0.25, 0.17], [-0.35, 0.43, 0.25], [0.2, 0.66, 0.28], [0.62, 0.9, 0.24], [0.92, 1.08, 0.19],
];
/** Mouth: the point between the open jaws the jet leaves from (along, up). */
const MOUTH: [number, number] = [1.36, 1.36];

function crocodile(m: Model, y0: number, high: boolean): void {
  const P = (a: number, y: number, b = 0): V3 => [a, y0 + y, b];
  const seg = high ? 8 : 5;
  for (let i = 1; i < SPINE.length; i++) {
    const [a0, y1, r0] = SPINE[i - 1], [a1, y2, r1] = SPINE[i];
    m.tube(P(a0, y1), P(a1, y2), r0, r1, seg, i % 2 ? BRONZE : BRONZE_DARK, i === 1);
  }
  // jaws, wide open: the upper one raised steeply, the lower one a little
  m.tube(P(0.9, 1.12), P(1.42, 1.78), 0.17, 0.06, seg, BRONZE, true);
  m.tube(P(0.92, 1.0), P(1.66, 1.2), 0.13, 0.05, seg, BRONZE_DARK, true);
  // front legs propping the body up, and the feet
  for (const s of [-1, 1]) {
    m.tube(P(0.5, 0.78, s * 0.18), P(0.8, 0.02, s * 0.4), 0.085, 0.06, seg - 2, BRONZE_DARK, true);
    m.box(0.74, 0.98, s * 0.4 - 0.09, s * 0.4 + 0.09, y0, y0 + 0.05, BRONZE);
  }
  if (!high) return;
  // the cannon-like rings round the body
  for (const t of [1.35, 2.5, 3.5, 4.55]) {
    const i = Math.floor(t), f = t - i, [a0, y1, r0] = SPINE[i], [a1, y2, r1] = SPINE[i + 1];
    const a = a0 + (a1 - a0) * f, y = y1 + (y2 - y1) * f, r = r0 + (r1 - r0) * f, da = (a1 - a0) * 0.06, dy = (y2 - y1) * 0.06;
    m.tube(P(a - da, y - dy), P(a + da, y + dy), r + 0.035, r + 0.035, 10, BRONZE_HI, true);
  }
  // a row of scutes along the back
  for (let a = -1.75; a <= 0.6; a += 0.24) {
    let i = 1;
    while (i < SPINE.length - 1 && SPINE[i][0] < a) i++;
    const [a0, y1, r0] = SPINE[i - 1], [a1, y2, r1] = SPINE[i], f = (a - a0) / (a1 - a0), y = y1 + (y2 - y1) * f + (r0 + (r1 - r0) * f) * 0.92;
    m.poly([P(a - 0.08, y), P(a + 0.08, y + (y2 - y1) / (a1 - a0) * 0.16), P(a + 0.01, y + 0.1)], BRONZE_HI, P(a, y - 1, 0.5));
    m.poly([P(a - 0.08, y), P(a + 0.08, y + (y2 - y1) / (a1 - a0) * 0.16), P(a + 0.01, y + 0.1)], BRONZE_HI, P(a, y - 1, -0.5));
  }
  // tucked hind legs, eyes on the raised head, teeth along both jaws
  for (const s of [-1, 1]) {
    m.tube(P(-0.45, 0.36, s * 0.2), P(-0.25, 0.04, s * 0.36), 0.07, 0.05, 5, BRONZE_DARK, true);
    m.tube(P(1.02, 1.36, s * 0.1), P(1.08, 1.43, s * 0.12), 0.05, 0.035, 6, EYE, true);
  }
  for (let k = 0; k < 5; k++) {
    const t = 0.25 + k * 0.17;
    for (const s of [-1, 1]) {
      const ua = 0.9 + (1.42 - 0.9) * t, uy = 1.12 + (1.78 - 1.12) * t, ur = 0.17 + (0.06 - 0.17) * t;
      m.poly([P(ua - 0.03, uy - ur * 0.7, s * ur * 0.55), P(ua + 0.03, uy - ur * 0.6, s * ur * 0.55), P(ua + 0.04, uy - ur * 0.7 - 0.07, s * ur * 0.55)], TEETH, P(ua, uy, 0));
      const la = 0.92 + (1.66 - 0.92) * t, ly = 1.0 + (1.2 - 1.0) * t, lr = 0.13 + (0.05 - 0.13) * t;
      m.poly([P(la - 0.03, ly + lr * 0.7, s * lr * 0.55), P(la + 0.03, ly + lr * 0.6, s * lr * 0.55), P(la + 0.02, ly + lr * 0.7 + 0.06, s * lr * 0.55)], TEETH, P(la, ly, 0));
    }
  }
}

/** A jet of water from the mouth over the railing into the river (lit by the show: the lamp-glow material). */
function jet(m: Model, y0: number): void {
  const vx = 5.6, vy = 3.9, g = 9.8, pts: V3[] = [];
  for (let t = 0; t < 2.5; t += 0.07) {
    const a = MOUTH[0] + vx * t, y = y0 + MOUTH[1] + vy * t - 0.5 * g * t * t;
    pts.push([a, y, 0]);
    if (y < WATER_LEVEL + 0.05) break;
  }
  for (let i = 1; i < pts.length; i++) m.tube(pts[i - 1], pts[i], 0.045 + 0.004 * i, 0.049 + 0.004 * i, 5, JET);
}

/** The pair on the promenade behind the railing (chunk 1_-1). */
export const buildCrocodiles: LandmarkBuilder = ({ data, ctx }) => {
  if (`${data.cx}_${data.cz}` !== CROC_KEY) return null;
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE, high = ctx.detail === 'high';
  const body = new Model(), water = new Model();
  for (const c of crocodiles()) {
    const g = ctx.height.sample(c.x, c.z), f = { cx: c.x - ox, cz: c.z - oz, ux: c.ux, uz: c.uz };
    body.frame(f);
    body.box(CROC.plinthA0, CROC.plinthA1, -CROC.plinthB, CROC.plinthB, g - 0.25, g + CROC.plinthH, GRANITE, GRANITE_TOP);
    crocodile(body, g + CROC.plinthH, high);
    if (high) { water.frame(f); jet(water, g + CROC.plinthH); }
  }
  const mesh = body.mesh(ctx, 'bronze-crocodiles');
  if (!mesh) return null;
  if (!high) return mesh;
  const group = new THREE.Group();
  group.name = 'bronze-crocodiles-pair';
  group.add(mesh);
  const spray = water.mesh(ctx, 'bronze-crocodiles-jets');
  if (spray) {
    spray.material = ctx.mats.lampGlow;
    spray.castShadow = spray.receiveShadow = false;
    delete spray.userData.landmark;
    adopt(spray, 'croc-jets');
    group.add(spray);
  }
  return group;
};
