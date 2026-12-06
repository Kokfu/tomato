// Street fix round 2, place 12: Jalan Padungan east of the gate (src/world/district/padunganEast.ts): the switch, the
// line against the mapped carriageways, the median's planting, the verge, the lamp columns, the strip's trees, the
// footbridge's plan and its chunk patch, and the mesh's normals and budget (node --test).
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import {
  PE_BRIDGE, PE_BRIDGE_CLEAR, PE_BRIDGE_S, PE_EAST, PE_HW, PE_KEYS, PE_LINE, PE_MEDIAN, PE_MEDIAN_KERB, PE_PLANT0, PE_RAIN, PE_VERGE, PE_VERGE_W, PE_WEST,
  patchPadunganEastData, peAt, peBridge, peBridgeWay, peEnabled, peHedges, peLamp, peMedianClear, peOnMedian, pePlants, pePoint, peRainTrees, peShelter, peSites, peStation, peTrees,
  peVergeWidth, setPadunganEastOff,
} from '../../src/world/district/padunganEast.ts';
import { decodeCanopy } from '../../src/world/canopy.ts';
import { FURN, ROAD_STYLE, ROAD_TYPES } from '../../src/world/types.ts';
import { patchChunkData } from '../../src/world/worker/chunkData.ts';

const load = (k: string) => JSON.parse(readFileSync(`public/data/kuching/chunks/${k}.json`, 'utf8'));
const chunks = PE_KEYS.map(load);
const world = (d: any, p: number[]): [number, number][] => Array.from({ length: p.length / 2 }, (_, i): [number, number] => [d.cx * 256 + p[i * 2] / 100, d.cz * 256 + p[i * 2 + 1] / 100]);
const distTo = (line: [number, number][], x: number, z: number): number => {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
    best = Math.min(best, Math.hypot(ax + vx * t - x, az + vz * t - z));
  }
  return best;
};
const pieces = (id: number): [number, number][][] => chunks.flatMap((d) => d.roads.filter((r: any) => r.id === id).map((r: any) => world(d, r.p)));
const on = () => { setStreetFix(true); setPadunganEastOff(false); };
/** One test; the switches follow the URL again after it. */
const it = (name: string, f: () => void) => test(name, () => { try { f(); } finally { setStreetFix(null); setPadunganEastOff(null); } });
const expect = (v: any, msg = '') => ({
  toBe: (w: unknown) => assert.ok(v === w, `${msg} ${String(v)} is ${String(w)}`),
  toEqual: (w: unknown) => assert.deepEqual(v, w),
  toBeNull: () => assert.ok(v === null, `${msg} ${String(v)} is null`),
  toBeGreaterThan: (w: number) => assert.ok(v > w, `${msg} ${v} > ${w}`),
  toBeGreaterThanOrEqual: (w: number) => assert.ok(v >= w, `${msg} ${v} >= ${w}`),
  toBeLessThan: (w: number) => assert.ok(v < w, `${msg} ${v} < ${w}`),
  toBeLessThanOrEqual: (w: number) => assert.ok(v <= w, `${msg} ${v} <= ${w}`),
  toBeCloseTo: (w: number, digits = 2) => assert.ok(Math.abs(v - w) < 0.5 * 10 ** -digits, `${msg} ${v} is close to ${w}`),
});

it('is part of the street fix and has a diagnostic of its own', () => {
  setStreetFix(false); setPadunganEastOff(false);
  expect(peEnabled()).toBe(false);
  setStreetFix(true);
  expect(peEnabled()).toBe(true);
  setPadunganEastOff(true);
  expect(peEnabled()).toBe(false);
  expect(peVergeWidth(...pePoint(300, -PE_HW - 0.1))).toBe(0);
  expect(peLamp(...pePoint(300, 6), true)).toBeNull();
  expect(peHedges(7, 2)).toEqual([]);
  expect(pePlants(7, 2)).toEqual([]);
  expect(peTrees(7, 2)).toEqual([]);
  expect(peOnMedian(...pePoint(300, 6))).toBe(false);
  expect(peBridgeWay(PE_BRIDGE.way)).toBe(false);
});

it('PE_LINE lies on the mapped eastbound carriageway, and its gap is the distance to the westbound one', () => {
  const east = pieces(PE_EAST), west = pieces(PE_WEST);
  expect(east.length).toBeGreaterThan(0);
  expect(west.length).toBeGreaterThan(0);
  for (const [x, z, gap] of PE_LINE) {
    expect(Math.min(...east.map((l) => distTo(l, x, z)))).toBeLessThan(0.15);
    expect(Math.abs(Math.min(...west.map((l) => distTo(l, x, z))) - gap)).toBeLessThan(0.3);
  }
  // 20 m apart, and both carriageways are drawn 6.8 m wide
  for (let i = 1; i < PE_LINE.length; i++) expect(Math.hypot(PE_LINE[i][0] - PE_LINE[i - 1][0], PE_LINE[i][1] - PE_LINE[i - 1][1])).toBeCloseTo(20, 0);
  for (const d of chunks) for (const r of d.roads) if (r.id === PE_EAST || r.id === PE_WEST) expect((r.rw ?? r.w) / 200).toBe(PE_HW);
});

it('stations and offsets round-trip', () => {
  for (const [s, d] of [[60, -5], [200, 6], [412.5, -12], [640, 9]]) {
    const q = peStation(...pePoint(s, d));
    expect(Math.abs(q.s - s)).toBeLessThan(1.5);
    expect(q.d).toBeCloseTo(d, 1);
  }
});

it('the median is planted between its kerbs only, and never on a carriageway', () => {
  on();
  const east = pieces(PE_EAST), west = pieces(PE_WEST);
  let hedges = 0, plants = 0;
  const kinds = new Set<string>();
  for (const k of PE_KEYS) {
    const [cx, cz] = k.split('_').map(Number);
    for (const h of peHedges(cx, cz)) {
      hedges++;
      expect(h.s).toBeGreaterThanOrEqual(PE_PLANT0);
      expect(h.s).toBeLessThanOrEqual(PE_MEDIAN[1]);
      for (const side of [-0.5, 0.5]) {
        const [x, z] = pePoint(h.s, h.d + side);
        expect(Math.min(...east.map((l) => distTo(l, x, z)))).toBeGreaterThan(PE_HW + 0.3);
        expect(Math.min(...west.map((l) => distTo(l, x, z)))).toBeGreaterThan(PE_HW + 0.3);
      }
    }
    for (const p of pePlants(cx, cz)) {
      plants++;
      kinds.add(p.kind);
      const [x, z] = pePoint(p.s, p.d);
      expect(peOnMedian(x, z)).toBe(true);
      expect(Math.min(...east.map((l) => distTo(l, x, z))) - (p.kind === 'palm' ? 0 : p.r)).toBeGreaterThan(PE_HW + 0.2);
      expect(Math.min(...west.map((l) => distTo(l, x, z))) - (p.kind === 'palm' ? 0 : p.r)).toBeGreaterThan(PE_HW + 0.2);
      // nothing tall under the footbridge
      if (Math.abs(p.s - PE_BRIDGE_S) < PE_BRIDGE_CLEAR) expect(p.h).toBeLessThan(3);
    }
  }
  expect(hedges).toBeGreaterThan(150);
  expect(plants).toBeGreaterThan(60);
  expect([...kinds].sort()).toEqual(['bush', 'column', 'cordyline', 'palm']);
  expect(peMedianClear(200)).toBeGreaterThan(7);
  // the narrow part further east (chunk 8_2) is planted too
  expect(pePlants(8, 2).length).toBeGreaterThan(20);
});

it('the north kerb along the strip is a grass verge; the other kerbs keep the generator', () => {
  on();
  for (const s of [PE_VERGE[0] + 2, 300, 520, PE_VERGE[1] - 2]) {
    expect(peVergeWidth(...pePoint(s, -PE_HW - 0.08))).toBe(PE_VERGE_W);
    expect(peVergeWidth(...pePoint(s, -PE_HW - 0.16))).toBe(PE_VERGE_W);
    expect(peVergeWidth(...pePoint(s, PE_HW + 0.08))).toBe(0);                      // the median's kerb
    expect(peVergeWidth(...pePoint(s, peAt(s).gap + PE_HW + 0.08))).toBe(0);         // the westbound carriageway's south kerb
  }
  expect(peVergeWidth(...pePoint(60, -PE_HW - 0.08))).toBe(0);                       // west of the strip (the junction)
  expect(peVergeWidth(0, 0)).toBe(0);
});

it('lamp columns: the median keeps one row at each edge with banners; the middle and the outer kerbs lose theirs', () => {
  on();
  const count = { drop: 0, banner: 0, twinDrop: 0 };
  for (const d of chunks) for (let i = 0; i < d.furn.length; i += 5) {
    if (d.furn[i] !== FURN.lamp) continue;
    const x = d.cx * 256 + d.furn[i + 1] / 100, z = d.cz * 256 + d.furn[i + 2] / 100, twin = d.furn[i + 4] === 2, v = peLamp(x, z, twin);
    if (!v) continue;
    const q = peStation(x, z), gap = peAt(q.s).gap;
    if (v === 'banner') { count.banner++; expect(twin).toBe(false); expect(q.d).toBeGreaterThan(PE_HW - 0.3); expect(q.d).toBeLessThan(gap - PE_HW + 0.3); }
    else { count.drop++; if (twin) { count.twinDrop++; expect(q.d).toBeGreaterThan(PE_HW); expect(q.d).toBeLessThan(gap - PE_HW); } }
  }
  expect(count.banner).toBeGreaterThanOrEqual(16);
  expect(count.twinDrop).toBeGreaterThanOrEqual(15);
  expect(count.drop - count.twinDrop).toBeGreaterThanOrEqual(12);
  // a lamp far from the street is not touched
  expect(peLamp(1900, 560, false)).toBeNull();
});

it('the strip has two mapped bus shelters, which take the curved roof', () => {
  on();
  let n = 0;
  for (const d of chunks) for (let i = 0; i < d.furn.length; i += 5) if (d.furn[i] === FURN.busStop && peShelter(d.cx * 256 + d.furn[i + 1] / 100, d.cz * 256 + d.furn[i + 2] / 100)) n++;
  expect(n).toBe(2);
});

it('the measured tops behind the north kerb become a few very large rain trees', () => {
  on();
  let trees = 0, taken = 0;
  for (const d of chunks) {
    const all = decodeCanopy(d.ct), r = peRainTrees(all, d.cx, d.cz);
    trees += r.trees.length;
    taken += r.taken.filter(Boolean).length;
    for (const t of r.trees) {
      expect(t.h).toBeGreaterThanOrEqual(PE_RAIN.min);
      expect(t.r).toBeGreaterThanOrEqual(PE_RAIN.rMin);
      expect(t.r).toBeLessThanOrEqual(PE_RAIN.rMax);
      const q = peStation(d.cx * 256 + t.x, d.cz * 256 + t.z);
      expect(q.d).toBeLessThan(-PE_HW);   // north of the carriageway, off it
      expect(q.d).toBeGreaterThan(-23);
    }
    // two of them never stand within reach of each other
    for (let i = 0; i < r.trees.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(r.trees[i].x - r.trees[j].x, r.trees[i].z - r.trees[j].z)).toBeGreaterThan(PE_RAIN.reach);
  }
  expect(trees).toBeGreaterThanOrEqual(8);
  expect(trees).toBeLessThanOrEqual(20);
  expect(taken).toBeGreaterThan(trees);
});

it('the trees placed by rule stand on the strip or on the median, clear of every carriageway', () => {
  on();
  const roads = chunks.flatMap((d) => d.roads.filter((r: any) => ROAD_STYLE[ROAD_TYPES[r.t]].group >= 2 && !(r.f & 1)).map((r: any) => ({ line: world(d, r.p), hw: (r.rw ?? r.w) / 200 })));
  const sites = peSites();
  expect(sites.filter((t) => t.kind === 'rain').length).toBe(2);
  expect(sites.filter((t) => t.kind === 'palm').length).toBeGreaterThan(24);
  let n = 0;
  for (const k of PE_KEYS) {
    const [cx, cz] = k.split('_').map(Number);
    for (const t of peTrees(cx, cz)) {
      n++;
      for (const r of roads) expect(distTo(r.line, t.x, t.z)).toBeGreaterThan(r.hw + 0.5);
      if (t.d > 0) { expect(peOnMedian(t.x, t.z)).toBe(true); expect(Math.abs(t.s - PE_BRIDGE_S)).toBeGreaterThanOrEqual(PE_BRIDGE_CLEAR); }
    }
  }
  expect(n).toBe(sites.length);
});

it('the footbridge: a level deck over both carriageways with a stair at each end, clear of every road', () => {
  on();
  const P = peBridge(), d = load(PE_BRIDGE.key), before = d.roads.find((r: any) => r.id === PE_BRIDGE.way);
  expect(before.p.length).toBe(6);
  expect(world(d, before.p)[0][0]).toBeCloseTo(PE_BRIDGE.a[0], 1);
  expect(world(d, before.p)[2][1]).toBeCloseTo(PE_BRIDGE.b[1], 1);
  // the deck crosses both carriageways and the median; its landings stand beyond the outer kerbs
  const qs = peStation(...P.s), qn = peStation(...P.n);
  expect(qn.d).toBeLessThan(-PE_HW - 3);
  expect(qs.d).toBeGreaterThan(peAt(qs.s).gap + PE_HW + 3);
  expect(Math.abs(qn.s - PE_BRIDGE_S)).toBeLessThan(4);
  // the stairs run along the road: the feet are as far from the carriageway as the landings, within a metre
  expect(Math.abs(peStation(...P.nf).d - qn.d)).toBeLessThan(1);
  expect(Math.hypot(P.nf[0] - P.n[0], P.nf[1] - P.n[1])).toBeCloseTo(PE_BRIDGE.run, 3);
  expect(P.nf[0]).toBeLessThan(P.n[0]);   // the north stair comes down westwards (east-padungan-11)
  expect(P.sf[0]).toBeGreaterThan(P.s[0]); // the south one eastwards, away from the side road's mouth
  // feet and piers are off every other road
  const roads = [load('6_2'), d].flatMap((c) => c.roads.filter((r: any) => r.id !== PE_BRIDGE.way && ROAD_TYPES[r.t] !== 'stream').map((r: any) => ({ id: r.id, line: world(c, r.p), hw: (r.rw ?? r.w) / 200 })));
  for (const p of [P.sf, P.nf, ...P.piers]) for (const r of roads) expect(distTo(r.line, p[0], p[1]), `${r.id}`).toBeGreaterThan(r.hw + 0.9);
  // the patch: four points, level between the landings, three walkable deck segments in place of two
  const decksBefore = d.decks.length;
  patchPadunganEastData(d);
  const r = d.roads.find((q: any) => q.id === PE_BRIDGE.way);
  expect(r.p.length).toBe(8);
  expect(r.e.length).toBe(4);
  expect(r.e[1]).toBe(r.e[2]);
  expect((r.e[1] - Math.max(r.e[0], r.e[3])) / 100).toBeCloseTo(PE_BRIDGE.deck, 1);
  expect(d.decks.length).toBe(decksBefore + 7);
  for (const v of r.p) expect(v).toBeGreaterThan(0);
  for (const v of r.p) expect(v).toBeLessThan(25600);
  // patching twice changes nothing more, and with the place off nothing at all
  const once = JSON.stringify(r);
  patchPadunganEastData(d);
  expect(JSON.stringify(d.roads.find((q: any) => q.id === PE_BRIDGE.way))).toBe(once);
  setPadunganEastOff(true);
  const off = load(PE_BRIDGE.key);
  patchPadunganEastData(off);
  expect(off.roads.find((q: any) => q.id === PE_BRIDGE.way).p.length).toBe(6);
});

it('the chunk patch runs with the other corrections', () => {
  on();
  const d = load(PE_BRIDGE.key);
  patchChunkData(d);
  expect(d.roads.find((q: any) => q.id === PE_BRIDGE.way).p.length).toBe(8);
});

it('the mesh: unit normals, nothing underground, inside the budget; the bridge is drawn at every detail level', () => {
  // three.js classes: a child node with type stripping for the mesh modules
  const code = `
    import { readFileSync } from 'node:fs';
    import { setStreetFix } from './src/world/district/streetfix.ts';
    import { GeoBuf } from './src/world/Materials.ts';
    import { buildPadunganEast } from './src/world/district/PadunganEastMesh.ts';
    import { patchPadunganEastData, PE_KEYS } from './src/world/district/padunganEast.ts';
    setStreetFix(true);
    const stat = (buf, y0, y1) => {
      let bad = 0, far = 0;
      for (let i = 0; i < buf.count; i++) {
        const n = Math.hypot(buf.nor[i * 3], buf.nor[i * 3 + 1], buf.nor[i * 3 + 2]);
        if (!(Math.abs(n - 1) < 1e-3)) bad++;
        if (!(buf.pos[i * 3 + 1] >= y0 && buf.pos[i * 3 + 1] <= y1)) far++;
      }
      return { tris: buf.idx.length / 3, bad, far };
    };
    const out = {};
    for (const k of PE_KEYS) {
      const data = JSON.parse(readFileSync('public/data/kuching/chunks/' + k + '.json', 'utf8'));
      patchPadunganEastData(data);
      const solid = new GeoBuf(), paving = new GeoBuf(), far = new GeoBuf(), farPaving = new GeoBuf();
      buildPadunganEast(data, solid, paving, () => 5.3, true);
      buildPadunganEast(data, far, farPaving, () => 5.3, false);
      out[k] = { solid: stat(solid, 5, 20), paving: stat(paving, 5.3, 5.5), far: stat(far, 5, 20), farPaving: farPaving.count };
    }
    console.log(JSON.stringify(out));`;
  const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', '--input-type=module', '-e', code], { cwd: fileURLToPath(new URL('../..', import.meta.url)), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout.trim().split('\n').pop()!);
  let total = 0;
  for (const k of PE_KEYS) {
    for (const part of ['solid', 'paving', 'far']) {
      assert.equal(out[k][part].bad, 0, `${k} ${part}: every vertex has a unit normal`);
      assert.equal(out[k][part].far, 0, `${k} ${part}: nothing below the ground or far above`);
    }
    assert.equal(out[k].farPaving, 0, `${k}: no footpath in a far chunk`);
    total += out[k].solid.tris + out[k].paving.tris;
  }
  // the footbridge is the far chunk's only part, and only in its own chunk
  assert.ok(out[PE_BRIDGE.key].far.tris > 300 && out[PE_BRIDGE.key].far.tris < 1200, `bridge ${out[PE_BRIDGE.key].far.tris} triangles`);
  for (const k of PE_KEYS) if (k !== PE_BRIDGE.key) assert.equal(out[k].far.tris, 0);
  assert.ok(out['7_2'].paving.tris > 20 && out['8_2'].paving.tris > 20, 'the footpath runs through chunks 7_2 and 8_2');
  assert.ok(total > 4000 && total < 11000, `place 12 draws ${total} triangles in four chunks`);
  console.log('padungan east meshes:', JSON.stringify(out));
});
