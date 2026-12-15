import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import * as THREE from 'three';
import { HeightMap } from '../../src/world/HeightMap.ts';
import { PlayerController } from '../../src/player/PlayerController.ts';
import type { Input } from '../../src/player/Input.ts';
import type { BuildContext } from '../../src/world/ChunkManager.ts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DIR = new URL('../../public/data/kuching/', import.meta.url);
const read = (file: string) => JSON.parse(readFileSync(new URL(file + '.json', DIR), 'utf8'));
const INNER = 'TOMATO_LORONG_SEMPIT_GEOMETRY';

if (!process.env[INNER]) {
  test('Lorong Sempit: the matched pedestrian geometry suite passes', () => {
    const env: NodeJS.ProcessEnv = { ...process.env, [INNER]: '1' };
    delete env.NODE_TEST_CONTEXT;
    const child = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', '--test', '--test-reporter=tap', fileURLToPath(import.meta.url)], { env, encoding: 'utf8', cwd: ROOT, timeout: 30_000 });
    assert.equal(child.status, 0, child.stdout + '\n' + child.stderr);
    assert.match(child.stdout, /# pass 4\b/);
    assert.match(child.stdout, /# fail 0\b/);
  });
} else {
  const cfg = { search: '' };
  Object.assign(globalThis, { location: cfg });
  const { CollisionWorld } = await import('../../src/world/CollisionWorld.ts');
  const { buildBuildings } = await import('../../src/world/BuildingBuilder.ts');
  const { patchChunkData } = await import('../../src/world/worker/chunkData.ts');
  const { mosqueLaneApertures, mosqueLaneLabels, LORONG_SEMPIT_WAY } = await import('../../src/world/district/mosqueLane.ts');
  const m = read('manifest'), bin = readFileSync(new URL(m.height.file, DIR));
  const h = new HeightMap(m.height, new Int16Array(bin.buffer, bin.byteOffset, bin.byteLength / 2));
  const sample = (x: number, z: number) => h.sample(x, z);
  const chunk = () => { const d = read('chunks/-1_-1'); patchChunkData(d); return d; };
  const data = chunk(), c = new CollisionWorld(h);
  c.setLandmarkSites(read('landmark-sites').sites);
  c.addChunk(data);
  type Pt = [number, number];
  const way = data.roads.find((r: { id: number }) => r.id === LORONG_SEMPIT_WAY);
  const path = way.p.reduce((a: Pt[], v: number, i: number) => i % 2 === 0 ? [...a, [v / 100 - 256, way.p[i + 1] / 100 - 256]] : a, []) as Pt[];

  const mem = () => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  function build(detail: 'high' | 'low', search: string, specifyId?: number) {
    cfg.search = search;
    const d = chunk(), mat = mem();
    if (specifyId) d.buildings = d.buildings.filter((b: { id: number }) => b.id === specifyId);
    const ctx = { height: h, collision: c, mats: new Proxy({}, { get: () => mat }), landmarks: { replacesBuilding: () => false }, detail, quality: { name: 'high' } } as unknown as BuildContext;
    const it = buildBuildings(d, ctx);
    for (;;) {
      const n = it.next();
      if (!n.done) continue;
      return n.value.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh).map(o => { o.position.set(-256, 0, -256); o.updateMatrixWorld(); return o; });
    }
  }

  function ray(a: Pt, b: Pt, above: number, offset: number, objects: THREE.Mesh[]) {
    const tx = b[0] - a[0], tz = b[1] - a[1], len = Math.hypot(tx, tz), nx = -tz / len * offset, nz = tx / len * offset;
    const eye = ([x, z]: Pt) => new THREE.Vector3(x + nx, c.groundAt(x, z, 10).h + above, z + nz);
    const start = eye(a), diff = eye(b).sub(start);
    const hits = new THREE.Raycaster(start, diff.clone().normalize(), .2, diff.length() - .2).intersectObjects(objects);
    return hits.length;
  }

  test('cartography stays fixed: verified footway, designated clearance, no labels without the actual passage', () => {
    assert.equal(path.length, 5);
    assert.ok((read('graph').names as string[]).includes('Indian Mosque Lane'));
    assert.ok(!(read('drive-graph').names as string[]).includes('Indian Mosque Lane'));
    assert.ok(mosqueLaneApertures(data, sample).length > 0);
    assert.equal(mosqueLaneLabels(data, sample).length, 2);
    const drop = { ...data, pass: data.pass.slice(5) };
    assert.deepEqual(mosqueLaneApertures(drop, sample), []);
    assert.deepEqual(mosqueLaneLabels(drop, sample), []);
    const elsewhere = { ...data, cz: 0 };
    assert.deepEqual(mosqueLaneApertures(elsewhere, sample), []);
    cfg.search = '?lorong=0';
    assert.deepEqual(mosqueLaneApertures(data, sample), []);
    cfg.search = '';
  });

  test('standing player actually traverses the dry packed corridor both ways, collision path unchanged', () => {
    for (const dir of [1, -1]) for (const variant of ['', '?lorong=0']) {
      cfg.search = variant;
      const stops = dir > 0 ? path : [...path].reverse();
      const [a, b] = stops;
      const extend = (a: Pt, b: Pt, delta: number): Pt => {
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        return [a[0] + (a[0] - b[0]) * delta / d, a[1] + (a[1] - b[1]) * delta / d];
      };
      const input = { moveX: 0, moveY: 1, jump: false, run: false } as Input;
      const player = new PlayerController(c, { root: new THREE.Object3D(), update() {}, dispose() {} });
      player.teleport(...extend(a, b, 1.8));
      let n = 0;
      for (const [x, z] of [...stops, extend(stops.at(-1)!, stops.at(-2)!, 1.8)]) {
        while (Math.hypot(player.position.x - x, player.position.z - z) > 0.13) {
          assert.ok(++n < 4000, 'did not complete route');
          player.update(1/60, input, Math.atan2(player.position.x - x, player.position.z - z));
          assert.equal(player.blocked, '');
          assert.ok(!c.inWater(player.position.x, player.position.z));
        }
      }
      assert.ok(n > 2700);
    }
    cfg.search = '';
  });

  test('near and far meshes no longer wall off the road at either mouth, no additional draw calls', () => {
    for (const detail of ['high', 'low'] as const) {
      const gone = build(detail, ''), baseline = build(detail, '?lorong=0');
      const corridors = path.slice(1).map((b, i) => [path[i], b] as const);
      for (const [direction, segments] of [[1, corridors], [-1, corridors.map(([a, b]) => [b, a] as const)]] as const) {
        const hits = (objects: THREE.Mesh[], offset: number) => segments.reduce((sum, [a,b]) => sum + ray(a, b, 1.55, offset, objects), 0);
        assert.ok(hits(baseline, 0) > 0, `negative control (${detail}/${direction})`);
        for (const offset of [0, 0.36, -0.36]) assert.equal(hits(gone, offset), 0, `open (${detail}/${direction}/${offset})`);
      }
      const tris = (v: THREE.Mesh[]) => v.reduce((n, m) => n + m.geometry.getIndex()!.count / 3, 0);
      assert.equal(gone.length, baseline.length);
      assert.ok(tris(gone) <= tris(baseline) + 200, `extra triangles ${tris(gone) - tris(baseline)}`);
      for (const mesh of [...gone, ...baseline]) mesh.geometry.dispose();
    }
  });

  test('the old Indian Mosque building, separate from the footway, is mesh-identical', () => {
    for (const d of ['low', 'high'] as const) {
      const old = build(d, '?lorong=0', 256949638), now = build(d, '', 256949638);
      assert.ok(old.length > 0);
      assert.equal(old.length, now.length);
      old.forEach((o, i) => {
        assert.deepEqual(now[i].geometry.attributes.position.array, o.geometry.attributes.position.array);
        assert.deepEqual(now[i].geometry.index?.array, o.geometry.index?.array);
      });
    }
  });
}
