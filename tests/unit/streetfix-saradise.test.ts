// Street fix round 4 (`sarafix`): Saradise's road paint and signboards (district/saradiseFix.ts). The flag is off under
// node; each test switches it with setSaraFix (and `saradise` with setSaradise, which it dresses).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ChunkData } from '../../src/world/types.ts';
import { CHUNK_SIZE, QUANT } from '../../src/world/config.ts';
import { parseFlags } from '../../src/flags.ts';
import { SARADISE_ROADS, polyDist, setSaradise } from '../../src/world/district/saradise.ts';
import {
  BOARD_PAINTS, SPAINT, chunkRoadMarks, crossBars, isSaradiseLoopRoad, lotBoard, saraFixEnabled, saradiseLoopRoads, saradiseRoadMarks, setSaraFix,
} from '../../src/world/district/saradiseFix.ts';

const DIR = new URL('../../public/data/kuching/chunks/', import.meta.url);
const chunk = (key: string): ChunkData => JSON.parse(readFileSync(new URL(`${key}.json`, DIR), 'utf8'));
const both = (v: boolean | null) => { setSaradise(v); setSaraFix(v); };
/** Tour cameras of views 17 and 18 (tools/dev/city-tour.json, frozen), looking west. */
const CAM17 = [2003, 5940.5], CAM18 = [2028, 5796.5];

test('flag: on by default with a location, ?sarafix=0 turns it off, off under node, and it needs saradise', () => {
  assert.equal(parseFlags('').sarafix, true);
  assert.equal(parseFlags('?sarafix=0').sarafix, false);
  assert.equal(parseFlags('', false).sarafix, false);
  assert.equal(saraFixEnabled(), false, 'off under node');
  setSaraFix(true); setSaradise(false);
  assert.equal(saraFixEnabled(), false, 'nothing to dress without saradise');
  setSaradise(true);
  assert.equal(saraFixEnabled(), true);
  assert.equal(chunkRoadMarks({ cx: 7, cz: 23 }, 830931107).length > 0, true);
  setSaraFix(false);
  assert.deepEqual(chunkRoadMarks({ cx: 7, cz: 23 }, 830931107), [], 'no paint with ?sarafix=0');
  both(null);
});

test('the loop roads are the bay roads that are streets, and the chunk data says each is one-way in the order written out', () => {
  const loops = saradiseLoopRoads();
  assert.equal(loops.length, 13);
  assert.ok(loops.every((r) => r.t === 5 && r.w === 6));
  assert.equal(isSaradiseLoopRoad(830931107), true);
  assert.equal(isSaradiseLoopRoad(1572430515), false, 'a parking aisle is not painted');
  // every piece of every loop road in the five chunks carries flag 8 (one-way) and runs the way SARADISE_ROADS has it
  let seen = 0;
  for (const key of ['5_22', '5_23', '6_22', '6_23', '7_22', '7_23']) {
    const d = chunk(key), ox = d.cx * CHUNK_SIZE, oz = d.cz * CHUNK_SIZE;
    for (const r of d.roads) {
      if (!isSaradiseLoopRoad(r.id)) continue;
      seen++;
      assert.ok(r.f & 8, `${r.id} in ${key} is one-way`);
      const mine = SARADISE_ROADS.find((q) => q.id === r.id)!, n = r.p.length / 2;
      const a = [ox + r.p[0] / QUANT, oz + r.p[1] / QUANT], b = [ox + r.p[n * 2 - 2] / QUANT, oz + r.p[n * 2 - 1] / QUANT];
      const st = (p: number[]) => { let best = Infinity, s = 0, acc = 0; for (let i = 2; i < mine.p.length; i += 2) { const ax = mine.p[i - 2], az = mine.p[i - 1], dx = mine.p[i] - ax, dz = mine.p[i + 1] - az, l = Math.hypot(dx, dz), t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / (l * l))), d2 = Math.hypot(p[0] - ax - dx * t, p[1] - az - dz * t); if (d2 < best) { best = d2; s = acc + t * l; } acc += l; } return [s, best]; };
      const [sa, da] = st(a), [sb, db] = st(b);
      assert.ok(da < 0.6 && db < 0.6, `${r.id} in ${key} lies on the way written out`);
      assert.ok(sb > sa, `${r.id} in ${key} runs the same way`);
    }
  }
  assert.ok(seen >= 13, `${seen} pieces`);
});

test('marks: straight stretches clear of every other road and of the ends, a hump before each zebra, arrows clear of both', () => {
  const marks = saradiseRoadMarks(), P = SPAINT;
  const count = (k: string) => marks.filter((m) => m.kind === k).length;
  assert.deepEqual([count('arrow'), count('hump'), count('zebra')], [45, 27, 27]);
  assert.equal(saradiseRoadMarks(), marks, 'the same list every time');
  for (const m of marks) {
    const r = SARADISE_ROADS.find((q) => q.id === m.road)!;
    let L = 0;
    for (let i = 2; i < r.p.length; i += 2) L += Math.hypot(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1]);
    const half = m.kind === 'arrow' ? P.arrowLen / 2 : m.kind === 'zebra' ? P.zebraLen / 2 : P.humpLen / 2;
    assert.ok(m.s - half >= P.endClear - 1e-6 && m.s + half <= L - P.endClear + 1e-6, `${m.kind} at ${m.s.toFixed(1)} of ${r.id} keeps off the ends`);
    assert.ok(polyDist(m.x, m.z, r.p) < 0.01, 'on its centre line');
    assert.ok(Math.abs(Math.hypot(m.tx, m.tz) - 1) < 1e-9);
    assert.equal(m.hw, 3);
    // both ends of the mark are on the same straight piece: still on the centre line
    for (const al of [-half, half]) assert.ok(polyDist(m.x + m.tx * al, m.z + m.tz * al, r.p) < 0.15, `${m.kind} at ${m.s.toFixed(1)} of ${r.id} is straight`);
    for (const q of SARADISE_ROADS) {
      if (q.id === r.id || q.t > 10 || q.t < 1) continue;
      for (const al of [-half, 0, half]) assert.ok(polyDist(m.x + m.tx * al, m.z + m.tz * al, q.p) >= q.w / 2 + P.sideClear - 1e-6, `${m.kind} at ${m.s.toFixed(1)} of ${r.id} is clear of road ${q.id}`);
    }
  }
  for (const z of marks.filter((m) => m.kind === 'zebra')) {
    const h = marks.find((m) => m.kind === 'hump' && m.road === z.road && Math.abs(z.s - m.s - P.humpBefore) < 1e-6);
    assert.ok(h, 'the hump comes first in the direction of travel');
    for (const a of marks.filter((m) => m.kind === 'arrow' && m.road === z.road)) assert.ok(a.s + P.arrowLen / 2 <= h!.s - 4 + 1e-6 || a.s - P.arrowLen / 2 >= z.s + 4 - 1e-6, 'no arrow at a crossing');
  }
});

test('tour views 17 and 18: an arrow within 15 m ahead of each camera and a hump and zebra within 40 m', () => {
  const marks = saradiseRoadMarks();
  for (const [cam, road] of [[CAM17, 830931107], [CAM18, 830931114]] as const) {
    const ahead = (m: { x: number; z: number }) => cam[0] - m.x; // both cameras look west
    const of = (k: string) => marks.filter((m) => m.road === road && m.kind === k).map(ahead).filter((d) => d > 3);
    assert.ok(Math.min(...of('arrow')) < 15, `arrow ${Math.min(...of('arrow')).toFixed(1)} m ahead on ${road}`);
    assert.ok(Math.min(...of('hump')) < 40 && Math.min(...of('zebra')) < 40, `crossing ahead on ${road}`);
  }
});

test('marks are handed to the chunk their middle lies in, each once', () => {
  both(true);
  const all = saradiseRoadMarks();
  let n = 0;
  for (const key of ['5_22', '5_23', '6_22', '6_23', '7_22', '7_23']) {
    const [cx, cz] = key.split('_').map(Number), d = chunk(key);
    for (const r of saradiseLoopRoads()) {
      const ms = chunkRoadMarks({ cx, cz }, r.id);
      n += ms.length;
      // the chunk's own data holds that road (clipped at the chunk's edge), so the builder reaches the mark
      if (ms.length) assert.ok(d.roads.some((q) => q.id === r.id), `${r.id} is in ${key}`);
      for (const m of ms) assert.ok(Math.floor(m.x / CHUNK_SIZE) === cx && Math.floor(m.z / CHUNK_SIZE) === cz);
    }
  }
  assert.equal(n, all.length);
  both(null);
});

test('bars across the carriageway: whole bars, evenly spaced, inside the edge lines', () => {
  for (const bar of [SPAINT.bar, SPAINT.humpBar]) {
    const b = crossBars(3, bar), W = 3 - SPAINT.inset;
    assert.ok(Math.abs(b[0][0] + W) < 1e-9 && Math.abs(b[b.length - 1][1] - W) < 1e-9);
    for (const [a, c] of b) assert.ok(Math.abs(c - a - bar) < 1e-9);
    const gaps = b.slice(1).map(([a], i) => a - b[i][1]);
    assert.ok(gaps.every((g) => g > 0.3 * bar && Math.abs(g - gaps[0]) < 1e-9), `gaps ${gaps[0].toFixed(2)}`);
    assert.ok(W < 3 - SPAINT.edgeIn - SPAINT.edgeW / 2, 'clear of the edge line');
  }
  assert.equal(crossBars(3, SPAINT.bar).length, 6);
});

test('boards: one of eight paints per lot, never the neighbour\'s, about one lot in nine without, the same every time', () => {
  let none = 0, n = 0;
  const used = new Set<number>();
  for (const block of [566860322, 566860321, 566860329, 566860330]) for (const edge of [0, 2, 3, 5]) for (let lot = 0; lot < 21; lot++) {
    const b = lotBoard(block, edge, lot);
    assert.deepEqual(lotBoard(block, edge, lot), b);
    assert.ok(b.paint >= 0 && b.paint < BOARD_PAINTS.length);
    if (lot > 0) assert.notEqual(b.paint, lotBoard(block, edge, lot - 1).paint, `lot ${lot} of ${block}:${edge}`);
    used.add(b.paint); n++; if (b.none) none++;
  }
  assert.equal(used.size, BOARD_PAINTS.length);
  assert.ok(none / n > 0.05 && none / n < 0.18, `${none} of ${n} lots without a board`);
});
