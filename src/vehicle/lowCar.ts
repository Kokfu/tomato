// P3 (PLAN_SOUTH.md): the player's car on the Low preset. It is always in front of the camera at the wheel, in about
// 12 draws of four MeshStandardMaterial (PBR with the environment map) materials (CarModel.ts). Here, from outside, the
// meshes that move together are merged into one (the body, each wheel, the kapcai's rider) and drawn with one Lambert
// material that keeps each part's own colour, tint (paint, damage), roughness and metalness: Lambert diffuse plus the
// same kind of analytic sky reflection and sun glint as the V5 section's Low tier (src/v5/lowTier.ts).
// The original meshes are hidden, not changed; another preset shows them again. `?lowcar=0` keeps them on Low.
import * as THREE from 'three';
import { litAtNight } from '../world/nightRain.ts';

export function lowCarEnabled(): boolean {
  try { return new URLSearchParams(location.search).get('lowcar') !== '0'; } catch { return true; }
}

/** The scene's environment strength (scene.environmentIntensity; 0 without an environment). */
const ENV_I = { value: 0 };

const SPEC = /* glsl */ `
  {
    vec3 kN = normalize(normal), kV = normalize(vViewPosition);
    float kRough = vPbr.x, kMetal = vPbr.y;
    float kNV = clamp(dot(kN, kV), 0.0, 1.0), kA = kRough * kRough;
    vec3 kF0 = mix(vec3(0.04), diffuseColor.rgb, kMetal);
    vec3 kF = kF0 + (max(vec3(1.0 - kRough), kF0) - kF0) * pow(1.0 - kNV, 5.0);
    // a metal's own colour is in its reflection, not its diffuse
    diffuseColor.rgb *= 1.0 - kMetal;
    #if NUM_HEMI_LIGHTS > 0
      vec3 kUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      float kRy = dot(reflect(-kV, kN), kUp);
      vec3 kSkyC = hemisphereLights[0].skyColor, kGnd = hemisphereLights[0].groundColor;
      // the sky dome the PBR environment holds is bluer overhead than the hemisphere light (glass reflects it)
      vec3 kZen = mix(kSkyC, kSkyC * vec3(0.45, 0.72, 1.1), smoothstep(0.15, 0.75, kRy));
      vec3 kSky = mix(mix(kGnd * 0.8 + kSkyC * 0.2, kZen, smoothstep(0.12, 0.5, kRy)), kGnd * 0.4, smoothstep(0.0, -0.2, kRy));
      kSky = mix(kSky, mix(kGnd, kSkyC, 0.5 + 0.5 * dot(kN, kUp)) * 0.7, kA);
      totalEmissiveRadiance += kSky * kF * uCarEnvI;
    #endif
    #if NUM_DIR_LIGHTS > 0
      vec3 kL = directionalLights[0].direction;
      float kNL = clamp(dot(kN, kL), 0.0, 1.0), kNH = clamp(dot(kN, normalize(kL + kV)), 0.0, 1.0);
      float kP = clamp(2.0 / max(kA * kA, 1e-3) - 2.0, 1.0, 2048.0);
      totalEmissiveRadiance += directionalLights[0].color * kF * (kNL * (kP + 8.0) * 0.0398 * pow(kNH, kP) * RECIPROCAL_PI);
    #endif
  }
`;

/** Colour slots of the shader: one size for every vehicle, so they share one program. */
const SLOTS = 8;

/** One Lambert material for a car's merged parts; `colours` are the originals' colours (shared: paint changes follow). */
function carMaterial(colours: THREE.Color[]): THREE.MeshLambertMaterial {
  const tints = Array.from({ length: SLOTS }, (_, i) => colours[i] ?? new THREE.Color(1, 1, 1));
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.name = 'low-car';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTint = { value: tints };
    sh.uniforms.uCarEnvI = ENV_I;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 aPbr;\nuniform vec3 uTint[${SLOTS}];\nvarying vec2 vPbr;`)
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= uTint[int(aPbr.z + 0.5)];\nvPbr = aPbr.xy;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uCarEnvI;\nvarying vec2 vPbr;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${SPEC}`);
  };
  m.customProgramCacheKey = () => 'low-car';
  // N3-M3 (merge): the near lamps, shops and headlights fall on the merged car too, as on CarModel's own materials
  return litAtNight(m, 'low-car-nl');
}

/**
 * Merge sibling meshes (position, normal, colour, index; their own transforms applied) into one geometry. `aPbr` holds
 * each vertex's roughness, metalness and tint slot, taken from its mesh's material.
 */
export function mergeParts(parts: THREE.Mesh[], materials: THREE.MeshStandardMaterial[]): THREE.BufferGeometry {
  let nv = 0, ni = 0;
  for (const m of parts) { const g = m.geometry; nv += g.getAttribute('position').count; ni += g.index ? g.index.count : g.getAttribute('position').count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), pbr = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let vb = 0, ib = 0;
  for (const m of parts) {
    const g = m.geometry, P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('color'), I = g.index;
    const mat = m.material as THREE.MeshStandardMaterial, slot = materials.indexOf(mat);
    m.updateMatrix();
    nm.getNormalMatrix(m.matrix);
    for (let i = 0; i < P.count; i++) {
      const o = (vb + i) * 3;
      v.fromBufferAttribute(P, i).applyMatrix4(m.matrix).toArray(pos, o);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, o);
      col[o] = C ? C.getX(i) : 1; col[o + 1] = C ? C.getY(i) : 1; col[o + 2] = C ? C.getZ(i) : 1;
      pbr[o] = mat.roughness; pbr[o + 1] = mat.metalness; pbr[o + 2] = slot;
    }
    const n = I ? I.count : P.count;
    for (let i = 0; i < n; i++) idx[ib + i] = vb + (I ? I.getX(i) : i);
    ib += n; vb += P.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('aPbr', new THREE.BufferAttribute(pbr, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

interface Swap { merged: THREE.Mesh[]; originals: THREE.Mesh[]; on: boolean }

/** Keeps the Low version on whichever car model is driven (Driving makes one per vehicle kind, kept for later). */
export class LowCar {
  readonly enabled = lowCarEnabled();
  private swaps = new Map<THREE.Object3D, Swap | null>();

  /** Each frame: `low` is whether the preset is Low. */
  update(model: THREE.Object3D, low: boolean, scene: THREE.Scene): void {
    ENV_I.value = scene.environment ? scene.environmentIntensity : 0;
    const on = low && this.enabled;
    if (on && !this.swaps.has(model)) this.swaps.set(model, swap(model));
    // Both versions stay: a preset change only swaps which one is seen (disposing a material whose program is still
    // being compiled for the new preset logs WebGL errors).
    for (const s of this.swaps.values()) if (s && s.on !== on) show(s, on);
  }
}

function show(s: Swap, on: boolean): void {
  s.on = on;
  for (const m of s.merged) m.visible = on;
  for (const m of s.originals) m.visible = !on;
}

/** Merge each group's visible PBR meshes into one Low mesh in the same group (not yet seen). Null if there are none. */
function swap(root: THREE.Object3D): Swap | null {
  const groups = new Map<THREE.Object3D, THREE.Mesh[]>(), materials: THREE.MeshStandardMaterial[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible || !m.parent || !(m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) return;
    const list = groups.get(m.parent);
    if (list) list.push(m); else groups.set(m.parent, [m]);
    const mat = m.material as THREE.MeshStandardMaterial;
    if (!materials.includes(mat)) materials.push(mat);
  });
  if (!materials.length) return null;
  const material = carMaterial(materials.map((m) => m.color));
  const out: Swap = { merged: [], originals: [], on: false };
  for (const [parent, parts] of groups) {
    const mesh = new THREE.Mesh(mergeParts(parts, materials), material);
    mesh.name = 'low-car';
    mesh.receiveShadow = true;
    mesh.visible = false;
    parent.add(mesh);
    out.merged.push(mesh);
    out.originals.push(...parts);
  }
  return out;
}
