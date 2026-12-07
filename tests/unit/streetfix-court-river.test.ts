// Street fix round 3, priority 2a: the river road by the Courthouse (courtRiver.ts) (node --test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CR_MEMORIAL, CR_SQUARE, CR_TENTS, crEnabled, crObstacles, crTent, setCourtRiverOff } from '../../src/world/district/courtRiver.ts';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import type { ChunkData } from '../../src/world/types.ts';

const chunk = (k: string): ChunkData => JSON.parse(readFileSync(`public/data/kuching/chunks/${k}.json`, 'utf8'));

test('court river: off without a page, on with the street fix, off with ?crfix=0', () => {
  assert.equal(crEnabled(), false);
  setStreetFix(true);
  try {
    assert.equal(crEnabled(), true);
    setCourtRiverOff(true);
    assert.equal(crEnabled(), false);
    assert.equal(crTent(CR_TENTS[0]), false);
  } finally { setCourtRiverOff(null); setStreetFix(null); }
});

test('court river: the tents are the small detected footprints round the Square Tower, on the river side of the road', () => {
  const d = chunk('0_-1'), ox = d.cx * 256, oz = d.cz * 256;
  for (const id of CR_TENTS) {
    const b = d.buildings.find((x) => x.id === id);
    assert.ok(b, `footprint ${id} is in chunk 0_-1`);
    const r = b!.r[0].map((v) => v / 100);
    let cx = 0, cz = 0, x0 = Infinity, x1 = -Infinity;
    for (let i = 0; i < r.length; i += 2) { cx += r[i]; cz += r[i + 1]; x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); }
    cx = ox + cx / (r.length / 2); cz = oz + cz / (r.length / 2);
    assert.ok(Math.hypot(cx - 113, cz + 192) < 40, `${id} within 40 m of the tower (${cx.toFixed(0)}, ${cz.toFixed(0)})`);
    assert.ok(x1 - x0 < 22 && b!.h <= 650, `${id} small and low`);
    // the road's river-side edge is north of (more negative z than) the carriageway; a tent lies beyond it
    const e = CR_SQUARE.edge, k = e.findIndex(([x]) => x > cx), [ax, az] = e[k - 1], [bx, bz] = e[k];
    assert.ok(cz < az + ((bz - az) * (cx - ax)) / (bx - ax) + 1, `${id} on the river side`);
  }
});

test('court river: the memorial blocks in its own chunk only', () => {
  setStreetFix(true);
  try {
    const [o] = crObstacles({ cx: 0, cz: -1 });
    assert.ok(o && o.ring.length === 8 && o.h > 7, 'one ring, as tall as the pillar');
    const xs = o.ring.filter((_, i) => i % 2 === 0), zs = o.ring.filter((_, i) => i % 2 === 1);
    assert.ok(Math.abs(xs.reduce((a, b) => a + b) / 4 - CR_MEMORIAL.x) < 1e-6 && Math.abs(zs.reduce((a, b) => a + b) / 4 - CR_MEMORIAL.z) < 1e-6);
    assert.deepEqual(crObstacles({ cx: 1, cz: -1 }), []);
  } finally { setStreetFix(null); }
  assert.deepEqual(crObstacles({ cx: 0, cz: -1 }), [], 'none with the street fix off');
});
