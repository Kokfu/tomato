// E9 (PLAN_ECONOMY.md): the tambang, built in code from the V5 kit (no download): a narrow timber hull, painted, with a
// white sheer stripe, a pitched canopy on four posts over the benches, an outboard at the stern with its boatman, and a
// lamp at the bow. About 700 triangles.
//
// It is drawn the way the traffic's and the parked vehicles' bodies are (src/life/LifeRender.ts `vehicleGeometry`): the
// same vertex attributes, so every boat is one instance of ONE InstancedMesh with the traffic's material and shader
// program (no new program). `iPaint.rgb` paints the hull (the canopy takes a lighter tone of it); `iPaint.w` 2 is a
// moored boat (no lamp, and the passengers, the `rider` vertices, are folded away), 0 one under way with passengers.
import * as THREE from 'three';
import { Kit, hex, mix, shade } from '../v5/kit.ts';
import type { Col, V3 } from '../v5/kit.ts';
import { TAMBANG } from './BoatPhysics.ts';

/** Hull paints of the moored tambang (plain colours, as on the waterfront's dressing). */
export const TAMBANG_PAINTS = [0x1f4f9a, 0xb3261e, 0x1c7a4a, 0x2a6f8f, 0x1f4f9a, 0xd9a520];

const TIMBER = hex(0x8a6a48), TIMBER_IN = hex(0x6e5236), WHITE = hex(0xf1efe8), DARK = hex(0x1f2023), STEEL = hex(0x6f7377);
const SKIN = [hex(0xb07a52), hex(0x95653f), hex(0xc79a72), hex(0x7a5236)];
const SHIRTS = [hex(0x2f5f8a), hex(0xe9e2c8), hex(0x8a2f3a), hex(0x2e6b4f), hex(0xe0b23a)];
const LAMP = hex(0xf4f1e8);

/** Half length and half width at the beam, the keel and the sheer (metres; the kit's +x is the bow). */
const L = TAMBANG.halfLen, W = TAMBANG.halfWid - 0.02, KEEL = -0.24, SHEER = 0.44;
/** Stations from the transom to the stem: [x, half width at the sheer]. */
const STATIONS: [number, number][] = [[-L, W * 0.66], [-L * 0.72, W * 0.94], [-L * 0.25, W], [L * 0.35, W], [L * 0.7, W * 0.66], [L * 0.9, W * 0.3], [L, 0.04]];
/** Rise of the sheer toward the bow (and a little at the stern). */
const lift = (x: number) => (x > L * 0.3 ? ((x - L * 0.3) / (L * 0.7)) ** 2 * 0.4 : x < -L * 0.6 ? ((-L * 0.6 - x) / (L * 0.4)) * 0.08 : 0);

function figure(k: Kit, x: number, z: number, ry: number, shirt: Col, skin: Col, seat: number): void {
  k.at({ x, y: seat, z, ry }, () => {
    k.box(-0.16, 0.16, 0, 0.12, -0.17, 0.17, shade(shirt, 0.55));            // lap
    k.box(0.1, 0.24, -0.38, 0.06, -0.16, 0.16, shade(shirt, 0.5));           // shins
    k.box(-0.13, 0.11, 0.1, 0.58, -0.17, 0.17, shirt);                       // body
    k.box(-0.07, 0.07, 0.58, 0.64, -0.05, 0.05, skin);                       // neck
    k.sphere(0, 0.75, 0, 0.11, 6, 4, skin);                                  // head
  });
}

/**
 * The tambang into one kit buffer ('boat'), +x forward. `paint` colours the hull (and, lighter, the canopy). Returns the
 * vertex counts at which the bow lamp starts and ends and the passengers start (they are built last).
 */
export function tambang(k: Kit, paint: Col): { lamp0: number; lamp1: number; riders: number } {
  k.use('boat');
  const roof = mix(shade(paint, 0.6), WHITE, 0.35);
  // hull sides, the sheer stripe and the inside of the planking, station by station
  for (let i = 0; i < STATIONS.length - 1; i++) {
    const [a0, w0] = STATIONS[i], [a1, w1] = STATIONS[i + 1], g0 = SHEER + lift(a0), g1 = SHEER + lift(a1);
    const b0 = w0 * 0.55, b1 = w1 * 0.55, s0 = g0 - 0.11, s1 = g1 - 0.11;
    for (const s of [1, -1]) {
      const q = (p: V3[], c: Col | Col[]) => k.poly(s > 0 ? p : [p[1], p[0], p[3], p[2]].map(([x, y, z]) => [x, y, -z] as V3), c);
      q([[a0, KEEL, b0], [a1, KEEL, b1], [a1, s1, w1 * 0.97], [a0, s0, w0 * 0.97]], [shade(paint, 0.7), shade(paint, 0.7), paint, paint]);
      q([[a0, s0, w0 * 0.97], [a1, s1, w1 * 0.97], [a1, g1, w1], [a0, g0, w0]], WHITE);
      // the inside of the planking (seen from the helm), from the floor to the gunwale
      q([[a1, 0.06, b1 + 0.04], [a0, 0.06, b0 + 0.04], [a0, g0, w0 - 0.05], [a1, g1, w1 - 0.05]], TIMBER_IN);
      // the gunwale's top
      q([[a0, g0, w0], [a1, g1, w1], [a1, g1, w1 - 0.05], [a0, g0, w0 - 0.05]], shade(WHITE, 0.85));
    }
    // floor boards and the bottom
    k.poly([[a0, 0.06, -(b0 + 0.04)], [a0, 0.06, b0 + 0.04], [a1, 0.06, b1 + 0.04], [a1, 0.06, -(b1 + 0.04)]], TIMBER);
    k.poly([[a0, KEEL, b0], [a0, KEEL, -b0], [a1, KEEL, -b1], [a1, KEEL, b1]], shade(paint, 0.45));
  }
  // the transom, outside and in
  const [ta, tw] = STATIONS[0], tg = SHEER + lift(ta);
  k.poly([[ta, KEEL, -tw * 0.55], [ta, KEEL, tw * 0.55], [ta, tg, tw], [ta, tg, -tw]], shade(paint, 0.8));
  k.poly([[ta + 0.02, 0.06, tw * 0.6], [ta + 0.02, 0.06, -tw * 0.6], [ta + 0.02, tg, -tw + 0.05], [ta + 0.02, tg, tw - 0.05]], TIMBER_IN);
  // benches across the hull and the boatman's seat
  for (const x of [-1.55, -0.2, 1.15]) k.box(x - 0.13, x + 0.13, 0.27, 0.33, -W * 0.93, W * 0.93, TIMBER, 'y-');
  k.box(-L + 0.45, -L + 0.85, 0.24, 0.3, -W * 0.6, W * 0.6, TIMBER, 'y-');
  // the canopy: four posts, a pitched roof (both faces, the underside darker) and its gable ends
  const r0 = -2.05, r1 = 1.75, eave = 1.52, ridge = 1.86, ew = W + 0.08;
  for (const x of [r0 + 0.15, r1 - 0.15]) for (const s of [-1, 1]) k.box(x - 0.035, x + 0.035, 0.3, eave, s * (W - 0.1) - 0.035, s * (W - 0.1) + 0.035, WHITE, 'y-y+');
  for (const s of [1, -1]) {
    const top: V3[] = [[r0, eave, s * ew], [r1, eave, s * ew], [r1, ridge, 0], [r0, ridge, 0]];
    k.poly(s > 0 ? top : [top[1], top[0], top[3], top[2]], roof);
    k.poly(s > 0 ? [top[1], top[0], top[3], top[2]] : top, shade(roof, 0.55));
  }
  for (const x of [r0, r1]) {
    const g: V3[] = [[x, eave, -ew], [x, eave, ew], [x, ridge, 0]];
    k.poly(x > 0 ? g : [g[1], g[0], g[2]], shade(roof, 0.8));
  }
  // the outboard: cowling, leg and the tiller arm
  k.box(-L - 0.42, -L - 0.05, 0.36, 0.78, -0.17, 0.17, DARK);
  k.box(-L - 0.3, -L - 0.16, -0.42, 0.36, -0.06, 0.06, STEEL, 'y+');
  k.box(-L - 0.05, -L + 0.55, 0.6, 0.66, -0.03, 0.03, STEEL);
  // the boatman at the tiller
  figure(k, -L + 0.65, 0.14, 0, SHIRTS[1], SKIN[0], 0.3);
  // the bow lamp on its post (lit at night while the boat is under way)
  k.box(L * 0.83 - 0.03, L * 0.83 + 0.03, SHEER + lift(L * 0.83), SHEER + lift(L * 0.83) + 0.5, -0.03, 0.03, WHITE, 'y-');
  const lamp0 = k.bufs.get('boat')!.count;
  const ly = SHEER + lift(L * 0.83) + 0.5;
  k.box(L * 0.83 - 0.07, L * 0.83 + 0.07, ly, ly + 0.13, -0.07, 0.07, LAMP);
  const lamp1 = k.bufs.get('boat')!.count;
  // passengers on the benches (folded away on a moored boat)
  const riders = lamp1;
  figure(k, -1.55, 0.36, 0, SHIRTS[0], SKIN[1], 0.33);
  figure(k, -1.55, -0.36, 0, SHIRTS[2], SKIN[2], 0.33);
  figure(k, -0.2, 0.3, 0, SHIRTS[3], SKIN[3], 0.33);
  figure(k, 1.15, -0.25, 0, SHIRTS[4], SKIN[1], 0.33);
  return { lamp0, lamp1, riders };
}

/**
 * The tambang's geometry with the attributes of the traffic's vehicle material (LifeRender `vehicleGeometry`), +Z
 * forward: `color` is the boat with black paint, `tintK` what white paint adds, `glow` the bow lamp, `rider` the
 * passengers. The caller adds the instanced `iPaint` attribute.
 */
export function tambangGeometry(): THREE.BufferGeometry {
  const make = (paint: Col) => { const k = new Kit(); const marks = tambang(k, paint); return { b: k.bufs.get('boat')!, marks }; };
  const dark = make([0, 0, 0]), light = make([1, 1, 1]), b = dark.b, n = b.count, { lamp0, lamp1, riders } = dark.marks;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), tint = new Float32Array(n * 3), glow = new Float32Array(n * 4), rider = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    // (the kit's +x forward onto +Z, as the traffic's bodies are turned)
    pos[i * 3] = -b.pos[i * 3 + 2]; pos[i * 3 + 1] = b.pos[i * 3 + 1]; pos[i * 3 + 2] = b.pos[i * 3];
    nor[i * 3] = -b.nor[i * 3 + 2]; nor[i * 3 + 1] = b.nor[i * 3 + 1]; nor[i * 3 + 2] = b.nor[i * 3];
    for (let q = 0; q < 3; q++) { col[i * 3 + q] = b.col[i * 3 + q]; tint[i * 3 + q] = light.b.col[i * 3 + q] - b.col[i * 3 + q]; }
    if (i >= lamp0 && i < lamp1) glow.set([1.6, 1.48, 1.12, 0], i * 4);
    if (i >= riders) rider[i] = 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('tintK', new THREE.BufferAttribute(tint, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(glow, 4));
  g.setAttribute('rider', new THREE.BufferAttribute(rider, 1));
  g.setIndex(b.idx);
  g.computeBoundingSphere();
  return g;
}
