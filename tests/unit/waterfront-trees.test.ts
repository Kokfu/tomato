// Real Waterfront chunks: geometry budgets here count rendered instances, not just unique templates.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { BuildContext } from '../../src/world/ChunkManager.ts';
import type { ChunkData } from '../../src/world/types.ts';
import { CHUNK_SIZE } from '../../src/world/config.ts';
import { setM5 } from '../../src/world/district/m5.ts';
import { PROP, chunkProps, propObstacles } from '../../src/world/district/props.ts';
import { waterfrontTrees } from '../../src/world/district/waterfrontTrees.ts';
import { setTrees, treeKit } from '../../src/world/trees.ts';
import { setLeaves } from '../../src/world/leaves.ts';
import { TREE, buildVegetation, tallCrown, treeSites, treeTriangles } from '../../src/world/VegetationBuilder.ts';
import { serializeObjects, deserializeObjects } from '../../src/world/worker/serialize.ts';

const chunk = (key: string): ChunkData => JSON.parse(readFileSync(new URL(`../../public/data/kuching/chunks/${key}.json`, import.meta.url), 'utf8'));
const river = chunk('0_-1');

test.beforeEach(() => { setM5(true); setTrees(true); setLeaves(true); });
test.afterEach(() => { setLeaves(null); setTrees(null); setM5(null); });

test('Waterfront: same authored bases, unchanged obstacles, only river-facing mapped trees', () => {
  let rain = 0, palm = 0, mapped = 0;
  for (const key of ['0_-2', '0_-1', '0_0', '1_-2', '1_-1', '1_0']) {
    const data = chunk(key);
    setLeaves(false);
    const obstacles = propObstacles(data);
    setLeaves(true);
    const sites = waterfrontTrees(data);
    assert.deepEqual(propObstacles(data), obstacles);
    assert.deepEqual(waterfrontTrees(data), sites, 'no variation on a second load');
    const props = chunkProps(data).filter(p => p.kind === PROP.palm || p.kind === PROP.rainTree);
    for (const p of props) {
      const matches = sites.filter(t => t.x === p.x - data.cx * CHUNK_SIZE && t.z === p.z - data.cz * CHUNK_SIZE);
      assert.equal(matches.length, 1, 'one kit tree per prop');
      assert.equal(matches[0].form, p.kind === PROP.palm ? 'palm' : 'rain');
    }
    mapped += sites.length - props.length;
    for (const t of sites) {
      if (t.form === 'rain') { rain++; assert.ok(t.size.h >= 8.5 && t.size.h <= 11.51); }
      else { palm++; assert.ok(t.size.h >= 5.6 && t.size.h <= 7.21); }
    }
  }
  assert.deepEqual({ rain, palm, mapped }, { rain: 28, palm: 31, mapped: 1 });
  assert.deepEqual(waterfrontTrees(chunk('-1_0')), []);
  for (const toggle of [setM5, setTrees, setLeaves]) {
    toggle(false); assert.deepEqual(waterfrontTrees(river), []); toggle(true);
  }
});

test('Waterfront: one packed Low bake, shared upper tiers, cards survive worker transfer', () => {
  const mats: Record<string, THREE.Material> = {};
  for (const key of ['treeBake', 'trunk', 'crown', 'frond']) {
    const m = mats[key] = new THREE.MeshBasicMaterial();
    m.userData.k3dKey = key;
  }
  const depth = mats.crown.userData.k3LeafDepth = new THREE.MeshDepthMaterial();
  const kit = treeKit(), sites = waterfrontTrees(river);
  for (const name of ['low', 'medium', 'high']) {
    const ctx = { quality: { name, treeDensity: 1 }, collision: { insideStructure: () => false, inWater: () => false },
      height: { sample: () => 0 }, mats } as unknown as BuildContext;
    const regular = treeSites(river, ctx);
    const base = regular.reduce((n, t) => n + treeTriangles(t.kind, tallCrown(t)), 0);
    const meshes = buildVegetation(river, ctx) as THREE.InstancedMesh[];
    const total = meshes.reduce((n, m) => n + m.geometry.index!.count / 3 * (m.isInstancedMesh ? m.count : 1), 0);
    assert.equal(total - base, sites.reduce((n, t) => n + treeTriangles(TREE[t.form]), 0));
    const serialized = serializeObjects(meshes, [], new WeakMap(), new Set(), { id: name === 'medium' ? 10 : 30 });
    const restored = deserializeObjects(structuredClone(serialized), {
      shared: key => mats[key], labels: () => assert.fail(), terrain: () => assert.fail(),
    }) as THREE.Mesh[];
    if (name === 'low') {
      assert.equal(restored.length, 1);
      assert.equal(restored[0].material, mats.treeBake);
      assert.ok(restored[0].geometry.hasAttribute('leaf') && restored[0].geometry.hasAttribute('uv'));
    } else {
      const crown = meshes.find(m => m.geometry === kit.rainCrown)!;
      assert.equal(crown.count, regular.filter(t => t.kind === TREE.rain).length + sites.filter(t => t.form === 'rain').length);
      assert.ok(meshes.every(m => m.isInstancedMesh && m.userData.sharedGeometry));
      assert.ok(meshes.some(m => m.geometry === kit.fronds));
      const copy = restored[meshes.indexOf(crown)];
      assert.ok(copy.castShadow && copy.geometry.hasAttribute('leaf'));
      assert.equal(copy.customDepthMaterial, depth);
    }
  }
});