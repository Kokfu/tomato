// MAP-REALISM-03 phase 1 (?realmap): measured land cover and district roof palettes (node --test).
// - the `lc` grid: encoding, the pilot rectangle only, identical nodes on shared chunk edges (no seams by construction)
// - geography, roads, navigation and collision inputs are the committed ones; one verified building display name changed
// - roofs: deterministic, only colours / surface kind change (geometry identical flag on and off), shares by district
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { FURN, type ChunkData } from '../../src/world/types.ts';
import { LC_AREA, LC_NODES, LC_N, classOf, decodeLandCover, encodeLandCover, quantNode, setRealMap, realMapEnabled, treeTone } from '../../src/world/landcover.ts';
import { pickRoof, roofDistrict, ROOF_TABLE, type RoofMaterial } from '../../src/world/arch/roofPalette.ts';
import { typedBuildings } from '../../src/world/arch/buildingType.ts';
import { CHUNK_SIZE } from '../../src/world/config.ts';

const D = 'public/data/kuching/';
const chunk = (k: string): ChunkData => JSON.parse(readFileSync(`${D}chunks/${k}.json`, 'utf8'));
const inArea = (cx: number, cz: number) => cx >= LC_AREA[0] && cx <= LC_AREA[2] && cz >= LC_AREA[1] && cz <= LC_AREA[3];

test('flag: off without a page, on by default in a page, ?realmap=0 off; override wins', async () => {
  const { parseFlags } = await import('../../src/flags.ts');
  assert.equal(realMapEnabled(), false);
  assert.equal(parseFlags('').realmap, true);
  assert.equal(parseFlags('?realmap=0').realmap, false);
  setRealMap(true); assert.equal(realMapEnabled(), true);
  setRealMap(null); assert.equal(realMapEnabled(), false);
});

test('lc encoding round-trips and rejects a wrong length', () => {
  const nodes = Array.from({ length: LC_NODES * LC_NODES }, (_, k) => quantNode((k % 16) / 15, ((k >> 4) % 16) / 15, (k % 8) / 7, k % 5 === 0));
  const back = decodeLandCover(encodeLandCover(nodes))!;
  assert.deepEqual(back, nodes);
  assert.equal(decodeLandCover('AA'), null);
  assert.equal(decodeLandCover(undefined), null);
});

test('lc is in exactly the chunks of LC_AREA; shared edges carry identical nodes', () => {
  const withLc = new Map<string, ReturnType<typeof decodeLandCover>>();
  let inside = 0;
  for (const f of readdirSync(`${D}chunks`)) {
    const d = chunk(f.replace('.json', ''));
    if (inArea(d.cx, d.cz)) inside++;
    if (d.lc) { assert.ok(inArea(d.cx, d.cz), `lc outside the area: ${f}`); withLc.set(`${d.cx}_${d.cz}`, decodeLandCover(d.lc)); }
  }
  assert.equal(withLc.size, inside);
  assert.ok(inside >= 100);
  let edges = 0;
  for (const [k, n] of withLc) {
    assert.ok(n, `${k} lc does not decode`);
    const [cx, cz] = k.split('_').map(Number), east = withLc.get(`${cx + 1}_${cz}`), south = withLc.get(`${cx}_${cz + 1}`);
    for (let j = 0; j <= LC_N; j++) if (east) { assert.deepEqual(n![j * LC_NODES + LC_N], east[j * LC_NODES], `${k} east edge node ${j}`); }
    for (let i = 0; i <= LC_N; i++) if (south) { assert.deepEqual(n![LC_N * LC_NODES + i], south[i], `${k} south edge node ${i}`); }
    edges += (east ? 1 : 0) + (south ? 1 : 0);
  }
  assert.ok(edges >= 180, `edges ${edges}`);
});

test('pilot land cover: woodland, grass and built all present; the north bank is greener than the old town', () => {
  const share = (k: string) => {
    const n = decodeLandCover(chunk(k).lc)!, c: Record<string, number> = {};
    for (const x of n) c[classOf(x)] = (c[classOf(x)] ?? 0) + 1 / n.length;
    return c;
  };
  const north = share('2_-2'), old = share('0_0');
  assert.ok((north.woodland ?? 0) > 0.25, `north bank woodland ${north.woodland}`);
  assert.ok((old.built ?? 0) > (north.built ?? 0), 'old town more built than the north-bank woods');
  assert.ok((old.woodland ?? 0) < 0.15);
});

test('chunk files: every changed chunk file differs from the baseline (0e807e6) only in `lc` and the Wisma Elica display name', () => {
  let names: string[];
  try { names = execFileSync('git', ['diff', '--name-only', '0e807e6', '--', `${D}chunks`], { encoding: 'utf8' }).split(String.fromCharCode(10)).filter(Boolean); } catch { return; } // shallow clone
  assert.ok(names.length > 0);
  for (const f of names) {
    const now = JSON.parse(readFileSync(f, 'utf8')) as ChunkData;
    const base = JSON.parse(execFileSync('git', ['show', `0e807e6:${f}`], { encoding: 'utf8', maxBuffer: 1 << 26 }));
    delete now.lc;
    if (f === D + 'chunks/2_24.json') {
      const n = now.buildings.find(b => b.id === 234063601)?.n;
      assert.ok(n !== undefined);
      assert.equal(now.names[n], 'Wisma Elica');
      assert.equal(base.names[n], 'Century Kuching Hotel');
      assert.deepEqual(now.buildings.filter(b => b.n === n).map(b => b.id), [234063601]);
      assert.ok(now.roads.every(r => r.n !== n));
      const furn = now.furn ?? [];
      for (let i = 0; i < furn.length; i += 5) {
        if (furn[i] === FURN.sign) assert.notEqual(furn[i + 4], n);
      }
      now.names[n] = base.names[n];
    }
    assert.deepEqual(now, base, `${f}: a field other than land cover or the exact building alias changed`);
  }
});

test('roofs: deterministic, null for worship / colonial, and the district shares hold over the whole city', () => {
  assert.deepEqual(pickRoof('house', 100, 100, 12345), pickRoof('house', 100, 100, 12345));
  assert.equal(pickRoof('worship', 0, 0, 1), null);
  assert.equal(pickRoof('colonial', 0, 0, 1), null);
  assert.equal(roofDistrict(100, 100), 'oldtown');
  assert.equal(roofDistrict(1100, 300), 'padungan');
  assert.equal(roofDistrict(0, -500), 'northbank');
  assert.equal(roofDistrict(0, 3000), 'suburbs');
  // every typed building of a sample of chunks: the drawn material shares follow the table within a few points
  const tally: Record<string, Record<string, number>> = {};
  for (const k of ['0_10', '1_10', '-2_8', '3_12', '-1_-3', '0_-3', '-2_-3']) {
    let d: ChunkData; try { d = chunk(k); } catch { continue; }
    for (const [, t] of typedBuildings(d)) {
      const x = d.cx * CHUNK_SIZE + t.fp.cx, z = d.cz * CHUNK_SIZE + t.fp.cz, r = pickRoof(t.type, x, z, t.hash);
      if (!r || (t.type !== 'house' && t.type !== 'terrace')) continue;
      const key = roofDistrict(x, z);
      (tally[key] ??= {})[r.material] = (tally[key][r.material] ?? 0) + 1;
    }
  }
  for (const [district, counts] of Object.entries(tally)) {
    const n = Object.values(counts).reduce((s, v) => s + v, 0);
    if (n < 150) continue;
    const want = ROOF_TABLE[district as keyof typeof ROOF_TABLE].pitchedHome, total = Object.values(want).reduce((s, v) => s + (v ?? 0), 0);
    for (const [m, w] of Object.entries(want) as [RoofMaterial, number][]) {
      const got = (counts[m] ?? 0) / n, exp = w / total;
      assert.ok(Math.abs(got - exp) < 0.06 + 2 * Math.sqrt((exp * (1 - exp)) / n), `${district} ${m}: ${got.toFixed(3)} vs ${exp.toFixed(3)} (n ${n})`);
    }
  }
  assert.ok(Object.keys(tally).length >= 2);
});

test('trees: toned only in chunks with land cover and only with the flag', () => {
  assert.equal(treeTone('xx'), null);
  setRealMap(true);
  assert.ok(treeTone('xx'));
  assert.equal(treeTone(undefined), null);
  setRealMap(null);
});

// ---- geometry: the flag changes colours and the roof surface code only (child process: the builders need
// --experimental-transform-types, as in c1-flag.test.ts) ----
test('buildings: identical positions and indices with the flag on and off (pilot and suburb chunk); colours differ', () => {
  const out = execFileSync(process.execPath, ['--experimental-transform-types', '--no-warnings', 'tests/unit/map3/geometry.ts'], { encoding: 'utf8', maxBuffer: 64 << 20 });
  const line = out.split(String.fromCharCode(10)).find((l) => l.startsWith('MAP3GEOM '));
  assert.ok(line, 'helper printed no result');
  for (const r of JSON.parse(line.slice(9))) {
    assert.equal(r.verts.on, r.verts.off, `${r.k} vertex count`);
    assert.equal(r.idxSame, true, `${r.k} indices`);
    assert.equal(r.maxMove, 0, `${r.k} positions moved`);
    assert.equal(r.colSame, false, `${r.k} roof colours should change`);
    assert.ok(r.verts.on > 1000, `${r.k} has buildings`);
  }
});

// ---- phase 2: street frontage (arch/frontageRow.ts) ----
test('collision: inside-building and water samples of pilot and experiment chunks are identical with the flag on and off', () => {
  const out = execFileSync(process.execPath, ['--experimental-transform-types', '--no-warnings', 'tests/unit/map3/collision.ts'], { encoding: 'utf8', maxBuffer: 64 << 20 });
  const line = out.split(String.fromCharCode(10)).find((l) => l.startsWith('MAP3COLL '));
  assert.ok(line, 'helper printed no result');
  const r = JSON.parse(line.slice(9));
  assert.equal(r.on, r.off);
});

test('frontage: only in the experiment area and with the flag; canopies stop short of every carriageway', async () => {
  const { inFrontageExperiment, streetFrontage, canopyDepth, lotsAlong, FRONTAGE, FRONTAGE_AREAS } = await import('../../src/world/arch/frontageRow.ts');
  const { setRoads } = await import('../../src/world/roadsFlag.ts');
  const a = FRONTAGE_AREAS[0], cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2;
  assert.equal(inFrontageExperiment(cx, cz), false, 'flag off');
  setRealMap(true); setRoads(true);
  try {
    assert.equal(inFrontageExperiment(cx, cz), true);
    assert.equal(inFrontageExperiment(0, 0), false);
    let walls = 0, canopies = 0;
    for (const k of ['4_2', '4_3', '5_2', '5_3']) {
      const d = chunk(k), ox = d.cx * CHUNK_SIZE, oz = d.cz * CHUNK_SIZE;
      for (const [id, t] of typedBuildings(d)) {
        if ((t.type !== 'shophouse' && t.type !== 'terrace') || !inFrontageExperiment(ox + t.fp.cx, oz + t.fp.cz)) continue;
        const b = d.buildings.find((x) => x.id === id)!;
        for (const [, room] of streetFrontage(b.r[0].map((v) => v / 100), d, ox, oz)) {
          walls++;
          assert.ok(room >= FRONTAGE.minRoom, `room ${room}`);
          const dep = canopyDepth(room);
          if (dep) { canopies++; assert.ok(dep <= room - FRONTAGE.kerbGap + 1e-9 && dep <= FRONTAGE.maxDepth); }
        }
      }
    }
    assert.ok(walls >= 20 && canopies >= 10, `walls ${walls}, canopies ${canopies}`);
    assert.deepEqual(lotsAlong(26, 5.2), { count: 5, width: 5.2 });
    assert.equal(canopyDepth(1.2), 0);
  } finally { setRealMap(null); setRoads(null); }
});
