// S3b: Saradise (district/saradise.ts). The `saradise` flag is off under node; each test switches it with setSaradise.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ChunkData } from '../../src/world/types.ts';
import { CHUNK_SIZE, QUANT } from '../../src/world/config.ts';
import {
  BAY_ROADS, EDGE_IDS, LOT_W, PLAZA_FOOTPRINTS, SARADISE_BLOCKS, SARADISE_H, SARADISE_PLOTS, SARADISE_RINGS, SARADISE_ROADS, SBAY,
  addrFloor, blockFaces, chunkSaradiseBays, edgeStoreys, inSaradise, laneMouths, patchSaradiseData, polyDist, saradiseBays, saradiseCoveredDrain,
  saradiseFronts, saradiseObstacles, SARADISE_PARK_CHUNKS, saradiseParkChunkList, saradiseSigns, setSaradise, baysOverlap, saradiseFloors, lotSlabs, sBayCar, isEdgePavilion,
} from '../../src/world/district/saradise.ts';
import { parkingSpots } from '../../src/play/parked.ts';

const DIR = new URL('../../public/data/kuching/chunks/', import.meta.url);
const chunk = (key: string): ChunkData => JSON.parse(readFileSync(new URL(`${key}.json`, DIR), 'utf8'));
const places = (key: string) => JSON.parse(readFileSync(new URL(`../../public/data/kuching/places/${key}.json`, import.meta.url), 'utf8')).places;
const inRing = (x: number, z: number, r: ArrayLike<number>) => {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
};
const world = (d: ChunkData, r: number[]) => r.map((v, i) => (i % 2 ? d.cz : d.cx) * CHUNK_SIZE + v / QUANT);
const BLOCK_CHUNK: Record<number, string> = { 566860322: '7_22', 566860321: '7_23', 566860329: '6_23', 566860330: '6_23' };

test('the outlines in saradise.ts are the chunk data\'s; the long faces are the frontages and the back lane ends at the ends', () => {
  for (const blk of SARADISE_BLOCKS) {
    const d = chunk(BLOCK_CHUNK[blk.id]), b = d.buildings.find((q) => q.id === blk.id)!;
    assert.ok(b, `${blk.name} in ${BLOCK_CHUNK[blk.id]}`);
    const w = world(d, b.r[0]), ring = SARADISE_RINGS[blk.id];
    assert.equal(w.length, ring.length);
    for (let i = 0; i < w.length; i++) assert.ok(Math.abs(w[i] - ring[i]) < 0.15, `${blk.name} vertex ${i >> 1}`);
    const fronts = saradiseFronts(b.r[0]);
    assert.deepEqual(fronts, saradiseFronts(ring, 1), 'the same frontages in either unit');
    const faces = blockFaces(ring, fronts), long = faces.filter((f) => f.front).reduce((s, f) => s + f.len, 0);
    assert.ok(long > 200, `${blk.name}: ${long.toFixed(0)} m of frontage`);
    for (const f of faces.filter((q) => q.front)) assert.ok(Math.abs(f.lotW - LOT_W) < 2.2, `${blk.name} lot ${f.lotW.toFixed(2)} m`);
    // two mouths, each where the mapped covered back lane meets the outline
    const mouths = laneMouths(faces);
    assert.equal(mouths.length, 2, `${blk.name} lane mouths`);
    const lane = SARADISE_ROADS.filter((r) => r.t === 6 && r.p.length >= 4 && polyDist(mouths[0].x, mouths[0].z, r.p) < 1 && polyDist(mouths[1].x, mouths[1].z, r.p) < 1);
    assert.equal(lane.length, 1, `${blk.name}: one mapped lane through both mouths`);
  }
});

test('patch: 4 storeys, the frontages for the walkable five-foot way, the tiny plaza footprints dropped; nothing with ?saradise=0', () => {
  const key = '7_23';
  setSaradise(false);
  const off = chunk(key);
  patchSaradiseData(off);
  assert.deepEqual(off, chunk(key), 'no change with the flag off');
  setSaradise(true);
  const d = chunk(key);
  patchSaradiseData(d);
  const b = d.buildings.find((q) => q.id === 566860321)!;
  assert.equal(b.h, Math.round(SARADISE_H * QUANT));
  assert.deepEqual(b.a, { c: 1, f: saradiseFronts(b.r[0]), lv: 4 });
  assert.equal(b.a!.f.length, 2, 'D1: north and south faces');
  const before = chunk(key).buildings.filter((q) => PLAZA_FOOTPRINTS.some((f) => f.id === q.id)).length;
  const after = d.buildings.filter((q) => PLAZA_FOOTPRINTS.some((f) => f.id === q.id));
  assert.ok(after.length < before, 'stalls dropped');
  for (const q of after) assert.ok(EDGE_IDS.includes(q.id), 'what is left is a pavilion');
  assert.ok(EDGE_IDS.every((id) => edgeStoreys(PLAZA_FOOTPRINTS.find((f) => f.id === id)!.r) >= 1));
  // patching twice changes nothing more (the worker and the main thread each patch their own copy once; this guards a re-patch)
  const again = structuredClone(d);
  patchSaradiseData(again);
  assert.deepEqual(again, d);
  setSaradise(null);
});

test('bays: inside the plots, clear of every road, block, five-foot way and pavilion, not overlapping', () => {
  setSaradise(true);
  const bays = saradiseBays();
  assert.equal(saradiseBays(), bays, 'cached');
  assert.ok(bays.length > 300, `${bays.length} bays`);
  const taken = bays.filter((b) => b.taken).length / bays.length;
  assert.ok(taken > 0.55 && taken < 0.8, `taken ${taken}`);
  const blocks = Object.values(SARADISE_RINGS);
  for (const b of bays) {
    assert.ok(BAY_ROADS.includes(b.road));
    assert.ok(SARADISE_PLOTS.some((p) => inRing(b.x, b.z, p)), 'in a commercial plot');
    for (const r of blocks) { assert.ok(!inRing(b.x, b.z, r)); assert.ok(polyDist(b.x, b.z, r, true) > 0.6); }
    for (const r of SARADISE_ROADS) if (r.t <= 10) assert.ok(polyDist(b.x, b.z, r.p) > r.w / 2, `bay off road ${r.id}`);
    for (const f of PLAZA_FOOTPRINTS) if (EDGE_IDS.includes(f.id)) assert.ok(!inRing(b.x, b.z, f.r));
    assert.ok(Math.abs(b.ux * b.nx + b.uz * b.nz) < 1e-9, 'at right angles to the road');
  }
  for (let i = 0; i < bays.length; i++) for (let j = i + 1; j < bays.length; j++) assert.ok(!baysOverlap(bays[i], bays[j]), `bays at ${bays[i].x.toFixed(1)},${bays[i].z.toFixed(1)} and ${bays[j].x.toFixed(1)},${bays[j].z.toFixed(1)} overlap`);
  assert.deepEqual(saradiseParkChunkList(), SARADISE_PARK_CHUNKS, 'the fixed chunk list is where the bays are');
  // no two parked cars intersect (rows meet at corners)
  const cars = bays.filter((b) => b.taken).map(sBayCar);
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], c = cars[j];
    if (Math.hypot(a.x - c.x, a.z - c.z) > 5) continue;
    const ov = [[a.tx, a.tz], [-a.tz, a.tx], [c.tx, c.tz], [-c.tz, c.tx]].every(([ax, az]) => {
      const ra = a.ha * Math.abs(a.tx * ax + a.tz * az) + a.hb * Math.abs(-a.tz * ax + a.tx * az), rc = c.ha * Math.abs(c.tx * ax + c.tz * az) + c.hb * Math.abs(-c.tz * ax + c.tx * az);
      return Math.abs((c.x - a.x) * ax + (c.z - a.z) * az) <= ra + rc;
    });
    assert.ok(!ov, `cars at ${a.x.toFixed(1)},${a.z.toFixed(1)} and ${c.x.toFixed(1)},${c.z.toFixed(1)} intersect`);
  }
  // the chunks partition them; obstacles follow the cars
  let n = 0;
  for (const k of SARADISE_PARK_CHUNKS) {
    const d = chunk(k), cb = chunkSaradiseBays(d);
    n += cb.length;
    patchSaradiseData(d);
    const obs = saradiseObstacles(d);
    assert.ok(obs.length >= cb.filter((b) => b.taken).length);
  }
  assert.equal(n, bays.length);
  assert.ok(saradiseCoveredDrain(BAY_ROADS[0]));
  setSaradise(false);
  assert.equal(chunkSaradiseBays(chunk('7_23')).length, 0);
  assert.equal(saradiseObstacles(chunk('7_23')).length, 0);
  assert.ok(!saradiseCoveredDrain(BAY_ROADS[0]));
  setSaradise(null);
});

test('signs: OSM names only, one per lot and floor, the floor from the address', () => {
  assert.equal(addrFloor('MY Sarawak Kuching Level 1, Lot 28, Block A2'), 1);
  assert.equal(addrFloor('38 2nd Floor, Block A2, Jalan Stutong'), 2);
  assert.equal(addrFloor('GROUND FLOOR, NO26, BLOCK A2'), 0);
  assert.equal(addrFloor(undefined), 0);
  setSaradise(true);
  for (const key of ['7_22', '7_23', '6_23']) {
    const d = chunk(key), list = places(key);
    patchSaradiseData(d);
    const signs = saradiseSigns(d, list, () => 10);
    assert.ok(signs.length >= 10, `${key}: ${signs.length} boards`);
    const osm = new Set(list.filter((p: { src: string }) => p.src === 'osm').map((p: { name: string }) => p.name));
    for (const s of signs) assert.ok(osm.has(s.text), `${s.text} is an OSM name`);
    const at = new Set(signs.map((s) => `${s.x.toFixed(1)}:${s.y.toFixed(1)}:${s.z.toFixed(1)}`));
    assert.equal(at.size, signs.length, 'one board per lot and floor');
  }
  // the pavilions carry their mapped shops (Common Ground at Block 1 of Saradise Edge)
  const d = chunk('7_23');
  patchSaradiseData(d);
  assert.ok(saradiseSigns(d, places('7_23'), () => 10).some((s) => s.text === 'Common Ground Malaysia'));
  setSaradise(false);
  assert.equal(saradiseSigns(chunk('7_23'), places('7_23'), () => 10).length, 0);
  setSaradise(null);
});

test('five-foot way floors: at the drawn paving, never below the ground of their lot; one board per pavilion shop', () => {
  setSaradise(true);
  // a sloping ground (2 m over 100 m) stands in for the height grid
  const slope = (x: number, z: number) => 10 + x * 0.02 - z * 0.01;
  for (const key of ['7_22', '7_23', '6_23']) {
    const d = chunk(key);
    patchSaradiseData(d);
    const floors = saradiseFloors(d, slope);
    assert.ok(floors.length > 20, `${key}: ${floors.length} lot floors`);
    for (const f of floors) for (let i = 0; i < 8; i += 2) assert.ok(f.h >= slope(f.ring[i], f.ring[i + 1]) - 0.2, 'paving not under the ground');
    // lotSlabs and the floors agree
    const b = d.buildings.find((q) => SARADISE_BLOCKS.some((s) => s.id === q.id))!;
    const ox = d.cx * CHUNK_SIZE, oz = d.cz * CHUNK_SIZE, faces = blockFaces(b.r[0].map((v) => v / QUANT), b.a!.f).filter((f) => f.front);
    const slabs = faces.flatMap((f) => lotSlabs(f, slope, ox, oz));
    for (const s of slabs) assert.ok(floors.some((f) => Math.abs(f.h - s) < 1e-9));
  }
  const d = chunk('7_23');
  patchSaradiseData(d);
  const signs = saradiseSigns(d, places('7_23'), slope);
  for (const name of ['Common Ground Malaysia', 'Sri Thai Authentic Cuisine']) assert.ok(signs.filter((s) => s.text === name).length <= 1, `${name} once`);
  assert.ok(d.buildings.some((b) => isEdgePavilion(b.id)));
  assert.equal(saradiseFloors(chunk('7_23'), slope).length > 0, true);
  setSaradise(false);
  assert.equal(saradiseFloors(d, slope).length, 0);
  setSaradise(null);
});

test('takeable parked vehicles leave the Saradise plots to the bays', () => {
  setSaradise(true);
  for (const k of ['7_22', '7_23', '6_23']) for (const s of parkingSpots(chunk(k))) assert.ok(!inSaradise(s.ex + s.nx * 1.5, s.ez + s.nz * 1.5) || !inSaradise(s.ex, s.ez), `${s.key}`);
  setSaradise(null);
});
