// P1 (PLAN_SOUTH.md): what a chunk build looks like on its way from the worker to the main thread.
//
// The worker runs the ordinary builders (TerrainBuilder, RoadBuilder, BuildingBuilder, ...) unchanged, against a stand-in
// `Materials` whose entries are named placeholders. The Object3D tree they return is flattened here into plain data and
// typed arrays (moved, not copied, with `postMessage(..., transfer)`), and rebuilt on the main thread with the real
// shared materials. Nothing in this file touches the GPU.
import * as THREE from 'three';
import { adoptRebuilt } from './adopt.ts';
import { halfAttribute } from '../leaves.ts';

/** A material reference: the name of a shared `Materials` entry ("roads.2", "wallsTextured", ...), or a terrain material with its texture. */
export type SMat = string | { key: 'terrain' | 'labels'; tex: STex };

export interface STex {
  /** The chunk's land-use texture, painted on an OffscreenCanvas in the worker. */
  bitmap: ImageBitmap;
  flipY: boolean; colorSpace: string; wrapS: number; wrapT: number; magFilter: number; minFilter: number;
  anisotropy: number; generateMipmaps: boolean;
}

export interface SAttr { name: string; array: THREE.TypedArray; itemSize: number; normalized: boolean; half?: boolean }

export interface SGeo {
  /** Set for a geometry shared by every chunk (tree templates): sent once, kept by the main thread for good. */
  shared?: number;
  /** True when this message does not carry a shared geometry the main thread already has. */
  known?: boolean;
  attrs: SAttr[];
  index: THREE.TypedArray | null;
  groups: { start: number; count: number; materialIndex?: number }[];
  drawRange: [number, number];
  sphere: [number, number, number, number] | null;
  box: [number, number, number, number, number, number] | null;
  userData: Record<string, unknown>;
}

export interface SNode {
  type: 'Group' | 'Object3D' | 'Mesh' | 'InstancedMesh';
  name: string;
  /** position xyz, quaternion xyzw, scale xyz */
  trs: number[];
  visible: boolean; renderOrder: number; castShadow: boolean; receiveShadow: boolean; frustumCulled: boolean;
  userData: Record<string, unknown>;
  geo?: number;
  mat?: SMat | SMat[];
  count?: number;
  instanceMatrix?: Float32Array;
  instanceColor?: Float32Array;
  sphere?: [number, number, number, number] | null;
  children: SNode[];
}

/** One serialized build: the objects, the geometries they use, and the buffers to transfer. */
export interface SBuild { nodes: SNode[]; geos: SGeo[] }

/**
 * Materials a builder module makes for itself (one shared instance per module), by name: the main thread uses its own
 * instance of the same module's material (ChunkWorkerClient). Today only the DUN's gold roof (landmarks/dun.ts).
 */
export const MODULE_MATERIALS = new Set(['dun-gold']);

/** The worker's placeholder for a shared material: a bare Material whose name is the `Materials` entry. */
export function materialKey(m: THREE.Material): SMat {
  const ud = m.userData as { k3dKey?: string; k3dMap?: THREE.Texture };
  if (!ud.k3dKey && MODULE_MATERIALS.has(m.name)) return `module:${m.name}`;
  // a chunk's sign mesh (places/Labels.ts), tagged by the worker
  if (!ud.k3dKey && (m.userData as { k3dLabels?: boolean }).k3dLabels) return { key: 'labels', tex: serializeTexture((m as THREE.MeshLambertMaterial).map!) };
  if (!ud.k3dKey) throw new Error(`chunk worker: material without a key (${m.type} ${m.name})`);
  if (ud.k3dKey === 'terrain') return { key: 'terrain', tex: serializeTexture(ud.k3dMap!) };
  return ud.k3dKey;
}

function serializeTexture(t: THREE.Texture): STex {
  // The canvas is drawn once and never again: hand its pixels over without a copy (or the bitmap made from it).
  const bitmap = typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap ? t.image : (t.image as OffscreenCanvas).transferToImageBitmap();
  return { bitmap, flipY: t.flipY, colorSpace: t.colorSpace, wrapS: t.wrapS, wrapT: t.wrapT, magFilter: t.magFilter, minFilter: t.minFilter, anisotropy: t.anisotropy, generateMipmaps: t.generateMipmaps };
}

const cleanData = (u: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(u)) if (typeof v !== 'function' && !(v instanceof THREE.Material) && !(v instanceof THREE.Texture)) out[k] = v;
  return out;
};

/**
 * Flatten objects built in the worker. `sharedIds` gives each shared geometry (a mesh with `userData.sharedGeometry`) a
 * stable number; `sent` remembers which of them the main thread already holds. Buffers are pushed onto `transfer`.
 */
export function serializeObjects(objs: THREE.Object3D[], transfer: Transferable[], sharedIds: WeakMap<THREE.BufferGeometry, number>, sent: Set<number>, next: { id: number }): SBuild {
  const geos: SGeo[] = [];
  const geoIndex = new Map<THREE.BufferGeometry, number>();
  const moved = new Set<ArrayBufferLike>();
  const move = (a: THREE.TypedArray) => { if (!moved.has(a.buffer)) { moved.add(a.buffer); transfer.push(a.buffer as ArrayBuffer); } };
  const geo = (g: THREE.BufferGeometry, shared: boolean): number => {
    const have = geoIndex.get(g);
    if (have !== undefined) return have;
    let sid: number | undefined;
    if (shared) {
      sid = sharedIds.get(g);
      if (sid === undefined) { sid = next.id++; sharedIds.set(g, sid); }
      if (sent.has(sid)) {
        geos.push({ shared: sid, known: true, attrs: [], index: null, groups: [], drawRange: [0, Infinity], sphere: null, box: null, userData: {} });
        geoIndex.set(g, geos.length - 1);
        return geos.length - 1;
      }
      sent.add(sid);
    }
    const attrs: SAttr[] = [];
    for (const [name, a] of Object.entries(g.attributes)) {
      const attr = a as THREE.BufferAttribute;
      if ((attr as unknown as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) throw new Error('chunk worker: interleaved attribute');
      // (a half-float attribute is a Uint16Array: say so, or it comes back as unsigned shorts; leaf cards on Low)
      attrs.push({ name, array: attr.array, itemSize: attr.itemSize, normalized: attr.normalized, half: (attr as { isFloat16BufferAttribute?: boolean }).isFloat16BufferAttribute === true });
      // A shared template is used by later builds of this worker: send a copy, keep the original.
      if (shared) attrs[attrs.length - 1].array = attr.array.slice() as THREE.TypedArray;
      move(attrs[attrs.length - 1].array);
    }
    let index: THREE.TypedArray | null = null;
    if (g.index) { index = shared ? (g.index.array.slice() as THREE.TypedArray) : g.index.array; move(index); }
    const s = g.boundingSphere, b = g.boundingBox;
    geos.push({
      shared: sid, attrs, index, groups: g.groups.map((x) => ({ ...x })), drawRange: [g.drawRange.start, g.drawRange.count],
      sphere: s ? [s.center.x, s.center.y, s.center.z, s.radius] : null,
      box: b ? [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z] : null,
      userData: cleanData(g.userData),
    });
    geoIndex.set(g, geos.length - 1);
    return geos.length - 1;
  };
  const node = (o: THREE.Object3D): SNode => {
    const mesh = o as THREE.Mesh, inst = o as THREE.InstancedMesh;
    const n: SNode = {
      type: inst.isInstancedMesh ? 'InstancedMesh' : mesh.isMesh ? 'Mesh' : (o as THREE.Group).isGroup ? 'Group' : 'Object3D',
      name: o.name,
      trs: [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()],
      visible: o.visible, renderOrder: o.renderOrder, castShadow: o.castShadow, receiveShadow: o.receiveShadow, frustumCulled: o.frustumCulled,
      userData: cleanData(o.userData),
      children: o.children.map(node),
    };
    if (mesh.isMesh) {
      n.geo = geo(mesh.geometry, !!o.userData.sharedGeometry);
      n.mat = Array.isArray(mesh.material) ? mesh.material.map(materialKey) : materialKey(mesh.material);
    }
    if (inst.isInstancedMesh) {
      n.count = inst.count;
      n.instanceMatrix = inst.instanceMatrix.array as Float32Array; move(n.instanceMatrix);
      if (inst.instanceColor) { n.instanceColor = inst.instanceColor.array as Float32Array; move(n.instanceColor); }
      const s = inst.boundingSphere;
      n.sphere = s ? [s.center.x, s.center.y, s.center.z, s.radius] : null;
    }
    return n;
  };
  const nodes = objs.map(node);
  for (const s of nodes) for (const t of transferTextures(s)) transfer.push(t);
  return { nodes, geos };
}

function transferTextures(n: SNode): ImageBitmap[] {
  const out: ImageBitmap[] = [];
  const visit = (x: SNode) => {
    for (const m of Array.isArray(x.mat) ? x.mat : x.mat ? [x.mat] : []) if (typeof m !== 'string') out.push(m.tex.bitmap);
    x.children.forEach(visit);
  };
  visit(n);
  return out;
}

/** The main thread's side: turn material references back into the real shared materials. */
export interface MaterialSource {
  shared(key: string): THREE.Material;
  terrain(tex: THREE.Texture): THREE.Material;
  labels(tex: THREE.Texture): THREE.Material;
}

/** Main-thread geometries shared by every chunk, by the worker's id (never disposed, like the main thread's own templates). */
const sharedGeos = new Map<number, THREE.BufferGeometry>();

export function deserializeGeometry(s: SGeo): THREE.BufferGeometry {
  if (s.shared !== undefined && sharedGeos.has(s.shared)) return sharedGeos.get(s.shared)!;
  if (s.known) {
    const g = sharedGeos.get(s.shared!);
    if (!g) throw new Error(`chunk worker: unknown shared geometry ${s.shared}`);
    return g;
  }
  const g = new THREE.BufferGeometry();
  for (const a of s.attrs) g.setAttribute(a.name, a.half ? halfAttribute(a.array as Uint16Array, a.itemSize) : new THREE.BufferAttribute(a.array, a.itemSize, a.normalized));
  if (s.index) g.setIndex(new THREE.BufferAttribute(s.index, 1));
  for (const gr of s.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  g.setDrawRange(s.drawRange[0], s.drawRange[1]);
  if (s.sphere) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(s.sphere[0], s.sphere[1], s.sphere[2]), s.sphere[3]);
  if (s.box) g.boundingBox = new THREE.Box3(new THREE.Vector3(s.box[0], s.box[1], s.box[2]), new THREE.Vector3(s.box[3], s.box[4], s.box[5]));
  Object.assign(g.userData, s.userData);
  if (s.shared !== undefined) sharedGeos.set(s.shared, g);
  return g;
}

/**
 * Register the shared templates a reply carries, as soon as it arrives: the worker sends each only once, so a reply that
 * is then dropped unused (its chunk unloaded or wanted at another level) must not take a template with it.
 */
export function registerShared(b: SBuild): void {
  for (const g of b.geos) if (g.shared !== undefined && !g.known && !sharedGeos.has(g.shared)) deserializeGeometry(g);
}

/** Free the bitmaps of a reply that will never be shown. */
export function closeBitmaps(b: SBuild): void {
  const visit = (n: SNode) => {
    for (const m of Array.isArray(n.mat) ? n.mat : n.mat ? [n.mat] : []) if (typeof m !== 'string') m.tex.bitmap.close();
    n.children.forEach(visit);
  };
  b.nodes.forEach(visit);
}

function deserializeMaterial(m: SMat, src: MaterialSource): THREE.Material {
  if (typeof m === 'string') return src.shared(m);
  const t = new THREE.Texture(m.tex.bitmap as unknown as HTMLImageElement);
  t.flipY = m.tex.flipY;
  t.colorSpace = m.tex.colorSpace as THREE.ColorSpace;
  t.wrapS = m.tex.wrapS as THREE.Wrapping; t.wrapT = m.tex.wrapT as THREE.Wrapping;
  t.magFilter = m.tex.magFilter as THREE.MagnificationTextureFilter; t.minFilter = m.tex.minFilter as THREE.MinificationTextureFilter;
  t.anisotropy = m.tex.anisotropy; t.generateMipmaps = m.tex.generateMipmaps;
  t.needsUpdate = true;
  // The bitmap's memory goes with the texture: closed when the chunk's mesh is disposed (ChunkManager disposes `map`).
  t.addEventListener('dispose', () => m.tex.bitmap.close());
  return m.key === 'labels' ? src.labels(t) : src.terrain(t);
}

/** Rebuild the objects of one serialized build on the main thread. */
export function deserializeObjects(b: SBuild, src: MaterialSource): THREE.Object3D[] {
  const geos = b.geos.map(deserializeGeometry);
  const node = (n: SNode): THREE.Object3D => {
    let o: THREE.Object3D;
    if (n.type === 'Mesh' || n.type === 'InstancedMesh') {
      const mat = Array.isArray(n.mat) ? n.mat.map((m) => deserializeMaterial(m, src)) : deserializeMaterial(n.mat!, src);
      if (n.type === 'InstancedMesh') {
        // (count 0: the constructor's own instanceMatrix is replaced by the worker's at once)
        const im = new THREE.InstancedMesh(geos[n.geo!], mat, 0);
        im.instanceMatrix = new THREE.InstancedBufferAttribute(n.instanceMatrix!, 16);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if (n.instanceColor) im.instanceColor = new THREE.InstancedBufferAttribute(n.instanceColor, 3);
        im.count = n.count!;
        if (n.sphere) im.boundingSphere = new THREE.Sphere(new THREE.Vector3(n.sphere[0], n.sphere[1], n.sphere[2]), n.sphere[3]);
        o = im;
      } else o = new THREE.Mesh(geos[n.geo!], mat);
      // leaf cards (leaves.ts): a leaf crown's shadow is cut out like its cards
      const depth = !Array.isArray(mat) && mat.userData.k3LeafDepth;
      if (depth) (o as THREE.Mesh).customDepthMaterial = depth as THREE.Material;
    } else o = n.type === 'Group' ? new THREE.Group() : new THREE.Object3D();
    o.name = n.name;
    o.position.fromArray(n.trs, 0); o.quaternion.fromArray(n.trs, 3); o.scale.fromArray(n.trs, 7);
    o.visible = n.visible; o.renderOrder = n.renderOrder; o.castShadow = n.castShadow; o.receiveShadow = n.receiveShadow; o.frustumCulled = n.frustumCulled;
    Object.assign(o.userData, n.userData);
    for (const c of n.children) o.add(node(c));
    adoptRebuilt(o);
    return o;
  };
  return b.nodes.map(node);
}
