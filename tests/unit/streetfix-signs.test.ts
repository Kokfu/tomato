// Street fix round 3: `signs`, signboard bands on the generic shop rows (arch/ShopSigns.ts) (node --test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIGN, SIGN_BANDS, SIGN_PAINTS, planSigns, signBandV } from '../../src/world/arch/ShopSigns.ts';
import { genEnabled, setGenFlag } from '../../src/world/district/streetfix.ts';
import { parseFlags, LAB_FLAGS } from '../../src/flags.ts';
import { hash3 } from '../../src/world/arch/frontage.ts';

const rows = (n: number, count: number, storeys = 3) => Array.from({ length: n }, (_, i) => planSigns(count, (q) => hash3(1000 + i, 77, q), storeys));

test('flag: off without a page, on by default in a page, in LAB_FLAGS; the override wins', () => {
  assert.equal(genEnabled('signs'), false);
  assert.equal(parseFlags('').signs, true);
  assert.equal(parseFlags('?signs=0').signs, false);
  assert.ok((LAB_FLAGS as readonly string[]).includes('signs'));
  setGenFlag('signs', true);
  assert.equal(genEnabled('signs'), true);
  setGenFlag('signs', null);
  assert.equal(genEnabled('signs'), false);
});

test('plan: deterministic; boards never overlap and stay inside the row; a wide board takes two lots', () => {
  assert.deepEqual(rows(3, 9), rows(3, 9));
  for (const plan of rows(400, 8)) {
    const used = new Set<number>();
    for (const s of plan) {
      assert.ok(s.q0 >= 0 && s.q1 < 8 && s.q1 >= s.q0);
      assert.ok(s.band >= 0 && s.band < SIGN_BANDS);
      if (s.kind === 'wide') assert.equal(s.q1, s.q0 + 1);
      if (s.kind === 'blade') assert.ok(s.q0 > 0, 'a blade hangs on an inner lot line');
      if (s.kind === 'board' || s.kind === 'wide') for (let q = s.q0; q <= s.q1; q++) { assert.ok(!used.has(q), 'two boards on one lot'); used.add(q); }
    }
  }
});

test('plan: shares as the photographs show them (nearly every lot a board, white most often, some blades)', () => {
  let lots = 0, boarded = 0, blades = 0, uppers = 0;
  const paint = new Map<number, number>();
  for (const plan of rows(1000, 10)) {
    lots += 10;
    for (const s of plan) {
      if (s.kind === 'board' || s.kind === 'wide') { boarded += s.q1 - s.q0 + 1; paint.set(s.hex, (paint.get(s.hex) ?? 0) + 1); }
      if (s.kind === 'blade') blades++;
      if (s.kind === 'upper') uppers++;
    }
  }
  assert.ok(boarded / lots > 0.9 && boarded / lots < 0.97, `boarded ${boarded / lots}`);
  assert.ok(blades / lots > 0.08 && blades / lots < 0.16, `blades ${blades / lots}`);
  assert.ok(uppers / lots > 0.06 && uppers / lots < 0.2, `uppers ${uppers / lots}`);
  const white = paint.get(SIGN_PAINTS[0].hex)!, most = Math.max(...paint.values());
  assert.equal(white, most, 'white boards are the commonest');
  assert.equal(paint.size, SIGN_PAINTS.length, 'every paint is used');
  // a two-storey row has no second-floor boards
  assert.ok(rows(300, 10, 2).every((p) => !p.some((s) => s.kind === 'upper')));
});

test('plan: light boards take dark-ink bands, dark boards light-ink bands (ink always contrasts)', () => {
  const light = new Set(SIGN_PAINTS.filter((p) => p.light).map((p) => p.hex));
  for (const plan of rows(500, 10)) for (const s of plan) {
    if (s.kind === 'blade') continue;
    assert.equal(light.has(s.hex), s.band >= 3, `paint ${s.hex.toString(16)} on band ${s.band}`);
  }
});

test('atlas bands: eight bands of a quarter row each, inside the two sign rows, foot below head', () => {
  const rowsN = 23, first = 20;
  for (let b = 0; b < SIGN_BANDS; b++) {
    const [foot, head] = signBandV(b, first, rowsN);
    assert.ok(foot > head, 'v grows down a row: the foot has the larger v');
    assert.ok(head >= first / rowsN && foot <= (first + 2) / rowsN);
    assert.ok(Math.abs(foot - head - 1 / (4 * rowsN)) < 0.002);
  }
  assert.ok(SIGN.head > SIGN.foot && SIGN.wideHead > SIGN.head && SIGN.upHead > SIGN.upFoot);
});
