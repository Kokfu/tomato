import * as THREE from 'three';
import { facadeAtlas } from './arch/FacadeAtlas.ts';
import { heritageAtlas } from './arch/HeritageAtlas.ts';
import { cityAtlas, cityGlow } from './arch/CityAtlas.ts';
import { SIGN_V_GLSL } from './arch/ShopSigns2.ts';
import { signs2Enabled } from './district/streetfix.ts';
import { ENV, ENV_PARS } from './env.ts';
import { getFlags } from '../flags.ts';
import { NL, ROOF, WET_PARS, fadeInHaze, litAtNight, markNoRoof, nightLightEnabled, wetGround } from './nightRain.ts';
import { treesEnabled } from './trees.ts';
import { LEAF, bentWood, leafDepthMaterial, leafMaterial, leafTexture, leavesEnabled, palmFrondsEnabled } from './leaves.ts';
import { rainVaryEnabled } from './rainShapes.ts';
import { signAtlas } from './arch/SignAtlas.ts';
import { flatGroundTextures, GROUND_MEAN } from './GroundTextures.ts';
import type { GroundTextures } from './GroundTextures.ts';

/** Growable buffers for building merged geometry. */
/**
 * Phone speed (docs/perf-phone/NOTES.md): building meshes keep their normals as signed bytes and their colours as
 * 16-bit fractions, both normalised, instead of floats (36 or 44 bytes a vertex down to 21 or 29). `?geopack=0` keeps
 * floats (bench A/B).
 */
let GEO_PACK = typeof location === 'undefined' || new URLSearchParams(location.search).get('geopack') !== '0';
/** Tests: build building meshes with float attributes (the byte-identity pins of earlier geometry). */
export function setGeoPack(v: boolean): void { GEO_PACK = v; }
export function packNormals(nor: ArrayLike<number>): THREE.BufferAttribute {
  const out = new Int8Array(nor.length);
  for (let i = 0; i < nor.length; i++) out[i] = Math.max(-127, Math.min(127, Math.round(nor[i] * 127)));
  return new THREE.BufferAttribute(out, 3, true);
}
/** Colours in 0..1 as normalised 16-bit; null when any is outside (kept as floats). */
export function packColours(col: ArrayLike<number>, itemSize = 3): THREE.BufferAttribute | null {
  const out = new Uint16Array(col.length);
  for (let i = 0; i < col.length; i++) { const v = col[i]; if (!(v >= 0 && v <= 1)) return null; out[i] = Math.round(v * 65535); }
  return new THREE.BufferAttribute(out, itemSize, true);
}

export class GeoBuf {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  /** N3-M3: light sources recorded alongside (nightRain.ts LIGHT_STRIDE floats each), or null. */
  lights: number[] | null = null;
  private useUv: boolean;

  constructor(useUv = false) {
    this.useUv = useUv;
  }

  get count(): number {
    return this.pos.length / 3;
  }

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: THREE.Color, u = 0, v = 0): number {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.col.push(c.r, c.g, c.b);
    if (this.useUv) this.uv.push(u, v);
    return this.pos.length / 3 - 1;
  }

  tri(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }

  /** Add a triangle, flipping it if needed so that it faces +Y. */
  triUp(a: number, b: number, c: number): void {
    const p = this.pos;
    const cr = (p[b * 3 + 2] - p[a * 3 + 2]) * (p[c * 3] - p[a * 3]) - (p[b * 3] - p[a * 3]) * (p[c * 3 + 2] - p[a * 3 + 2]);
    if (cr >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }

  /** `pack`: normals as signed bytes and colours as 16-bit fractions (GEO_PACK; phone speed, docs/perf-phone). */
  build(pack = false): THREE.BufferGeometry | null {
    if (!this.idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    pack &&= GEO_PACK;
    g.setAttribute('normal', pack ? packNormals(this.nor) : new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', (pack && packColours(this.col)) || new THREE.Float32BufferAttribute(this.col, 3));
    if (this.useUv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

const WATER_VERT = /* glsl */ `
  attribute float bank;
  varying vec3 vWorld;
  varying float vBank;
  #include <fog_pars_vertex>
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vBank = bank;
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const WATER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uSky;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  // N1-M6: daylight on the silt relative to day, how far night has fallen, and the lights that stand on the river.
  uniform vec3 uAmb;
  uniform float uNight;
  uniform vec4 uLights[RIVER_LIGHTS];
  uniform vec3 uLightCol[RIVER_LIGHTS];
  varying vec3 vWorld;
  varying float vBank;
  #include <fog_pars_fragment>
  float h21(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
  float vnoise(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.0), f.x), f.y); }
  void main() {
    vec2 p = vWorld.xz;
    // Analytic normal from a few travelling sine waves (river flows roughly east).
    vec2 g = vec2(0.0);
    g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.55 + uTime * 0.9) * 0.06;
    g += vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 1.3 + uTime * 1.4) * 0.05;
    g += vec2(0.95, -0.3) * cos(dot(p, vec2(0.95, -0.3)) * 2.7 + uTime * 2.1) * 0.035;
    g += vec2(0.2, 0.98) * cos(dot(p, vec2(0.2, 0.98)) * 5.1 + uTime * 2.8) * 0.02;
    // Fade the ripples with distance: sub-pixel waves alias into moire patterns otherwise.
    float dist = length(cameraPosition - vWorld);
    g *= 1.0 / (1.0 + dist * dist * 0.0004);
    g += (vec2(vnoise(p * 0.07 + uTime * 0.03), vnoise(p.yx * 0.06 - uTime * 0.02)) - 0.5) * 0.05;
    vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
    vec3 v = normalize(cameraPosition - vWorld);
    // The Sarawak River carries silt: opaque tea-brown water with slow olive streaks, a weak sky reflection and a
    // broad, dull sun glint (docs/night/refs/STYLE_GUIDE.md, section 3).
    float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
    vec3 silt = mix(uDeep, uDeep * vec3(0.76, 0.92, 0.8), smoothstep(0.35, 0.7, vnoise(p * vec2(0.011, 0.03) + uTime * 0.004)));
    // Along the mapped bank (vBank: 1 at the shoreline, 0 three metres out): shallower, paler water and a lapping line.
    silt = mix(silt, uDeep * 1.3 + 0.02, vBank * 0.6) * uAmb;
    vec3 col = mix(silt, uSky, clamp(0.05 + fres * 0.6, 0.0, 1.0));
    vec3 h = normalize(v + uSunDir);
    col += uSunCol * pow(max(dot(n, h), 0.0), 90.0) * 0.22;
    float lap = smoothstep(0.62, 0.98, vBank + 0.14 * sin(uTime * 0.8 + dot(p, vec2(0.23, 0.19))) + 0.3 * (vnoise(p * 0.8 + uTime * 0.12) - 0.5));
    col = mix(col, (mix(uDeep, uSky, 0.6) * 1.25 + 0.06) * min(uAmb, vec3(1.0)), lap * 0.5);
    if (uNight > 0.01) {
      // Each light lies on the water as a long broken streak toward the viewer: tight in bearing, loose in height.
      vec3 r = reflect(-v, n);
      vec2 rh = normalize(r.xz + vec2(1e-5));
      float sparkle = 0.3 + 0.7 * vnoise(p * 2.3 + uTime * 0.7);
      for (int i = 0; i < RIVER_LIGHTS; i++) {
        vec4 L = uLights[i];
        if (L.w <= 0.0) continue;
        vec3 d = L.xyz - vWorld;
        float dl = length(d.xz), az = 1.0 - dot(rh, d.xz / max(dl, 1.0)), el = r.y - d.y / max(length(d), 1.0);
        col += uLightCol[i] * (L.w * uNight * sparkle * 1.6 * exp(-az * 700.0 - el * el * 10.0) / (1.0 + dl * 0.004));
      }
    }
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const NOISE_GLSL = /* glsl */ `
  varying vec3 vWp;
  varying vec3 vWn;
  float k3h(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
  float k3n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(k3h(i), k3h(i + vec2(1, 0)), f.x), mix(k3h(i + vec2(0, 1)), k3h(i + 1.0), f.x), f.y); }
  uniform sampler2D uGrass;
  uniform sampler2D uEarth;
  uniform sampler2D uConc;
  uniform sampler2D uAsphalt;
  // A ground photograph divided by its mean colour: 1.0 on average, so it gives a hue its texture without changing it.
  vec3 k3p(sampler2D t, vec2 uv, vec3 mean) { return min(texture2D(t, uv).rgb / mean, vec3(2.6)); }
`;
const v3 = (m: readonly number[]) => `vec3(${m.map((v) => v.toFixed(4)).join(', ')})`;
const GM = v3(GROUND_MEAN.grass), EM = v3(GROUND_MEAN.laterite), CM = v3(GROUND_MEAN.concrete), AM = v3(GROUND_MEAN.asphalt);

/**
 * Procedural surface detail, evaluated in world space so it needs no UVs or texture downloads.
 * Each snippet modulates `col` (the diffuse colour) given world position p, world normal n and a
 * 0..1 `fade` that removes the fine detail in the distance, where it would only alias.
 */
const DETAIL = {
  // The same asphalt photograph, at the same 2.05 m lay, as the road of the Jalan China section (src/v5/materials.ts
  // asphaltPhoto), so a road runs from the section into the rest of the city without a seam.
  asphalt: /* glsl */ `
    col *= k3p(uAsphalt, p.xz / 2.05, ${AM}) * mix(0.9, 1.08, smoothstep(0.3, 0.8, k3n(p.xz * 0.09)));
    col *= 1.0 - 0.1 * smoothstep(0.55, 0.85, k3n(p.xz * 0.023 + 9.0));`,
  paving: /* glsl */ `
    vec2 q = p.xz / 0.6;
    vec2 f = fract(q);
    float joint = step(0.05, f.x) * step(0.05, f.y);
    col *= mix(1.0, (0.8 + 0.2 * joint) * (0.9 + 0.18 * k3h(floor(q))), fade);
    col *= mix(vec3(1.0), k3p(uConc, p.xz / 3.0, ${CM}), 0.8) * (0.92 + 0.14 * k3n(p.xz * 0.35));`,
  plaster: /* glsl */ `
    float grime = k3n(vec2(dot(p.xz, vec2(0.71, 0.71)) * 1.4, p.y * 0.3));
    col *= 0.9 + 0.12 * grime;
    col *= mix(1.0, 0.95 + 0.1 * k3n(vec2(dot(p.xz, vec2(0.71, -0.71)), p.y) * 9.0), fade);`,
  roof: /* glsl */ `
    float slope = length(n.xz);
    if (vRoof.x > 0.5) {
      // Corrugated zinc sheet: ribs running down the slope, sheet laps, and rust spreading from the laps (vRoof.y).
      vec2 t = slope > 0.05 ? normalize(vec2(-n.z, n.x)) : vec2(1.0, 0.0);
      float u = dot(p.xz, t) / 0.2, s = (slope > 0.05 ? p.y / slope : dot(p.xz, vec2(-t.y, t.x))) / 2.4;
      col *= mix(1.0, 0.8 + 0.2 * (0.5 + 0.5 * cos(u * 6.2832)), fade);
      col *= (0.9 + 0.16 * k3h(floor(vec2(u / 4.0, s)))) * (1.0 - 0.22 * smoothstep(0.86, 1.0, fract(s)) * fade);
      float rust = smoothstep(0.78 - 0.5 * vRoof.y, 0.98 - 0.5 * vRoof.y, k3n(p.xz * 0.33 + 3.0) * 0.7 + k3n(p.xz * 1.9) * 0.3);
      col = mix(col, vec3(0.3, 0.165, 0.1) * (0.75 + 0.5 * k3n(p.xz * 2.3)), rust * step(0.02, vRoof.y) * 0.8);
    } else if (slope > 0.2) {
      // Clay-tile courses running along the slope, with staggered joints.
      float s = p.y / max(slope, 0.25) / 0.34;
      vec2 t = normalize(vec2(-n.z, n.x));
      float u = dot(p.xz, t) / 0.26 + 0.5 * floor(s);
      float course = smoothstep(0.0, 0.3, fract(s));
      float jointU = smoothstep(0.0, 0.12, abs(fract(u) - 0.5) * 2.0);
      col *= mix(1.0, (0.72 + 0.28 * course) * (0.86 + 0.14 * jointU) * (0.88 + 0.24 * k3h(floor(vec2(u, s)))), fade);
      col *= 0.85 + 0.25 * k3n(p.xz * 0.5);
    } else {
      col *= 0.82 + 0.24 * k3n(p.xz * 0.45);
      col *= mix(1.0, 0.94 + 0.12 * k3n(p.xz * 6.0), fade);
    }`,
  // The chunk's land-use map gives the hue only. Three surfaces are told apart by that hue and each gets its own
  // photograph: grass (green), bare earth and sand (warm), concrete and paving (grey). The map is a few texels per
  // metre at best, so the boundary between two surfaces is pushed about by noise and by the grass photograph itself:
  // grass creeps over the edge of a slab instead of ending on a ruled line.
  ground: /* glsl */ `
    float big = k3n(p.xz * 0.043), mid = k3n(p.xz * 0.37 + 5.0);
    vec3 gp = k3p(uGrass, p.xz / 2.9, ${GM}), ep = k3p(uEarth, p.xz / 3.3, ${EM}), cp = k3p(uConc, p.xz / 4.1, ${CM});
    #ifndef K3_LOW
      // a second, much larger lay of each photograph takes over with distance, so no tiling shows across a field
      float far = 0.7 * smoothstep(14.0, 60.0, dist);
      gp = mix(gp, k3p(uGrass, p.xz / 31.0, ${GM}), far);
      ep = mix(ep, k3p(uEarth, p.xz / 27.0, ${EM}), far);
      cp = mix(cp, k3p(uConc, p.xz / 37.0, ${CM}), far);
    #endif
    float gW = smoothstep(0.02, 0.085, col.g - max(col.r, col.b) + (mid - 0.5) * 0.06 + (dot(gp, vec3(0.3, 0.6, 0.1)) - 1.0) * 0.03);
    float eW = (1.0 - gW) * smoothstep(0.1, 0.19, col.r - col.b + (mid - 0.5) * 0.06);
    // worn patches where the red earth shows through the grass
    float bare = smoothstep(0.6, 0.78, k3n(p.xz * 0.1 + 31.0) * 0.72 + mid * 0.28);
    vec3 grass = mix(col * gp * (0.8 + 0.4 * big), vec3(0.2, 0.1, 0.052) * ep, bare * 0.55);
    vec3 hard = col * cp * (0.88 + 0.2 * big) * (1.0 - 0.16 * smoothstep(0.5, 0.8, k3n(p.xz * 0.21 + 17.0)));
    col = mix(mix(hard, col * ep, eW), grass, gW);`,
  // Street fix round 4 (`groundfix`): the same three surfaces from the same photographs, told apart cleanly. The map's
  // texel is 0.5 to 1 m, so between grass and paving it holds a metre of colours that are neither, and the rule above
  // drew them as a smear; its worn patches turned a third of every lawn mustard. Here the edge is narrow and ragged
  // (the tufts of the photograph push it about), each side of it takes its own surface's colour, the lawn's foot is
  // a little darker against the slab, and wear shows between the tufts only. No texture read more than before.
  ground2: /* glsl */ `
    float big = k3n(p.xz * 0.043), mid = k3n(p.xz * 0.37 + 5.0);
    vec3 gp = k3p(uGrass, p.xz / 2.9, ${GM}), ep = k3p(uEarth, p.xz / 3.3, ${EM}), cp = k3p(uConc, p.xz / 4.1, ${CM});
    float tuft = dot(gp, vec3(0.3, 0.6, 0.1)) - 1.0;
    #ifndef K3_LOW
      float far = 0.7 * smoothstep(14.0, 60.0, dist);
      gp = mix(gp, k3p(uGrass, p.xz / 31.0, ${GM}), far);
      ep = mix(ep, k3p(uEarth, p.xz / 27.0, ${EM}), far);
      cp = mix(cp, k3p(uConc, p.xz / 37.0, ${CM}), far);
    #endif
    float hue = col.g - max(col.r, col.b), blue = col.b / max(col.g, 0.01);
    // rough grass washed with the laterite fringe or with paving is olive, neither green nor red earth: worn grass
    float olive = (1.0 - smoothstep(0.62, 0.76, blue)) * (1.0 - smoothstep(0.07, 0.12, col.r - col.g)) * (1.0 - smoothstep(0.38, 0.46, col.g));
    float edge = max(hue, olive * 0.075) + (mid - 0.5) * 0.034 + clamp(tuft, -0.6, 0.6) * 0.036 * fade;
    float gW = smoothstep(0.034, 0.05, edge);
    float eW = (1.0 - gW) * smoothstep(0.1, 0.19, col.r - col.b + (mid - 0.5) * 0.06);
    // the lawn: a texel half paving takes the rough grass's own colour; light and dry stretches some metres across
    vec3 lawn = mix(vec3(0.135, 0.215, 0.055), col, smoothstep(0.1, 0.28, hue / max(col.g, 0.01)));
    float dry = smoothstep(0.42, 0.8, k3n(p.xz * 0.1 + 31.0) * 0.65 + mid * 0.35);
    lawn *= mix(vec3(0.96, 0.95, 1.0), vec3(1.1, 1.0, 0.95), dry) * (0.76 + 0.42 * big);
    float worn = smoothstep(0.62, 0.8, k3n(p.xz * 0.1 + 31.0) * 0.72 + mid * 0.28) * smoothstep(0.1, -0.35, tuft) * fade;
    vec3 grass = mix(lawn * gp, vec3(0.2, 0.125, 0.07) * ep, worn * 0.5);
    // the paving: a texel half grass loses its green; a dark foot where the grass meets it
    vec3 slab = mix(col, vec3(0.98, 0.95, 0.88) * max(col.r, col.b) * 1.05, max(smoothstep(-0.005, 0.03, hue), 1.0 - smoothstep(0.7, 0.82, blue)) * (1.0 - eW));
    vec3 hard = slab * cp * (0.88 + 0.2 * big) * (1.0 - 0.16 * smoothstep(0.5, 0.8, k3n(p.xz * 0.21 + 17.0)));
    hard *= 1.0 - 0.22 * smoothstep(0.012, 0.034, edge) * fade;
    col = mix(mix(hard, col * ep, eW), grass, gW);`,
  // Street fix round 4 (`groundfix`): the lowest road layer (drain floors, the grass of medians, islands and verges). Its
  // grass was one flat green; it gets the terrain's photograph and the same light and dry stretches. The rest is `concrete`.
  concrete2: /* glsl */ `
    float lawnW = smoothstep(0.02, 0.05, col.g - max(col.r, col.b));
    if (lawnW > 0.0) {
      float mid = k3n(p.xz * 0.37 + 5.0), dry = smoothstep(0.42, 0.8, k3n(p.xz * 0.1 + 31.0) * 0.65 + mid * 0.35);
      vec3 gp = k3p(uGrass, p.xz / 2.9, ${GM});
      #ifndef K3_LOW
        gp = mix(gp, k3p(uGrass, p.xz / 31.0, ${GM}), 0.7 * smoothstep(14.0, 60.0, dist));
      #endif
      vec3 lawn = mix(vec3(0.135, 0.215, 0.055), col, 0.45) * mix(vec3(0.96, 0.95, 1.0), vec3(1.1, 1.0, 0.95), dry) * (0.76 + 0.42 * k3n(p.xz * 0.043));
      col = mix(col, lawn * gp, lawnW);
    } else col *= 0.88 + 0.2 * k3n(p.xz * 0.9 + p.y * 1.7);`,
  foliage: /* glsl */ `
    float lf = k3n(p.xz * 1.7 + p.y * 2.3) * 0.6 + k3n(p.xz * 5.5 - p.y * 4.1) * 0.4;
    col *= 0.62 + 0.8 * lf;
    col = mix(col, col * vec3(1.15, 1.2, 0.8), smoothstep(0.55, 0.85, lf) * 0.5);`,
  concrete: /* glsl */ `
    col *= 0.88 + 0.2 * k3n(p.xz * 0.9 + p.y * 1.7);`,
  // Street fix round 2 (`trees`): the leaf noise above adds the height to both axes of its two samples, so both patterns
  // run on along one slanted line in the same vertical plane and a crown shows slanted bands. Here the two samples
  // run on along lines well apart (about 105 degrees), so neither shows; the dark end of the noise turns cooler as
  // the bright end turns yellower.
  foliage2: /* glsl */ `
    float lf = k3n(p.xz * 1.7 + vec2(p.y * 1.3, -p.y * 1.9)) * 0.55 + k3n(vec2(p.z * 4.6 - p.x * 3.1, p.y * 3.9 + p.x * 2.2)) * 0.45;
    col *= 0.58 + 0.86 * lf;
    col = mix(col, col * vec3(1.16, 1.18, 0.78), smoothstep(0.55, 0.85, lf) * 0.5);
    col = mix(col, col * vec3(0.84, 0.97, 0.94), smoothstep(0.45, 0.15, lf) * 0.5);`,
  // Street fix round 2 (`trees`): bark. Furrows run up the stem (fine across it, long along it); lichen in patches.
  bark: /* glsl */ `
    float bk = k3n(vec2((p.x + p.z) * 7.0, p.y * 1.1)) * 0.6 + k3n(vec2((p.x - p.z) * 19.0, p.y * 4.3)) * 0.4;
    col *= mix(0.94, 0.58 + 0.72 * bk, 0.3 + 0.7 * fade);
    col = mix(col, col * vec3(0.84, 0.98, 0.82), smoothstep(0.6, 0.8, k3n(p.xz * 2.1 + vec2(p.y * 0.9, -p.y * 0.6))) * 0.4 * fade);`,
};

/**
 * Street fix round 2 (`trees`): leaves move in the wind. Vertex shader only, for the instanced crowns and fronds: a
 * vertex sways by up to `amp` metres (more in rain), more the further it is from its stem, each tree in its own time.
 * The frequencies are whole multiples of 2 pi / 600 s, the period ENV.uEnvTime wraps at. The leaf noise stays on the
 * leaves: it is read at the vertex's place at rest.
 */
function sway<T extends THREE.Material>(mat: T, key: string, amp: number): T {
  return patch(mat, key, (shader) => {
    shader.uniforms.uEnvTime = ENV.uEnvTime; shader.uniforms.uRain = ENV.uRain;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uEnvTime;\nuniform float uRain;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 k3rest = transformed;
        #ifdef USE_INSTANCING
        {
          vec3 k3o = instanceMatrix[3].xyz;
          float k3ph = k3o.x * 0.37 + k3o.z * 0.23, k3t = uEnvTime;
          float k3a = (length(transformed.xz) * 0.6 + max(transformed.y, 0.0) * 0.4) * ${amp.toFixed(3)} * (1.0 + 1.6 * uRain);
          vec3 k3s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          vec2 k3d = vec2(sin(k3t * 1.047198 + k3ph) + 0.5 * sin(k3t * 2.303835 + k3ph * 1.7 + transformed.z * 2.0),
                          cos(k3t * 0.837758 + k3ph * 1.3) + 0.5 * sin(k3t * 2.722714 + k3ph + transformed.x * 2.0));
          transformed.xz += k3d * k3a / k3s.xz;
          transformed.y += sin(k3t * 1.675516 + k3ph * 2.1 + transformed.x * 3.0) * 0.45 * k3a / k3s.y;
        }
        #endif`)
      .replace('vec4 k3w = vec4(transformed, 1.0);', 'vec4 k3w = vec4(k3rest, 1.0);');
  });
}

/**
 * N1-M6 rain on a road or pavement (inside a DETAIL block): the surface darkens, water stands in the low spots, and
 * the sky lies on it at a grazing angle. On all but the Low preset rings spread from the drops while it rains.
 */
const WET = /* glsl */ `
    if (uWet > 0.003 && n.y > 0.6) {
      vec3 kv = normalize(cameraPosition - p);
      float pud = smoothstep(0.5, 0.68, k3n(p.xz * 0.17 + 3.7) * 0.72 + k3n(p.xz * 0.61 + 11.0) * 0.28) * smoothstep(0.3, 0.85, uWet);
      col *= mix(1.0, 0.6, uWet) * (1.0 - 0.3 * pud);
      float shine = 1.0;
      #ifndef K3_LOW
        if (uRain > 0.02 && dist < 45.0) {
          vec2 c = p.xz / 0.6, id = floor(c);
          float t = fract(uEnvTime * 1.3 + k3h(id));
          float rr = length(fract(c) - 0.5 - (vec2(k3h(id + 7.0), k3h(id + 13.0)) - 0.5) * 0.5);
          shine += uRain * 1.6 * (1.0 - t) * smoothstep(0.06, 0.0, abs(rr - t * 0.45)) * (1.0 - dist / 45.0);
        }
      #endif
      totalEmissiveRadiance += uSkyRefl * (uWet * (0.03 + 0.55 * pow(1.0 - max(kv.y, 0.0), 5.0)) * (0.3 + 0.7 * pud) * shine);
    }`;
const WET_KEYS = new Set<string>(['asphalt', 'paving', 'concrete', 'concrete2']);
/**
 * N3-M3: wet ground on the terrain (land-use colours): everything darkens, and the hard part (paving, forecourts, brick,
 * bare earth: not grass, `gW` of the ground snippet) shines with the sky at a grazing angle like a road, a little less.
 */
const GROUND_WET = /* glsl */ `
    float nrG = uWet * (1.0 - nrCover(p));
    col *= mix(1.0, 0.78, nrG);
    if (nrG > 0.003 && n.y > 0.6) {
      float nrHard = (1.0 - gW) * smoothstep(0.3, 0.85, nrG), pud = smoothstep(0.5, 0.68, nrN(p.xz * 0.17 + 3.7) * 0.72 + nrN(p.xz * 0.61 + 11.0) * 0.28);
      col *= 1.0 - 0.25 * nrHard * (0.4 + 0.6 * pud);
      totalEmissiveRadiance += uSkyRefl * (nrHard * (0.02 + 0.4 * pow(1.0 - max(normalize(cameraPosition - p).y, 0.0), 5.0)) * (0.3 + 0.7 * pud));
    }`;

/** The ground photographs as shader uniforms (shared by every material that uses one). */
type PhotoUniforms = Record<'uGrass' | 'uEarth' | 'uConc' | 'uAsphalt', { value: THREE.Texture }>;

/** Add world-space surface detail to a Lambert material. `low`: the cheaper variant of the Low preset. */
function detail<T extends THREE.Material>(mat: T, key: keyof typeof DETAIL, photos: PhotoUniforms, low = false): T {
  // N3-M3 (`nightlight`): wet ground shared with the Jalan China section, kept dry under roofs (nightRain.ts)
  const n3 = nightLightEnabled();
  const wet = WET_KEYS.has(key) ? (n3 ? `\nvec3 nrAlb = col;${wetGround(low)}\ncol = nrAlb;` : WET) : key === 'ground' || key === 'ground2' ? (n3 ? GROUND_WET : '\ncol *= mix(1.0, 0.78, uWet);') : '';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, photos, ENV);
    if (n3) Object.assign(shader.uniforms, NL, ROOF);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nvarying vec3 vWn;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 k3w = vec4(transformed, 1.0); vec3 k3d = objectNormal;
        #ifdef USE_INSTANCING
          k3w = instanceMatrix * k3w; k3d = mat3(instanceMatrix) * k3d;
        #endif
        vWp = (modelMatrix * k3w).xyz; vWn = normalize(mat3(modelMatrix) * k3d); }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${low ? '#define K3_LOW 1\n' : ''}${NOISE_GLSL}${ENV_PARS}${n3 ? WET_PARS : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 p = vWp; vec3 n = normalize(vWn); vec3 col = diffuseColor.rgb; float dist = length(cameraPosition - p); float fade = clamp(1.0 - dist / 140.0, 0.0, 1.0);\n${DETAIL[key]}${wet}\ndiffuseColor.rgb = col; }`);
  };
  mat.customProgramCacheKey = () => `k3d-${key}${low ? '-l' : ''}`;
  return mat;
}

/** Lights the river can mirror at night (WorldManager fills them in). */
const RIVER_LIGHTS = 8;

/**
 * Night light for a 4 x 4 tile atlas (FacadeAtlas, HeritageAtlas), in place of <emissivemap_fragment>: glass (told by
 * its blue-grey paint) glows warm, and the tiles matching `interior` (open shops) are lit rooms in their own colours.
 * The brightness drifts slowly along the street, so a row is not uniformly lit.
 */
function tileGlow(interior: string): string {
  return /* glsl */ `
    if (uNight > 0.003) {
      vec4 k3x = texture2D(map, vMapUv);
      float k3tile = floor(vMapUv.x * 4.0) + 4.0 * floor((1.0 - vMapUv.y) * 4.0);
      float k3glass = smoothstep(1.12, 1.3, k3x.b / max(k3x.r, 0.02)) * step(k3x.g, 0.72);
      float k3on = 0.35 + 0.65 * smoothstep(0.3, 0.6, k3n(vWp.xz * 0.21 + 4.0));
      totalEmissiveRadiance += uNight * k3on * (k3glass * 0.6 * vec3(1.0, 0.7, 0.38) +((${interior}) ? 1.0 : 0.0) * 1.6 * k3x.rgb);
    }`;
}

/** Run `more` on the shader after the material's own onBeforeCompile, under a cache key of its own. */
function patch<T extends THREE.Material>(mat: T, key: string, more: (shader: THREE.WebGLProgramParametersWithUniforms) => void): T {
  const first = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => { first.call(mat, shader, renderer); more(shader); };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/** Shared materials: one instance per layer for the whole world keeps draw state changes low. */
export class Materials {
  readonly roads: THREE.MeshLambertMaterial[];
  readonly marks: THREE.MeshBasicMaterial;
  readonly wallsTextured: THREE.MeshLambertMaterial;
  readonly wallsPlain: THREE.MeshLambertMaterial;
  /** Shophouse rows: vertex colour x procedural facade atlas. */
  readonly arch: THREE.MeshLambertMaterial;
  /** District (high-fidelity) facades: vertex colour x heritage atlas. Created on first use. */
  private heritageMat: THREE.MeshLambertMaterial | null = null;
  private signMat: THREE.MeshLambertMaterial | null = null;
  private smallTextures: boolean;
  /** Ground photographs (CC0, docs/ASSETS.md) and the uniforms that hand them to the shaders. */
  readonly ground: GroundTextures;
  private photos: PhotoUniforms;
  readonly roofs: THREE.MeshLambertMaterial;
  readonly structure: THREE.MeshLambertMaterial;
  readonly trunk: THREE.MeshLambertMaterial;
  readonly crown: THREE.MeshLambertMaterial;
  readonly frond: THREE.MeshLambertMaterial;
  /** District tree canopies and shrubs: vertex colour with dappled leaf noise. */
  readonly foliage: THREE.MeshLambertMaterial;
  readonly water: THREE.ShaderMaterial;
  readonly landmark: THREE.MeshLambertMaterial;
  /** Street furniture (instanced, vertex colours). */
  readonly furniture: THREE.MeshLambertMaterial;
  /**
   * Leaf cards (leaves.ts), Low preset: the baked trees of a chunk, the furniture material plus the cards (one mesh,
   * as before). Without `leaves` the baked trees use `furniture`.
   */
  readonly treeBake: THREE.MeshLambertMaterial;
  /** Lamp heads: glow in the evening. */
  readonly lampGlow: THREE.MeshBasicMaterial;
  /** N1-M6: pools of lamp light on the ground. Additive; not drawn at all by day (`visible` is false). */
  readonly pools: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene, sunDir: THREE.Vector3, smallTextures = false, ground: GroundTextures = flatGroundTextures()) {
    this.smallTextures = smallTextures;
    this.ground = ground;
    const photos = (this.photos = { uGrass: { value: ground.grass }, uEarth: { value: ground.laterite }, uConc: { value: ground.concrete }, uAsphalt: { value: ground.asphalt } });
    const withDetail = <T extends THREE.Material>(mat: T, key: keyof typeof DETAIL) => detail(mat, key, photos);
    // (the Low preset's road programs leave out the raindrop rings)
    this.roads = [0, 1, 2, 3].map((g) =>
      detail(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -(g + 1), polygonOffsetUnits: -(g + 1) * 4 }), g === 1 ? 'paving' : g === 0 ? (getFlags().groundfix ? 'concrete2' : 'concrete') : 'asphalt', photos, smallTextures),
    );
    // N3-M3: lit shops light the five-foot ways and the kerb (lamps and headlights already have their pool on the ground)
    this.roads.forEach((m) => litAtNight(m, `${m.customProgramCacheKey()}-nl`));
    this.marks = new THREE.MeshBasicMaterial({ color: 0xd9d9d0, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -24 });
    // Typed buildings (arch/TypedBuilding.ts): the city atlas, whose alpha says where the building's own colour applies.
    // N1-M6: the emissive map is the atlas's night layer (windows in red, signs and shop interiors in green). Which
    // windows are lit is read from the bay number in u (TypedBuilding.ts gives every building and storey its own run).
    this.wallsTextured = patch(withDetail(new THREE.MeshLambertMaterial({ vertexColors: true, map: cityAtlas(smallTextures), emissiveMap: cityGlow(smallTextures) }), 'plaster'), 'k3d-citywalls', (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <map_fragment>', 'vec4 k3t = texture2D(map, vMapUv); diffuseColor.rgb *= k3t.rgb;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb *= mix(vec3(1.0), vColor, k3t.a);')
        .replace('#include <emissivemap_fragment>', `
          if (uNight > 0.003) {
            vec2 k3g = texture2D(emissiveMap, vEmissiveMapUv).rg;
            float k3b = floor(vMapUv.x * 2.0), k3r = k3h(vec2(k3b * 0.37, 1.7)), k3s = k3h(vec2(k3b * 0.61, 9.1));
            // far away a bay is smaller than a pixel: the on / off pattern gives way to its mean
            float k3lit = mix(step(0.52, k3r) * (0.5 + 0.7 * k3s), 0.4, clamp(fwidth(vMapUv.x) * 3.0, 0.0, 1.0));
            vec3 k3w = mix(vec3(1.0, 0.7, 0.38), vec3(0.78, 0.92, 1.0), step(0.6, k3s));
            totalEmissiveRadiance += uNight * (k3g.r * k3lit * 1.7 * k3w + k3g.g * 1.5 * k3t.rgb);
          }`);
      // Street fix round 4 (`signs2`): the sign rows are lit board by board. The whole number in u says how
      // (arch/ShopSigns2.ts LIT: 0 dark, 1 light box, 2 letters only, 3 floodlit; + 4 x brightness step).
      if (signs2Enabled()) shader.fragmentShader = shader.fragmentShader.replace('k3g.r * k3lit * 1.7 * k3w + k3g.g * 1.5 * k3t.rgb);', `k3g.r * k3lit * 1.7 * k3w + k3g.g * 1.5 * k3t.rgb) * (1.0 - ${SIGN_V_GLSL});
            float k3u = floor(vMapUv.x), k3m = mod(k3u, 4.0), k3j = 0.76 + 0.12 * floor(k3u * 0.25);
            float k3e = k3m < 0.5 ? 0.0 : k3m < 1.5 ? mix(0.62, 1.05, k3g.g * (1.0 - k3t.a)) : k3m < 2.5 ? 1.25 * k3g.g : 0.26;
            totalEmissiveRadiance += uNight * ${SIGN_V_GLSL} * k3e * k3j * k3t.rgb * mix(vec3(1.0), vColor, k3t.a);`);
    });
    // Far chunks draw walls without the atlas: at night a plain grid of windows stands in for it, from world position.
    // R1-a: the upper storeys of far buildings of FAR_WINDOWS storeys or more carry (bay, -1 - storey - 100 x style) in
    // uv (TypedBuilding.ts), and get a cheap window pattern by day as well, in the style of their atlas row (punched
    // windows, a ribbon or a curtain wall), lit by the same cells at night. Walls with v >= 0 are drawn as before.
    // `?farwin=0` (phone bench A/B only, not a feature flag) leaves the R1-a day windows out of far walls.
    const FAR_WIN = typeof location === 'undefined' || new URLSearchParams(location.search).get('farwin') !== '0';
    this.wallsPlain = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'k3d-farwalls', (shader) => {
      Object.assign(shader.uniforms, ENV);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nvarying vec3 vWn;\nvarying vec2 vK3W;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal); vK3W = uv;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWp;\nvarying vec3 vWn;\nvarying vec2 vK3W;${ENV_PARS}`)
        .replace('#include <color_fragment>', !FAR_WIN ? `#include <color_fragment>
          float k3on = 0.0, k3m = 0.0, k3mean = 0.0, k3aa = 0.0; vec2 k3c = vec2(0.0);` : `#include <color_fragment>
          // (no branch: fwidth needs every pixel of the quad)
          float k3on = step(vK3W.y, -0.5), k3st = floor(max(-vK3W.y - 0.5, 0.0) / 100.0);
          vec2 k3c = vec2(vK3W.x, -vK3W.y - 1.0 - 100.0 * k3st), k3f = fract(k3c);
          // window rectangle in the cell (x0, x1, y0, y1: storey fractions from its floor), from the atlas rows
          vec4 k3r = k3st > 1.5 ? vec4(0.0, 1.0, 0.25, 1.0) : k3st > 0.5 ? vec4(0.0, 1.0, 0.35, 0.74) : vec4(0.15, 0.75, 0.25, 0.8);
          float k3m = step(k3r.x, k3f.x) * step(k3f.x, k3r.y) * step(k3r.z, k3f.y) * step(k3f.y, k3r.w);
          float k3mean = (k3r.y - k3r.x) * (k3r.w - k3r.z);
          // far away a window is smaller than a pixel: the pattern gives way to its mean
          float k3aa = clamp(max(fwidth(k3c.x), fwidth(k3c.y)) * 1.5, 0.0, 1.0);
          vec3 k3glass = k3st > 1.5 ? vec3(0.17, 0.27, 0.37) : k3st > 0.5 ? vec3(0.117, 0.195, 0.279) : vec3(0.09, 0.13, 0.17);
          vec3 k3wall = k3st > 1.5 ? vec3(0.09, 0.14, 0.2) : diffuseColor.rgb; // a curtain wall's spandrels
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(k3wall, k3glass, mix(k3m, k3mean, k3aa)), k3on);
          `)
        .replace('#include <emissivemap_fragment>', `
          if (uNight > 0.003 && abs(vWn.y) < 0.02) {
            if (k3on > 0.5) {
              float k3r = fract(sin(dot(floor(k3c), vec2(12.9898, 78.233))) * 43758.5453);
              totalEmissiveRadiance += uNight * 1.3 * mix(k3m * step(0.56, k3r), k3mean * 0.44, k3aa) * mix(vec3(1.0, 0.7, 0.38), vec3(0.78, 0.92, 1.0), step(0.8, k3r));
            } else {
            vec2 k3c = vec2(dot(vWp.xz, normalize(vec2(-vWn.z, vWn.x))) / 3.4, vWp.y / 3.3), k3i = floor(k3c), k3f = fract(k3c);
            float k3r = fract(sin(dot(k3i, vec2(12.9898, 78.233))) * 43758.5453);
            float k3win = step(0.2, k3f.x) * step(k3f.x, 0.8) * step(0.3, k3f.y) * step(k3f.y, 0.75) * step(0.56, k3r);
            totalEmissiveRadiance += uNight * 1.3 * mix(k3win, 0.1, clamp(fwidth(k3c.x) * 1.5, 0.0, 1.0)) * mix(vec3(1.0, 0.7, 0.38), vec3(0.78, 0.92, 1.0), step(0.8, k3r));
            }
          }`);
    });
    // Shophouse rows: the glass of the upper windows and the open shop of the ground floor are lit.
    this.arch = patch(withDetail(new THREE.MeshLambertMaterial({ vertexColors: true, map: facadeAtlas(smallTextures ? 256 : 512), side: THREE.DoubleSide }), 'plaster'), 'k3d-arch', (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', tileGlow('k3tile == 7.0'));
    });
    // Roofs carry their surface in uv (tile or zinc, and how rusty), not a texture coordinate.
    this.roofs = patch(withDetail(new THREE.MeshLambertMaterial({ vertexColors: true }), 'roof'), 'k3d-roofs', (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoof;').replace('#include <project_vertex>', '#include <project_vertex>\nvRoof = uv;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoof;');
    });
    this.structure = withDetail(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'concrete');
    // Landmarks are floodlit at night: a warm wash of their own colour.
    this.landmark = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'k3d-landmark', (shader) => {
      Object.assign(shader.uniforms, ENV);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>${ENV_PARS}`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.85, 0.6) * (uNight * 0.3);');
    });
    // Street fix round 2 (`trees`, trees.ts): bark with furrows and a darker root (the kit's vertex colours), the leaf
    // noise without its slanted bands, crowns and fronds that move in the wind. (The Low preset bakes its trees into
    // the furniture material and uses none of these.)
    const trees = treesEnabled(), leaf = trees ? 'foliage2' : 'foliage';
    this.trunk = trees ? withDetail(new THREE.MeshLambertMaterial({ color: 0x9a8468, vertexColors: true }), 'bark')
      : new THREE.MeshLambertMaterial({ color: 0x9a8468 }); // multiplied by each tree's bark colour
    this.crown = withDetail(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }), leaf);
    this.frond = withDetail(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide }), leaf);
    if (trees) { sway(this.crown, 'k3d-crown-sway', 0.05); sway(this.frond, 'k3d-frond-sway', 0.11); }
    this.foliage = withDetail(new THREE.MeshLambertMaterial({ vertexColors: true }), leaf);
    this.furniture = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.treeBake = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    // N2-M3: `lampGlow` draws both street-lamp heads (`sig.x == 0`, warm sodium at night) and synchronised R/A/G
    // traffic-signal lenses (`sig.x >= 2`: `(jctId * 2 + group) + 2`, `sig.y`: `0 = red, 1 = amber, 2 = green`),
    // animated in the shader from `ENV.uSignalTime` and `ENV.uNight` with zero extra draw calls or late compiles.
    this.lampGlow = patch(new THREE.MeshBasicMaterial({ color: 0x9a9a96, vertexColors: true, side: THREE.DoubleSide }), 'k3d-lampglow', (shader) => {
      Object.assign(shader.uniforms, ENV);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 sig;\nvarying vec2 vSig;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSig = sig;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vSig;\nuniform float uSignalTime;\nuniform float uNight;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          if (vSig.x > 1.5) {
            float k3code = floor(vSig.x - 2.0 + 0.25);
            float k3jct = floor(k3code * 0.5 + 0.1);
            float k3grp = mod(k3code, 2.0);
            float k3asp = floor(vSig.y + 0.25);
            float k3t = mod(mod(uSignalTime + k3jct * 7.3 - k3grp * 18.0, 36.0) + 36.0, 36.0);
            float k3act = k3t < 15.0 ? 2.0 : (k3t < 17.0 ? 1.0 : 0.0);
            float k3on = step(abs(k3asp - k3act), 0.25);
            diffuseColor.rgb = vColor * mix(mix(0.09, 0.03, uNight), mix(1.4, 3.2, uNight), k3on);
          }`,
        );
    });
    this.pools = new THREE.MeshBasicMaterial({ color: 0x000000, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -28 });
    this.pools.visible = false;
    // N3-M3: the pools fade into the haze like everything else (night 2 drew them at full strength to the horizon,
    // where on a wide road such as Jalan Tun Abang Haji Openg they piled up into a beige wash)
    if (nightLightEnabled()) fadeInHaze(this.pools, 'k3d-pools-haze');
    // N3-M3: lamps, lit shops and headlights fall on walls, rows, trees, street furniture and landmarks
    litAtNight(this.wallsTextured, 'k3d-citywalls-nl');
    litAtNight(this.arch, 'k3d-arch-nl');
    litAtNight(this.structure, 'k3d-concrete-nl');
    litAtNight(this.landmark, 'k3d-landmark-nl');
    litAtNight(this.furniture, 'k3d-furniture-nl');
    litAtNight(this.treeBake, 'k3d-furniture-nl');
    litAtNight(this.trunk, 'k3d-trunk-nl');
    for (const m of [this.crown, this.frond, this.foliage]) litAtNight(m, !trees || m === this.foliage ? 'k3d-foliage-nl' : m === this.crown ? 'k3d-crown-sway-nl' : 'k3d-frond-sway-nl');
    // Leaf cards (leaves.ts): the round and rain crowns carry alpha-tested cards in their own geometry. The crowns are
    // drawn double-sided (the core's back faces are dropped in the shader) and cast leafy shadows.
    if (leavesEnabled()) {
      LEAF.uLeafMap.value = leafTexture(256);
      leafMaterial(this.crown, 'k3d-crown-leaf', true);
      leafMaterial(this.treeBake, 'k3d-treebake-leaf', false);
      this.crown.userData.k3LeafDepth = leafDepthMaterial();
      // street fix round 4: feathered palm fronds, cut out like the cards (their shadows and the occlusion pass too)
      if (palmFrondsEnabled()) { leafMaterial(this.frond, 'k3d-frond-leaf', false); this.frond.userData.k3LeafDepth = this.crown.userData.k3LeafDepth; }
      if (rainVaryEnabled()) bentWood(this.trunk, 'k3d-trunk-bent'); // street fix round 4: a rain tree's limbs follow its crown
    }
    this.water = new THREE.ShaderMaterial({
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      defines: { RIVER_LIGHTS },
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 }, uDeep: { value: new THREE.Color(0x8f7650) }, uSky: { value: new THREE.Color(0xa9c4d6) }, uSunDir: { value: sunDir.clone() }, uSunCol: { value: new THREE.Color(1, 0.93, 0.8) },
          uAmb: { value: new THREE.Color(1, 1, 1) }, uNight: { value: 0 },
          uLights: { value: Array.from({ length: RIVER_LIGHTS }, () => new THREE.Vector4()) }, uLightCol: { value: Array.from({ length: RIVER_LIGHTS }, () => new THREE.Vector3()) },
        },
      ]),
      fog: true,
      side: THREE.DoubleSide, // the bank ribbon (WaterBuilder.ts) is not wound consistently
    });
    void scene;
    // What rain falls through, for the roof mask (RoofMask.ts): the ground itself, paint, light, water and trees.
    if (nightLightEnabled()) for (const m of [...this.roads, this.marks, this.pools, this.lampGlow, this.water, this.trunk, this.crown, this.frond, this.foliage]) markNoRoof(m);
  }

  get heritage(): THREE.MeshLambertMaterial {
    if (!this.heritageMat) {
      this.heritageMat = patch(detail(new THREE.MeshLambertMaterial({ vertexColors: true, map: heritageAtlas(this.smallTextures ? 256 : 512), side: THREE.DoubleSide }), 'plaster', this.photos), 'k3d-heritage', (shader) => {
        // lit at night: the three shop interiors and the goods on show (tiles 6, 7, 8, 13) and all glass
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', tileGlow('(k3tile >= 6.0 && k3tile <= 8.0) || k3tile == 13.0'));
      });
      litAtNight(this.heritageMat, 'k3d-heritage-nl');
    }
    return this.heritageMat;
  }

  /** Road sign plates (arch/SignAtlas.ts). Created on first use: the Low preset draws none. */
  get signs(): THREE.MeshLambertMaterial {
    if (!this.signMat) this.signMat = litAtNight(new THREE.MeshLambertMaterial({ map: signAtlas(), alphaTest: 0.5 }), 'k3d-signs-nl');
    return this.signMat;
  }

  /** Terrain material (one per chunk because each chunk owns its land-use texture). */
  terrain(map: THREE.Texture): THREE.MeshLambertMaterial {
    const m = detail(new THREE.MeshLambertMaterial({ map, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }), getFlags().groundfix ? 'ground2' : 'ground', this.photos, this.smallTextures);
    if (nightLightEnabled()) markNoRoof(m);
    return m;
  }

  update(time: number): void {
    this.water.uniforms.uTime.value = time;
  }
}
