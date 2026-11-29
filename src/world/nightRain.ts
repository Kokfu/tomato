// N3-M3: night and rain done properly (flag `nightlight`, `?nightlight=0` = night 2's night and rain).
//
// Three cheap pieces, shared by the city's materials (Materials.ts), the Jalan China section (v5/materials.ts), the
// traffic, the player's car and character, and the rain:
// - **Light that falls on things.** The few lights nearest to where the camera looks (street lamps, lit shops, the
//   headlights of the player's car and of the nearest traffic) are handed to the shaders as uniforms every frame and
//   light walls, people, vehicles, trees and the five-foot ways in a Lambert term. No shadow, no draw call, no program
//   compiled when night falls: by day every slot is empty and the loop ends at once.
// - **A roof mask.** A small top-down depth map of what stands above the ground round the camera (roofs, arcades,
//   the India Street canopy, the five-foot ways' upper floors), rendered while it rains or the ground is wet, every
//   few metres the camera moves. Rain streaks below a roof are not drawn, and ground below a roof stays dry.
// - **One wet ground.** The city's roads and the Jalan China section's roads share one wet look (darker, puddles,
//   rings, the sky at a grazing angle), and at night a warm tint from lit signs; on Medium and High each near light
//   also lies on the wet road as a streak. No planar or screen-space reflection anywhere.
import * as THREE from 'three';
import { getFlags } from '../flags.ts';

let force: boolean | null = null;
/** Override the flag in unit tests (`null`: follow `?nightlight`). */
export function setNightLight(on: boolean | null): void { force = on; }
/** True unless `?nightlight=0` (and false in node tools and unit tests, which have no `location`). */
export function nightLightEnabled(): boolean { return force ?? getFlags().nightlight; }

/** Light slots handed to the shaders. Low fills at most `LOW_LIGHTS` of them. */
export const NL_MAX = 8;
export const LOW_LIGHTS = 4;

/** Kinds of fixed light source, recorded where they are built (chunk meshes carry them in `userData.lights`). */
export const LIGHT_KIND = { lamp: 0, shop: 1, festoon: 2 } as const;
/** Floats per fixed light in `userData.lights`: local x, y, z, range, strength, kind. */
export const LIGHT_STRIDE = 6;

/**
 * World-space lights: `uNLPos` xyz and range (0 = empty; the slots are filled in order), `uNLCol` rgb already scaled by
 * darkness and fade, w = how much it lights level ground (0 for lamps and headlights: their pool on the ground is
 * drawn already), `uNLDir` the beam direction and the cosine of its edge (w < -1.5: all round).
 */
export const NL = {
  uNLPos: { value: Array.from({ length: NL_MAX }, () => new THREE.Vector4()) },
  uNLCol: { value: Array.from({ length: NL_MAX }, () => new THREE.Vector4()) },
  uNLDir: { value: Array.from({ length: NL_MAX }, () => new THREE.Vector4(0, 0, 0, -2)) },
  /** Darkness of the hour, 0..1, without the rain's share (lamps light things only in the dark). */
  uDark: { value: 0 },
};

const BLANK = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
BLANK.needsUpdate = true;
/** The roof mask (RoofMask.ts). `uRoofBox`: west edge x, south edge z, 1 / size, on; `uRoofY`: top, depth range, texels across. */
export const ROOF = {
  uRoofMap: { value: BLANK as THREE.Texture },
  uRoofBox: { value: new THREE.Vector4(0, 0, 1, 0) },
  uRoofY: { value: new THREE.Vector3(0, 1, 1) },
};

/**
 * Merge (phone budget, docs/south/merge/NOTES.md): what the shaders read. The same lights as `NL`, as flat arrays (three.js
 * uploads a Float32Array as it is; an array of Vector4 it first copies element by element, on every material switch),
 * plus each light's position and beam direction in view space, worked out once a frame here instead of once per pixel
 * per light. `syncShaderLights` fills them from `NL` after NightLights.update. The picture is the same on every preset.
 */
export const NLS = {
  uNLPos: { value: new Float32Array(NL_MAX * 4) },
  uNLCol: { value: new Float32Array(NL_MAX * 4) },
  uNLDir: { value: new Float32Array(NL_MAX * 4) },
  /**
   * The lights for the surface term, three vec4 per slot in one array (three.js sends a uniform array on every material
   * switch, uncached: one call instead of three): view-space position and range (w = 0: empty); colour and ground
   * share; view-space beam direction (unit) and the cosine of its edge (w < -1.5: all round).
   */
  uNLP: { value: new Float32Array(NL_MAX * 12) },
  /** A view-space sphere round every lit slot's reach (w = 0: no light): a pixel outside it skips the loop. */
  uNLAll: { value: new THREE.Vector4() },
  uDark: NL.uDark,
};

/** Copy `NL` into the shaders' flat arrays, with view-space positions and directions for this frame's `view` matrix. */
export function syncShaderLights(view: THREE.Matrix4): void {
  const e = view.elements, P = NLS.uNLPos.value, C = NLS.uNLCol.value, D = NLS.uNLDir.value, Q = NLS.uNLP.value;
  let n = 0, cx = 0, cy = 0, cz = 0;
  for (let i = 0, o = 0, q = 0; i < NL_MAX; i++, o += 4, q += 12) {
    const p = NL.uNLPos.value[i], c = NL.uNLCol.value[i], d = NL.uNLDir.value[i];
    P[o] = p.x; P[o + 1] = p.y; P[o + 2] = p.z; P[o + 3] = p.w;
    C[o] = c.x; C[o + 1] = c.y; C[o + 2] = c.z; C[o + 3] = c.w;
    D[o] = d.x; D[o + 1] = d.y; D[o + 2] = d.z; D[o + 3] = d.w;
    const vx = e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12], vy = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13], vz = e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14];
    Q[q] = vx; Q[q + 1] = vy; Q[q + 2] = vz; Q[q + 3] = p.w;
    Q[q + 4] = c.x; Q[q + 5] = c.y; Q[q + 6] = c.z; Q[q + 7] = c.w;
    const x = e[0] * d.x + e[4] * d.y + e[8] * d.z, y = e[1] * d.x + e[5] * d.y + e[9] * d.z, z = e[2] * d.x + e[6] * d.y + e[10] * d.z;
    const l = Math.hypot(x, y, z) || 1;
    Q[q + 8] = x / l; Q[q + 9] = y / l; Q[q + 10] = z / l; Q[q + 11] = d.w;
    // (the slots are filled in order: the first empty one ends the lights, as in the shader)
    if (p.w > 0 && n === i) { n++; cx += vx; cy += vy; cz += vz; }
  }
  const all = NLS.uNLAll.value;
  if (n === 0) { all.set(0, 0, 0, 0); return; }
  cx /= n; cy /= n; cz /= n;
  let r = 0;
  for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(Q[i * 12] - cx, Q[i * 12 + 1] - cy, Q[i * 12 + 2] - cz) + Q[i * 12 + 3]);
  all.set(cx, cy, cz, r * 1.001 + 0.01);
}

/** GLSL: the light uniforms. */
export const NL_PARS = /* glsl */ `
#define NL_MAX ${NL_MAX}
uniform vec4 uNLPos[NL_MAX];
uniform vec4 uNLCol[NL_MAX];
uniform vec4 uNLDir[NL_MAX];
uniform vec4 uNLP[NL_MAX * 3];
uniform vec4 uNLAll;
uniform float uDark;
`;

/** GLSL (after <lights_fragment_end>): the near lights on this surface, in view space. */
const NL_APPLY = /* glsl */ `
  // (merge: a pixel outside the sphere round every light's reach gets none of them: the loop is skipped)
  if (uNLAll.w > 0.0 && dot(geometryPosition - uNLAll.xyz, geometryPosition - uNLAll.xyz) < uNLAll.w * uNLAll.w) {
    float nlGround = smoothstep(0.55, 0.85, dot(normal, viewMatrix[1].xyz));
    for (int i = 0; i < NL_MAX; i++) {
      vec4 P = uNLP[i * 3];
      if (P.w <= 0.0) break;
      vec4 C = uNLP[i * 3 + 1];
      // (merge: a lamp or headlight adds nothing to level ground, whose pool is drawn already: skip it there at once)
      if (C.w <= 0.0 && nlGround >= 1.0) continue;
      vec3 d = P.xyz - geometryPosition;
      float dd = dot(d, d), r2 = P.w * P.w;
      if (dd >= r2) continue;
      vec3 l = d * inversesqrt(max(dd, 1e-4));
      vec4 S = uNLP[i * 3 + 2];
      // (a soft window rather than the inverse square, and softer still within a metre or so of the lamp itself: the
      // wall beside a shop or a lamp head is not burnt white, the kerb opposite still gets some)
      float a = (1.0 - dd / r2) * min(1.0, 0.25 + dd * 0.5) * mix(1.0, C.w, nlGround);
      if (S.w > -1.5) a *= smoothstep(S.w, mix(S.w, 1.0, 0.3), dot(-l, S.xyz));
      // (a little wrap: people, trunks and car bodies are lit round their sides too)
      reflectedLight.directDiffuse += C.rgb * (a * max(dot(normal, l) * 0.8 + 0.2, 0.0)) * BRDF_Lambert(material.diffuseColor);
    }
  }`;

/** Add the near lights to a built-in lit shader (Lambert, Phong or Standard) inside an onBeforeCompile. */
export function injectNightLight(shader: THREE.WebGLProgramParametersWithUniforms): void {
  // (the flat arrays replace the Vector4 ones a material's own onBeforeCompile may have put there: V5 and Materials.ts)
  Object.assign(shader.uniforms, NLS);
  // (a wet road declares the light uniforms already: WET_PARS)
  if (!shader.fragmentShader.includes('uniform vec4 uNLPos')) shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${NL_PARS}`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${NL_APPLY}`);
}

/**
 * The material is lit by the near lights at night. Wraps its own onBeforeCompile; `key` must name this material's
 * program uniquely (the wrapper's text is the same for every material, so it cannot be the cache key). No-op with the
 * flag off.
 */
export function litAtNight<T extends THREE.Material>(mat: T, key: string): T {
  if (!nightLightEnabled()) return mat;
  const first = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => { first.call(mat, shader, renderer); injectNightLight(shader); };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/** GLSL: the roof mask, usable in vertex and fragment shaders. `nrRoofH`: height of the lowest roof above xz. */
export const ROOF_PARS = /* glsl */ `
uniform sampler2D uRoofMap;
uniform vec4 uRoofBox;
uniform vec3 uRoofY;
vec2 nrRoofUv(vec2 xz) { return vec2((xz.x - uRoofBox.x) * uRoofBox.z, (uRoofBox.y - xz.y) * uRoofBox.z); }
/** How far inside the mask (0 at its edge, 1 a few metres in). */
float nrRoofIn(vec2 uv) { vec2 e = min(uv, 1.0 - uv); return uRoofBox.w * smoothstep(0.0, 0.06, min(e.x, e.y)); }
/** (where nothing was drawn the depth is 1: open sky, however high the camera is) */
float nrRoofH(vec2 uv) { float d = texture2D(uRoofMap, uv).r; return d > 0.9999 ? -1e4 : uRoofY.x - d * uRoofY.y; }
float nrUnder(vec2 uv, float y) { return smoothstep(0.3, 0.7, nrRoofH(uv) - y); }
/** 0 under the open sky .. 1 under a roof: four texels blended, so a roof's edge is a line and not a staircase. */
float nrCover(vec3 p) {
  vec2 uv = nrRoofUv(p.xz);
  float inside = nrRoofIn(uv);
  if (inside <= 0.0) return 0.0;
  float s = 1.0 / uRoofY.z;
  vec2 t = uv * uRoofY.z - 0.5, f = fract(t), b = (floor(t) + 0.5) * s;
  float c = mix(mix(nrUnder(b, p.y), nrUnder(b + vec2(s, 0.0), p.y), f.x), mix(nrUnder(b + vec2(0.0, s), p.y), nrUnder(b + vec2(s), p.y), f.x), f.y);
  return inside * c;
}
`;

/** GLSL: the noise behind the puddles (the same pattern on every road of the city and the section). */
const WET_NOISE = /* glsl */ `
float nrH(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
float nrN(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(nrH(i), nrH(i + vec2(1, 0)), f.x), mix(nrH(i + vec2(0, 1)), nrH(i + 1.0), f.x), f.y); }
`;

/** Every declaration the wet ground needs (fragment shaders that already declare the ENV uniforms). */
export const WET_PARS = `${NL_PARS}${ROOF_PARS}${WET_NOISE}`;

/**
 * GLSL statements for a wet road, pavement or floor. In: `p` (world position), `n` (world normal), `dist` (to the
 * camera), `nrAlb` (albedo, darkened here), and `ENV`'s uWet / uRain / uEnvTime / uSkyRefl / uNight. Adds to
 * `totalEmissiveRadiance`. `low`: the Low preset (no rings, no light streaks). Declares `nrWet`.
 */
export function wetGround(low: boolean): string {
  return /* glsl */ `
    float nrWet = 0.0;
    if (uWet > 0.003 && n.y > 0.6) {
      nrWet = uWet * (1.0 - nrCover(p));
      vec3 kv = normalize(cameraPosition - p);
      float pud = smoothstep(0.5, 0.68, nrN(p.xz * 0.17 + 3.7) * 0.72 + nrN(p.xz * 0.61 + 11.0) * 0.28) * smoothstep(0.3, 0.85, nrWet);
      nrAlb *= mix(1.0, 0.6, nrWet) * (1.0 - 0.3 * pud);
      float shine = 1.0, graze = pow(1.0 - max(kv.y, 0.0), 5.0), open = nrWet / max(uWet, 1e-3);
      ${low ? '' : /* glsl */ `
      if (uRain > 0.02 && dist < 45.0) {
        vec2 c = p.xz / 0.6, id = floor(c);
        float t = fract(uEnvTime * 1.3 + nrH(id));
        float rr = length(fract(c) - 0.5 - (vec2(nrH(id + 7.0), nrH(id + 13.0)) - 0.5) * 0.5);
        shine += open * uRain * 1.6 * (1.0 - t) * smoothstep(0.06, 0.0, abs(rr - t * 0.45)) * (1.0 - dist / 45.0);
      }`}
      totalEmissiveRadiance += uSkyRefl * (nrWet * (0.03 + 0.55 * graze) * (0.3 + 0.7 * pud) * shine);
      // lit signs and shop fronts tint a wet street warm at night
      totalEmissiveRadiance += vec3(1.0, 0.6, 0.3) * (nrWet * uDark * (0.012 + 0.05 * graze) * (0.4 + 0.6 * pud));
      ${low ? '' : /* glsl */ `
      // each near light lies on the wet road as a streak toward the eye (tight across, long along the view)
      vec2 rh = -kv.xz / max(length(kv.xz), 1e-3);
      for (int i = 0; i < NL_MAX; i++) {
        vec4 P = uNLPos[i];
        if (P.w <= 0.0) break;
        vec3 d = P.xyz - p;
        float dl = length(d.xz), az = 1.0 - dot(rh, d.xz / max(dl, 0.5)), el = kv.y - d.y / max(length(d), 0.5);
        totalEmissiveRadiance += uNLCol[i].rgb * (nrWet * (0.2 + 0.8 * pud) * 0.07 * exp(-az * 380.0 - el * el * 28.0) / (1.0 + dl * 0.06));
      }`}
    }`;
}

/** Materials and objects the roof mask leaves out (roads, trees, lamps, the traffic, people, the sky ...). */
export const noRoof = { materials: new Set<THREE.Material>(), objects: new Set<THREE.Object3D>() };
/** Leave a material out of the roof mask (for a material made per chunk: until it is disposed). */
export function markNoRoof(mat: THREE.Material): void {
  noRoof.materials.add(mat);
  mat.addEventListener('dispose', () => noRoof.materials.delete(mat));
}

/**
 * An additive light material (lamp pools, headlight patches) fades into the haze by dimming, not by mixing toward the
 * haze colour. Turns the material's fog on; `key` names its program.
 */
export function fadeInHaze(mat: THREE.MeshBasicMaterial, key: string): void {
  mat.fog = true;
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace(/gl_FragColor\.rgb = mix\([^;]*\);/, 'gl_FragColor.rgb *= 1.0 - fogFactor;'));
  };
  mat.customProgramCacheKey = () => key;
}
