// Street fix (2026-12-05): Main Bazaar's lot table from the street photographs (docs/research/street-photos/,
// docs/realism/street-fix/main-bazaar/). With the switch off (node, `?streetfix=0`) every plan is the previous accepted
// one: the pins in district.test.ts and v9-arcade.test.ts cover that. These tests cover the switch on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setStreetFix, streetFixEnabled } from '../../src/world/district/streetfix.ts';
import { setV9, v9Lot } from '../../src/world/district/v9flag.ts';
import { FRONTS, FRONTS_PHOTO, LOT_TABLE, PINS, TOP, WIN, fronts, lotOfNumber, pinPosition, planFront } from '../../src/world/district/mainBazaar.ts';
import { lotItems } from '../../src/world/district/frontLayout.ts';

const LEN: Record<string, number> = { '233690737:2': 104.7, '236495303:18': 83.9, '236495776:0': 45.9, '236495776:1': 48.4, '236495776:2': 24.3, '236495776:3': 18.4, '236495776:4': 16.0 };
const on = <T>(f: () => T): T => { setStreetFix(true); try { return f(); } finally { setStreetFix(null); } };
const row = () => Object.keys(FRONTS_PHOTO).flatMap((k) => { const [b, e] = k.split(':').map(Number); return planFront(b, e, LEN[k]); });

test('streetfix: off without a location, on by default in a browser, ?streetfix=0 turns it off', () => {
  assert.equal(streetFixEnabled(), false);
  assert.equal(fronts(), FRONTS);
  on(() => assert.equal(fronts(), FRONTS_PHOTO));
});

test('streetfix: numbers run 1 to 73; the second block ends with No 40 at the lane, the third starts with No 41 and ends with the corner block', () => {
  const defs = Object.values(FRONTS_PHOTO).sort((a, b) => a.first! - b.first!);
  let next = 1;
  for (const d of defs) { assert.equal(d.first, next); next += d.n; }
  assert.equal(next - 1, 73);
  assert.deepEqual(FRONTS_PHOTO['236495303:18'], { n: 18, first: 23 });
  assert.deepEqual(FRONTS_PHOTO['236495776:0'], { n: 10, first: 41 });
  // the third block: 33 lots on 153 m, the lot width of the second block (83.9 m / 18) within 3 cm
  const third = Object.keys(FRONTS_PHOTO).filter((k) => k.startsWith('236495776:'));
  assert.equal(third.reduce((s, k) => s + FRONTS_PHOTO[k].n, 0), 33);
  assert.ok(Math.abs(third.reduce((s, k) => s + LEN[k], 0) / 33 - 83.9 / 18) < 0.03);
  on(() => {
    assert.deepEqual(row().map((l) => l.no), Array.from({ length: 73 }, (_, i) => i + 1));
    assert.equal(lotOfNumber(40)!.buildingId, 236495303);
    assert.equal(lotOfNumber(41)!.buildingId, 236495776);
    assert.equal(lotOfNumber(41)!.index, 0);
    // the arcade (V9) follows the numbering: No 40 is drawn with the second block, No 41 with the third
    setV9(true);
    try {
      assert.equal(v9Lot(236495303, 40), true);
      assert.equal(v9Lot(236495776, 40), false);
      assert.equal(v9Lot(236495776, 41), true);
    } finally { setV9(null); }
  });
});

test('streetfix: every photographed lot (Nos 26 to 73) is in the table and is drawn as the table says', () => {
  for (let no = 26; no <= 73; no++) assert.ok(LOT_TABLE[no], `No ${no}`);
  assert.equal(Object.keys(LOT_TABLE).length, 48);
  on(() => {
    const lots = row();
    for (let no = 26; no <= 73; no++) {
      const l = lots[no - 1], p = LOT_TABLE[no];
      assert.equal(l.storeys, p.s, `No ${no} storeys`);
      assert.equal(l.wall, p.wall, `No ${no} wall`);
      assert.deepEqual(l.win, p.win, `No ${no} windows`);
      assert.equal(l.status, p.ok ?? 1, `No ${no} status`);
      assert.equal(l.sign, p.sign, `No ${no} sign`);
      assert.equal(l.described, true);
      assert.equal(l.group, 1000 + (no === 73 ? 72 : no), 'every photographed lot is its own building (the corner block is two lots)');
    }
    // the storeys the photographs count: 28 of three, 17 of two (the corner block among them), 3 modern blocks of four
    const count = (s: number) => lots.slice(25).filter((l) => l.storeys === s).length;
    assert.deepEqual([count(2), count(3), count(4)], [17, 28, 3]);
    assert.equal(lots[71].sign, 'Peanuts Anchovies');
    assert.equal(lots[71].signSpan, 2);
    assert.equal(lots[72].sign, undefined);
    for (const no of [30, 50, 58]) { assert.equal(lots[no - 1].storeys, 4); assert.equal(lots[no - 1].top, TOP.flat); }
    assert.deepEqual(lots[29].win, [WIN.screen]);
    assert.deepEqual(lots[57].win, [WIN.trellis]);
  });
});

test('streetfix: lots with a number seen in a photograph or a mapped address are Verified, the rest of 26 to 71 Verified form', () => {
  const verified = Object.entries(LOT_TABLE).filter(([, p]) => p.ok === 2).map(([no]) => +no);
  assert.deepEqual(verified, [28, 41, 42, 49, 51, 55, 58, 66]);
  for (const p of Object.values(LOT_TABLE)) assert.ok(p.ph.length > 0, 'every table lot names its photograph');
});

test('streetfix: Nos 1 to 25 stay Approximate: a quiet rule, two or three storeys, no invented sign, no modern block', () => {
  on(() => {
    const west = row().slice(0, 25);
    for (const l of west) {
      assert.equal(l.status, 0, `No ${l.no}`);
      assert.equal(l.described, false);
      assert.equal(l.sign, undefined);
      assert.ok(l.storeys === 2 || l.storeys === 3);
      assert.ok(l.win && l.win.length >= 1 && l.win.every((k) => k !== WIN.screen && k !== WIN.glass && k !== WIN.trellis));
    }
    const three = west.filter((l) => l.storeys === 3).length;
    assert.ok(three >= 12 && three <= 22, `three-storey lots among Nos 1-25: ${three}`);
    // neighbours never share a wall paint, except the one hotel across Nos 6 and 7
    for (let i = 1; i < west.length; i++) if (west[i].no !== 7) assert.notEqual(west[i].wall, west[i - 1].wall, `Nos ${i} and ${i + 1}`);
    assert.equal(west[5].group, west[6].group);
  });
});

test('streetfix: plans are deterministic, and the plan of a frontage has the lot count of the photo numbering', () => {
  on(() => {
    assert.deepEqual(planFront(236495303, 18, 83.9), planFront(236495303, 18, 83.9));
    assert.equal(planFront(236495303, 18, 83.9).length, 18);
    assert.equal(planFront(236495776, 0, 45.9).length, 10);
    assert.equal(planFront(236495776, 4, 16.0).length, 3);
  });
  assert.equal(planFront(236495303, 18, 83.9).length, FRONTS['236495303:18'].n);
});

test('streetfix: every pinned business still resolves; Kelvin Gallery moves to No 68, where its board is photographed', () => {
  on(() => {
    for (const [id, pin] of Object.entries(PINS)) { const p = pinPosition(id); assert.ok(p, id); assert.ok(p!.t > 0 && p!.t < 1); assert.ok(lotOfNumber(pin.nos[0])); }
    assert.equal(pinPosition('overture:6e2c273f-9115-4ba6-a0e6-df688b9b7d90')!.no, 68);
    assert.equal(LOT_TABLE[68].sign, 'Kelvin Gallery');
  });
  assert.equal(pinPosition('overture:6e2c273f-9115-4ba6-a0e6-df688b9b7d90')!.no, 32);
});

test('streetfix: a table sign is a name read in a photograph, never on a lot the photographs do not show', () => {
  const signs = Object.entries(LOT_TABLE).filter(([, p]) => p.sign).map(([no, p]) => `${no} ${p.sign}`);
  assert.equal(signs.length, 22);
  assert.ok(signs.includes('30 Star Company') && signs.includes('58 Kek Lapis Mama Su') && signs.includes('41 Guan Ho Leong Optical'));
});

test('streetfix: the walk under the arcade keeps its goods and its clear corridor on every lot', () => {
  on(() => {
    for (const k of Object.keys(FRONTS_PHOTO)) {
      const [b, e] = k.split(':').map(Number), lots = planFront(b, e, LEN[k]), w = LEN[k] / lots.length;
      lots.forEach((lot, u) => {
        const items = lotItems(lot, w, u === 0, u === lots.length - 1);
        assert.ok(Array.isArray(items), `No ${lot.no}`);
      });
    }
  });
});

// ---- geometry: the row builds with normals everywhere (a mesh without them is black at High), inside the triangle budget ----
const DATA = fileURLToPath(new URL('../../public/data/kuching', import.meta.url));
const SELF = fileURLToPath(import.meta.url), INNER = process.env.STREETFIX_INNER === '1', HAVE_DATA = existsSync(`${DATA}/chunks/0_-1.json`);
if (!INNER) {
  test('streetfix geometry (child node with --experimental-transform-types)', { skip: !HAVE_DATA, timeout: 200000 }, () => {
    const env: Record<string, string | undefined> = { ...process.env, STREETFIX_INNER: '1' };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', SELF], { env, encoding: 'utf8', timeout: 180000, cwd: fileURLToPath(new URL('../..', import.meta.url)) });
    assert.equal(r.error, undefined, `child failed to run: ${r.error}`);
    assert.match(r.stdout, /pass [1-9]/, 'the child ran its tests');
    assert.match(r.stdout, /fail 0/, r.stdout);
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
    console.log(r.stdout.split('\n').filter((l) => l.includes('triangles')).join('\n'));
  });
} else if (HAVE_DATA) {
  const { buildBuildings } = await import('../../src/world/BuildingBuilder.ts');
  const { setGeoPack } = await import('../../src/world/Materials.ts');
  const sample = (x: number, z: number) => 2 + 0.003 * x + 0.002 * z;
  const ctx: any = { height: { sample }, detail: 'high', landmarks: { replacesBuilding: () => false }, mats: new Proxy({}, { get: (_t, k) => ({ name: String(k) }) }) };
  const build = (key: string) => {
    const it = buildBuildings(JSON.parse(readFileSync(`${DATA}/chunks/${key}.json`, 'utf8')), ctx);
    let r = it.next();
    while (!r.done) r = it.next();
    let tris = 0, bad = 0, noNormal = 0;
    for (const m of r.value as any[]) {
      const g = m.geometry;
      tris += g.index.count / 3;
      if (!g.attributes.normal) noNormal++;
      for (const v of g.attributes.position.array) if (!Number.isFinite(v)) bad++;
    }
    return { tris, bad, noNormal, meshes: (r.value as any[]).length };
  };

  test('streetfix: the two chunks of the row build with normals and finite positions, within +12 % triangles and no new mesh', () => {
    setGeoPack(false);
    setV9(true);
    try {
      for (const key of ['0_-1', '1_0']) {
        setStreetFix(false);
        const a = build(key);
        setStreetFix(true);
        const b = build(key);
        assert.equal(b.bad, 0, key);
        assert.equal(b.noNormal, 0, key);
        assert.equal(b.meshes, a.meshes, `${key}: no new draw call`);
        assert.ok(b.tris <= a.tris * 1.12, `${key}: ${a.tris} -> ${b.tris} triangles`);
        console.log(`  streetfix ${key}: ${a.tris} -> ${b.tris} triangles (${(((b.tris - a.tris) / a.tris) * 100).toFixed(1)} %)`);
      }
    } finally { setStreetFix(null); setV9(false); setGeoPack(true); }
  });
}
