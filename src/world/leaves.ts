// Leaf cards (flag `leaves`, docs/FLAGS.md; notes: docs/realism/street-fix/leaves/NOTES.md).
// The near crowns of rain trees and round-headed trees (trees.ts) are a shrunk solid core plus small alpha-tested
// quads ("cards") on each clump, each showing a cut-out cluster of leaves, so the outline breaks up into leaves with
// sky between them. The cards live in the crown's own geometry (Medium, High: the instanced crowns; Low: the one baked
// tree mesh of a chunk), so they add no draw call. Two attributes carry them:
//   uv    where a card's corner is in the leaf atlas (unused by everything else)
//   leaf  xyz: the offset from the vertex to its pivot; w: 1 on a card (the pivot its centre), -g on the core (the
//         pivot its clump's centre, g how much the core grows back when the cards are gone), 0 on everything else
//         (offset 0: nothing moves). Offsets, not pivots, so that the Low bake stores them in half floats.
//         2 on a palm frond (`palmfronds`): the pivot is the rib beside the vertex, uv.x runs from the stem to the
//         frond's tip and uv.y from -1 at one edge over 0 at the rib to 1 at the other.
// Far away (uLeafNear .. uLeafFar metres from the eye) the cards shrink to their centres and the core grows back to
// about the crown before the cards: the distant crowns are today's lumps, and no card is drawn smaller than a leaf.
// The alpha test is done in our own shader code (`discard` where a card's texel is clear), never by blending: no
// sorting, and the core and wood, which share the mesh, never sample the atlas's alpha.
// The atlas is drawn by code below (no image file): four 2 x 2 cells, two of fine feathery sprays (the rain tree's
// bipinnate leaves) and two of small broad leaves in rosettes (round-headed trees), with mipmaps whose alpha is
// rescaled to keep each level's coverage (a plain average thins a cut-out to nothing at distance).
import * as THREE from 'three';
import { getFlags } from '../flags.ts';
import { treesEnabled } from './trees.ts';
import { RAIN_GLSL, RAIN_WOOD_VERT, rainVaryEnabled } from './rainShapes.ts';

let override: boolean | null = null;
/** Explicit override (tests, tools). Pass null to follow the URL again. */
export function setLeaves(v: boolean | null): void { override = v; }
/** Leaf cards are drawn (they belong to the `trees` kit: off with `?trees=0` too). */
export function leavesEnabled(): boolean { return (override !== null ? override : getFlags().leaves) && treesEnabled(); }

let frondOverride: boolean | null = null;
/** Explicit override (tests, tools). Pass null to follow the URL again. */
export function setPalmFronds(v: boolean | null): void { frondOverride = v; }
/**
 * Street fix round 4 (`palmfronds`): palm fronds are feathers with their leaflets cut out in the shader (FROND below),
 * not solid strips. They live in the leaf cards' shader patch: nothing without `leaves`.
 */
export function palmFrondsEnabled(): boolean { return (frondOverride !== null ? frondOverride : getFlags().palmfronds) && leavesEnabled(); }
/** A frond's leaflets on each side, and how much narrower it is drawn once they are too fine to cut out. */
export const FROND = { leaflets: 24, far: 0.38 } as const;

/** The core's share of each clump's radius: the cards carry the outline from here to the clump's edge and a little past. */
export const LEAF_CORE = 0.66;
/**
 * Atlas cells (u0, v0 of a 2 x 2 grid) of the rain tree's sprays and of the round-headed tree's leaves. The fourth
 * cell (LEAF_TILE) is a pattern of leaves that tiles without a seam: the core shows it, repeated.
 */
export const LEAF_CELLS = { rain: [[0, 0], [0.5, 0]], round: [[0, 0.5]] } as const;
export const LEAF_TILE = [0.5, 0.5] as const;
/** The core's tile is repeated this often per unit of the crown's frame (about every 3 m on a rain tree, 1.5 m on a round one). */
export const LEAF_TILE_REPEAT = { rain: 2.7, round: 2.2 } as const;

/**
 * Shared uniforms: the eye (the main camera, also for the shadow pass, whose own camera is the sun's) and the distances
 * over which cards give way to the solid core. WorldManager sets them each frame and from the preset.
 */
export const LEAF = {
  uLeafEye: { value: new THREE.Vector3() },
  uLeafNear: { value: 70 },
  uLeafFar: { value: 120 },
  uLeafMap: { value: null as THREE.Texture | null },
};
/** Fade distances (metres) per preset: where cards start to shrink, and where they are gone. */
export const LEAF_FADE = { low: [70, 120], medium: [80, 140], high: [100, 180] } as const;

// ---------------------------------------------------------------------------------------------------------------
// The atlas

/** A seeded random number generator (mulberry32): the atlas and the cards come out the same every time. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** RGBA floats of one level, alpha as coverage. */
interface Level { w: number; h: number; rgb: Float32Array; a: Float32Array }

/**
 * Draw the leaf atlas (size x size texels, four cells). Each leaf is an ellipse (pointed at both ends for the broad
 * leaves), rasterised with 4 x 4 subsamples; its shade is lighter along the midrib. Twigs are thin dark strokes.
 */
export function drawLeafAtlas(size = 256): Level {
  const rgb = new Float32Array(size * size * 3), a = new Float32Array(size * size), cell = size / 2;
  // clear texels keep a mid leaf colour, so filtering at a cut edge does not pull in black
  for (let i = 0; i < size * size; i++) { rgb[i * 3] = 0.86; rgb[i * 3 + 1] = 0.88; rgb[i * 3 + 2] = 0.8; }
  /** Paint one shape: `inside(lx, ly)` in [0, 1] coverage-weight in its own frame (lx along, ly across). */
  const shape = (cx: number, cy: number, ang: number, len: number, wid: number, col: [number, number, number], pointed: boolean, ox: number, oy: number) => {
    const c = Math.cos(ang), s = Math.sin(ang), R = Math.max(len, wid) + 1;
    const x0 = Math.max(Math.floor(cx - R), 0), x1 = Math.min(Math.ceil(cx + R), cell - 1), y0 = Math.max(Math.floor(cy - R), 0), y1 = Math.min(Math.ceil(cy + R), cell - 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let cov = 0, rib = 0;
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
        const px = x + (sx + 0.5) / 4 - cx, py = y + (sy + 0.5) / 4 - cy, u = (px * c + py * s) / len, v = (-px * s + py * c) / wid;
        // a pointed leaf narrows to its tips (a lens), a leaflet is a plain ellipse
        const lim = pointed ? 1 - u * u : Math.sqrt(Math.max(0, 1 - u * u));
        if (Math.abs(u) <= 1 && Math.abs(v) <= lim) { cov++; rib += 1 - Math.abs(v) / Math.max(lim, 1e-3); }
      }
      if (!cov) continue;
      const k = cov / 16, light = 0.9 + 0.1 * (rib / cov), i = (oy + y) * size + ox + x;
      const keep = a[i];
      // later leaves lie on top: blend by their own coverage
      for (let j = 0; j < 3; j++) rgb[i * 3 + j] = keep > 0 ? rgb[i * 3 + j] * (1 - k) + col[j] * light * k : col[j] * light;
      a[i] = Math.min(1, keep + k);
    }
  };
  const stroke = (x0: number, y0: number, x1: number, y1: number, w: number, col: [number, number, number], ox: number, oy: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0) / 2;
    shape((x0 + x1) / 2, (y0 + y1) / 2, Math.atan2(y1 - y0, x1 - x0), len, w, col, false, ox, oy);
  };
  const leafCol = (r: () => number): [number, number, number] => {
    // leaves differ in light (0.72 to 1) and a little in hue: some yellower, some bluer
    const l = 0.72 + 0.28 * r(), hue = r() - 0.5;
    return [l * (1 + 0.08 * hue), l, l * (1 - 0.1 * hue)];
  };
  const twig: [number, number, number] = [0.42, 0.36, 0.3];
  // where a cluster's leaves stand: thick in the middle, thinning to a ragged edge (radius in cells)
  const spot = (r: () => number, reach: number): [number, number] => {
    for (;;) {
      const x = r() * 2 - 1, y = r() * 2 - 1, d = Math.hypot(x, y);
      if (d < 1 && r() < 1.15 - d * d) return [cell / 2 + x * reach * cell, cell / 2 + y * reach * cell];
    }
  };
  // --- the rain tree: feathery sprays, each a stalk with pairs of small leaflets, in two cells ---
  for (let c = 0; c < 2; c++) {
    const r = rng(101 + c * 17), [ox, oy] = [c * cell, 0];
    for (let n = 0; n < 34; n++) {
      const [sx, sy] = spot(r, 0.4), ang = r() * Math.PI * 2, len = cell * (0.1 + 0.07 * r()), col = leafCol(r);
      const ex = sx + Math.cos(ang) * len, ey = sy + Math.sin(ang) * len;
      stroke(sx, sy, ex, ey, cell * 0.006, twig, ox, oy);
      const pairs = 6 + Math.floor(r() * 3);
      for (let k = 1; k <= pairs; k++) {
        const t = k / (pairs + 0.6), px = sx + (ex - sx) * t, py = sy + (ey - sy) * t, ll = cell * (0.028 + 0.012 * (1 - t)) * (0.8 + 0.4 * r());
        for (const side of [-1, 1]) {
          const la = ang + side * (0.9 + 0.3 * r());
          shape(px + Math.cos(la) * ll * 0.9, py + Math.sin(la) * ll * 0.9, la, ll, ll * 0.42, col, false, ox, oy);
        }
      }
      shape(ex + Math.cos(ang) * cell * 0.02, ey + Math.sin(ang) * cell * 0.02, ang, cell * 0.024, cell * 0.011, col, false, ox, oy);
    }
  }
  // --- the round-headed tree: rosettes of five to seven broad pointed leaves at the end of twigs, in two cells ---
  for (let c = 0; c < 1; c++) {
    const r = rng(211 + c * 29), [ox, oy] = [c * cell, cell];
    for (let n = 0; n < 30; n++) {
      const [sx, sy] = spot(r, 0.39), k = 5 + Math.floor(r() * 3), a0 = r() * Math.PI * 2, base = leafCol(r);
      const tw = r() * Math.PI * 2;
      stroke(sx - Math.cos(tw) * cell * 0.08, sy - Math.sin(tw) * cell * 0.08, sx, sy, cell * 0.007, twig, ox, oy);
      for (let j = 0; j < k; j++) {
        const la = a0 + (j / k) * Math.PI * 2 + (r() - 0.5) * 0.6, ll = cell * (0.05 + 0.03 * r()), l = 0.85 + 0.3 * r();
        shape(sx + Math.cos(la) * ll, sy + Math.sin(la) * ll, la, ll, ll * 0.36, [base[0] * l, base[1] * l, base[2] * l], true, ox, oy);
      }
    }
  }
  // --- the core's tile: small leaves all over, drawn again across each edge so that the cell tiles without a seam ---
  {
    const r = rng(307), ox = cell, oy = cell;
    for (let n = 0; n < 260; n++) {
      const x = r() * cell, y = r() * cell, ang = r() * Math.PI * 2, ll = cell * (0.035 + 0.025 * r()), col = leafCol(r), pointed = r() < 0.5;
      for (const dx of [-cell, 0, cell]) for (const dy of [-cell, 0, cell]) shape(x + dx, y + dy, ang, ll, ll * (pointed ? 0.38 : 0.45), col, pointed, ox, oy);
    }
  }
  for (let i = 0; i < size * size * 3; i++) rgb[i] = Math.min(1, rgb[i]);
  return { w: size, h: size, rgb, a };
}

/** Share of texels whose alpha passes the test (0.5). */
const coverage = (a: Float32Array, scale = 1): number => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] * scale >= 0.5) n++; return n / a.length; };

/**
 * The next mip level: a 2 x 2 box filter (colour weighted by alpha), then the alpha scaled so the share of texels
 * that pass the test stays the level 0 share (Castano's coverage-preserving mipmaps).
 */
export function nextLevel(l: Level, target: number): Level {
  const w = Math.max(1, l.w >> 1), h = Math.max(1, l.h >> 1), rgb = new Float32Array(w * h * 3), a = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sa = 0, sr = 0, sg = 0, sb = 0, n = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const sx = Math.min(l.w - 1, x * 2 + dx), sy = Math.min(l.h - 1, y * 2 + dy), i = sy * l.w + sx, al = l.a[i];
      sa += al; sr += l.rgb[i * 3] * al; sg += l.rgb[i * 3 + 1] * al; sb += l.rgb[i * 3 + 2] * al; n++;
    }
    const i = y * w + x;
    a[i] = sa / n;
    if (sa > 1e-4) { rgb[i * 3] = sr / sa; rgb[i * 3 + 1] = sg / sa; rgb[i * 3 + 2] = sb / sa; } else { rgb[i * 3] = 0.86; rgb[i * 3 + 1] = 0.88; rgb[i * 3 + 2] = 0.8; }
  }
  // binary search for the scale that keeps the coverage
  let lo = 0.25, hi = 8;
  for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (coverage(a, m) < target) lo = m; else hi = m; }
  const s = (lo + hi) / 2;
  for (let i = 0; i < a.length; i++) a[i] = Math.min(1, a[i] * s);
  return { w, h, rgb, a };
}

/** The atlas as a texture with its coverage-keeping mip chain (linear values: it multiplies the leaf colour as is). */
export function leafTexture(size = 256): THREE.DataTexture {
  const levels: Level[] = [drawLeafAtlas(size)];
  const target = coverage(levels[0].a);
  while (levels[levels.length - 1].w > 1) levels.push(nextLevel(levels[levels.length - 1], target));
  const bytes = (l: Level) => {
    const d = new Uint8Array(l.w * l.h * 4);
    for (let i = 0; i < l.w * l.h; i++) {
      d[i * 4] = Math.round(l.rgb[i * 3] * 255); d[i * 4 + 1] = Math.round(l.rgb[i * 3 + 1] * 255); d[i * 4 + 2] = Math.round(l.rgb[i * 3 + 2] * 255);
      d[i * 4 + 3] = Math.round(l.a[i] * 255);
    }
    return d;
  };
  const mips = levels.map((l) => ({ data: bytes(l), width: l.w, height: l.h }));
  const t = new THREE.DataTexture(mips[0].data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.mipmaps = mips as unknown as THREE.DataTexture['mipmaps'];
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------------------------------------------------------
// Shader patches

const VERT_PARS = /* glsl */ `
attribute vec4 leaf;
uniform vec3 uLeafEye;
uniform float uLeafNear;
uniform float uLeafFar;
varying vec4 vLeaf;`;
/** After <begin_vertex>: cards shrink to their centres and the core grows back with distance from the eye. */
const VERT = /* glsl */ `
  {
    vec3 k3pv = position + leaf.xyz;
    vec4 k3lp = vec4(k3pv, 1.0);
    #ifdef USE_INSTANCING
      k3lp = instanceMatrix * k3lp;
    #endif
    k3lp = modelMatrix * k3lp;
    float k3far = smoothstep(uLeafNear, uLeafFar, distance(k3lp.xyz, uLeafEye));
    float k3card = step(0.5, leaf.w);
    transformed = k3pv + (transformed - k3pv) * mix(1.0 + max(-leaf.w, 0.0) * k3far, 1.0 - k3far, k3card);
    // (z: 1 a card, 0.5 the core, which shows the atlas as shaded leaves, 0 anything else; w: how far gone)
    vLeaf = vec4(uv, k3card > 0.5 ? 1.0 : leaf.w < -0.001 ? 0.5 : 0.0, k3far);
  }`;
const FRAG_PARS = /* glsl */ `
uniform sampler2D uLeafMap;
varying vec4 vLeaf;`;
/** How dark the core shows between the leaves of its atlas pattern (the crown's shaded inside). */
/**
 * A half-float attribute over an array of half floats as it is (three's Float16BufferAttribute copies its array): the
 * Low tree bake's compact attributes, built in the chunk worker and rebuilt on the main thread (worker/serialize.ts).
 */
export function halfAttribute(array: Uint16Array, itemSize: number): THREE.Float16BufferAttribute {
  const a = new THREE.Float16BufferAttribute(new Uint16Array(0), itemSize);
  // (count is a plain property in three r170, typed read-only)
  a.array = array; (a as { count: number }).count = array.length / itemSize;
  return a;
}

export const LEAF_GAP = 0.65;
/**
 * Brightness gains, so that near crowns are not darker than far ones (blind round 1: "tops too dark"). The core's
 * tile averages 0.74 (gaps at LEAF_GAP, leaves at 0.82 over 54 % of it; gaps at 0.42 gave near-black blotches on the cool undersides), a card's leaves 0.82: both are brought to
 * about 0.9 of the plain crown, the gaps still reading as shade between leaves.
 */
export const LEAF_CORE_GAIN = 1.22, LEAF_CARD_GAIN = 1.1;
/**
 * At the top of main(): a card's clear texel is dropped; the core takes the atlas as colour (leaves, and darker
 * gaps where the atlas is clear), fading to plain with distance as the cards do. `backCore` drops the core's back
 * faces (double-sided instanced crowns). `edgeOn` (the colour pass) also drops a card seen almost edge-on, which
 * would show as a stretched green sliver.
 */
const fragTest = (backCore: boolean, edgeOn: boolean): string => {
  const cards = cardTest(backCore, edgeOn);
  if (!palmFrondsEnabled()) return cards;
  return `\n  vec4 k3leaf;\n  if (vLeaf.z > 1.5) {${FROND_FRAG(edgeOn ? ' * (gl_FrontFacing ? vec3(1.0) : vec3(0.5, 0.56, 0.4))' : '')}\n  } else {${swap(cards, [['vec4 k3leaf = k3core', 'k3leaf = k3core']])}\n  }`;
};
const cardTest = (backCore: boolean, edgeOn: boolean): string => /* glsl */ `
  // (one sample: a card reads its own cell; the core repeats the tile cell, with the gradients of its unwrapped
  // coordinates so the wrap shows no seam)
  bool k3core = vLeaf.z > 0.25 && vLeaf.z < 0.75;
  vec2 k3dx = dFdx(vLeaf.xy), k3dy = dFdy(vLeaf.xy), k3t = vec2(${LEAF_TILE[0].toFixed(3)}, ${LEAF_TILE[1].toFixed(3)}) + 0.004 + fract(vLeaf.xy) * 0.492;
  vec4 k3leaf = k3core ? textureGrad(uLeafMap, k3t, k3dx * 0.492, k3dy * 0.492) : textureGrad(uLeafMap, vLeaf.xy, k3dx, k3dy);
  ${backCore ? 'if (!gl_FrontFacing && vLeaf.z < 0.75) discard;' : ''}
  if (vLeaf.z > 0.75) {
    float k3cut = 0.5;
    ${edgeOn ? `vec3 k3fn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    k3cut = mix(0.5, 1.01, smoothstep(0.32, 0.1, abs(dot(k3fn, normalize(vViewPosition)))));` : ''}
    if (k3leaf.a < k3cut) discard;
    k3leaf.rgb *= ${LEAF_CARD_GAIN.toFixed(2)};
  } else if (vLeaf.z > 0.25) k3leaf = vec4(mix(vec3(1.0), mix(vec3(${LEAF_GAP.toFixed(2)}), k3leaf.rgb, k3leaf.a) * ${LEAF_CORE_GAIN.toFixed(2)}, 1.0 - vLeaf.w), 1.0);
  else k3leaf = vec4(1.0);`;

function uniformsOf(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.uniforms.uLeafEye = LEAF.uLeafEye; shader.uniforms.uLeafNear = LEAF.uLeafNear; shader.uniforms.uLeafFar = LEAF.uLeafFar; shader.uniforms.uLeafMap = LEAF.uLeafMap;
}
/** With `palmfronds`: a frond keeps its place, and closes up a little once its leaflets are no longer cut out. */
const FROND_VERT: [string, string][] = [
  ['step(0.5, leaf.w);', 'step(0.5, leaf.w) * step(leaf.w, 1.5), k3frond = step(1.5, leaf.w);'],
  ['mix(1.0 + max(-leaf.w, 0.0) * k3far, 1.0 - k3far, k3card);', `mix(1.0 + max(-leaf.w, 0.0) * k3far, 1.0 - k3far, k3card) * (1.0 - ${FROND.far.toFixed(2)} * k3far * k3frond);`],
  ['vec4(uv, k3card > 0.5 ?', 'vec4(uv, k3frond > 0.5 ? 2.0 : k3card > 0.5 ?'],
];
const swap = (s: string, pairs: [string, string][]): string => pairs.reduce((t, [a, b]) => { if (!t.includes(a)) throw new Error(`leaves: ${a}`); return t.replace(a, () => b); }, s);
/**
 * A frond's leaflets: they leave the rib slanting to the tip, narrow to a point and differ in length and shade. Where a
 * leaflet is less than two to five pixels wide they run together again (a cut that fine only flickers: with one to two and
 * a half pixels, royal palms on Low flickered half as much again as the solid strips; shimmer.mts). The underside is lit
 * like the top (leafMaterial), so it is darkened here: in the leaves' own shade, some light coming through.
 */
const FROND_FRAG = (backShade: string): string => /* glsl */ `
    float k3s = abs(vLeaf.y), k3q = vLeaf.x * ${FROND.leaflets.toFixed(1)} - k3s * 1.9, k3w = fwidth(k3q);
    float k3i = floor(k3q), k3h = fract(sin(k3i * 12.9898 + (vLeaf.y > 0.0 ? 4.1 : 0.0)) * 437.585);
    float k3blur = max(smoothstep(0.2, 0.5, k3w), vLeaf.w);
    float k3gap = abs(fract(k3q) - 0.5) * 2.0 - mix(mix(0.86, 0.3, k3s * k3s) * (0.85 + 0.15 * k3h), 1.01, k3blur);
    if (k3s > 0.07 && (k3gap > 0.0 || k3s > mix(0.7 + 0.3 * k3h, 1.01, k3blur))) discard;
    k3leaf = vec4(vec3((0.84 + 0.3 * k3h * (1.0 - k3blur)) * (k3s < 0.07 ? 1.12 : 1.0)${backShade}), 1.0);`;

/** `bend`: the instanced crowns also take their rain tree's shape (rainShapes.ts; the Low bake is bent already). */
function vertexPatch(vs: string, bend = false): string {
  const own = palmFrondsEnabled() ? swap(VERT, FROND_VERT) : VERT;
  const vert = !bend ? own : own.replace('\n    // (z: 1 a card', (m) => `
    #ifdef USE_INSTANCING
    if (k3rain > 0.5) {
      float k3k = k3rainKey(instanceMatrix);
      vec3 k3pb = k3rainBend(k3pv, k3k);
      transformed = k3rainGone(k3k, k3rain) ? k3rainBend(vec3(0.0), k3k) : k3card > 0.5 ? k3pb + (transformed - k3pv) : k3rainBend(transformed, k3k);
    }
    #endif${m}`);
  return vs.replace('#include <common>', `#include <common>${VERT_PARS}${bend ? RAIN_GLSL : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>${vert}`);
}
/** The trunks' material: a rain tree's wood takes the shape of its crown. */
export function bentWood<T extends THREE.Material>(mat: T, key: string): T {
  const first = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    first.call(mat, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${RAIN_GLSL}`).replace('#include <begin_vertex>', `#include <begin_vertex>${RAIN_WOOD_VERT}`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/**
 * Patch a crown material (Lambert, vertex colours) for leaf cards: double-sided, the card test, the card's texel
 * multiplying its colour, and a card lit by its stored normal from both sides (light through leaves; three.js would
 * turn it round on a back face). `backCore`: drop the core's back faces (the instanced crowns; the Low preset's baked
 * mesh also holds palm fronds, which are seen from both sides). Run after the material's other patches: the vertex
 * code goes in right after <begin_vertex>, before theirs (the wind moves the card as it is drawn).
 */
export function leafMaterial<T extends THREE.Material>(mat: T, key: string, backCore: boolean): T {
  mat.side = THREE.DoubleSide;
  const first = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    first.call(mat, shader, renderer);
    uniformsOf(shader);
    // (`backCore` marks the instanced crowns: only they are bent here)
    shader.vertexShader = vertexPatch(shader.vertexShader, backCore && rainVaryEnabled());
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${FRAG_PARS}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>${fragTest(backCore, true)}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= k3leaf.rgb;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  #ifdef DOUBLE_SIDED\n  if (vLeaf.z > 0.5) normal = normalize(vNormal);\n  #endif');
  };
  mat.customProgramCacheKey = () => key;
  // (prepareForDraw uploads a material's own textures before the first draw)
  (mat as unknown as { k3LeafMap: THREE.Texture | null }).k3LeafMap = LEAF.uLeafMap.value;
  return mat;
}

/** The sun's shadow of a leaf crown: the same cards, the same fade, clear texels cast nothing. */
export function leafDepthMaterial(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    uniformsOf(shader);
    shader.vertexShader = vertexPatch(shader.vertexShader, rainVaryEnabled());
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${FRAG_PARS}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>${fragTest(false, false)}`);
  };
  m.customProgramCacheKey = () => 'k3d-leaf-depth';
  return m;
}

/**
 * High preset: the ambient-occlusion pass's normal material for leaf crowns (the pass draws everything else with one
 * opaque normal material, which would draw every card as a grey box). `flip` is the pass's own fix for faces whose
 * stored normal points away from the camera (pipeline.ts), applied here too.
 */
export function leafNormalMaterial(flip: boolean): THREE.MeshNormalMaterial {
  const m = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide, blending: THREE.NoBlending });
  m.onBeforeCompile = (shader) => {
    uniformsOf(shader);
    shader.vertexShader = vertexPatch(shader.vertexShader, rainVaryEnabled());
    if (flip) shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAoEye;').replace('#include <project_vertex>', '#include <project_vertex>\n\tvAoEye = - mvPosition.xyz;');
    // (this material's fragment shader has no <common>)
    let fs = shader.fragmentShader
      .replace('#include <packing>', `${FRAG_PARS}
#include <packing>`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>${fragTest(false, false)}`);
    if (flip) fs = 'varying vec3 vAoEye;\n' + fs.replace('packNormalToRGB( normal )', 'packNormalToRGB( dot( normal, vAoEye ) < -0.2 * length( vAoEye ) ? - normal : normal )');
    shader.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => `k3d-leaf-normal${flip ? '-f' : ''}`;
  return m;
}
