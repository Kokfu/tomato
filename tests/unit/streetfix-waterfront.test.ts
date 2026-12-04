// Street fix, place 2: the waterfront kit opposite Main Bazaar (src/world/district/waterfrontKit.ts, WaterfrontKitMesh.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setStreetFix } from '../../src/world/district/streetfix.ts';
import { MB_NORTH, stationOf } from '../../src/world/district/mainBazaar.ts';
import { PAVILION_INSET, WF, WF_HEDGE, WF_MAPPED, WF_PLACED, WF_SIZE, pavilionLayout, pavilionObstacles, wfFrame, wfHedge, wfItems, wfItemsIn, wfObstacles, wfOpen, wfReplaces } from '../../src/world/district/waterfrontKit.ts';
import { propObstacles } from '../../src/world/district/props.ts';

const DATA = fileURLToPath(new URL('../../public/data/kuching', import.meta.url));
const HAVE_DATA = existsSync(`${DATA}/chunks/0_-1.json`);
const chunk = (key: string) => JSON.parse(readFileSync(`${DATA}/chunks/${key}.json`, 'utf8'));
const CHUNKS = ['0_-1', '1_-1', '1_0'];
const on = <T>(f: () => T): T => { setStreetFix(true); try { return f(); } finally { setStreetFix(null); } };

test('waterfront kit: nothing is replaced and nothing collides while the street fix is off', () => {
  for (const id of Object.keys(WF_MAPPED)) assert.equal(wfReplaces(+id), false);
  assert.deepEqual(wfObstacles({ cx: 1, cz: -1 }), []);
  on(() => { for (const id of Object.keys(WF_MAPPED)) assert.equal(wfReplaces(+id), true); assert.equal(wfReplaces(233690737), false); });
});

test('waterfront kit: every placed structure has a size, stands on the river side of the carriageway and clear of the others', () => {
  const items = wfItems();
  assert.equal(items.length, WF_PLACED.length);
  for (const [kind] of WF_PLACED) assert.ok(WF_SIZE[kind], `kind ${kind}`);
  for (const i of items) {
    const n = stationOf(i.x, i.z, MB_NORTH), m = stationOf(i.x, i.z);
    assert.ok(n.d > 5.3 + i.hb && n.d < 24, `kind ${i.kind}: ${n.d.toFixed(1)} m from the river-side carriageway (behind the brick footpath)`);
    assert.ok(m.d > n.d, 'on the river side');
  }
  for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
    const p = items[a], q = items[b];
    assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > Math.max(p.ha, p.hb) + Math.max(q.ha, q.hb) + 0.5, `${a} and ${b} overlap`);
  }
});

test('waterfront kit: the hedge runs behind the brick footpath, with gaps', () => {
  for (let i = 1; i < WF_HEDGE.length; i++) assert.ok(WF_HEDGE[i][0] - WF_HEDGE[i - 1][1] >= 3, 'a way in at least 3 m wide');
  const segs = wfHedge();
  assert.ok(segs.length > 30);
  for (const [x0, z0, x1, z1] of segs) {
    assert.ok(Math.hypot(x1 - x0, z1 - z0) <= 5, 'short pieces, so the hedge follows the bend and the ground');
    const d = stationOf((x0 + x1) / 2, (z0 + z1) / 2, MB_NORTH).d;
    assert.ok(d > 5.5 && d < 6.8, `hedge ${d.toFixed(2)} m from the carriageway centre`);
  }
});

test('waterfront kit: mapped footprints and placed structures', { skip: !HAVE_DATA }, () => {
  const found = new Map<number, { x: number; z: number; ha: number; hb: number; tx: number; tz: number }>();
  let pavRing: number[] | undefined;
  for (const key of CHUNKS) {
    const d = chunk(key), ox = d.cx * 256, oz = d.cz * 256;
    for (const b of d.buildings) if (WF_MAPPED[b.id] !== undefined) {
      const ring = b.r[0].map((v: number, i: number) => (i % 2 ? oz : ox) + v / 100);
      found.set(b.id, wfFrame(ring));
      if (b.id === 236940290) pavRing = ring;
    }
  }
  assert.equal(found.size, Object.keys(WF_MAPPED).length, 'every mapped structure of the kit is in the shipped chunks');
  // sizes the models rely on (half extents along / across the street)
  const pav = found.get(236940290)!, off = found.get(233688666)!, mus = found.get(233689473)!;
  assert.ok(pav.ha > 12 && pav.ha < 15 && pav.hb > 6.5 && pav.hb < 9, `pavilion ${pav.ha.toFixed(1)} x ${pav.hb.toFixed(1)}`);
  assert.ok(Math.abs(off.ha - off.hb) < 0.6 && off.ha > 9 && off.ha < 12, `office ${off.ha.toFixed(1)}`);
  assert.ok(mus.ha > 8 && mus.hb > 8 && mus.ha < 12 && mus.hb < 12, `museum ${mus.ha.toFixed(1)} x ${mus.hb.toFixed(1)}`);
  for (const f of found.values()) assert.ok(Math.abs(Math.hypot(f.tx, f.tz) - 1) < 1e-9);
  // no placed structure stands inside a mapped building footprint (any building of its chunk)
  const inside = (x: number, z: number, r: number[]) => { let c = false; for (let i = 0, j = r.length / 2 - 1; i < r.length / 2; j = i++) { const xi = r[i * 2], zi = r[i * 2 + 1], xj = r[j * 2], zj = r[j * 2 + 1]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
  let placed = 0;
  for (const key of CHUNKS) {
    const d = chunk(key), ox = d.cx * 256, oz = d.cz * 256;
    for (const i of wfItemsIn(d)) {
      placed++;
      for (const b of d.buildings) {
        const r = b.r[0].map((v: number, k: number) => (k % 2 ? oz : ox) + v / 100);
        for (const [a, c] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) assert.equal(inside(i.x + i.tx * i.ha * a - i.tz * i.hb * c, i.z + i.tz * i.ha * a + i.tx * i.hb * c, r), false, `kind ${i.kind} at ${i.x.toFixed(0)}, ${i.z.toFixed(0)} is inside building ${b.id}`);
      }
    }
  }
  assert.equal(placed, WF_PLACED.length, 'every placed structure is in one of the three chunks');
  // collision: the closed kiosks, stalls and the booth block; the open gazebo and pavilion do not
  on(() => {
    // without the buildings only the placed structures are returned
    const placedBoxes = CHUNKS.flatMap((k) => { const d = chunk(k); return wfObstacles({ cx: d.cx, cz: d.cz }); });
    assert.equal(placedBoxes.length, wfItems().filter((i) => i.kind !== WF.gazebo && i.kind !== WF.pagoda).length);
    // the tensile pavilion: its footprint is open, its perimeter columns and the two closed street-side panels block
    assert.equal(wfOpen(236940290), true);
    assert.equal(wfOpen(233688666), false);
    const ring = pavRing!, fr = wfFrame(ring), L = pavilionLayout(fr.ha - PAVILION_INSET, fr.hb - PAVILION_INSET), pv = pavilionObstacles(ring);
    assert.equal(pv.length, 2 * (L.na + 1) + 2 * (L.nb - 1) + 2, `${pv.length} pavilion boxes`);
    const all = CHUNKS.flatMap((k) => wfObstacles(chunk(k)));
    assert.equal(all.length, placedBoxes.length + pv.length);
    for (const o of pv) {
      let w = 0;
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; w = Math.max(w, Math.hypot(o.ring[j * 2] - o.ring[i * 2], o.ring[j * 2 + 1] - o.ring[i * 2 + 1])); }
      assert.ok(w <= L.da, 'no box is wider than one bay');
      for (let i = 0; i < 4; i++) assert.ok(Math.hypot(o.ring[i * 2] - fr.x, o.ring[i * 2 + 1] - fr.z) < Math.hypot(fr.ha, fr.hb) + 0.5, 'on the footprint');
    }
    // the centre of the hall and the middle of every open bay on the river side are free
    const hit = (x: number, z: number) => pv.some((o) => inside(x, z, o.ring));
    assert.equal(hit(fr.x, fr.z), false, 'the middle of the hall is walkable');
    const hb = fr.hb - PAVILION_INSET, ha = fr.ha - PAVILION_INSET;
    let closed = 0;
    for (let i = 0; i < L.na; i++) {
      const a = -ha + (i + 0.5) * L.da;
      assert.equal(hit(fr.x + fr.tx * a + fr.tz * hb, fr.z + fr.tz * a - fr.tx * hb), false, `river-side bay ${i} is open`);
      if (hit(fr.x + fr.tx * a - fr.tz * hb, fr.z + fr.tz * a + fr.tx * hb)) closed++;
    }
    assert.equal(closed, 2, 'two street-side bays are closed by the door panel');
    // the district's prop obstacles carry them
    const d = chunk('1_-1'), n = propObstacles(d).length, mine = wfObstacles(d).length;
    setStreetFix(false);
    assert.equal(propObstacles(d).length, n - mine);
  });
});

// ---- geometry: normals everywhere, finite, a small triangle count ----
const SELF = fileURLToPath(import.meta.url), INNER = process.env.STREETFIX_WF_INNER === '1';
if (!INNER) {
  test('waterfront kit geometry (child node with --experimental-transform-types)', { skip: !HAVE_DATA, timeout: 120000 }, () => {
    const env: Record<string, string | undefined> = { ...process.env, STREETFIX_WF_INNER: '1' };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', SELF], { env, encoding: 'utf8', timeout: 100000, cwd: fileURLToPath(new URL('../..', import.meta.url)) });
    assert.equal(r.error, undefined, `child failed to run: ${r.error}`);
    assert.match(r.stdout, /pass [1-9]/, 'the child ran its tests');
    assert.match(r.stdout, /fail 0/, r.stdout);
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
    console.log(r.stdout.split('\n').filter((l) => l.includes('triangles')).join('\n'));
  });
} else if (HAVE_DATA) {
  const { GeoBuf } = await import('../../src/world/Materials.ts');
  const { buildWaterfrontKit } = await import('../../src/world/district/WaterfrontKitMesh.ts');
  test('waterfront kit: each chunk builds with unit normals and finite positions, under 6,000 triangles', () => {
    let total = 0;
    for (const key of CHUNKS) {
      const buf = new GeoBuf();
      buildWaterfrontKit(chunk(key), buf, (x: number, z: number) => 2 + 0.003 * x + 0.002 * z);
      const tris = buf.idx.length / 3, g = buf.build();
      total += tris;
      assert.ok(tris > 100 && tris < 6000, `${key}: ${tris} triangles`);
      const pos = g!.attributes.position.array, nor = g!.attributes.normal.array;
      for (const v of pos) assert.ok(Number.isFinite(v));
      for (let i = 0; i < nor.length; i += 3) assert.ok(Math.abs(Math.hypot(nor[i], nor[i + 1], nor[i + 2]) - 1) < 0.02, `${key}: normal ${i / 3}`);
      console.log(`  waterfront kit ${key}: ${tris} triangles`);
    }
    assert.ok(total < 12000);
  });
}
