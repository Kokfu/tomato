import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ChunkData } from '../../src/world/types.ts';
import type { PlaceChunk } from '../../src/world/places/types.ts';
import { typedBuildings } from '../../src/world/arch/buildingType.ts';
import { packedBuildingName, removeFormerHotel } from '../../tools/generate-world/wisma-elica.ts';

const read = (kind: string) => JSON.parse(readFileSync(new URL('../../public/data/kuching/' + kind + '/2_24.json', import.meta.url), 'utf8'));
const id = 234063601;
const old = 'Century Kuching Hotel';

test('Wisma Elica is the shared footprint; changing this one label does not change massing', () => {
  const chunk: ChunkData = read('chunks');
  const n = chunk.buildings.find(b => b.id === id)?.n;
  assert.ok(n !== undefined);
  assert.equal(chunk.names[n], 'Wisma Elica');
  assert.deepEqual(chunk.buildings.filter(b => b.n === n).map(b => b.id), [id]);
  assert.ok(chunk.roads.every(r => r.n !== n));
  const before = structuredClone(chunk);
  before.names[n] = old;
  assert.deepEqual(typedBuildings(before), typedBuildings(chunk));
  assert.equal(packedBuildingName({ id, s: 0, name: old }), chunk.names[n]);
  assert.equal(packedBuildingName({ id: 886602889, s: 0, name: old }), old);
  assert.equal(packedBuildingName({ id, s: 1, name: old }), old);
  assert.equal(packedBuildingName({ id, s: 0, name: 'Future' }), 'Future');
});

test('remove only the superseded hotel and keep the current tenant and other businesses', () => {
  const tile: PlaceChunk = read('places');
  const hotel = tile.places.filter(p => p.b === id && p.cat === 'hotel');
  assert.equal(hotel.length, 1);
  const voco = hotel[0];
  assert.equal(voco.name, 'voco Kuching');
  assert.equal(voco.id, 'overture:4d0f8448-5c8c-4171-b6a1-0f7099d2abac');
  const osmId = 'osm:way/' + id;
  const source = new Map(tile.places.map(p => [p.id, p]));
  const former = { ...voco, id: osmId, name: old, src: 'osm' as const };
  source.set(osmId, former);
  assert.equal(removeFormerHotel(source), true);
  assert.deepEqual([...source.values()], tile.places);
  assert.equal(removeFormerHotel(source), false);
  source.set(osmId, { ...former, name: voco.name });
  assert.equal(removeFormerHotel(source), false);
  assert.equal(source.get(osmId)?.name, voco.name);
});
