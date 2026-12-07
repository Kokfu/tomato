// Street fix round 3, priority 2b: the buildings round Padang Merdeka (padangBuildings.ts) (node --test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PB_CHUNKS, PB_LOOKS, pbChunk, pbEnabled, pbReplaces, setPadangBuildingsOff } from '../../src/world/district/padangBuildings.ts';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import type { ChunkData } from '../../src/world/types.ts';

const chunk = (k: string): ChunkData => JSON.parse(readFileSync(`public/data/kuching/chunks/${k}.json`, 'utf8'));

test('padang buildings: off without a page, on with the street fix, off with ?pbfix=0', () => {
  assert.equal(pbEnabled(), false);
  assert.equal(pbReplaces(232212851), false);
  setStreetFix(true);
  try {
    assert.equal(pbEnabled(), true);
    assert.equal(pbReplaces(232212851), true);
    assert.equal(pbReplaces(1), false);
    assert.equal(pbChunk({ cx: -1, cz: 0 }), true);
    assert.equal(pbChunk({ cx: 2, cz: 0 }), false);
    setPadangBuildingsOff(true);
    assert.equal(pbEnabled(), false);
    assert.equal(pbChunk({ cx: -1, cz: 0 }), false);
  } finally { setPadangBuildingsOff(null); setStreetFix(null); }
});

test('padang buildings: every footprint is in one of the listed chunks, and the named ones carry their mapped names', () => {
  const found = new Map<number, { k: string; name?: string; front: number }>();
  for (const k of PB_CHUNKS) {
    const d = chunk(k);
    for (const b of d.buildings) if (PB_LOOKS.has(b.id)) found.set(b.id, { k, name: b.n !== undefined ? d.names[b.n] : undefined, front: b.a?.f.length ?? 0 });
  }
  assert.deepEqual([...PB_LOOKS.keys()].filter((id) => !found.has(id)), [], 'all footprints found');
  assert.equal(found.get(232212851)?.name, 'Plaza Merdeka');
  assert.equal(found.get(233621860)?.name, 'Pejabat Pos Besar Kuching');
  assert.equal(found.get(1296797905)?.name, 'Yayasan Sarawak Building');
  assert.equal(found.get(234201398)?.name, 'Klinik Kesihatan Jalan Masjid');
  // the colonial row keeps its walkable arcade strip (collision insets these edges): the mesh draws its columns there
  for (const [id, look] of PB_LOOKS) if (look === 'colonial') assert.ok(found.get(id)!.front > 0, `${id} has a front edge`);
});
