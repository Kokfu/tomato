// Street fix round 2, place 11: the Cat Column junction and the Great Cat's garden (src/world/district/padunganCats.ts):
// the switch, the chunk patch, the lot table against the mapped blocks, the column's island and the lantern strings
// against the mapped carriageways, the garden's planting, and the meshes' normals and budgets (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import { setM5 } from '../../src/world/district/m5.ts';
import { CAT_COLUMN, carriageways, padunganBoard, padunganLotStyle, padunganSideWall } from '../../src/world/district/padungan.ts';
import { PD_LANTERN_STEP, PD_ROAD } from '../../src/world/district/padunganStreet.ts';
import {
  CT_COLUMN, CT_CONIFERS, CT_GARDEN, CT_ISLAND_N, CT_KAPIT, CT_KAPIT_H, CT_KEYS, CT_LOTS, CT_SIDE_WALLS, ctColumnHeight, ctEnabled,
  ctGardenPlants, ctIsland, ctIxora, ctKapitFront, ctLot, ctSideWall, ctStrings, ctStringsIn, patchCatsData, setCatsFixOff,
} from '../../src/world/district/padunganCats.ts';
import { unitsAlong } from '../../src/world/arch/frontage.ts';
import { CJ_BLOCK } from '../../src/world/district/catJunction.ts';
import type { ChunkData } from '../../src/world/types.ts';

const HAVE_DATA = fs.existsSync('public/data/kuching/chunks/4_0.json');
const chunk = (key: string): ChunkData => JSON.parse(fs.readFileSync(`public/data/kuching/chunks/${key}.json`, 'utf8'));
const on = <T>(f: () => T): T => { try { setStreetFix(true); setM5(true); setCatsFixOff(false); return f(); } finally { setStreetFix(null); setM5(null); setCatsFixOff(null); } };
/** Distance from (x, z) to a polyline of world metres. */
const distTo = (p: number[], x: number, z: number): number => {
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - p[i] - dx * t, z - p[i + 1] - dz * t));
  }
  return best;
};

test('switch: part of the street fix, off under node, and ?ctfix=0 leaves this place out alone', () => {
  assert.equal(ctEnabled(), false, 'no location under node: the street fix is off');
  assert.equal(ctLot(CT_KAPIT, 0, 0), undefined);
  assert.equal(ctSideWall(235473998), -1);
  assert.deepEqual(ctStrings(), []);
  try {
    setStreetFix(true);
    assert.equal(ctEnabled(), true);
    assert.ok(ctLot(CT_KAPIT, 0, 0));
    setCatsFixOff(true);
    assert.equal(ctEnabled(), false);
    assert.equal(ctLot(CT_KAPIT, 0, 0), undefined);
    assert.equal(ctKapitFront(CT_KAPIT, 0), false);
    assert.equal(padunganSideWall(235473998), -1);
    assert.deepEqual(ctStrings(), []);
  } finally { setStreetFix(null); setCatsFixOff(null); }
});

test('chunk patch: only the Kapit Hotel changes, to three storeys; nothing with the place off', { skip: !HAVE_DATA }, () => {
  const raw = chunk('4_0'), off = chunk('4_0');
  patchCatsData(off);
  assert.deepEqual(off, raw, 'off: the chunk is the chunk of before');
  on(() => {
    const d = chunk('4_0');
    patchCatsData(d);
    for (const [i, b] of d.buildings.entries()) {
      // street fix round 3, 2c cuts the white hall out of block CJ_BLOCK (streetfix-cat-junction.test.ts tests that cut)
      if (b.id === CJ_BLOCK) continue;
      if (b.id !== CT_KAPIT) { assert.deepEqual(b, raw.buildings[i]); continue; }
      assert.ok(b.h >= CT_KAPIT_H * 100 && b.h < 1400, `Kapit Hotel ${b.h} cm`);
      assert.equal(b.a!.lv, 3);
      assert.ok(raw.buildings[i].h < b.h, 'it was mapped lower than the photograph shows');
    }
    // other chunks are not touched
    const other = chunk('4_1'), same = chunk('4_1');
    patchCatsData(other);
    assert.deepEqual(other, same);
  });
});

test('lot table: every lot named is a lot of a mapped frontage, and takes the photographed paint', { skip: !HAVE_DATA }, () => on(() => {
  // the hotel is in chunk 4_0, the two blocks south of the junction in 4_1
  const d = chunk('4_0'), blocks = [...d.buildings, ...chunk('4_1').buildings];
  for (const [key, lots] of Object.entries(CT_LOTS)) {
    const [id, edge] = key.split(':').map(Number), b = blocks.find((q) => q.id === id);
    assert.ok(b?.a?.f.includes(edge), `${key}: a frontage edge of a mapped block`);
    const r = b!.r[0], n = r.length / 2, j = (edge + 1) % n, len = Math.hypot(r[j * 2] - r[edge * 2], r[j * 2 + 1] - r[edge * 2 + 1]) / 100;
    const units = unitsAlong(len).n;
    for (const [u, lot] of Object.entries(lots)) {
      assert.ok(+u < units, `${key} lot ${u} of ${units}`);
      const style = padunganLotStyle(id, edge, +u);
      assert.equal(style?.wall, lot.wall, `${key} lot ${u}: the photographed wall paint`);
      assert.equal(style?.upper, lot.upper);
      assert.equal(padunganBoard(id, edge, +u), null, 'no invented signboard on a photographed lot');
    }
  }
  // both faces of the hotel are covered whole
  const k = d.buildings.find((q) => q.id === CT_KAPIT)!;
  for (const edge of [0, 1]) {
    const r = k.r[0], j = (edge + 1) % (r.length / 2), units = unitsAlong(Math.hypot(r[j * 2] - r[edge * 2], r[j * 2 + 1] - r[edge * 2 + 1]) / 100).n;
    assert.equal(Object.keys(CT_LOTS[`${CT_KAPIT}:${edge}`]).length, units, `Kapit edge ${edge}: all ${units} lots`);
    assert.equal(ctKapitFront(CT_KAPIT, edge), true);
  }
  assert.equal(ctKapitFront(CT_KAPIT, 2), false);
  for (const id of Object.keys(CT_SIDE_WALLS)) assert.ok(blocks.some((q) => q.id === +id), `side wall block ${id} is mapped`);
  assert.equal(padunganSideWall(235473998), CT_SIDE_WALLS[235473998]);
  assert.equal(padunganSideWall(1), -1);
}));

test('the column: 9.3 m tall on an island that stays clear of every carriageway, ixora on the island only', { skip: !HAVE_DATA }, () => {
  assert.ok(Math.abs(ctColumnHeight() - 9.3) < 0.05, `${ctColumnHeight()} m`);
  assert.ok(CT_COLUMN.slab > CT_COLUMN.pedestal && CT_COLUMN.blockHalf > CT_COLUMN.shaftR, 'the slab oversails the pedestal, the block the shaft');
  const ways = carriageways(chunk('4_0')), island = ctIsland(CAT_COLUMN.x, CAT_COLUMN.z, ways);
  assert.equal(island.length, CT_ISLAND_N);
  for (const [k, r] of island.entries()) {
    const u = (k / CT_ISLAND_N) * Math.PI * 2, x = CAT_COLUMN.x + Math.cos(u) * r, z = CAT_COLUMN.z + Math.sin(u) * r;
    assert.ok(r <= 6.2);
    if (r > 0) for (const w of ways) assert.ok(distTo(w.p, x, z) >= w.hw + 0.74, `direction ${k}: ${distTo(w.p, x, z).toFixed(2)} m from a ${w.hw} m half carriageway`);
  }
  assert.ok(island.filter((r) => r >= CT_COLUMN.apronR).length >= 12, `the apron fits in most directions: ${island.join(' ')}`);
  const ix = ctIxora(island);
  assert.ok(ix.length >= 4 && ix.length <= 12, `${ix.length} ixora clumps`);
  for (const c of ix) {
    assert.ok(c.d - c.r >= CT_COLUMN.apronR - 0.2 && c.d + c.r <= island[c.k], `clump ${c.k} between the apron and the island's edge`);
    assert.ok(c.r >= 0.5 && c.r <= 0.85);
    const u = (c.k / CT_ISLAND_N) * Math.PI * 2;
    assert.ok(Math.sin(u) <= Math.cos((40 * Math.PI) / 180), 'the south side (the photograph\'s foreground) is open grass');
  }
});

test('lantern strings: across both carriageways, one chunk each, a regular step up to place 4\'s first string', { skip: !HAVE_DATA }, () => on(() => {
  const all = ctStrings();
  assert.ok(all.length >= 5 && all.length <= 9, `${all.length} strings`);
  let n = 0;
  for (const key of CT_KEYS) { const [cx, cz] = key.split('_').map(Number); n += ctStringsIn(cx, cz).length; }
  assert.equal(n, all.length, 'every string is drawn by one of the place\'s chunks');
  const ways = [...carriageways(chunk('4_0')), ...carriageways(chunk('4_1'))];
  for (const [i, s] of all.entries()) {
    const len = Math.hypot(s.bx - s.ax, s.bz - s.az);
    assert.ok(len > 14 && len < 46, `string ${i}: ${len.toFixed(1)} m`);
    assert.ok(s.az < s.bz, 'north end first');
    // it hangs over a road: its middle is on or beside a carriageway, its ends are off every carriageway
    const mx = (s.ax + s.bx) / 2, mz = (s.az + s.bz) / 2;
    assert.ok(ways.some((w) => distTo(w.p, mx, mz) < w.hw + 6), `string ${i}: its middle is over the street`);
    for (const [x, z] of [[s.ax, s.az], [s.bx, s.bz]]) for (const w of ways.filter((q) => q.hw >= PD_ROAD / 2 - 0.5)) assert.ok(distTo(w.p, x, z) > w.hw - 0.05, `string ${i}: an end stands in a carriageway`);
  }
  // the strings along the street keep place 4's step
  const line = all.slice(2);
  for (let i = 1; i < line.length; i++) {
    const d = Math.hypot((line[i].ax + line[i].bx - line[i - 1].ax - line[i - 1].bx) / 2, (line[i].az + line[i].bz - line[i - 1].az - line[i - 1].bz) / 2);
    assert.ok(Math.abs(d - PD_LANTERN_STEP) < 4, `step ${d.toFixed(1)} m`);
  }
}));

test('the garden: plants inside the horseshoe bed, the open front kept clear, the clipped tree in the open', () => {
  const G = CT_GARDEN, plants = ctGardenPlants();
  assert.ok(plants.length >= 30 && plants.length <= 50, `${plants.length} plants`);
  for (const p of plants) {
    const r = Math.hypot(p.a, p.b), u = Math.abs(Math.atan2(p.b, p.a));
    assert.ok(r >= G.r0 && r <= G.r1 + 0.01, `${p.kind} at radius ${r.toFixed(2)}`);
    assert.ok(u >= G.open, `${p.kind} in the open front`);
    assert.ok(p.h > 0.2 && p.h < 3.2 && p.r > 0.1 && p.r < 1.5);
  }
  for (const kind of ['grass', 'ixora', 'shrub', 'dracaena']) assert.ok(plants.some((p) => p.kind === kind), kind);
  // the low plants stand in front of the tall ones
  const mean = (kind: string) => { const l = plants.filter((p) => p.kind === kind); return l.reduce((s, p) => s + Math.hypot(p.a, p.b), 0) / l.length; };
  assert.ok(mean('grass') < mean('ixora') && mean('ixora') < mean('shrub'));
  // the tree: on the cat's right, in the open front, clear of the plinth slab
  assert.ok(G.tree.b > 0 && Math.abs(Math.atan2(G.tree.b, G.tree.a)) < G.open);
  assert.ok(Math.hypot(G.tree.a - G.slab.a1, G.tree.b) > G.tree.r + 0.5);
  assert.equal(CT_CONIFERS.h.length, CT_CONIFERS.n);
});

test('meshes: unit normals, inside the budgets, and a far column of a few boxes', { skip: !HAVE_DATA }, () => {
  // three.js classes: a child node with type stripping for the mesh modules
  const code = `
    import { readFileSync } from 'node:fs';
    import { setStreetFix } from './src/world/district/streetfix.ts';
    import { GeoBuf } from './src/world/Materials.ts';
    import { buildCatsStreet } from './src/world/district/PadunganCatsMesh.ts';
    import { patchCatsData, ctIsland } from './src/world/district/padunganCats.ts';
    import { carriageways } from './src/world/district/padungan.ts';
    import { Model } from './src/world/landmarks/kit.ts';
    import { catColumnPhoto, catColumnPhotoFar, catPink, gateConifers, greatCatGarden } from './src/world/landmarks/padunganCats.ts';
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
    for (const k of ['4_0', '4_1']) {
      const data = JSON.parse(readFileSync('public/data/kuching/chunks/' + k + '.json', 'utf8'));
      patchCatsData(data);
      const buf = new GeoBuf();
      buildCatsStreet(data, buf, () => 3);
      out[k] = stat(buf, 2.9, 15);
    }
    const d = JSON.parse(readFileSync('public/data/kuching/chunks/4_0.json', 'utf8'));
    const near = new Model(), far = new Model(), garden = new Model(), trees = new Model(), pink = new Model();
    let cats = 0;
    catColumnPhoto(near, 80, 243.7, 3, ctIsland(1104.13, 243.7, carriageways(d)), () => { cats++; });
    catColumnPhotoFar(far, 80, 243.7, 3, 12.3);
    greatCatGarden(garden, 3, 1.1, 3.58, (a, b) => 3 + a * 0.02 - b * 0.01);
    gateConifers(trees, 8, 1, () => 3);
    catPink(pink, 3.58, 2.5);
    out.near = stat(near.buf, 2.5, 12.6); out.far = stat(far.buf, 2.5, 12.6); out.garden = stat(garden.buf, 2.4, 8); out.trees = stat(trees.buf, 2.9, 15); out.pink = stat(pink.buf, 3.5, 6.2);
    out.cats = cats;
    console.log(JSON.stringify(out));`;
  const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', '--input-type=module', '-e', code], { cwd: fileURLToPath(new URL('../..', import.meta.url)), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout.trim().split('\n').pop()!);
  for (const k of ['4_0', '4_1', 'near', 'far', 'garden', 'trees', 'pink']) {
    assert.equal(out[k].bad, 0, `${k}: every vertex has a unit normal`);
    assert.equal(out[k].far, 0, `${k}: nothing below the ground or far above`);
  }
  assert.equal(out.cats, 4, 'four cats on the slab');
  assert.ok(out['4_0'].tris > 300 && out['4_0'].tris + out['4_1'].tris < 2600, `street dressing ${out['4_0'].tris} + ${out['4_1'].tris} triangles`);
  assert.ok(out.near.tris < 2000, `column and island ${out.near.tris} triangles (without its cats)`);
  assert.ok(out.far.tris < out.near.tris * 0.2, `far column ${out.far.tris}`);
  assert.ok(out.garden.tris < 2600, `garden ${out.garden.tris}`);
  assert.ok(out.trees.tris < 600, `gate trees ${out.trees.tris}`);
  assert.ok(out.pink.tris >= 6 && out.pink.tris < 20);
  console.log('cats place meshes:', JSON.stringify(out));
});
