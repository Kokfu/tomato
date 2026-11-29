// S3a: The Spring all round and Vivacity Megamall (district/malls.ts). The `malls` flag is off under node; each test
// switches it with setMalls (and `places` with setPlaces, which The Spring's additions build on).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ChunkData } from '../../src/world/types.ts';
import { CHUNK_SIZE, QUANT } from '../../src/world/config.ts';
import { setPlaces } from '../../src/world/district/places3.ts';
import {
  BAY, SPRING_COVERED_DRAINS, coveredDrain, SPRING_GATES, SPRING_PARKS, SPRING_PARK_CHUNKS, SPRING_RING, SPRING_S3A, SPRING_WEST_EDGE, SPRING_WEST_SIGNS, VIVACITY, VIVACITY_ID, VIVACITY_PORTALS,
  VIVACITY_TOWERS, bayCar, chunkBays, gateFrames, vivacityColumns, inMallCarPark, lineDist, mallObstacles, patchMallsData, ringEdge, setMalls, springBays, springVents, vivacityPart, vivacitySigns,
} from '../../src/world/district/malls.ts';
import { SPRING_ID, springSigns } from '../../src/world/district/theSpring.ts';
import { parkingSpots } from '../../src/play/parked.ts';

const DIR = new URL('../../public/data/kuching/chunks/', import.meta.url);
const chunk = (key: string): ChunkData => JSON.parse(readFileSync(new URL(`${key}.json`, DIR), 'utf8'));
const inRing = (x: number, z: number, r: ArrayLike<number>) => {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
};
const world = (d: ChunkData, r: number[]) => r.map((v, i) => (i % 2 ? d.cz : d.cx) * CHUNK_SIZE + v / QUANT);

test('the mapped outlines in malls.ts are the chunk data\'s', () => {
  const s = chunk('5_9').buildings.find((b) => b.id === SPRING_ID)!;
  const w = world(chunk('5_9'), s.r[0]);
  assert.equal(w.length, SPRING_RING.length);
  for (let i = 0; i < w.length; i++) assert.ok(Math.abs(w[i] - SPRING_RING[i]) < 0.15, `vertex ${i >> 1}`);
  assert.ok(chunk('10_13').buildings.some((b) => b.id === VIVACITY_ID), 'Vivacity lives in chunk 10_13');
});

test('bays: inside their mapped car park, clear of the aisles, the mall and the gates; a grid on the mapped aisles', () => {
  const bays = springBays();
  assert.equal(springBays(), bays, 'cached');
  assert.ok(bays.length > 250, `${bays.length} bays`);
  const taken = bays.filter((b) => b.taken).length / bays.length;
  assert.ok(taken > 0.6 && taken < 0.85, `taken ${taken}`);
  for (const b of bays) {
    const park = SPRING_PARKS.find((p) => inRing(b.x, b.z, p.ring));
    assert.ok(park, 'inside a mapped car park');
    for (const a of park!.aisles) assert.ok(lineDist(b.x, b.z, a.p) > a.w / 2, `bay off aisle ${a.id}`);
    assert.ok(!inRing(b.x, b.z, SPRING_RING));
    for (const g of SPRING_GATES) assert.ok(Math.hypot(g.x - b.x, g.z - b.z) > BAY.gateClear);
    assert.ok(b.d >= BAY.minDepth && b.d <= BAY.maxDepth);
    assert.ok(Math.abs(b.ux * b.nx + b.uz * b.nz) < 1e-9, 'bays at right angles to the aisle');
    for (const v of springVents()) assert.ok(Math.hypot(v.x - b.x, v.z - b.z) > 3, 'no bay on a vent');
  }
  // no two bays overlap
  for (let i = 0; i < bays.length; i++) for (let j = i + 1; j < bays.length; j++) assert.ok(Math.hypot(bays[i].x - bays[j].x, bays[i].z - bays[j].z) > BAY.w - 0.01);
  // both car parks have bays
  for (const p of SPRING_PARKS) assert.ok(bays.filter((b) => inRing(b.x, b.z, p.ring)).length > 60, `${p.id}`);
});

test('chunk bays partition the bays; obstacles follow the cars; nothing with ?malls=0', () => {
  setMalls(true);
  setPlaces(true);
  let n = 0;
  for (const k of SPRING_PARK_CHUNKS) {
    const d = chunk(k), b = chunkBays(d);
    n += b.length;
    const obs = mallObstacles(d);
    const vents = springVents().filter((v) => Math.floor(v.x / CHUNK_SIZE) === d.cx && Math.floor(v.z / CHUNK_SIZE) === d.cz).length;
    const booths = gateFrames(d).filter((g) => g.booth).length;
    assert.equal(obs.length, b.filter((x) => x.taken).length + vents + booths, k);
    for (const x of b.filter((q) => q.taken)) { const c = bayCar(x); assert.ok(Math.hypot(c.x - x.x, c.z - x.z) < x.d / 2); }
  }
  assert.equal(n, springBays().length, 'every bay lies in one of the listed chunks');
  assert.ok(inMallCarPark(1420, 2550) && !inMallCarPark(1524, 2532));
  setMalls(false);
  assert.deepEqual(chunkBays(chunk('5_9')), []);
  assert.deepEqual(mallObstacles(chunk('5_9')), []);
  assert.equal(inMallCarPark(1420, 2550), false);
  setMalls(null);
  setPlaces(null);
});

test('the parked-vehicle rule leaves the mall aisles to the bays', () => {
  const d = chunk('5_9');
  setPlaces(true);
  setMalls(false);
  const before = parkingSpots(d).filter((s) => inMallCarPark2(s.ex, s.ez)).length;
  setMalls(true);
  const after = parkingSpots(d).filter((s) => inMallCarPark2(s.ex, s.ez)).length;
  setPlaces(false);
  assert.deepEqual(chunkBays(d), [], 'no bays (and so no invisible cars) without The Spring of N3-M2');
  assert.equal(parkingSpots(d).filter((s) => inMallCarPark2(s.ex, s.ez)).length, before, 'takeable vehicles back with ?places=0');
  setMalls(null);
  setPlaces(null);
  assert.ok(before > 0, `${before} spots along the aisles without the malls`);
  assert.equal(after, 0);
});
const inMallCarPark2 = (x: number, z: number) => SPRING_PARKS.some((p) => inRing(x, z, p.ring) && lineDist(x, z, p.ring, true) > 3);

test('heights: The Spring 20.1 m with four storeys, Vivacity\'s podium; S2 heights with ?malls=0', () => {
  for (const on of [true, false]) {
    setMalls(on);
    setPlaces(true);
    const s = chunk('5_9'), v = chunk('10_13');
    const hs = s.buildings.find((b) => b.id === SPRING_ID)!.h, hv = v.buildings.find((b) => b.id === VIVACITY_ID)!.h;
    patchMallsData(s); patchMallsData(v);
    patchMallsData(s); // idempotent
    assert.equal(s.buildings.find((b) => b.id === SPRING_ID)!.h, on ? 2010 : hs);
    assert.equal(v.buildings.find((b) => b.id === VIVACITY_ID)!.h, on ? Math.round((VIVACITY.podium + VIVACITY.parapet) * 100) : hv);
  }
  assert.equal(SPRING_S3A.floors.length, 4, 'building:levels=4');
  setMalls(null);
  setPlaces(null);
});

test('The Spring\'s west face: the photograph\'s boards on edge 24, facing the footbridge on Jalan Simpang Tiga', () => {
  setMalls(true);
  setPlaces(true);
  const d = chunk('5_9'), e = ringEdge(d, SPRING_ID, SPRING_WEST_EDGE)!;
  assert.ok(e.len > 80 && e.len < 90);
  const [fx, fz] = [1336.5, 2483.5]; // the footbridge (way 232328847), where the photograph was taken
  assert.ok((fx - e.x) * e.nx + (fz - e.z) * e.nz > 50, 'outward toward the footbridge');
  const west = springSigns(d).filter((s) => SPRING_WEST_SIGNS.some((w) => w.text === s.text && Math.abs(s.up - w.up) < 1e-9));
  assert.equal(west.length, SPRING_WEST_SIGNS.length);
  for (const s of west) {
    const t = (s.x - e.ax) * e.ex + (s.z - e.az) * e.ez;
    assert.ok(t - s.maxW / 2 > -1 && t + s.maxW / 2 < e.len + 1, `${s.text} on the face`);
    assert.ok(s.up + s.h / 2 < SPRING_S3A.roof + SPRING_S3A.parapet, `${s.text} below the parapet`);
  }
  setMalls(null);
  setPlaces(null);
});

test('Vivacity: frontage parts face Jalan Wan Alwi, boards on the frontage, towers and portals on the outline', () => {
  setMalls(true);
  const d = chunk('10_13'), b = d.buildings.find((q) => q.id === VIVACITY_ID)!, ring = world(d, b.r[0]);
  const parts = new Set<string>();
  for (let i = 0; i < ring.length / 2; i++) {
    const e = ringEdge(d, VIVACITY_ID, i)!;
    if (e.len < 1) continue;
    const p = vivacityPart(e.x, e.z, e.nx, e.nz);
    parts.add(p);
    if (p === 'cubes' || p === 'boards' || p === 'atrium') assert.ok(e.z < 3480, `edge ${i} on the frontage`);
  }
  for (const p of ['cubes', 'boards', 'atrium', 'stone', 'west', 'back']) assert.ok(parts.has(p), p);
  const signs = vivacitySigns(d);
  assert.equal(signs.length, 7);
  for (const s of signs) assert.ok(s.nz < -0.9, `${s.text} faces north, to Jalan Wan Alwi`);
  for (const t of VIVACITY_TOWERS) for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) assert.ok(inRing(t.x + (a * t.l) / 2, t.z + (c * t.w) / 2, ring), 'tower on the podium');
  for (const p of VIVACITY_PORTALS.filter((q) => !q.ramp)) assert.ok(lineDist(p.x, p.z, ring, true) < 2, 'portal on the outline');
  const cols = vivacityColumns(d);
  assert.ok(cols.length >= 2, `${cols.length} porte-cochere columns`);
  for (const [x, z] of cols) for (const r of d.roads) if (r.t <= 6) assert.ok(lineDist(x, z, world(d, r.p)) > r.w / QUANT / 2 + 0.5, `column clear of way ${r.id}`);
  setMalls(false);
  assert.deepEqual(vivacitySigns(d), []);
  setMalls(null);
});

test('covered drains: only The Spring frontage roads, all in chunk 5_9, and only with the malls and places on', () => {
  const d = chunk('5_9'), ids = new Set(d.roads.map((r) => r.id));
  for (const id of SPRING_COVERED_DRAINS) assert.ok(ids.has(id), `way ${id} in 5_9`);
  setMalls(true); setPlaces(true);
  for (const id of SPRING_COVERED_DRAINS) assert.ok(coveredDrain(id));
  assert.equal(coveredDrain(1374624668), false, 'the far carriageway keeps its open drain');
  setPlaces(false);
  assert.equal(coveredDrain(1237952410), false);
  setMalls(false); setPlaces(true);
  assert.equal(coveredDrain(1237952410), false);
  setMalls(null); setPlaces(null);
});
