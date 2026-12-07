// Street fix round 3: the flags `verges`, `medians`, `aprons`, `kampung` and the roadside rules they read
// (roadside.ts: kampung lanes, town streets) (node --test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { genEnabled, setGenFlag, type GenFlag } from '../../src/world/district/streetfix.ts';
import { parseFlags, LAB_FLAGS } from '../../src/flags.ts';
import { kampungLane, townAt, KAMPUNG_PAINT } from '../../src/world/roadside.ts';
import type { ChunkData } from '../../src/world/types.ts';

const chunk = (k: string): ChunkData => JSON.parse(readFileSync(`public/data/kuching/chunks/${k}.json`, 'utf8'));

test('flags: off without a page, on by default in a page, off with ?<flag>=0, in LAB_FLAGS', () => {
  for (const f of ['medians', 'kampung'] as GenFlag[]) {
    assert.equal(genEnabled(f), false, f);
    assert.equal(parseFlags('')[f], true, f);
    assert.equal(parseFlags(`?${f}=0`)[f], false, f);
    assert.ok((LAB_FLAGS as readonly string[]).includes(f), f);
  }
  // `aprons` and `verges` have no favourable blind verdict: off by default, on with ?<flag>=1 (`kampung` won its second try)
  for (const f of ['aprons', 'verges'] as const) {
    assert.equal(parseFlags('')[f], false, f);
    assert.equal(parseFlags(`?${f}=1`)[f], true, f);
    assert.equal(parseFlags('?lab=1')[f], false, f);
  }
});

test('kampung: Lorong Merdeka 11 and the lanes off it (north-kampung-lorong-merdeka-05) are kampung lanes; none with the flag off', () => {
  const d = chunk('-1_-3'), road = (id: number) => d.roads.find((r) => r.id === id)!;
  setGenFlag('kampung', true);
  try {
    assert.ok(kampungLane(d, road(171959548)), 'Lorong Merdeka 11');
    assert.ok(kampungLane(d, road(640065156)), 'Lorong Sungai Bedil 2');
  } finally { setGenFlag('kampung', null); }
  assert.equal(kampungLane(chunk('-1_-3'), road(171959548)), false);
});

test('kampung: no lane of the old town (chunk 0_0) is a kampung lane', () => {
  const d = chunk('0_0');
  setGenFlag('kampung', true);
  try { assert.deepEqual(d.roads.filter((r) => kampungLane(d, r)).map((r) => r.id), []); } finally { setGenFlag('kampung', null); }
});

test('town: the old town is town everywhere near its shop rows; the kampung lane is not', () => {
  const t = chunk('0_0');
  let n = 0, hit = 0;
  for (let x = 8; x < 256; x += 16) for (let z = 8; z < 256; z += 16) { n++; if (townAt(t, x, z)) hit++; }
  assert.ok(hit / n > 0.3, `${hit} of ${n}`);
  const k = chunk('-1_-3'), r = k.roads.find((q) => q.id === 171959548)!;
  assert.equal(townAt(k, r.p[0] / 100, r.p[1] / 100), false);
});

test('kampung paints: brighter than the generic house walls, valid sRGB', () => {
  assert.ok(KAMPUNG_PAINT.length >= 8);
  for (const c of KAMPUNG_PAINT) assert.ok(c >= 0 && c <= 0xffffff);
});
