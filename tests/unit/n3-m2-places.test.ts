// N3-M2 "the weakest places" (node --test): building types across chunk borders, the City Mosque forecourt, Satok's
// market and The Spring's frontage. The `places` flag is off under node; each test switches it with setPlaces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CHUNK_SIZE, QUANT } from '../../src/world/config.ts';
import type { ChunkData } from '../../src/world/types.ts';
import { parseFlags } from '../../src/flags.ts';
import { setPlaces, patchPlacesData } from '../../src/world/district/places3.ts';
import { setM5 } from '../../src/world/district/m5.ts';
import { typedBuildings, EDGE_MARGIN, KAMPUNG_R } from '../../src/world/arch/buildingType.ts';
import { mosqueGraves } from '../../src/world/district/mosqueGraves.ts';
import { MARKET_RING, SATOK_CHUNKS, SATOK_SIGN, STALL, satokObstacles, satokSign, satokStalls } from '../../src/world/district/satok.ts';
import { SPRING_FACE, SPRING_ID, SPRING_TENANTS, springFace, springSigns } from '../../src/world/district/theSpring.ts';

const DIR = new URL('../../public/data/kuching/chunks/', import.meta.url);
const chunk = (key: string): ChunkData => JSON.parse(readFileSync(new URL(`${key}.json`, DIR), 'utf8'));
const keys = readdirSync(DIR).map((f) => f.replace('.json', ''));
const inRing = (x: number, z: number, r: number[]) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const dist = (x: number, z: number, p: number[]) => { let m = Infinity; for (let i = 2; i < p.length; i += 2) { const vx = p[i] - p[i - 2], vz = p[i + 1] - p[i - 1], t = Math.max(0, Math.min(1, ((x - p[i - 2]) * vx + (z - p[i - 1]) * vz) / (vx * vx + vz * vz || 1))); m = Math.min(m, Math.hypot(p[i - 2] + vx * t - x, p[i - 1] + vz * t - z)); } return m; };
/** Tour cameras of views 08, 09 and 10 (tools/dev/city-tour.json, frozen). */
const CAM = { mosque: [-406.2, 26.2], satok: [-2533.1, 492.1], spring: [1622.9, 2536.8] };

test('flag: ?places=0 turns it off, on by default with a location, off under node', () => {
  assert.equal(parseFlags('?places=0').places, false);
  assert.equal(parseFlags('').places, true);
  assert.equal(parseFlags('', false).places, false);
});

test('edge context: every chunk carries its neighbours\' lines in whole metres, within the margins', () => {
  // S2: the grown map has chunks with no road or shore anywhere near (the airport's runway field, empty land in the
  // south-east); build-context writes no `ctx` there. Such a chunk must have no road or shore line of its own or of
  // a neighbour within the smallest margin (EDGE_MARGIN.drive); every other chunk must carry one.
  let without = 0;
  for (const k of keys) {
    const d = chunk(k);
    if (!d.ctx) {
      without++;
      const lim0 = Math.min(EDGE_MARGIN.major, EDGE_MARGIN.drive, EDGE_MARGIN.shore, EDGE_MARGIN.kampung) * QUANT, S = CHUNK_SIZE * QUANT;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!keys.includes(`${d.cx + dx}_${d.cz + dz}`)) continue;
        const n = chunk(`${d.cx + dx}_${d.cz + dz}`);
        for (const line of [...n.roads.map((r) => r.p), ...n.shore]) for (let i = 2; i < line.length; i += 2) {
          for (let q = 0; q <= 20; q++) {
            const x = line[i - 2] + ((line[i] - line[i - 2]) * q) / 20 + dx * S, z = line[i - 1] + ((line[i + 1] - line[i - 1]) * q) / 20 + dz * S;
            const out = Math.hypot(Math.max(0, -x, x - S), Math.max(0, -z, z - S));
            assert.ok(out > lim0, `chunk ${k} has no context but a line of ${d.cx + dx}_${d.cz + dz} comes within ${(out / QUANT).toFixed(1)} m`);
          }
        }
      }
      continue;
    }
    const lim = Math.max(EDGE_MARGIN.major, EDGE_MARGIN.drive, EDGE_MARGIN.shore, EDGE_MARGIN.kampung) + 300;
    for (const lines of [d.ctx.m, d.ctx.d, d.ctx.s, d.ctx.k]) for (const l of lines) {
      assert.ok(l.length >= 4 && l.length % 2 === 0);
      for (const v of l) assert.ok(Number.isInteger(v) && v > -lim && v < CHUNK_SIZE + lim, `${k}: ${v} is not whole metres near the chunk`);
    }
  }
  assert.ok(without <= 0.01 * keys.length, `${without} of ${keys.length} chunks without a context`);
});

test('flag off: the context is ignored, types are night 2\'s', () => {
  setPlaces(false);
  for (const k of ['0_0', '-3_0', '-7_4', '11_0']) {
    const a = chunk(k), b = chunk(k);
    delete b.ctx;
    const ta = typedBuildings(a), tb = typedBuildings(b);
    for (const [id, t] of tb) assert.equal(ta.get(id)!.type, t.type, `${k} ${id}`);
  }
  setPlaces(null);
});

test('chunk borders: two near-identical neighbours across a border differ in type no more often than inside a chunk', () => {
  const rates = (on: boolean) => {
    setPlaces(on);
    const pts: { id: number; key: string; x: number; z: number; area: number; type: string }[] = [];
    for (const k of keys) {
      const d = chunk(k), t = typedBuildings(d);
      for (const b of d.buildings) {
        if (b.lm !== undefined || b.a || b.k !== 0) continue;
        const r = t.get(b.id);
        if (r) pts.push({ id: b.id, key: k, x: d.cx * CHUNK_SIZE + r.fp.cx, z: d.cz * CHUNK_SIZE + r.fp.cz, area: r.fp.area, type: r.type });
      }
    }
    setPlaces(null);
    const grid = new Map<string, typeof pts>();
    for (const p of pts) { const g = `${Math.floor(p.x / 25)},${Math.floor(p.z / 25)}`; (grid.get(g) ?? grid.set(g, []).get(g)!).push(p); }
    const n = { in: 0, inFlip: 0, across: 0, acrossFlip: 0 };
    for (const p of pts) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const q of grid.get(`${Math.floor(p.x / 25) + dx},${Math.floor(p.z / 25) + dz}`) ?? []) {
      if (q.id <= p.id || Math.hypot(q.x - p.x, q.z - p.z) > 25 || Math.max(q.area, p.area) / Math.min(q.area, p.area) > 1.6) continue;
      const across = q.key !== p.key, flip = q.type !== p.type;
      if (across) { n.across++; if (flip) n.acrossFlip++; } else { n.in++; if (flip) n.inFlip++; }
    }
    return { inside: n.inFlip / n.in, across: n.acrossFlip / n.across, pairs: n.across };
  };
  const off = rates(false), on = rates(true);
  assert.ok(off.pairs > 500);
  // night 2: a border pair flipped half again as often as a pair inside a chunk. S1 (roundabouts) moved the flag-off
  // ratio from 1.401 to 1.400 (2,581 -> 2,579 pairs: footprints trimmed or dropped at roundabouts); with the S2 data and
  // this code it is still 1.401. The threshold keeps the same meaning with a little room. S1's map growth (one chunk row
  // north, one column west: 2,579 -> 2,764 pairs, mostly kampung and estates) moved it to 1.340; on the ca4a679 data this
  // code still gives 1.400 (checked 2026-11-30). The flag-on bound below is the one the fix answers for.
  assert.ok(off.across > off.inside * 1.3, JSON.stringify(off));
  assert.ok(on.across <= on.inside + 0.01, JSON.stringify(on));
});

test('kampung is a distance: a house 100 m from a Kampung road is in the village, one 250 m away is not', () => {
  setPlaces(true);
  const d = chunk('-3_-1');
  d.ctx = { m: [], d: [], s: [], k: [] };
  d.roads = [{ t: 5, w: 600, p: [0, 0, 100, 0], id: 1, f: 0, n: 0 } as never];
  d.names = ['Kampung Test'];
  d.areas = [];
  d.shore = [];
  const sq = (x: number, z: number) => [x - 400, z - 400, x + 400, z - 400, x + 400, z + 400, x - 400, z + 400].map((v) => v);
  d.buildings = [{ id: 1, r: [sq(5000, 10000)], h: 350, hs: 2, k: 0 }, { id: 2, r: [sq(5000, 25000)], h: 350, hs: 2, k: 0 }] as never;
  const t = typedBuildings(d);
  assert.equal(t.get(1)!.type, 'kampung');
  assert.equal(t.get(2)!.type, 'house');
  assert.ok(KAMPUNG_R > 100 && KAMPUNG_R < 250);
  setPlaces(null);
});

test('City Mosque forecourt: three machine-detected footprints by the mosque are marked, dropped at load with the flag only', () => {
  const marked = keys.flatMap((k) => chunk(k).buildings.filter((b) => b.cl !== undefined).map((b) => ({ k, b })));
  assert.equal(marked.length, 3);
  for (const { b } of marked) { assert.equal(b.cl, 'kuching-mosque'); assert.ok(b.s === 1 || b.s === 2, 'only machine-detected footprints'); }
  // the two that stood between the tour camera of view 08 and the entrance
  const front = chunk('-2_0');
  assert.equal(front.buildings.filter((b) => b.cl).length, 2);
  setPlaces(false);
  const off = chunk('-2_0'), n = off.buildings.length;
  patchPlacesData(off);
  assert.equal(off.buildings.length, n);
  setPlaces(true);
  const on = chunk('-2_0');
  patchPlacesData(on);
  assert.equal(on.buildings.length, n - 2);
  assert.equal(on.clr?.length, 2);
  patchPlacesData(on);
  assert.equal(on.buildings.length, n - 2, 'idempotent');
  // the graves keep off the cleared ground
  setM5(true);
  const graves = mosqueGraves(on), ox = on.cx * CHUNK_SIZE, oz = on.cz * CHUNK_SIZE;
  for (const r of on.clr!) {
    const w = r.map((v, i) => (i % 2 ? oz : ox) + v / QUANT);
    for (const g of graves) assert.ok(!inRing(g.x, g.z, w));
  }
  setM5(null);
  setPlaces(null);
});

test('Satok: stalls only on the car parks inside the mapped marketplace, clear of roads and buildings, capped per chunk', () => {
  setPlaces(true);
  let total = 0;
  for (const k of SATOK_CHUNKS) {
    const d = chunk(k), s = satokStalls(d), ox = d.cx * CHUNK_SIZE, oz = d.cz * CHUNK_SIZE;
    assert.equal(satokStalls(d), s, 'cached');
    assert.ok(s.length > 10 && s.length <= STALL.max, `${k}: ${s.length}`);
    assert.equal(satokObstacles(d).length, s.length);
    total += s.length;
    for (const st of s) {
      assert.ok(inRing(st.x, st.z, MARKET_RING));
      for (const r of d.roads) if (!(r.f & 2)) assert.ok(dist(st.x, st.z, r.p.map((v, i) => (i % 2 ? oz : ox) + v / QUANT)) >= r.w / QUANT / 2 + STALL.road + STALL.w / 2 - 1e-6);
      for (const b of d.buildings) assert.ok(!inRing(st.x, st.z, b.r[0].map((v, i) => (i % 2 ? oz : ox) + v / QUANT)));
    }
  }
  assert.ok(total >= 40, `${total} stalls`);
  setPlaces(false);
  assert.deepEqual(satokStalls(chunk(SATOK_CHUNKS[0])), []);
  setPlaces(null);
});

test('Satok: the market\'s name faces the tour camera of view 09', () => {
  setPlaces(true);
  const s = satokSign(chunk('-10_1'))!;
  assert.equal(s.text, SATOK_SIGN.text);
  const [cx, cz] = CAM.satok;
  assert.ok((cx - s.x) * s.nx + (cz - s.z) * s.nz > 20, 'the board faces the camera');
  setPlaces(null);
});

test('The Spring: face 5 looks out to the tour camera of view 10, the entrance and boards stay on the face', () => {
  setPlaces(true);
  const d = chunk('5_9');
  assert.ok(d.buildings.some((b) => b.id === SPRING_ID));
  const f = springFace(d)!;
  const [cx, cz] = CAM.spring;
  assert.ok((cx - f.x) * f.nx + (cz - f.z) * f.nz > 8, 'outward normal toward the camera');
  assert.ok(f.len > 60 && SPRING_FACE.at > 0.2 && SPRING_FACE.at < 0.8);
  const signs = springSigns(d);
  assert.equal(signs.length, 2 + SPRING_TENANTS.length);
  for (const s of signs) {
    const t = (s.x - f.ax) * f.ex + (s.z - f.az) * f.ez;
    assert.ok(t - s.maxW / 2 > -0.5 && t + s.maxW / 2 < f.len + 0.5, `${s.text} on the face`);
  }
  setPlaces(false);
  assert.equal(springFace(d), null);
  assert.deepEqual(springSigns(d), []);
  setPlaces(null);
});
