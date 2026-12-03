// Street cars, step 3: where a called vehicle is brought (src/play/callCar.ts), with the real chunk data (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ChunkData } from '../../src/world/types.ts';
import { CALL, chooseSpot, kerbPoses, ruleSpots } from '../../src/play/callCar.ts';
import { PARK, parkingSpots } from '../../src/play/parked.ts';
import { SIZE, KIND } from '../../src/life/traffic.ts';

const DATA = 'public/data/kuching';
const chunk = (key: string): ChunkData => JSON.parse(readFileSync(`${DATA}/chunks/${key}.json`, 'utf8'));

test('every place of the parking rule: a superset of the taken share, the taken ones unchanged', () => {
  for (const key of ['0_0', '0_-1', '4_1', '-6_3']) {
    const d = chunk(key), taken = parkingSpots(d), every = parkingSpots(d, 12, true);
    assert.ok(every.length >= taken.length);
    const all = new Map(every.map((s) => [s.key, s]));
    for (const s of taken) assert.deepEqual(all.get(s.key), s, 'a taken place is the same place in the full list');
  }
});

test('rule places: beside a service road any kind; at a residential kerb a kapcai only', () => {
  const spots = parkingSpots(chunk('4_1'), 12, true);
  const service = spots.filter((s) => s.service).length;
  assert.equal(ruleSpots(spots, 'pickup').length, service);
  assert.equal(ruleSpots(spots, 'kapcai').length, spots.length);
});

test('kerb poses: both kerbs, clear of the carriageway, facing along the way on the left', () => {
  const hit = { x: 100, z: 50, dx: 1, dz: 0, width: 8 };
  const poses = kerbPoses(hit, 'hatch');
  assert.equal(poses.length, 2 * (2 * CALL.kerbReach / CALL.kerbStep + 1));
  const off = 4 + SIZE[KIND.hatch].hw + PARK.kerbGap;
  for (const p of poses) {
    assert.ok(Math.abs(Math.abs(p.z - 50) - off) < 1e-9, 'just clear of the edge');
    // travelling +x, the left is -z (left of (dx, dz) is (dz, -dx)): that kerb faces +x, the other -x
    const fx = Math.sin(p.heading);
    assert.ok(p.z < 50 ? fx > 0.99 : fx < -0.99);
  }
});

test('choose: the nearest that passes, within the distances, a bounded number of tries', () => {
  const ring = Array.from({ length: 100 }, (_, i) => ({ x: i, z: 0, heading: 0 }));
  assert.deepEqual(chooseSpot(ring, 0, 0, () => true), { x: CALL.min, z: 0, heading: 0 });
  assert.deepEqual(chooseSpot(ring, 0, 0, (p) => p.x >= 20), { x: 20, z: 0, heading: 0 });
  assert.equal(chooseSpot(ring, 0, 0, (p) => p.x > CALL.max), null, 'never beyond the furthest');
  assert.equal(chooseSpot(ring, 0, 0, () => false), null, 'none passes: none chosen (the vehicle stays put)');
  let tested = 0;
  chooseSpot(ring, 0, 0, () => { tested++; return false; });
  assert.equal(tested, CALL.tries);
});
