import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file: string) => JSON.parse(readFileSync(new URL('../../' + file, import.meta.url), 'utf8'));
const root = 'public/data/kuching/places/';
const misplaced = [
  'overture:6f1e2354-c765-4e33-a41a-531bde24c314', // false airport pin at 1.55, 110.333
  'overture:eeb7ee02-7188-4f51-9ed9-2bcc1c0356b7', // false mall pin at the same location
  'overture:58700825-55e6-451c-b274-378666bcf24e', // former Four Points at today's voco
  'overture:5ce20576-79b8-4f88-827d-0c610133c987', // duplicate voco in the same building
];

test('corridor place fixes survive regeneration and remove exact stale IDs from shipped place files', () => {
  const edits = read('data/places-overrides.json');
  assert.ok(misplaced.every(id => edits.remove.includes(id)));
  const index = read(root + 'index.json');
  assert.ok(index.stats.removedByOverride >= misplaced.length);
  let size = 0;
  const seen = new Set<string>();
  for (const key of index.chunks) {
    const json = readFileSync(new URL('../../' + root + key + '.json', import.meta.url), 'utf8');
    size += json.length;
    for (const place of JSON.parse(json).places) {
      assert.ok(!misplaced.includes(place.id));
      assert.ok(!seen.has(place.id));
      seen.add(place.id);
    }
  }
  assert.equal(index.stats.files, index.chunks.length);
  assert.equal(index.stats.bytes, size); // Same counting rule as tools/generate-world/build-places.ts.
});

test('verified place branches and footprints are preserved (including both distinct hotels)', () => {
  const sites = [
    ['5_9', 'osm:way/166091377', 'The Spring Shopping Mall', 166091377],
    ['10_13', 'osm:way/249608123', 'Vivacity Megamall', 249608123],
    ['-4_13', 'osm:way/581482814', 'AEON Mall Kuching Central', 581482814],
    ['-5_31', 'osm:way/1289829257', 'Farley Mall Kuching', 1289829257],
    ['3_0', 'osm:way/886602889', 'Sheraton Kuching Hotel', 886602889],
    ['2_24', 'overture:4d0f8448-5c8c-4171-b6a1-0f7099d2abac', 'voco Kuching', 234063601],
    ['-2_30', 'overture:da06200f-2dc6-4d6b-a393-16c8a1645ea4', 'Kuching International Airport', 166193440],
  ] as const;
  for (const [key, id, name, b] of sites) {
    const list = read(root + key + '.json').places;
    const place = list.find((entry: { id: string }) => entry.id === id);
    assert.deepEqual([place?.name, place?.b], [name, b]);
    const chunk = read('public/data/kuching/chunks/' + key + '.json');
    assert.ok(chunk.buildings.some((building: { id: number }) => building.id === b));
  }
  const there = read(root + '2_24.json').places;
  assert.equal(there.filter((p: { name: string; b?: number }) => p.b === 234063601 && /^voco\b/i.test(p.name)).length, 1);
});
