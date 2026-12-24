// Street fix round 4, item 4: the verge rule (roadside.ts vergeAt), the railed streets, the bays inside an aisle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ChunkData } from '../../src/world/types.ts';
import { QUANT } from '../../src/world/config.ts';
import { railedStreet, vergeAt, vergeRows } from '../../src/world/roadside.ts';
import { setGenFlag } from '../../src/world/district/streetfix.ts';
import { streetFrontage, FRONTAGE } from '../../src/world/arch/frontageRow.ts';
import { typedBuildings } from '../../src/world/arch/buildingType.ts';

const chunk = (key: string): ChunkData => JSON.parse(readFileSync(new URL(`../../public/data/kuching/chunks/${key}.json`, import.meta.url), 'utf8'));
const share = (key: string): { rows: number; verge: number } => {
  const d = chunk(key);
  let rows = 0, verge = 0;
  for (const r of d.roads) for (const q of vergeRows(d, r) ?? []) { rows += 2; verge += +q.left + +q.right; }
  return { rows, verge };
};

test('verges: open roads get grass, the shop streets of Song Thian Cheok keep the footpath', () => {
  const town = share('3_1'), open = share('5_-3'); // Song Thian Cheok; the Petra Jaya approach
  assert.ok(town.rows > 50 && open.rows > 50, 'both chunks have main roads');
  assert.ok(town.verge / town.rows < 0.1, `town ${town.verge} of ${town.rows}`);
  assert.ok(open.verge / open.rows > 0.6, `open ${open.verge} of ${open.rows}`);
});

test('verges: vergeAt reads the side of the kerb point, and is false without the flag', () => {
  const d = chunk('6_0');
  const r = d.roads.find((q) => (vergeRows(d, q) ?? []).some((v) => v.left !== v.right));
  assert.ok(r, 'a road with grass on one side only');
  const v = vergeRows(d, r)!.find((q) => q.left !== q.right)!;
  const p = (sg: number): [number, number] => [v.x - v.dz * sg * 4, v.z + v.dx * sg * 4];
  assert.equal(vergeAt(d, r, ...p(1)), false, 'off by default under node');
  setGenFlag('verges', true);
  try {
    assert.equal(vergeAt(d, r, ...p(1)), v.left);
    assert.equal(vergeAt(d, r, ...p(-1)), v.right);
  } finally { setGenFlag('verges', null); }
});

test('railings: only the two photographed streets, and only with the flag', () => {
  const e = chunk('3_1');
  assert.ok(!e.roads.some((q) => railedStreet(e, q)), 'off by default under node');
  setGenFlag('railings', true);
  try {
    assert.ok(e.roads.some((q) => railedStreet(e, q)), 'Jalan Song Thian Cheok has the railing');
    assert.ok(e.roads.filter((q) => railedStreet(e, q)).every((q) => /Song Thian Cheok|Ban Hock/.test(e.names[q.n!])));
  } finally { setGenFlag('railings', null); }
});

test('aprons: a row with a car park aisle in front reports the aisle\'s width', () => {
  const d = chunk('-4_3'), types = typedBuildings(d);
  let n = 0;
  for (const b of d.buildings) {
    if (types.get(b.id)?.type !== 'shophouse') continue;
    const aisle = new Map<number, number>();
    const front = streetFrontage(b.r[0].map((v) => v / QUANT), d, d.cx * 256, d.cz * 256, FRONTAGE.farReach, aisle);
    for (const [e, w] of aisle) { n++; assert.ok(front.has(e) && w >= 2 && w < 12, `edge ${e}: ${w} m`); }
  }
  assert.ok(n > 5, `${n} walls with an aisle`);
});
