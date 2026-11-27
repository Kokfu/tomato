// Kuching icons Q1-Q3 (node --test): the calendar and show schedule, the fritter cart's hours, where the crocodiles
// and the cart stand, and the `icons` flag.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFlags } from '../../src/flags.ts';
import { iconsEnabled, setIcons } from '../../src/world/icons/iconsFlag.ts';
import { FIXED_DATE, OUTFIT_WINDOWS, gameDate, kuchingToday, outfitFor, outfitOn, showOn, showStarts, validDate, weekday } from '../../src/world/icons/calendar.ts';
import { CROC_FACING, CROC_KEY, CROC_NODE, crocKeepOut, crocObstacles, crocodiles, FRITTER, fritterOpen, fritterPeople, templePoint } from '../../src/world/icons/places.ts';
import { geoToWorld } from '../../src/world/GeoProjection.ts';
import { CHUNK_SIZE } from '../../src/world/config.ts';

test('the icons flag: on by default in a browser, ?icons=0 turns it off, off without a location', () => {
  assert.equal(parseFlags('').icons, true);
  assert.equal(parseFlags('?icons=0').icons, false);
  assert.equal(parseFlags('?icons=0').m5, true);
  assert.equal(parseFlags('', false).icons, false);
  assert.equal(iconsEnabled(), false, 'node: no location');
  setIcons(true);
  assert.equal(iconsEnabled(), true);
  setIcons(null);
});

test('dates: validation, the Kuching day, the URL and the automated browser', () => {
  assert.ok(validDate('2026-02-17'));
  assert.ok(!validDate('2026-02-30'));
  assert.ok(!validDate('17-02-2026'));
  // 2026-11-27 20:00 UTC is already the 28th in Kuching (UTC+8)
  assert.equal(kuchingToday(Date.UTC(2026, 10, 27, 20)), '2026-11-28');
  assert.equal(gameDate('?date=2026-03-20', false), '2026-03-20');
  assert.equal(gameDate('?date=2026-03-20', true), '2026-03-20', 'the URL wins in tests too');
  assert.equal(gameDate('?date=nonsense', true), FIXED_DATE);
  assert.equal(gameDate('', true), FIXED_DATE);
  assert.equal(gameDate('', false, Date.UTC(2026, 0, 5, 12)), '2026-01-05');
  assert.equal(weekday('2026-11-28'), 6, 'a Saturday');
  assert.equal(weekday('2026-02-17'), 2, 'CNY 2026 is a Tuesday');
});

test('outfits: the 2026 festivals, the documented dressing dates, gaps, fixed-date years and the URL override', () => {
  assert.equal(outfitOn('2026-02-04'), 'none', 'the CNY 2026 costume went up on 5 Feb');
  assert.equal(outfitOn('2026-02-05'), 'cny');
  assert.equal(outfitOn('2026-02-17'), 'cny');
  assert.equal(outfitOn('2026-03-18'), 'raya', 'green songket reported 18 Mar 2026');
  assert.equal(outfitOn('2026-06-01'), 'gawai');
  assert.equal(outfitOn('2026-11-08'), 'deepavali');
  assert.equal(outfitOn(FIXED_DATE), 'none', 'the automated browser sees the plain cat');
  assert.equal(outfitOn('2026-12-25'), 'christmas');
  assert.equal(outfitOn('2024-12-29'), 'cny', 'the CNY 2025 costume went up right after Christmas 2024');
  assert.equal(outfitOn('2027-02-06'), 'cny');
  assert.equal(outfitOn('2031-06-01'), 'gawai', 'a year without a table still has Gawai');
  assert.equal(outfitOn('2031-12-24'), 'christmas');
  assert.equal(outfitOn('2031-02-01'), 'none');
  assert.equal(outfitFor('?catOutfit=raya', '2026-11-28'), 'raya');
  assert.equal(outfitFor('?catOutfit=bogus', '2026-12-25'), 'christmas');
  // windows are well formed and never overlap
  const sorted = [...OUTFIT_WINDOWS].sort((a, b) => a[1].localeCompare(b[1]));
  for (const [i, [, a, b]] of sorted.entries()) {
    assert.ok(validDate(a) && validDate(b) && a <= b, `${a}..${b}`);
    if (i) assert.ok(sorted[i - 1][2] < a, `${sorted[i - 1][2]} overlaps ${a}`);
  }
});

test('the fountain show: 20:30 and 21:30 every day, 22:30 on Friday and Saturday, a quarter of an hour each', () => {
  assert.deepEqual(showStarts(2), [20.5, 21.5]);
  assert.deepEqual(showStarts(6), [20.5, 21.5, 22.5]);
  assert.equal(showOn(20.49, 2), false);
  assert.equal(showOn(20.5, 2), true);
  assert.equal(showOn(20.74, 2), true);
  assert.equal(showOn(20.76, 2), false);
  assert.equal(showOn(22.6, 2), false);
  assert.equal(showOn(22.6, 5), true);
  assert.equal(showOn(14, 6), false);
});

test('the fritter cart: open 13:00-15:00, shut in heavy rain', () => {
  assert.equal(fritterOpen(12.99, 0), false);
  assert.equal(fritterOpen(13, 0), true);
  assert.equal(fritterOpen(14.5, 0.3), true, 'a drizzle does not shut it');
  assert.equal(fritterOpen(14.5, 0.6), false, 'heavy rain does');
  assert.equal(fritterOpen(15, 0), false);
});

test('the cart stands at the mapped node; the vendor and the queue face it', () => {
  // the temple's site anchor (public/data/kuching/landmark-sites.json)
  const a = { x: 124.53, z: 10.33, yaw: 2.59776 };
  const cart = templePoint(a, FRITTER.u, FRITTER.v);
  const [nx, nz] = geoToWorld(1.5584279, 110.3455696); // OSM node 6169950885
  assert.ok(Math.hypot(cart.x - nx, cart.z - nz) < 2, `cart ${cart.x.toFixed(1)},${cart.z.toFixed(1)} vs node ${nx.toFixed(1)},${nz.toFixed(1)}`);
  const old = templePoint(a, -6.6, 0.9);
  assert.ok(Math.hypot(old.x - nx, old.z - nz) > 10, 'the old cart stood at the other corner');
  const people = fritterPeople(a);
  assert.equal(people.length, 4);
  for (const p of people) {
    const d = Math.hypot(cart.x - p.x, cart.z - p.z);
    assert.ok(d > 0.7 && d < 2.6, `distance ${d}`);
    const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
    assert.ok((fx * (cart.x - p.x) + fz * (cart.z - p.z)) / d > 0.99, 'faces the cart');
  }
});

test('the crocodiles: a pair near the sculpture node, on land by the river, facing the river, in their chunk', () => {
  const [nx, nz] = geoToWorld(1.5588538, 110.3471738); // OSM node 12778741083
  assert.ok(Math.hypot(nx - CROC_NODE.x, nz - CROC_NODE.z) < 0.2);
  const pair = crocodiles();
  assert.equal(pair.length, 2);
  assert.ok(Math.abs(Math.hypot(pair[0].x - pair[1].x, pair[0].z - pair[1].z) - 4) < 1e-3);
  for (const c of pair) {
    const d = Math.hypot(c.x - CROC_NODE.x, c.z - CROC_NODE.z);
    assert.ok(d > 10 && d < 20, `distance from the node ${d}`);
    assert.equal(`${Math.floor(c.x / CHUNK_SIZE)}_${Math.floor(c.z / CHUNK_SIZE)}`, CROC_KEY);
    assert.ok(crocKeepOut(c.x, c.z));
  }
  // facing north-ish, towards the fountain across the river (OSM node 6874457285)
  const [fx, fz] = geoToWorld(1.560971, 110.3470282);
  const mx = (pair[0].x + pair[1].x) / 2, mz = (pair[0].z + pair[1].z) / 2, l = Math.hypot(fx - mx, fz - mz);
  assert.ok((CROC_FACING.ux * (fx - mx) + CROC_FACING.uz * (fz - mz)) / l > 0.7, 'roughly: they face straight out from the bank');
  assert.equal(crocObstacles(CROC_KEY).length, 2);
  assert.equal(crocObstacles('0_0').length, 0);
  assert.ok(!crocKeepOut(CROC_NODE.x - 40, CROC_NODE.z));
});
