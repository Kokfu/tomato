// S3c: Kuching International Airport (district/airport.ts). The `airport` flag is off under node; each test switches it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ChunkData } from '../../src/world/types.ts';
import { CHUNK_SIZE, QUANT } from '../../src/world/config.ts';
import {
  AIRPORT_PARK_CHUNKS, CROSSINGS, FRONT, WEST_PICKUP_CARS, airportNoKerb, FACADE_S, FENCE_RING, KERB, VERGE, aircraft, kerbBollards, kerbCars, kerbTravellers, vergeBeds, vergePalms, vergeRuns, airfieldChunks, fenceGates, LEAF, airportBays, layoutAirportBays, airportCoveredDrain, airportObstacles,
  airportParkChunkList, airportSigns, fencePieces, frontS, frontT, frontXZ, hallRing, inAirportCarPark, inRing, onAirfield, patchAirportData, setAirport,
} from '../../src/world/district/airport.ts';
import { AERODROME, APRONS, CAR_PARK, GATES, PARK_ROADS, RUNWAY, TERMINAL_IDS, TERMINAL_RINGS, TOWER } from '../../src/world/district/airportData.ts';
import { SBAY, baysOverlap, polyDist, sBayCar } from '../../src/world/district/saradise.ts';
import { FURN } from '../../src/world/types.ts';
import { parkingSpots } from '../../src/play/parked.ts';

const DIR = new URL('../../public/data/kuching/chunks/', import.meta.url);
const chunk = (key: string): ChunkData => JSON.parse(readFileSync(new URL(`${key}.json`, DIR), 'utf8'));
const world = (d: ChunkData, r: number[]) => r.map((v, i) => (i % 2 ? d.cz : d.cx) * CHUNK_SIZE + v / QUANT);

test('the generated tables match the chunk data: terminal and tower outlines, the runway inside the aerodrome', () => {
  for (const [id, key] of [[TERMINAL_IDS.landside, '-2_30'], [TERMINAL_IDS.airside, '-2_30'], [TOWER.id, '-1_30']] as const) {
    const d = chunk(key), b = d.buildings.find((q) => q.id === id);
    assert.ok(b, `${id} in ${key}`);
    const w = world(d, b.r[0]), ring = id === TOWER.id ? TOWER.r : TERMINAL_RINGS[id];
    assert.equal(w.length, ring.length, `${id} vertices`);
    for (let i = 0; i < w.length; i++) assert.ok(Math.abs(w[i] - ring[i]) < 0.15, `${id} vertex ${i >> 1}`);
  }
  assert.ok(inRing(TOWER.x, TOWER.z, TOWER.r), 'the ATC node stands in the tower building');
  for (let i = 0; i < RUNWAY.p.length; i += 2) assert.ok(onAirfield(RUNWAY.p[i] + 0.5, RUNWAY.p[i + 1]) || polyDist(RUNWAY.p[i], RUNWAY.p[i + 1], AERODROME, true) < 30, `runway vertex ${i >> 1}`);
  assert.ok(APRONS.some((a) => a.name === 'Main Apron'));
  assert.equal(GATES.length, 10);
});

test('the patch cuts the kerb strip off the landside outline, sets the heights, drops footprints under the deck; off without the flag', () => {
  const before = chunk('-2_30');
  setAirport(false);
  const off = chunk('-2_30'); patchAirportData(off);
  assert.deepEqual(off, before, '?airport=0 leaves the data alone');
  setAirport(true);
  try {
    const d = chunk('-2_30'); patchAirportData(d);
    const hall = d.buildings.find((b) => b.id === TERMINAL_IDS.landside)!, w = world(d, hall.r[0]);
    for (let i = 0; i < w.length; i += 2) assert.ok(frontS(w[i], w[i + 1]) >= FACADE_S - 0.05, `hall vertex ${i >> 1} behind the facade`);
    assert.equal(hall.h, 2100);
    assert.ok(hallRing().length >= 8);
    // both arrival roads and the deck run outside the hall now (they ran inside the mapped outline)
    for (const id of [233113972, 998305622, 842851036]) {
      const r = PARK_ROADS.find((q) => q.id === id)!;
      for (let i = 0; i < r.p.length; i += 2) if (frontT(r.p[i], r.p[i + 1]) > 0 && frontT(r.p[i], r.p[i + 1]) < 140) assert.ok(!inRing(r.p[i], r.p[i + 1], w), `road ${id} vertex ${i >> 1}`);
    }
    const e = chunk('-1_30'); patchAirportData(e);
    assert.ok(!e.buildings.some((b) => b.id === 4689451349853244), 'the machine-detected box under the deck is gone');
    assert.equal(e.buildings.find((b) => b.id === TOWER.id)!.h, 900);
  } finally { setAirport(null); }
});

test('the fence: the aerodrome outline without the approach strip, never along the terminal, gates only on drawn pieces', () => {
  setAirport(true);
  try {
    assert.ok(Math.abs(FENCE_RING[12] - 2982) < 1 && Math.abs(FENCE_RING[14] - 2979.6) < 1, 'the neck of the strip (vertices 6 and 12)');
    assert.ok(FENCE_RING.every((v, i) => i % 2 || v < 3050), 'no vertex of the strip');
    let total = 0;
    for (const k of airfieldChunks()) {
      const [cx, cz] = k.split('_').map(Number);
      for (const p of fencePieces(cx, cz)) {
        total += Math.hypot(p.bx - p.ax, p.bz - p.az);
        const mx = (p.ax + p.bx) / 2, mz = (p.az + p.bz) / 2;
        assert.ok(Math.floor(mx / CHUNK_SIZE) === cx && Math.floor(mz / CHUNK_SIZE) === cz, 'a piece stays in its chunk');
        for (const id of [TERMINAL_IDS.landside, TERMINAL_IDS.airside]) assert.ok(!inRing(mx, mz, TERMINAL_RINGS[id]), 'not inside the terminal');
      }
    }
    assert.ok(total > 7000 && total < 12000, `fence ${total.toFixed(0)} m`);
    // no chunk with a fence piece is left out of the builder's chunk list (the list steps along the line)
    const listed = new Set(airfieldChunks());
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < FENCE_RING.length; i += 2) { x0 = Math.min(x0, FENCE_RING[i]); x1 = Math.max(x1, FENCE_RING[i]); z0 = Math.min(z0, FENCE_RING[i + 1]); z1 = Math.max(z1, FENCE_RING[i + 1]); }
    for (let cx = Math.floor(x0 / CHUNK_SIZE); cx <= Math.floor(x1 / CHUNK_SIZE); cx++) for (let cz = Math.floor(z0 / CHUNK_SIZE); cz <= Math.floor(z1 / CHUNK_SIZE); cz++) {
      if (fencePieces(cx, cz).length) assert.ok(listed.has(`${cx}_${cz}`), `fence chunk ${cx}_${cz} listed`);
    }
    // closure: every free end of the fence (a piece end met by no other piece) touches a terminal or tower wall
    const ends: [number, number][] = [];
    for (const k of airfieldChunks()) { const [cx, cz] = k.split('_').map(Number); for (const p of fencePieces(cx, cz)) ends.push([p.ax, p.az], [p.bx, p.bz]); }
    const walls = [TERMINAL_RINGS[TERMINAL_IDS.landside], TERMINAL_RINGS[TERMINAL_IDS.airside], TERMINAL_RINGS[TERMINAL_IDS.vvip], TOWER.r];
    for (const [x, z] of ends) {
      if (ends.filter(([u, v]) => Math.hypot(u - x, v - z) < 0.05).length > 1) continue;
      assert.ok(walls.some((r) => polyDist(x, z, r, true) < 0.6), `free fence end at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
    for (const g of fenceGates()) assert.ok(polyDist(g.x, g.z, FENCE_RING, true) < 0.5);
    // the kerb lies inside the aerodrome outline but outside the fence: the camera of tour view 19 stands clear
    const tour = JSON.parse(readFileSync(new URL('../../tools/dev/city-tour.json', import.meta.url), 'utf8')).find((v: { name: string }) => v.name === '19-airport-kerb');
    assert.ok(tour, 'tour view 19');
    const key = `${Math.floor(tour.x / CHUNK_SIZE)}_${Math.floor(tour.z / CHUNK_SIZE)}`;
    const obstacles = airportObstacles({ ...chunk(key), cx: +key.split('_')[0], cz: +key.split('_')[1] });
    assert.ok(!obstacles.some((o) => inRing(tour.x, tour.z, o.ring)), 'the tour camera stands clear');
  } finally { setAirport(null); }
});

test('bays lie in the car park, clear of the roads and of each other; the chunk list is right; parked cars do not intersect', () => {
  setAirport(true);
  try {
    const bays = airportBays();
    // the stored table is the layout (regenerate with `s3c-airport.mts --bays` after changing the rule or the data)
    assert.deepEqual(bays, layoutAirportBays().bays);
    assert.ok(bays.length > 600, `${bays.length} bays`);
    assert.deepEqual(airportParkChunkList(), [...AIRPORT_PARK_CHUNKS].sort());
    for (const b of bays) {
      for (const [a, c] of [[1.2, 2.45], [-1.2, 2.45], [1.2, -2.45], [-1.2, -2.45]]) assert.ok(inRing(b.x + b.ux * a + b.nx * c, b.z + b.uz * a + b.nz * c, CAR_PARK.r), 'in the car park');
      // every corner and the middle clear of every road's carriageway (aisles: their own edge)
      for (const r of PARK_ROADS) if (r.t <= 10) for (const [a, c] of [[0, 0], [1.2, 2.45], [-1.2, 2.45], [1.2, -2.45], [-1.2, -2.45]]) assert.ok(polyDist(b.x + b.ux * a + b.nx * c, b.z + b.uz * a + b.nz * c, r.p) > r.w / 2 + 0.2, `bay off road ${r.id}`);
    }
    for (let i = 0; i < bays.length; i++) for (let j = i + 1; j < bays.length; j++) {
      if (Math.hypot(bays[i].x - bays[j].x, bays[i].z - bays[j].z) > 6) continue;
      assert.ok(!baysOverlap(bays[i], bays[j]), `bays ${i} and ${j}`);
    }
    const cars = bays.filter((b) => b.taken).map(sBayCar);
    assert.ok(cars.length > bays.length * 0.35, 'about 40 % taken');
    // takeable parked vehicles keep off the car park
    for (const key of AIRPORT_PARK_CHUNKS) {
      const d = chunk(key);
      for (const s of parkingSpots(d)) assert.ok(!inAirportCarPark(s.ex + s.nx * 1, s.ez + s.nz * 1), `takeable vehicle in the car park at ${s.ex.toFixed(0)}, ${s.ez.toFixed(0)}`);
    }
    assert.ok(airportCoveredDrain(233113972));
  } finally { setAirport(null); }
  assert.ok(!airportCoveredDrain(233113972), 'off with the flag');
});

test('airliners stand nose-in on the apron at five mapped gates; leaves and signs; nothing without the flag', () => {
  assert.equal(aircraft().length, 5);
  const apron = APRONS.find((a) => a.name === 'Main Apron')!;
  for (const a of aircraft()) {
    assert.ok(inRing(a.x, a.z, apron.r), `aircraft at gate ${a.gate} on the main apron`);
    const g = GATES.find((q) => q.ref === a.gate)!;
    assert.ok((g.x - a.x) * a.hx + (g.z - a.z) * a.hz > 0, `gate ${a.gate}: nose toward the pier`);
  }
  assert.ok(LEAF.n >= 9);
  setAirport(true);
  try {
    const signs = [...new Set(airfieldChunks().concat(['-2_30', '-1_30']))].flatMap((k) => { const [cx, cz] = k.split('_').map(Number); return airportSigns({ ...chunk('-2_30'), cx, cz }); });
    assert.equal(signs.length, 1, 'one name board');
    assert.equal(signs[0].text, 'KUCHING INTERNATIONAL AIRPORT');
  } finally { setAirport(null); }
  assert.deepEqual(airportObstacles(chunk('-2_30')), []);
});

const airportNoKerbOn = (x: number, z: number) => { setAirport(true); try { return airportNoKerb(998305622, x, z); } finally { setAirport(null); } };

test('the arrival kerb: cars in the lay-by off the lanes and the crossings, bollards, travellers on the pavement, verge clear of the roads, zebras', () => {
  // (the departure deck's viaduct and ramps run overhead)
  const DECK = [842851036, 842851035, 232514898], carriageways = PARK_ROADS.filter((r) => !r.foot && !DECK.includes(r.id));
  const corners = (x: number, z: number, tx: number, tz: number, ha: number, hb: number) => [[ha, hb], [ha, -hb], [-ha, hb], [-ha, -hb]].map(([a, b]) => [x + tx * a - tz * b, z + tz * a + tx * b]);
  const cars = kerbCars();
  assert.ok(cars.length >= 12, `${cars.length} waiting cars`);
  for (const c of cars) for (const [x, z] of corners(c.x, c.z, c.tx, c.tz, 2.26, 0.88)) {
    const s = frontS(x, z), t = frontT(x, z);
    assert.ok(s > KERB.roadS && s < KERB.kerbS, `car corner s ${s.toFixed(2)} in the lay-by`);
    assert.ok(t > KERB.t0 + 4.5 && t < KERB.t1 - 4.5, 'within the lay-by, clear of its hatched ends');
    assert.ok(airportNoKerbOn(x, z), 'no kerb or drain strip of the inner lane under the car');
    assert.ok(CROSSINGS.every((tc) => Math.abs(t - tc) > 3), 'clear of the crossings');
    // clear of the traffic on the inner lane (vehicles drive 1.5 m left of its centre line, about 0.9 m wide) and of the other roads
    for (const r of carriageways) assert.ok(polyDist(x, z, r.p) > (r.id === 998305622 ? 2.6 : r.w / 2), `car off road ${r.id}`);
  }
  for (let i = 1; i < cars.length; i++) assert.ok(Math.hypot(cars[i].x - cars[i - 1].x, cars[i].z - cars[i - 1].z) > 4.6, 'nose to tail, not overlapping');
  for (const c of WEST_PICKUP_CARS) {
    const t = frontT(c.x, c.z);
    assert.ok(Math.abs(t - (FRONT.len + 14)) > 2.26 + 1, 'clear of the first west ramp pier');
    for (const [x, z] of corners(c.x, c.z, c.tx, c.tz, 2.26, 0.88)) {
      for (const road of carriageways) assert.ok(polyDist(x, z, road.p) > road.w / 2, 'west pickup car clear of traffic');
      const u = Math.max(0, Math.min(1, (frontT(x, z) - (KERB.t1 - 1.6)) / 4.6));
      const edge = KERB.kerbS + (0.1 - KERB.kerbS) * u;
      assert.ok(frontS(x, z) < edge - 0.16, 'inside the tapered west kerb');
    }
  }
  for (let i = 1; i < WEST_PICKUP_CARS.length; i++) {
    const prev = WEST_PICKUP_CARS[i - 1], next = WEST_PICKUP_CARS[i];
    assert.ok(Math.hypot(next.x - prev.x, next.z - prev.z) > 4.6, 'separate west pickup spaces');
  }
  const bollards = kerbBollards();
  for (const [x, z] of bollards) assert.ok(Math.abs(frontS(x, z) - KERB.kerbS) < 0.01 && KERB.kerbS < -1.1, 'bollards on the kerb line, clear of the piers');
  for (const c of cars) assert.ok(frontS(c.x, c.z) + 0.88 < KERB.kerbS - 0.15, 'cars clear of the kerb');
  for (const p of kerbTravellers()) for (const [x, z] of [[p.x, p.z], [p.bx, p.bz]]) {
    // the deck's piers stand on s = 0 (0.7 m square, so up to 1 m out); a standing person is about 0.3 m round
    assert.ok(frontS(x, z) > 1.6 && frontS(x, z) < LEAF.hubS - 1.2, 'traveller and suitcase on the pavement, between the piers and the leaf columns');
    assert.ok(bollards.every(([u, v]) => Math.hypot(u - x, v - z) > 0.45), 'clear of the bollards');
  }
  // the verge's hedge, beds and palms keep off every road, footway and the car park
  const pts: [number, number][] = [];
  for (const [a, b] of vergeRuns()) for (const t of [a, b]) for (const s of VERGE.hedge) pts.push(frontXZ(t, s));
  for (const [a, b] of vergeBeds()) for (const t of [a, b]) for (const s of VERGE.bed) pts.push(frontXZ(t, s));
  for (const [x, z] of vergePalms()) pts.push([x, z]);
  for (const [x, z] of pts) {
    assert.ok(!inRing(x, z, CAR_PARK.r), 'not in the car park');
    for (const r of PARK_ROADS) if (!DECK.includes(r.id)) assert.ok(polyDist(x, z, r.p) > r.w / 2 + 0.3, `verge at ${frontT(x, z).toFixed(0)}/${frontS(x, z).toFixed(1)} off road ${r.id}`);
  }
  // zebras on the inner lane at both crossings, only with the flag
  setAirport(true);
  try {
    let n = 0;
    for (const key of ['-2_30', '-1_30']) {
      const d = chunk(key), before = (d.furn ?? []).length;
      patchAirportData(d);
      const f = d.furn ?? [];
      for (let i = before; i < f.length; i += 5) {
        assert.equal(f[i], FURN.zebra);
        const x = d.cx * CHUNK_SIZE + f[i + 1] / QUANT, z = d.cz * CHUNK_SIZE + f[i + 2] / QUANT;
        assert.ok(CROSSINGS.some((tc) => Math.abs(frontT(x, z) - tc) < 1.5) && Math.abs(frontS(x, z) + 7) < 1.5, 'on the inner lane at a crossing');
        // turned along the lane: the furniture's local +Z (rotation about +Y) is the direction of travel
        const a = (f[i + 3] * Math.PI) / 180;
        assert.ok(Math.abs(Math.sin(a) * FRONT.dx + Math.cos(a) * FRONT.dz) > 0.95, `zebra turned along the lane (${f[i + 3]} deg)`);
        n++;
      }
    }
    assert.equal(n, 2, 'two zebras');
    // a second patch of the same chunk adds nothing
    const d = chunk('-2_30'); patchAirportData(d); const k = (d.furn ?? []).length; patchAirportData(d);
    assert.equal((d.furn ?? []).length, k, 'no zebra added twice');
    // the inner lane keeps its kerb on the far side and beyond the lay-by
    assert.ok(airportNoKerb(998305622, ...frontXZ(100, -3.4)) && !airportNoKerb(998305622, ...frontXZ(100, -10.4)) && !airportNoKerb(998305622, ...frontXZ(160, -3.4)) && !airportNoKerb(233113972, ...frontXZ(100, -3.4)));
  } finally { setAirport(null); }
});
