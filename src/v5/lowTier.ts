// P2 (PLAN_SOUTH.md), "lighter frames": a cheaper material tier for the V5 old-town section on the Low preset.
//
// Every V5 material is a MeshStandardMaterial (metal/roughness PBR with the prefiltered environment map, materials.ts).
// On the owner's phone (Mali-G51) their per-pixel cost alone takes the old-town views from 60 to 30 fps (P0). Here
// each one gets a MeshLambertMaterial twin that runs the SAME shader patch (the material's own onBeforeCompile: the
// procedural plaster, tiles, timber, paving, night windows, street wash, wet sheen), so the surfaces keep their colour
// and detail. What changes is the lighting model only:
//   - Lambert diffuse from the sun and the sky (the rest of the city is lit this way already, world/Materials.ts);
//   - no GGX and no environment-map lookups: a cheap analytic stand-in instead, the sky's colour reflected by Fresnel
//     (from the scene's hemisphere light) and a normalised Blinn-Phong glint of the sun, both scaled by the material's
//     own roughness, metalness and env strength, so glass, car paint, glazed tiles and gold still shine.
// The twins are swapped in (`apply`), never rebuilt: whatever materials.ts changes in its patch reaches both tiers.
// `?lowmat=0` keeps the PBR materials on Low (for comparison).
import * as THREE from 'three';
import type { KuchingMaterials } from './materials.ts';
import { markNoRoof, noRoof } from '../world/nightRain.ts';

/** `?lowmat=0` turns the Low-tier twins off. */
export function lowMatEnabled(): boolean {
  try { return new URLSearchParams(location.search).get('lowmat') !== '0'; } catch { return true; }
}

/** Diagnostic only: `?lowsurf=0` flattens the procedural surface detail of the Low twins (to measure its cost). */
function lowSurfEnabled(): boolean {
  try { return new URLSearchParams(location.search).get('lowsurf') !== '0'; } catch { return true; }
}

/** `?lowmerge=0` keeps the landmark models' own meshes on Low. */
export function mergeEnabled(): boolean {
  try { return new URLSearchParams(location.search).get('lowmerge') !== '0'; } catch { return true; }
}

/** Merge the landmark models into the street's own meshes too (fewer calls, more triangles drawn): off, see `merge`. */
const MERGE_INTO_STREET = false;

/** The visible street mesh of material `mat` nearest to `c`. */
function nearest(kit: THREE.Mesh[], mat: THREE.Material, c: THREE.Vector3): THREE.Mesh | null {
  let target: THREE.Mesh | null = null, best = Infinity;
  for (const k of kit) {
    if (k.material !== mat || !k.visible || !mergeable(k.geometry)) continue;
    const d = k.geometry.boundingSphere ? k.geometry.boundingSphere.center.distanceTo(c) : 0;
    if (d < best) { best = d; target = k; }
  }
  return target;
}

/** Merged attributes (as the street kit has them; a missing one is filled: white colour, zero uv). */
const MERGE_ATTRS: [string, number][] = [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]];

/** A geometry whose colours (if any) are opaque RGB(A) and that has positions and normals. */
function mergeable(g: THREE.BufferGeometry): boolean {
  if (!g.getAttribute('position') || !g.getAttribute('normal')) return false;
  const c = g.getAttribute('color');
  if (c && c.itemSize === 4) for (let i = 0; i < c.count; i++) if (c.getW(i) < 0.999) return false;
  return true;
}

/** One indexed float geometry in world space from several meshes (any attribute layout: quantised, interleaved). */
function mergeWorld(meshes: THREE.Mesh[]): THREE.BufferGeometry {
  let verts = 0, idx = 0;
  for (const m of meshes) { const g = m.geometry; verts += g.getAttribute('position').count; idx += g.index ? g.index.count : g.getAttribute('position').count; }
  const out: Record<string, Float32Array> = {};
  for (const [n, s] of MERGE_ATTRS) out[n] = new Float32Array(verts * s);
  const index = new Uint32Array(idx);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let vb = 0, ib = 0;
  for (const m of meshes) {
    const g = m.geometry, P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('color'), U = g.getAttribute('uv');
    m.updateMatrixWorld(true);
    nm.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < P.count; i++) {
      const o = vb + i;
      v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); v.toArray(out.position, o * 3);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); v.toArray(out.normal, o * 3);
      if (C) { out.color[o * 3] = C.getX(i); out.color[o * 3 + 1] = C.getY(i); out.color[o * 3 + 2] = C.getZ(i); } else out.color.fill(1, o * 3, o * 3 + 3);
      if (U) { out.uv[o * 2] = U.getX(i); out.uv[o * 2 + 1] = U.getY(i); }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) index[ib + i] = g.index.getX(i) + vb;
    else for (let i = 0; i < P.count; i++) index[ib + i] = i + vb;
    ib += g.index ? g.index.count : P.count;
    vb += P.count;
  }
  const g = new THREE.BufferGeometry();
  for (const [n, s] of MERGE_ATTRS) g.setAttribute(n, new THREE.BufferAttribute(out[n], s));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

/** `?lowwires=0` keeps the overhead cables as tubes on Low. */
export function wireLinesEnabled(): boolean {
  try { return new URLSearchParams(location.search).get('lowwires') !== '0'; } catch { return true; }
}

/**
 * Split off the thin tubes of `Kit.tube` (rings of 3 sides plus a closing vertex, radius under 2.5 cm) from an indexed
 * geometry: line segments joining the centres of neighbouring rings, and the remaining triangles (null if none).
 * Null when there are no such tubes.
 */
export function tubesToLines(g: THREE.BufferGeometry): { lines: THREE.BufferGeometry; rest: THREE.BufferGeometry | null } | null {
  const P = g.getAttribute('position'), C = g.getAttribute('color'), I = g.index!, n = P.count;
  const ring = new Int32Array(n).fill(-1);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), m = new THREE.Vector3();
  const centres: number[] = [], cols: number[] = [];
  for (let i = 0; i + 3 < n;) {
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2); d.fromBufferAttribute(P, i + 3);
    m.copy(a).add(b).add(c).divideScalar(3);
    const r = m.distanceTo(a);
    if (a.distanceToSquared(d) < 1e-7 && r > 1e-4 && r < 0.025 && Math.abs(m.distanceTo(b) - r) < r * 0.05 && Math.abs(m.distanceTo(c) - r) < r * 0.05) {
      const id = centres.length / 3;
      for (let k = 0; k < 4; k++) ring[i + k] = id;
      centres.push(m.x, m.y, m.z);
      cols.push(C ? C.getX(i) : 0.1, C ? C.getY(i) : 0.1, C ? C.getZ(i) : 0.1);
      i += 4;
    } else i++;
  }
  if (!centres.length) return null;
  const keep: number[] = [], pairs = new Set<number>(), seg: number[] = [];
  for (let t = 0; t < I.count; t += 3) {
    const u = I.getX(t), v = I.getX(t + 1), w = I.getX(t + 2);
    const ru = ring[u], rv = ring[v], rw = ring[w];
    if (ru < 0 || rv < 0 || rw < 0) { keep.push(u, v, w); continue; }
    for (const [p, q] of [[ru, rv], [rv, rw], [ru, rw]]) {
      if (p === q) continue;
      const lo = Math.min(p, q), hi = Math.max(p, q), key = lo * 1_000_003 + hi;
      if (!pairs.has(key)) { pairs.add(key); seg.push(lo, hi); }
    }
  }
  const lp = new Float32Array(seg.length * 3), lc = new Float32Array(seg.length * 3);
  seg.forEach((r, k) => { for (let j = 0; j < 3; j++) { lp[k * 3 + j] = centres[r * 3 + j]; lc[k * 3 + j] = cols[r * 3 + j]; } });
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  lines.setAttribute('color', new THREE.BufferAttribute(lc, 3));
  lines.computeBoundingSphere();
  let rest: THREE.BufferGeometry | null = null;
  if (keep.length) {
    rest = g.clone();
    rest.setIndex(keep);
    rest.computeBoundingSphere();
  }
  return { lines, rest };
}

/** Shared by every twin: the scene's environment strength (scene.environmentIntensity), set each frame. */
export const LOW_TIER_UNIFORMS = { uLowEnvI: { value: 1 } };

/** The analytic reflection added where the PBR material had its environment and sun specular. */
const LOW_SPEC = /* glsl */ `
  {
    vec3 kN = normalize(vWn) * faceDirection, kV = normalize(cameraPosition - vWp);
    float kNV = clamp(dot(kN, kV), 0.0, 1.0), kA = kRough * kRough;
    vec3 kF0 = mix(vec3(0.04), kAlb, kMetal);
    vec3 kF = kF0 + (max(vec3(1.0 - kRough), kF0) - kF0) * pow(1.0 - kNV, 5.0);
    vec3 kR = reflect(-kV, kN);
    #if NUM_HEMI_LIGHTS > 0
      // What the PBR materials' environment holds (pipeline.ts): the sky overhead, a ring of facades round the horizon
      // and a dark ground below; rough surfaces see the average. Brightness matched by eye in side-by-side shots.
      vec3 kSkyC = hemisphereLights[0].skyColor, kGnd = hemisphereLights[0].groundColor;
      vec3 kSky = mix(mix(kGnd * 0.8 + kSkyC * 0.2, kSkyC, smoothstep(0.12, 0.5, kR.y)), kGnd * 0.4, smoothstep(0.0, -0.2, kR.y));
      kSky = mix(kSky, mix(kGnd, kSkyC, 0.5 + 0.5 * kN.y) * 0.7, kA);
      totalEmissiveRadiance += kSky * kF * (K_ENV * uLowEnvI);
    #endif
    #if NUM_DIR_LIGHTS > 0
      vec3 kL = directionalLights[0].direction, kVv = normalize(vViewPosition), kNv = normalize(normal);
      float kNL = clamp(dot(kNv, kL), 0.0, 1.0);
      float kNH = clamp(dot(kNv, normalize(kL - kVv)), 0.0, 1.0);
      float kP = clamp(2.0 / max(kA * kA, 1e-3) - 2.0, 1.0, 2048.0);
      totalEmissiveRadiance += directionalLights[0].color * kF * (kNL * (kP + 8.0) * 0.0398 * pow(kNH, kP) * RECIPROCAL_PI);
    #endif
  }
`;

function twin(std: THREE.MeshStandardMaterial): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({
    vertexColors: std.vertexColors, side: std.side, map: std.map, color: std.color,
    transparent: std.transparent, opacity: std.opacity, depthWrite: std.depthWrite,
  });
  m.name = std.name;
  m.shadowSide = std.shadowSide;
  m.polygonOffset = std.polygonOffset; m.polygonOffsetFactor = std.polygonOffsetFactor; m.polygonOffsetUnits = std.polygonOffsetUnits;
  const rough = std.roughness.toFixed(3), metal = std.metalness.toFixed(3), env = std.envMapIntensity.toFixed(3);
  m.onBeforeCompile = (sh, r) => {
    std.onBeforeCompile(sh, r);
    Object.assign(sh.uniforms, LOW_TIER_UNIFORMS);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uLowEnvI;\n#define K_ENV ${env}`)
      .replace('float kRough = roughness; float kMetal = metalness;', `float kRough = ${rough}; float kMetal = ${metal};`)
      // a metal's own colour is in its reflection, not its diffuse (as in the PBR material)
      .replace('diffuseColor.rgb = kAlb;', 'diffuseColor.rgb = kAlb * (1.0 - kMetal);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${LOW_SPEC}`);
    // (diagnostic, `?lowsurf=0`: the detail texture reads as a constant, so the procedural surface costs ~nothing)
    if (!lowSurfEnabled()) sh.fragmentShader = sh.fragmentShader.replace('vec4 kTex(vec2 uv) { return texture2D(uDetail, uv); }', 'vec4 kTex(vec2 uv) { return vec4(0.5); }');
  };
  const key = std.customProgramCacheKey();
  m.customProgramCacheKey = () => `${key}-lam`;
  // N3-M3 (merge): what rain falls through (street, floors, trees, lanterns, wires) stays out of the roof mask on Low too
  if (noRoof.materials.has(std)) markNoRoof(m);
  return m;
}

/** Swaps the V5 section's materials between the PBR tier and their Lambert twins. */
export class V5LowTier {
  readonly enabled = lowMatEnabled();
  private twins = new Map<THREE.Material, THREE.MeshLambertMaterial>();
  private back = new Map<THREE.Material, THREE.Material>();
  private mats: KuchingMaterials;
  constructor(mats: KuchingMaterials) { this.mats = mats; }

  /** Twin of a V5 material (made on first use; null for the few that are not MeshStandardMaterial). */
  private get(std: THREE.Material): THREE.MeshLambertMaterial | null {
    if (!(std as THREE.MeshStandardMaterial).isMeshStandardMaterial) return null;
    let t = this.twins.get(std);
    if (!t) { t = twin(std as THREE.MeshStandardMaterial); this.twins.set(std, t); this.back.set(t, std); }
    // the atlas and sign maps are set after the materials are made
    const map = (std as THREE.MeshStandardMaterial).map;
    if (t.map !== map) { t.map = map; t.needsUpdate = true; }
    return t;
  }

  /** Put the Low twins (on) or the PBR materials (off) on every mesh of the section. */
  apply(group: THREE.Object3D, on: boolean): void {
    this.unmerge();
    const own = new Set<THREE.Material>(Object.values(this.mats.byName));
    group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      const cur = mesh.material;
      if (on && own.has(cur)) { const t = this.get(cur); if (t) mesh.material = t; }
      else if (!on) { const s = this.back.get(cur); if (s) mesh.material = s; }
    });
    if (on && mergeEnabled()) this.merge(group);
    if (on && wireLinesEnabled()) this.wireLines(group);
  }

  private merged: (THREE.Mesh | THREE.LineSegments)[] = [];
  private wireMat: THREE.LineBasicMaterial | null = null;

  /**
   * P2, Low: the overhead cables are 3-sided tubes 18 mm thick (31.6k triangles in one draw), well under a pixel
   * across on the phone beyond a few metres, where tiny triangles cost the GPU most and still break up into dashes.
   * On Low they are drawn as one-pixel lines through the tubes' centres instead; the other parts drawn in the wire
   * material (parts of the parked cars) stay triangles.
   */
  private wireLines(group: THREE.Object3D): void {
    const wire = this.twins.get(this.mats.byName.wire);
    if (!wire) return;
    for (const o of [...group.children]) {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.material !== wire || !mesh.visible || !mesh.geometry.index) continue;
      const split = tubesToLines(mesh.geometry);
      if (!split) continue;
      this.wireMat ??= new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75 });
      const lines = new THREE.LineSegments(split.lines, this.wireMat);
      lines.name = 'wire-lines';
      lines.matrixAutoUpdate = false;
      group.add(lines);
      this.merged.push(lines);
      if (split.rest) {
        const rest = new THREE.Mesh(split.rest, wire);
        rest.name = 'wire-rest'; rest.userData.cars = mesh.userData.cars; rest.matrixAutoUpdate = false; rest.renderOrder = mesh.renderOrder;
        group.add(rest);
        this.merged.push(rest);
      }
      mesh.visible = false;
      this.hidden.push(mesh);
    }
  }
  private hidden: THREE.Mesh[] = [];

  /**
   * P2, Low: the meshes of the three landmark models (temple, food court, opera stage: about 35, one per material
   * each) are merged with each other by material, so they cost about 15 draw calls instead of 35 when in view. The models' meshes are hidden, not removed (their tagged roots stay where they are); see `unmerge`.
   */
  private merge(group: THREE.Object3D): void {
    const kit: THREE.Mesh[] = [], glb = new Map<THREE.Material, THREE.Mesh[]>();
    for (const o of group.children) {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) { kit.push(mesh); continue; }
      if (!o.userData.landmark) continue;
      o.updateMatrixWorld(true);
      o.traverse((x) => {
        const m = x as THREE.Mesh;
        if (!m.isMesh || !m.visible || Array.isArray(m.material) || m.material.transparent || !mergeable(m.geometry)) return;
        const l = glb.get(m.material);
        if (l) l.push(m); else glb.set(m.material, [m]);
      });
    }
    for (const [mat, parts] of glb) {
      const c = new THREE.Vector3();
      for (const p of parts) { p.geometry.computeBoundingSphere(); c.add(p.geometry.boundingSphere!.center.clone().applyMatrix4(p.matrixWorld)); }
      c.divideScalar(parts.length);
      // (P2, measured: merged into the street's own mesh the models' triangles were drawn whenever the street was in
      // view, +18-20k in tour views 03, 06 and 14; merged only with each other they are culled together)
      const target: THREE.Mesh | null = MERGE_INTO_STREET ? nearest(kit, mat, c) : null;
      const pieces = target ? [target, ...parts] : parts;
      if (pieces.length < 2) continue;
      const mesh = new THREE.Mesh(mergeWorld(pieces), mat);
      mesh.name = `${target?.name ?? ''}lowmerge`;
      mesh.renderOrder = target?.renderOrder ?? parts[0].renderOrder;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      this.merged.push(mesh);
      for (const p of pieces) { p.visible = false; this.hidden.push(p); }
    }
  }

  /** Undo `merge` (also before a rebuild of the section, which disposes what is in its group). */
  private unmerge(): void {
    // (a merged mesh hidden by a later step is removed here first, so it is not shown again)
    const own = new Set<THREE.Object3D>(this.merged);
    this.hidden = this.hidden.filter((m) => !own.has(m));
    for (const m of this.merged) { m.removeFromParent(); m.geometry.dispose(); }
    for (const m of this.hidden) m.visible = true;
    this.merged = []; this.hidden = [];
  }

  /** Each frame: the environment strength the PBR materials get from the scene. */
  update(scene: THREE.Scene): void { LOW_TIER_UNIFORMS.uLowEnvI.value = scene.environment ? scene.environmentIntensity : 0; }

  dispose(): void { for (const t of this.twins.values()) t.dispose(); this.twins.clear(); this.back.clear(); }
}

/**
 * P2: upload a freshly built object's buffers on the next frame drawn, not on the frame it first comes into view (the
 * V5 section: 4.2 MB of buffers and its textures, a 94 ms frame on the phone when a drive first turns towards the old
 * town, P1). Every mesh is drawn once with frustum culling off, then culled again; behind the loading screen that frame
 * is not seen. The textures held in shader uniforms (not found by prepareForDraw) are uploaded now.
 */
export function uploadAhead(renderer: THREE.WebGLRenderer, group: THREE.Object3D, textures: (THREE.Texture | null)[]): void {
  for (const t of textures) if (t) renderer.initTexture(t);
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.frustumCulled) return;
    const prev = mesh.onAfterRender;
    mesh.frustumCulled = false;
    mesh.onAfterRender = function (this: THREE.Mesh, ...args) {
      mesh.frustumCulled = true;
      mesh.onAfterRender = prev;
      prev.apply(this, args);
    } as typeof mesh.onAfterRender;
  });
}

/**
 * `?lowsort=1` draws opaque surfaces nearest first on Low. Off by default: measured on the phone (scene A) it was slower
 * (median 30.3 -> 32.5 ms), the extra shader-program switches cost more than the shading it saves.
 */
export function lowSortEnabled(): boolean {
  try { return new URLSearchParams(location.search).get('lowsort') === '1'; } catch { return false; }
}

interface SortItem { groupOrder: number; renderOrder: number; z: number; id: number; material: THREE.Material }

/**
 * P2: opaque draws nearest first. three.js orders opaque draws by material before depth, so on the phone's GPU a far
 * wall drawn first is shaded and then painted over by the nearer one; drawn nearest first, the depth test rejects
 * most hidden pixels before they are shaded. The picture is the same (opaque surfaces, depth-tested).
 */
export function frontToBack(a: SortItem, b: SortItem): number {
  if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
  if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
  if (a.z !== b.z) return a.z - b.z;
  if (a.material.id !== b.material.id) return a.material.id - b.material.id;
  return a.id - b.id;
}
