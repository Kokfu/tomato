// Street fix round 4: `signs2`, the signboards' second pass (arch/ShopSigns2.ts, ShopSigns2Mesh.ts) (node --test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLADE_CELLS, LAYOUTS, LIT, MALL_CELLS, NAME_CELLS, ROWS2, SIDE_CELLS, SIGN2, bladeCell, mallCell, mallSign, nameCell, planSigns2, planTerrace, sideCell } from '../../src/world/arch/ShopSigns2.ts';
import type { Cell, Sign2 } from '../../src/world/arch/ShopSigns2.ts';
import { shopSigns2, terraceSigns, mallBox } from '../../src/world/arch/ShopSigns2Mesh.ts';
import { GeoBuf } from '../../src/world/Materials.ts';
import { ROW, ROWS } from '../../src/world/arch/CityAtlas.ts';
import { hash3 } from '../../src/world/arch/frontage.ts';
import { setGenFlag, setShopRows, signs2Enabled, signs2Part } from '../../src/world/district/streetfix.ts';
import { LAB_FLAGS, parseFlags } from '../../src/flags.ts';

const row = (i: number, count = 10, storeys = 3): Sign2[] => planSigns2(count, 5.2, (q) => hash3(1000 + i, 77, q), storeys);
const rows = (n: number, count = 10, storeys = 3): Sign2[][] => Array.from({ length: n }, (_, i) => row(i, count, storeys));

test('flag: on by default in a page, off without one, needs signs and shoprows; the atlas keeps its 23 rows when off', () => {
  assert.ok((LAB_FLAGS as readonly string[]).includes('signs2'));
  assert.equal(parseFlags('?signs2=0').signs2, false);
  assert.equal(parseFlags('?signs2=1').signs2, true);
  assert.equal(signs2Enabled(), false);
  assert.equal(ROWS, 23);
  setGenFlag('signs2', true);
  assert.equal(signs2Enabled(), false, 'alone it does nothing');
  setGenFlag('signs', true); setShopRows(true);
  assert.equal(signs2Enabled(), true);
  assert.equal(signs2Part('mall'), true);
  assert.equal(signs2Part('terrace'), false, 'the blind judges preferred the bare house fronts');
  setGenFlag('signs', null); setGenFlag('signs2', null); setShopRows(null);
  assert.equal(signs2Part('mall'), false);
});

test('cells: inside the atlas, none overlap, none touch a wall row', () => {
  const all: Cell[] = [...Array.from({ length: NAME_CELLS }, (_, i) => nameCell(i)), ...Array.from({ length: SIDE_CELLS }, (_, i) => sideCell(i)),
    ...Array.from({ length: BLADE_CELLS }, (_, i) => bladeCell(i)), ...Array.from({ length: MALL_CELLS }, (_, i) => mallCell(i))];
  for (const [u0, u1, vf, vh] of all) {
    assert.ok(u0 >= 0 && u1 <= 1 && u1 > u0 && vh >= 0 && vf <= 1 && vf > vh);
    const top = Math.floor(vh * ROWS2), foot = Math.floor(vf * ROWS2);
    for (let r = top; r <= foot; r++) assert.ok(r === ROW.signA || r === ROW.signB || r > ROW.shopGroundBare, `row ${r} belongs to a wall`);
  }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    assert.ok(a[1] <= b[0] || b[1] <= a[0] || a[2] <= b[3] || b[2] <= a[3], `cells ${i} and ${j} overlap`);
  }
});

test('plan: deterministic; one board a lot; pieces fill the board; neighbours never carry the same name', () => {
  assert.deepEqual(rows(3), rows(3));
  let pairs = 0, next = 0, again = 0, stacks = 0, twice = 0;
  for (const plan of rows(400)) {
    const used = new Map<number, Sign2>();
    for (const s of plan) {
      assert.ok(s.q0 >= 0 && s.q1 < 10 && s.q1 >= s.q0);
      assert.ok(Math.abs(s.segs.reduce((a, g) => a + g.w, 0) - 1) < 1e-9);
      assert.ok(Number.isInteger(s.lit) && s.lit >= 0 && s.lit < 16);
      if (s.kind === 'tall' || s.kind === 'box') assert.ok(s.q0 > 0, 'a blade hangs on an inner lot line');
      if (s.kind === 'upper') assert.ok(s.storey >= 2 && s.storey < 3);
      if (s.kind === 'board' || s.kind === 'wide') for (let q = s.q0; q <= s.q1; q++) { assert.ok(!used.has(q)); used.set(q, s); }
    }
    const names = (s: Sign2): string[] => s.segs.filter((g) => g.cell[1] - g.cell[0] > 0.9).map((g) => g.cell.join());
    for (const s of plan) if (s.kind === 'upper' && used.has(s.q0)) { stacks++; if (names(used.get(s.q0)!).some((n) => names(s).includes(n))) twice++; }
    for (const [q, s] of used) { const n = used.get(q + 1); if (n && n !== s) { assert.notEqual(names(s).at(-1), names(n)[0]); pairs++; } const m = used.get(q + 2); if (m && n && n !== s && m !== n) { next++; if (names(s)[0] === names(m)[0]) again++; } }
  }
  assert.ok(pairs > 2000 && again / next < 0.05, `the next lot but one repeats a name in ${again} of ${next}`);
  assert.ok(stacks > 500 && twice / stacks < 0.03, `the same name twice on one lot in ${twice} of ${stacks}`);
});

test('plan: lettering is never stretched or squeezed by more than about a third', () => {
  for (const plan of rows(400)) for (const s of plan) {
    if (s.kind === 'tall' || s.kind === 'box') continue;
    const len = (s.q1 - s.q0 + 1) * 5.2 * s.span / s.h;
    const nat = s.segs.reduce((a, g) => a + (g.cell[1] - g.cell[0] > 0.9 ? 4 : 1), 0);
    assert.ok(LAYOUTS.some((l) => l.len === nat));
    assert.ok(len / nat > 0.68 && len / nat < 1.4, `${s.kind}: ${(len / nat).toFixed(2)}`);
  }
});

test('plan: shares (nearly every lot a board, several heights in a row, most boards lit, some dark)', () => {
  let lots = 0, boarded = 0, blades = 0, uppers = 0, dark = 0, n = 0, mixed = 0;
  for (const plan of rows(1000)) {
    lots += 10;
    const hs = new Set<number>();
    for (const s of plan) {
      n++;
      if (s.lit % 4 === LIT.off) dark++;
      if (s.kind === 'board' || s.kind === 'wide') { boarded += s.q1 - s.q0 + 1; hs.add(s.h); }
      if (s.kind === 'tall' || s.kind === 'box') blades++;
      if (s.kind === 'upper') uppers++;
    }
    if (hs.size >= 3) mixed++;
  }
  assert.ok(boarded / lots > 0.9 && boarded / lots < 0.97, `${boarded / lots}`);
  assert.ok(blades / lots > 0.14 && blades / lots < 0.24, `${blades / lots}`);
  assert.ok(uppers / lots > 0.22 && uppers / lots < 0.36, `${uppers / lots}`);
  assert.ok(dark / n > 0.14 && dark / n < 0.26, `${dark / n}`);
  assert.ok(mixed > 900);
  assert.ok(rows(200, 10, 2).every((p) => !p.some((s) => s.kind === 'upper')));
  const t = Array.from({ length: 500 }, (_, i) => planTerrace(10, 6.6, (q) => hash3(i, 5, q)).length).reduce((a, b) => a + b, 0) / 5000;
  assert.ok(t > 0.1 && t < 0.19, `${t}`);
});

test('geometry: faces look outward, letters run left to right, a lot costs few triangles', () => {
  // a wall along +x whose street is on the +z side, and the same wall walked the other way round
  for (const [dx, nz] of [[1, 1], [-1, 1], [1, -1]]) {
    const w = { ax: 0, az: 0, dx, dz: 0, nx: 0, nz, len: 52 };
    for (const edges of [true, false]) {
      const g = new GeoBuf(true);
      let lots = 0;
      for (let i = 0; i < 40; i++) { shopSigns2(g, w, 10, 5.2, (q) => hash3(i, 3, q), 3, 4, 3.3, 11, edges ? 2.2 : 0, edges); lots += 10; }
      const P = (i: number) => g.pos.slice(i * 3, i * 3 + 3), N = (i: number) => g.nor.slice(i * 3, i * 3 + 3);
      for (let t = 0; t < g.idx.length; t += 3) {
        const [a, b, c] = [P(g.idx[t]), P(g.idx[t + 1]), P(g.idx[t + 2])], n = N(g.idx[t]);
        const u = b.map((v, k) => v - a[k]), v = c.map((q, k) => q - a[k]);
        const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        assert.ok(cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0, 'winding follows the normal');
      }
      for (let i = 0; i < g.count; i += 4) {
        const n = N(i), u = [0, 1, 2, 3].map((k) => g.uv[(i + k) * 2]), lo = Math.min(...u), hi = Math.max(...u);
        if (hi - lo < 1e-6) continue; // an edge
        assert.ok(Math.floor(lo) === Math.floor(hi), 'one whole number a quad');
        const at = (k: number) => { const p = P(i + k); return p[0] * n[2] - p[2] * n[0]; }; // along the reader's right
        assert.ok(at(u.indexOf(hi)) > at(u.indexOf(lo)), 'reads left to right');
      }
      const tris = g.idx.length / 3 / lots;
      assert.ok(tris < (edges ? 16 : 6.5), `${tris} triangles a lot`);
    }
  }
  const g = new GeoBuf(true);
  mallBox(g, { ax: 0, az: 0, dx: 1, dz: 0, nx: 0, nz: 1, len: 40 }, mallSign(3).lit, 14, true);
  assert.equal(g.idx.length / 3, 8);
  terraceSigns(g, { ax: 0, az: 0, dx: 1, dz: 0, nx: 0, nz: 1, len: 66 }, 10, 6.6, (q) => q, 3.2, 6.2, false);
  assert.ok(g.count >= 16 && SIGN2.heights.length > 3);
});
