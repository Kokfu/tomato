// Rain tree shapes (flag `rainvary`, docs/FLAGS.md; notes: docs/realism/street-fix/trees4/NOTES.md).
// Every rain tree used to be the same umbrella, turned and scaled. Here each one is one of RAIN_SHAPES bends of that
// umbrella: a lopsided or two-lobed outline, flat or drooping or vase-shaped, forked low or high, leaning a little, some
// with a clump missing and the sky in its place. It is the same geometry moved about, so it adds no triangle, no mesh
// and no draw call: Medium and High bend it in the vertex shader (one instanced mesh a chunk, as before), Low bakes the
// bent shapes into the chunk's one tree mesh.
// The rule is written twice, here and in GLSL below, with the same numbers. It works in the tree's unit frame
// (trees.ts: x and z in canopy radii, y in tree heights) and only ever lowers foliage: a tree keeps its measured height,
// and its foot stays where it stood.
import * as THREE from 'three';
import { getFlags } from '../flags.ts';
import { leavesEnabled } from './leaves.ts';

let override: boolean | null = null;
/** Explicit override (tests, tools). Pass null to follow the URL again. */
export function setRainVary(v: boolean | null): void { override = v; }
/** (the bend lives in the leaf crown's shader patch: nothing without `leaves`, or without `trees`) */
export function rainVaryEnabled(): boolean { return (override !== null ? override : getFlags().rainvary) && leavesEnabled(); }

export const RAIN_SHAPES = 16;
/** A tree's shape from its turn `a` (TreeSite.a, the instance's yaw as a share of a full turn). */
export const rainShapeOf = (a: number): number => Math.min(RAIN_SHAPES - 1, Math.floor((((a * 7) % 1) + 1) % 1 * RAIN_SHAPES));

/**
 * Values of the `k3rain` vertex attribute: 0 nothing to do with a rain tree (what a geometry without it reads), 1 bends
 * with the tree, 2 to 5 also a clump that some shapes leave out, with the side branch that carries it (the clumps none of
 * the five limbs ends in; by the clump's place in trees.ts `pads`).
 */
export const RAIN_BEND = 1, RAIN_CLUMP: Record<number, number> = { 5: 2, 7: 3, 10: 4, 3: 5 };
/** The furthest a bend reaches past the shape as built, for bounding spheres. */
export const RAIN_REACH = 1.45;

const A = [0.618034, 0.754878, 0.56984, 0.819173], B = [0.671044, 0.5497, 0.857675, 0.414214], C = [0.732051, 0.302776, 0.236068, 0.44949];
const fr = (x: number): number => x - Math.floor(x), clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
const four = (k: number, c: readonly number[]): number[] => c.map((g) => fr((k + 0.5) * g));

/** Is the clump (attribute value `code`) left out of shape k? */
export function rainDropped(k: number, code: number): boolean {
  const q = fr((k + 0.5) * C[0]);
  return code === 2 ? q < 0.13 : code === 3 ? q >= 0.25 && q < 0.38 : code === 4 ? q >= 0.5 && q < 0.63 : code === 5 ? q >= 0.75 && q < 0.88 : false;
}
/** Where a point (x, y, z) of the unit tree stands in shape k. */
export function rainBend(x: number, y: number, z: number, k: number): [number, number, number] {
  const a = four(k, A), b = four(k, B), c = four(k, C), TAU = Math.PI * 2;
  const r = Math.hypot(x, z), dx = x / Math.max(r, 1e-4), dz = z / Math.max(r, 1e-4);
  const u = clamp01((y - 0.3) / 0.45), up = u * u * (3 - 2 * u);
  const along = dx * Math.cos(a[0] * TAU) + dz * Math.sin(a[0] * TAU), two = (dx * dx - dz * dz) * Math.cos(a[1] * TAU) + 2 * dx * dz * Math.sin(a[1] * TAU);
  const s = 1 + up * (0.16 - 0.14 * a[2] + 0.15 * along + 0.13 * two);
  const side = 0.5 + 0.5 * (dx * Math.cos(a[3] * TAU) + dz * Math.sin(a[3] * TAU));
  const v = clamp01(y / 0.7), lean = clamp01(y / 0.6), rr = Math.min(r, 1.25);
  const down = (-0.1 + 0.24 * b[0]) * rr * rr + 0.07 * b[1] * side * rr;
  return [
    x * s + Math.cos(b[3] * TAU) * 0.16 * c[1] * lean * lean + up * 0.045 * Math.sin(z * 5 + k),
    y - up * down + (0.27 * b[2] - 0.13) * 4 * v * (1 - v),
    z * s + Math.sin(b[3] * TAU) * 0.16 * c[1] * lean * lean + up * 0.045 * Math.sin(x * 5 + k * 1.7),
  ];
}

const n = (v: number): string => (Number.isInteger(v) ? v.toFixed(1) : String(v));
const vec = (v: readonly number[]): string => `vec4(${v.map(n).join(', ')})`;
/** The same rule for the vertex shader; `k3rainKey` reads the shape from the instance's turn. */
export const RAIN_GLSL = /* glsl */ `
attribute float k3rain;
float k3rainKey(mat4 m) { return min(${n(RAIN_SHAPES - 1)}, floor(fract(fract(atan(-m[0].z, m[0].x) / 6.2831853) * 7.0) * ${n(RAIN_SHAPES)})); }
bool k3rainGone(float k, float code) {
  float q = fract((k + 0.5) * ${n(C[0])});
  return code < 1.5 ? false : code < 2.5 ? q < 0.13 : code < 3.5 ? q >= 0.25 && q < 0.38 : code < 4.5 ? q >= 0.5 && q < 0.63 : q >= 0.75 && q < 0.88;
}
vec3 k3rainBend(vec3 p, float k) {
  vec4 a = fract((k + 0.5) * ${vec(A)}), b = fract((k + 0.5) * ${vec(B)}), c = fract((k + 0.5) * ${vec(C)});
  float r = length(p.xz); vec2 d = p.xz / max(r, 1e-4);
  float up = smoothstep(0.3, 0.75, p.y);
  vec2 a0 = vec2(cos(a.x * 6.2831853), sin(a.x * 6.2831853)), a1 = vec2(cos(a.y * 6.2831853), sin(a.y * 6.2831853));
  float s = 1.0 + up * (0.16 - 0.14 * a.z + 0.15 * dot(d, a0) + 0.13 * dot(vec2(d.x * d.x - d.y * d.y, 2.0 * d.x * d.y), a1));
  float side = 0.5 + 0.5 * dot(d, vec2(cos(a.w * 6.2831853), sin(a.w * 6.2831853)));
  float v = clamp(p.y / 0.7, 0.0, 1.0), lean = clamp(p.y / 0.6, 0.0, 1.0), rr = min(r, 1.25);
  float down = (-0.1 + 0.24 * b.x) * rr * rr + 0.07 * b.y * side * rr;
  vec2 l = vec2(cos(b.w * 6.2831853), sin(b.w * 6.2831853)) * 0.16 * c.y * lean * lean;
  return vec3(p.x * s + l.x + up * 0.045 * sin(p.z * 5.0 + k), p.y - up * down + (0.27 * b.z - 0.13) * 4.0 * v * (1.0 - v), p.z * s + l.y + up * 0.045 * sin(p.x * 5.0 + k * 1.7));
}`;

/** A geometry's bounding sphere, a bend's reach wider (the shader moves vertices the culling cannot see). */
export function rainSphere(g: THREE.BufferGeometry): void { g.computeBoundingSphere(); g.boundingSphere!.radius *= RAIN_REACH; }

/** The wood's material: a rain tree's wood bends with its crown (vertices without the attribute stay where they are). */
export const RAIN_WOOD_VERT = /* glsl */ `
#ifdef USE_INSTANCING
  if (k3rain > 0.5) { float k3k = k3rainKey(instanceMatrix); transformed = k3rainBend(k3rainGone(k3k, k3rain) ? vec3(0.0) : transformed, k3k); }
#endif`;

/** Low: shape k of the kit's wood or crown as a geometry of its own to bake, without the clumps it leaves out. */
export function bentGeometry(g: THREE.BufferGeometry, k: number): THREE.BufferGeometry {
  const p = g.getAttribute('position'), l = g.getAttribute('leaf'), code = g.getAttribute('k3rain');
  const map = new Int32Array(p.count).fill(-1), keep: number[] = [];
  for (let i = 0; i < p.count; i++) if (!rainDropped(k, code.getX(i))) { map[i] = keep.length; keep.push(i); }
  const pos = new Float32Array(keep.length * 3), leaf = new Float32Array(keep.length * 4);
  keep.forEach((i, j) => {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = l.getW(i);
    const ox = l.getX(i), oy = l.getY(i), oz = l.getZ(i), q = rainBend(x + ox, y + oy, z + oz, k);
    // a card moves as one piece with its centre; the core and the wood bend vertex by vertex
    const v = w > 0.5 ? [q[0] - ox, q[1] - oy, q[2] - oz] : rainBend(x, y, z, k);
    pos.set(v, j * 3); leaf.set([q[0] - v[0], q[1] - v[1], q[2] - v[2], w], j * 4);
  });
  const out = new THREE.BufferGeometry(), copy = (name: string, size: number) => {
    const s = g.getAttribute(name), d = new Float32Array(keep.length * size);
    keep.forEach((i, j) => { for (let c = 0; c < size; c++) d[j * size + c] = s.array[i * size + c]; });
    out.setAttribute(name, new THREE.BufferAttribute(d, size));
  };
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('leaf', new THREE.BufferAttribute(leaf, 4));
  copy('normal', 3); copy('color', 3); copy('uv', 2);
  const idx: number[] = [];
  for (let i = 0; i < g.index!.count; i += 3) { const t = [0, 1, 2].map((o) => map[g.index!.getX(i + o)]); if (t.every((v) => v >= 0)) idx.push(...t); }
  out.setIndex(idx);
  return out;
}
