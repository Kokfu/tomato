// P1 (PLAN_SOUTH.md, "No hitches"): the chunk worker. It runs the ordinary chunk builders, unchanged, off the main thread:
// terrain, water, roads, street edges, shore, buildings (with the hero districts they draw), and the decorations (trees,
// street furniture, district dressing). Landmark models, labels and the final meshes stay on the main thread
// (ChunkManager), because they need canvases, the GPU or the page.
import './workerEnv.ts'; // first: the page's feature flags, before any builder module is evaluated
import * as THREE from 'three';
import type { ChunkData } from '../types.ts';
import { HeightMap } from '../HeightMap.ts';
import { CollisionWorld } from '../CollisionWorld.ts';
import { GeoBuf } from '../Materials.ts';
import type { Materials } from '../Materials.ts';
import type { BuildContext } from '../ChunkManager.ts';
import { LandmarkManager } from '../LandmarkManager.ts';
import { registerLandmarks } from '../landmarks/index.ts';
import type { PlaceIndex } from '../places/PlaceIndex.ts';
import { buildTerrain } from '../TerrainBuilder.ts';
import { buildRoads, buildShore } from '../RoadBuilder.ts';
import { buildBuildings } from '../BuildingBuilder.ts';
import { buildWater } from '../WaterBuilder.ts';
import { buildVegetation } from '../VegetationBuilder.ts';
import { buildFurniture } from '../StreetFurniture.ts';
import { buildDressing } from '../district/Dressing.ts';
import { buildChunkLabels } from '../places/PlaceIndex.ts';
import type { Place } from '../places/types.ts';
import { patchChunkData, fingerprint } from './chunkData.ts';
import { v5Exclusion } from '../../v5/geo.ts';
import { serializeObjects } from './serialize.ts';
import type { Built, FromWorker, ToWorker } from './protocol.ts';
import type { Quality } from '../../ui/GraphicsSettings.ts';

const post = (m: FromWorker, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer);

/** Stand-in for `Materials`: every entry is a bare Material named after it, swapped for the real one on the main thread. */
function placeholderMaterials(): Materials {
  const cache = new Map<string, THREE.Material>();
  const mat = (key: string) => {
    let m = cache.get(key);
    if (!m) { m = new THREE.Material(); m.name = key; m.userData.k3dKey = key; cache.set(key, m); }
    return m;
  };
  const roads = [0, 1, 2, 3].map((i) => mat(`roads.${i}`));
  return new Proxy({} as Materials, {
    get(_t, prop) {
      if (prop === 'roads') return roads;
      if (prop === 'terrain') return (map: THREE.Texture) => { const m = new THREE.Material(); m.userData.k3dKey = 'terrain'; m.userData.k3dMap = map; return m; };
      if (typeof prop !== 'string') return undefined;
      return mat(prop);
    },
  });
}

let height: HeightMap;
let collision: CollisionWorld;
const mats = placeholderMaterials();
const replaced = new Set<number>(), customRoads = new Set<number>();
/** Until init: the main thread's lists. With matching registrations, the worker's own manager (which builds the models). */
let landmarks = { replacesBuilding: (id: number) => replaced.has(id), replacesRoadStructure: (id: number) => customRoads.has(id) } as unknown as LandmarkManager;
let landmarksHere = false;
const chunks = new Map<string, ChunkData>();
/** Chunks whose patched data differs from the main thread's (a correction missing from chunkData.ts): built there instead. */
const differs = new Set<string>();
const sharedIds = new WeakMap<THREE.BufferGeometry, number>(), sentShared = new Set<number>(), nextShared = { id: 1 };

/** `places`: the chunk's places as the main thread has them (buildChunkLabels reads only `inChunk`). */
const ctxFor = (quality: Quality, detail: 'high' | 'low', places: Place[] = []): BuildContext =>
  ({ height, collision, mats, landmarks, places: { inChunk: () => places } as unknown as PlaceIndex, quality, detail });

/** Run a builder generator to its end (the worker has no frame to give back). */
function run<T>(it: Generator<void, T>): T {
  for (;;) { const r = it.next(); if (r.done) return r.value; }
}

/** ChunkManager.build's stages up to the landmarks, in the same order, producing the same objects. */
function buildChunk(data: ChunkData, ctx: BuildContext, prof: Record<string, number>): { objs: THREE.Object3D[]; near?: Built['near'] } {
  const objs: THREE.Object3D[] = [];
  let t = performance.now();
  const lap = (stage: string) => { const n = performance.now(); prof[stage] = (prof[stage] ?? 0) + n - t; t = n; };
  objs.push(run(buildTerrain(data, ctx)));
  const water = buildWater(data, ctx);
  if (water) objs.push(water);
  lap('terrain');
  const structure = new GeoBuf();
  const roads = run(buildRoads(data, ctx, structure));
  roads.groups.forEach((geo, i) => {
    if (!geo) return;
    const m = new THREE.Mesh(geo, ctx.mats.roads[i]);
    m.receiveShadow = true;
    m.renderOrder = i + 1;
    objs.push(m);
  });
  if (roads.marks) {
    const m = new THREE.Mesh(roads.marks, ctx.mats.marks);
    m.renderOrder = 6;
    objs.push(m);
  }
  lap('roads');
  buildShore(data, ctx, structure);
  const sg = structure.build();
  if (sg) {
    const m = new THREE.Mesh(sg, ctx.mats.structure);
    m.castShadow = ctx.detail === 'high';
    m.receiveShadow = true;
    objs.push(m);
  }
  if (roads.near) {
    const nearMesh = new THREE.Mesh(roads.near.geo, ctx.mats.structure);
    nearMesh.name = 'hero-near-props';
    nearMesh.castShadow = ctx.detail === 'high';
    nearMesh.receiveShadow = true;
    objs.push(nearMesh);
  }
  lap('shore');
  for (const o of run(buildBuildings(data, ctx))) objs.push(o);
  lap('buildings');
  if (landmarksHere) {
    for (const o of run(ctx.landmarks.buildForChunk(data, ctx))) objs.push(o);
    lap('landmarks');
  }
  return { objs, near: roads.near ? { x: roads.near.x, z: roads.near.z, maxDist: roads.near.maxDist } : undefined };
}

/** ChunkManager.decorate's builders, the sign boards last (as there). */
async function decorateChunk(data: ChunkData, ctx: BuildContext, prof: Record<string, number>): Promise<THREE.Object3D[]> {
  let t = performance.now();
  const out: THREE.Object3D[] = [...buildVegetation(data, ctx), ...buildFurniture(data, ctx), ...buildDressing(data, ctx)];
  prof.decor = performance.now() - t;
  t = performance.now();
  const labels = buildChunkLabels(data, ctx) as THREE.Mesh | null;
  if (labels) {
    const mat = labels.material as THREE.MeshLambertMaterial, tex = mat.map!;
    mat.userData.k3dLabels = true;
    // A CanvasTexture is uploaded upside down (flipY); an ImageBitmap ignores flipY, so the bitmap is flipped instead.
    tex.image = await createImageBitmap(tex.image as OffscreenCanvas, { imageOrientation: 'flipY', premultiplyAlpha: 'none' });
    tex.flipY = false;
    out.push(labels);
  }
  prof.labels = performance.now() - t;
  return out;
}

function reply(id: number, kind: 'build' | 'decor', key: string, objs: THREE.Object3D[], prof: Record<string, number>, near?: Built['near']): void {
  // (sign boards are part of every decorations reply)
  const t = performance.now();
  const transfer: Transferable[] = [];
  const build = serializeObjects(objs, transfer, sharedIds, sentShared, nextShared);
  prof.serialize = performance.now() - t;
  post({ t: 'built', id, kind, key, build, near, prof, landmarks: kind === 'build' && landmarksHere, labels: kind === 'decor' }, transfer);
}

self.onmessage = async (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  try {
    switch (m.t) {
      case 'init':
        nextShared.id = m.idBase;
        height = new HeightMap(m.height.meta, m.height.data);
        collision = new CollisionWorld(height);
        collision.setLandmarkSites(m.sites);
        for (const id of m.replaced) replaced.add(id);
        for (const id of m.roads) customRoads.add(id);
        {
          // The same landmark models as the main thread's (src/main.ts registers them the same way); if anything
          // differs, the main thread keeps building them.
          const lm = new LandmarkManager();
          registerLandmarks(lm);
          lm.setLandmarks(m.landmarks);
          const own = lm as unknown as { replaced: Set<number>; customRoads: Set<number>; overrides: unknown[] };
          const same = (a: Set<number>, b: number[]) => a.size === b.length && b.every((x) => a.has(x));
          if (own.overrides.length === m.overrides && same(own.replaced, m.replaced) && same(own.customRoads, m.roads)) { landmarks = lm; landmarksHere = true; }
        }
        post({ t: 'ready', landmarks: landmarksHere });
        break;
      case 'add': {
        // As ChunkManager.fetchChunk does on the main thread.
        const data = JSON.parse(m.text) as ChunkData;
        patchChunkData(data);
        if (fingerprint(data) !== m.print) differs.add(m.key); else differs.delete(m.key);
        chunks.set(m.key, data);
        collision.addChunk(data);
        break;
      }
      case 'remove':
        chunks.delete(`${m.cx}_${m.cz}`);
        differs.delete(`${m.cx}_${m.cz}`);
        collision.removeChunk(m.cx, m.cz);
        break;
      case 'state':
        (collision as unknown as { extraWalls: unknown[] }).extraWalls = m.walls;
        v5Exclusion.active = m.v5.active;
        if (v5Exclusion.china !== m.v5.china) v5Exclusion.setChina(m.v5.china);
        break;
      case 'build': case 'decor': {
        const data = chunks.get(m.key);
        if (!data) { post({ t: 'failed', id: m.id, key: m.key, kind: m.t, error: 'no data' }); break; }
        if (differs.has(m.key)) { post({ t: 'failed', id: m.id, key: m.key, kind: m.t, error: 'its data differs from the main thread\'s: a chunk-data correction is missing from src/world/worker/chunkData.ts' }); break; }
        if (m.t === 'build') {
          const prof: Record<string, number> = {};
          let r: ReturnType<typeof buildChunk>;
          try { r = buildChunk(data, ctxFor(m.quality, m.detail), prof); } catch (err) { post({ t: 'failed', id: m.id, key: m.key, kind: 'build', error: String((err as Error)?.stack ?? err) }); break; }
          try { reply(m.id, 'build', m.key, r.objs, prof, r.near); } catch (err) { post({ t: 'failed', id: m.id, key: m.key, kind: 'build', error: String((err as Error)?.stack ?? err) }); break; }
          if (!m.decor) break;
        }
        const prof: Record<string, number> = {};
        let objs: THREE.Object3D[];
        // (the sign boards' bitmap is made asynchronously: later messages may be handled meanwhile, and this reply comes after theirs)
        try { objs = await decorateChunk(data, ctxFor(m.quality, 'high', m.places ?? []), prof); } catch (err) { post({ t: 'failed', id: m.id, key: m.key, kind: 'decor', error: String((err as Error)?.stack ?? err) }); break; }
        try { reply(m.id, 'decor', m.key, objs, prof); } catch (err) { post({ t: 'failed', id: m.id, key: m.key, kind: 'decor', error: String((err as Error)?.stack ?? err) }); }
        break;
      }
    }
  } catch (err) {
    post({ t: 'error', error: String((err as Error)?.stack ?? err) });
  }
};

