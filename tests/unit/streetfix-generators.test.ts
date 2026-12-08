// Street fix, place 5: the two generator fixes for the west, the north bank and the south (node --test).
// - `shoprows`: every generic shophouse block's street walls are drawn lot by lot (arch/frontageRow.ts, far rule)
// - `bwkerb`: the kerbs of trunk, primary and secondary roads are painted white with black blocks (StreetEdges.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { GeoBuf } from '../../src/world/Materials.ts';
import { streetEdges, kampungBars, KERB_H } from '../../src/world/StreetEdges.ts';
import type { Sample, Offsets } from '../../src/world/StreetEdges.ts';
import { ROAD_TYPES } from '../../src/world/types.ts';
import type { RoadData, RoadType, ChunkData } from '../../src/world/types.ts';
import { bwKerbEnabled, setBwKerb, setShopRows, shopRowsEnabled } from '../../src/world/district/streetfix.ts';
import { parseFlags } from '../../src/flags.ts';
import { FRONTAGE, canopyDepth, lotsAlong, streetFrontage } from '../../src/world/arch/frontageRow.ts';
import { typedBuildings } from '../../src/world/arch/buildingType.ts';

const D = 'public/data/kuching/chunks/';
const HAVE_DATA = existsSync(`${D}-4_2.json`);
const chunk = (k: string): ChunkData => JSON.parse(readFileSync(`${D}${k}.json`, 'utf8'));

test('flags: off without a page, on by default in a page, each with its own switch; the overrides win', () => {
  assert.equal(shopRowsEnabled(), false);
  assert.equal(bwKerbEnabled(), false);
  assert.deepEqual([parseFlags('').shoprows, parseFlags('').bwkerb], [true, true]);
  assert.deepEqual([parseFlags('?shoprows=0').shoprows, parseFlags('?shoprows=0').bwkerb], [false, true]);
  assert.deepEqual([parseFlags('?bwkerb=0').shoprows, parseFlags('?bwkerb=0').bwkerb], [true, false]);
  setShopRows(true); setBwKerb(true);
  assert.equal(shopRowsEnabled() && bwKerbEnabled(), true);
  setShopRows(null); setBwKerb(null);
  assert.equal(shopRowsEnabled() || bwKerbEnabled(), false);
});

// ---- bwkerb: the harness of street-edges.test.ts (a straight road running east, far from the hand-built streets) ----
const pts: Sample[] = [0, 6, 12, 18, 24, 30, 36, 42, 48].map((x) => ({ x, z: 100, y: 0.06 }));
const offsets = (d: number): Offsets => pts.map((p) => ({ lx: p.x, lz: p.z + d, rx: p.x, rz: p.z - d }));
const road = (type: RoadType, w: number): RoadData => ({ t: ROAD_TYPES.indexOf(type), w: w * 100, p: [0, 10000, 4800, 10000], f: 0, id: 77 });
const ctx = (quality: 'low' | 'medium', detail: 'high' | 'low' = 'high') => ({ quality: { name: quality }, detail, height: { sample: () => 0 }, collision: { inWater: () => false, insideBuilding: () => false, insideStructure: () => false } }) as never;
const edges = (type: RoadType, w: number, on: boolean, quality: 'low' | 'medium' = 'medium', detail: 'high' | 'low' = 'high') => {
  setBwKerb(on);
  const out = { floor: new GeoBuf(), paving: new GeoBuf(), solid: new GeoBuf() };
  streetEdges(road(type, w), type, pts, w / 2, 5000, 5000, ctx(quality, detail), out, offsets, () => false);
  setBwKerb(null);
  return out;
};
const tris = (b: GeoBuf) => b.idx.length / 3;
/** Vertices of a colour (r, g, b within 0.02), as [x, y, z]. */
const ofColour = (b: GeoBuf, hex: number): number[][] => {
  const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, bl = (hex & 255) / 255, lin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const out: number[][] = [];
  for (let i = 0; i < b.col.length; i += 3) {
    const near = (a: number, c: number) => Math.abs(a - c) < 0.02 || Math.abs(a - lin(c)) < 0.02;
    if (near(b.col[i], r) && near(b.col[i + 1], g) && near(b.col[i + 2], bl)) out.push([b.pos[i], b.pos[i + 1], b.pos[i + 2]]);
  }
  return out;
};

test('bwkerb: a main road\'s kerb is white with black blocks on both sides; path, drain and heights are as before', () => {
  for (const type of ['trunk', 'primary', 'secondary'] as RoadType[]) {
    const off = edges(type, 9, false), on = edges(type, 9, true);
    assert.deepEqual(on.paving.pos, off.paving.pos, `${type}: the footpath is unchanged`);
    assert.deepEqual(on.floor.pos, off.floor.pos, `${type}: the drain is unchanged`);
    const black = ofColour(on.solid, 0x2c2d2e), white = ofColour(on.solid, 0xdedbd0);
    assert.equal(ofColour(off.solid, 0x2c2d2e).length, 0, `${type}: no black blocks without the flag`);
    assert.ok(black.length >= 2 * 8 * 19, `${type}: ${black.length} block vertices (48 m, a block every 2.4 m, both sides)`);
    assert.ok(white.length > 0, `${type}: white kerb`);
    // every block lies on the kerb stone: within 0.17 m outside the carriageway edge (4.5 m from the centre), no higher than the kerb
    for (const [, y, z] of black) { const d = Math.abs(z - 100) - 4.5; assert.ok(d > -0.01 && d < 0.17 && y <= KERB_H + 0.005, `${type}: block at ${d.toFixed(3)} m, ${y.toFixed(3)} m high`); }
    assert.ok(black.some((p) => p[2] > 100) && black.some((p) => p[2] < 100), `${type}: both sides`);
    // 4 triangles a block; nothing else is added
    assert.equal(tris(on.solid) - tris(off.solid), (black.length / 8) * 4, `${type}: triangles`);
    for (let i = 0; i < on.solid.nor.length; i += 3) assert.ok(Math.abs(Math.hypot(on.solid.nor[i], on.solid.nor[i + 1], on.solid.nor[i + 2]) - 1) < 1e-6, 'unit normals');
  }
});

test('bwkerb: smaller roads are untouched', () => {
  for (const [type, w, q] of [['tertiary', 7, 'medium'], ['residential', 6, 'medium'], ['service', 4, 'medium'], ['tertiary', 7, 'low']] as [RoadType, number, 'low' | 'medium'][]) {
    const off = edges(type, w, false, q), on = edges(type, w, true, q);
    assert.deepEqual(on.solid.pos, off.solid.pos, `${type} ${q}`);
    assert.deepEqual(on.solid.col, off.solid.col, `${type} ${q}`);
  }
});

test('kampung bars: groups of five yellow bars on one half of the lane, none on a short lane', () => {
  const long: Sample[] = Array.from({ length: 41 }, (_, i) => ({ x: i * 6, z: 100, y: 0.06 })), r = road('residential', 6);
  const m = new GeoBuf();
  kampungBars(r, long, 3, m, long.map(() => [0.06, 0.06]));
  const bars = m.idx.length / 6;
  assert.ok(bars % 5 === 0 && bars >= 15 && bars <= 35, `${bars} bars on 240 m`);
  for (let i = 0; i < m.pos.length; i += 12) {
    // each bar: within the lane, 0.35 m short of the edge, on one side of the centre line, over the surface
    const zs = [0, 3, 6, 9].map((k) => m.pos[i + k + 2] - 100);
    assert.ok(zs.every((z) => Math.abs(z) <= 2.65 + 1e-6) && (zs.every((z) => z >= 0.14) || zs.every((z) => z <= -0.14)), `bar at ${zs.map((z) => z.toFixed(2))}`);
    assert.ok(m.pos[i + 1] > 0.06, 'over the lane');
  }
  assert.ok(ofColour(m, 0xe9bf2f).length === m.pos.length / 3, 'all yellow');
  const short = new GeoBuf();
  kampungBars(r, pts.slice(0, 5), 3, short, pts.slice(0, 5).map(() => [0, 0]));
  assert.equal(short.idx.length, 0, 'none on 24 m');
});

test('bwkerb on the Low preset: blocks in near chunks as on Medium, a white kerb alone in far chunks', () => {
  const black = (b: GeoBuf) => ofColour(b, 0x2c2d2e).length, white = (b: GeoBuf) => ofColour(b, 0xdedbd0).length;
  const med = edges('primary', 9, true, 'medium'), near = edges('primary', 9, true, 'low', 'high'), far = edges('primary', 9, true, 'low', 'low');
  const offNear = edges('primary', 9, false, 'low', 'high'), offFar = edges('primary', 9, false, 'low', 'low');
  assert.equal(black(offNear.solid), 0, 'no blocks without the flag');
  assert.equal(white(offNear.solid), 0, 'a plain kerb without the flag');
  assert.equal(black(near.solid), black(med.solid), 'near: the same blocks as Medium');
  assert.equal(tris(near.solid) - tris(offNear.solid), (black(near.solid) / 8) * 4, 'near: 4 triangles a block, nothing else');
  assert.equal(black(far.solid), 0, 'far: no blocks');
  assert.ok(white(far.solid) > 0, 'far: white kerb');
  assert.deepEqual(far.solid.pos, offFar.solid.pos, 'far: the geometry is unchanged');
});

// ---- shoprows ----
test('shoprows: the far rule takes a row across its forecourt or on a mapped lane; the phase-2 rule is as before', { skip: !HAVE_DATA }, () => {
  const d = chunk('-4_2'), ox = d.cx * 256, oz = d.cz * 256;
  // the painted three-storey row of Jalan Satok (street-photos west-satok-east-02): a machine-detected footprint whose
  // north wall the map puts on a service lane
  const b = d.buildings.find((x) => x.id === 4617738473372164)!;
  const ring = b.r[0].map((v) => v / 100);
  const near = streetFrontage(ring, d, ox, oz), far = streetFrontage(ring, d, ox, oz, FRONTAGE.farReach);
  assert.equal(near.has(1), false, 'phase 2 leaves the wall plain');
  assert.equal(far.has(1), true, 'the far rule paints it lot by lot');
  assert.equal(canopyDepth(far.get(1)!), 0, 'with no room it gets no canopy');
  for (const [e, room] of near) assert.equal(far.get(e), room, `edge ${e}: same room under both rules`);
  // over three chunks: every far street wall keeps its canopy short of the carriageway; the far rule finds at least as many lots
  let lotsNear = 0, lotsFar = 0;
  for (const k of ['-4_2', '-5_21', '-4_3']) {
    const c = chunk(k), typed = typedBuildings(c);
    for (const bb of c.buildings) {
      if (typed.get(bb.id)?.type !== 'shophouse') continue;
      const r = bb.r[0].map((v) => v / 100), n = r.length / 2;
      const len = (e: number) => { const j = (e + 1) % n; return Math.hypot(r[j * 2] - r[e * 2], r[j * 2 + 1] - r[e * 2 + 1]); };
      for (const [e] of streetFrontage(r, c, c.cx * 256, c.cz * 256)) lotsNear += lotsAlong(len(e), FRONTAGE.shopLot).count;
      for (const [e, room] of streetFrontage(r, c, c.cx * 256, c.cz * 256, FRONTAGE.farReach)) {
        lotsFar += lotsAlong(len(e), FRONTAGE.shopLot).count;
        const depth = canopyDepth(room);
        assert.ok(depth === 0 || (depth >= FRONTAGE.minDepth && depth <= room - FRONTAGE.kerbGap + 1e-9), `${k} ${bb.id}:${e} canopy ${depth} m in ${room} m`);
      }
    }
  }
  assert.ok(lotsFar > lotsNear && lotsFar > 600, `${lotsNear} lots by the phase-2 rule, ${lotsFar} by the far rule`);
});

test('shoprows: near chunks gain lots inside the budget, far chunks are identical, off is the build before', { skip: !HAVE_DATA }, () => {
  const out = execFileSync(process.execPath, ['--experimental-transform-types', '--no-warnings', 'tests/unit/streetfix/rows-geometry.ts'], { encoding: 'utf8', maxBuffer: 64 << 20 });
  const line = out.split(String.fromCharCode(10)).find((l) => l.startsWith('ROWSGEOM '));
  assert.ok(line, 'helper printed no result');
  const rows = JSON.parse(line.slice(9)) as { k: string; nearOff: { tris: number; sum: number }; nearOn: { tris: number }; farOff: { tris: number; sum: number }; farOn: { tris: number; sum: number } }[];
  for (const r of rows) {
    assert.deepEqual(r.farOn, r.farOff, `${r.k}: far chunks are not touched`);
    assert.ok(r.nearOn.tris > r.nearOff.tris, `${r.k}: lots are drawn`);
    // budget: no more than 6,500 triangles a chunk in the densest shop districts (the generic buildings are 2-3,000)
    assert.ok(r.nearOn.tris - r.nearOff.tris < 6500, `${r.k}: +${r.nearOn.tris - r.nearOff.tris} triangles`);
  }
  console.log('shop rows, building triangles near (off -> on):', rows.map((r) => `${r.k} ${r.nearOff.tris} -> ${r.nearOn.tris}`).join(', '));
});
