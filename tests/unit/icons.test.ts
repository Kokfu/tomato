// Kuching icons Q1-Q3 (node --test): the calendar and show schedule, the fritter cart's hours, where the crocodiles
// and the cart stand, and the `icons` flag. Round 2: the event table, the outfit-window fixes, the smoke haze.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFlags } from '../../src/flags.ts';
import { iconsEnabled, setIcons } from '../../src/world/icons/iconsFlag.ts';
import { FIXED_DATE, OUTFIT_WINDOWS, gameDate, kuchingToday, outfitFor, outfitOn, showOn, showStarts, validDate, weekday } from '../../src/world/icons/calendar.ts';
import { CROC_KEY, STEP, TERRACE, TERRACE_LENGTH, crocKeepOut, crocObstacles, crocodiles, onTerrace, terraceAt, terraceStation, terraceTop, terraceTreads, FRITTER, fritterOpen, fritterPeople, templePoint } from '../../src/world/icons/places.ts';
import { geoToWorld } from '../../src/world/GeoProjection.ts';
import { CHUNK_SIZE } from '../../src/world/config.ts';
import { EVENTS, SMOKE_SEASON, activeEvents, eventOnDate, eventsOn, smokeFor } from '../../src/world/icons/calendar.ts';
import { phaseAt, withSmoke, withWeather } from '../../src/world/dayCycle.ts';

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

test('round 3: the stepped terrace by the bridge landing, steps into the water, two crocodiles on cheek blocks', () => {
  // the terrace follows the mapped bank from the bridge's south landing (way 634697570 ends at (99.1, -239.7)) past
  // the Square Tower (way 817868530, centre about (113, -192)) to the small jetty (172, -198)
  assert.ok(Math.hypot(TERRACE[0][0] - 99.1, TERRACE[0][1] + 239.7) < 16, 'starts at the bridge landing');
  assert.ok(TERRACE_LENGTH > 80 && TERRACE_LENGTH < 100, `length ${TERRACE_LENGTH}`);
  for (const c of crocodiles()) {
    assert.equal(`${Math.floor(c.x / CHUNK_SIZE)}_${Math.floor(c.z / CHUNK_SIZE)}`, CROC_KEY);
    assert.ok(c.uz < -0.7, 'facing the river (north)');
    assert.ok(crocKeepOut(c.x, c.z));
  }
  // the Mapillary camera (1.56031 N 110.34587 E) has the first crocodile a few metres in front of it
  const [mx, mz] = geoToWorld(1.5603139722, 110.3458689722);
  const near = crocodiles().map((c) => Math.hypot(c.x - mx, c.z - mz)).sort((p, q) => p - q)[0];
  assert.ok(near < 15, `nearest crocodile ${near.toFixed(1)} m from the camera`);
  // stations and the railing gap
  const p = terraceAt(40);
  assert.ok(Math.abs(terraceStation(p.x, p.z)!.s - 40) < 1e-6);
  assert.ok(onTerrace(p.x, p.z));
  assert.ok(!onTerrace(p.x - p.ux * 4, p.z - p.uz * 4), 'not 4 m inland');
  assert.ok(!onTerrace(TERRACE[0][0] - 10, TERRACE[0][1]), 'not beyond its end');
  // the treads step down 0.2 m each from the promenade into the water, the last two under it
  const top = terraceTop(() => 2.6), treads = terraceTreads(top, 0), segs = TERRACE.length - 1;
  const ks = [...new Set(treads.map((t) => t.k))];
  assert.equal(treads.length, ks.length * segs);
  assert.equal(treads.filter((t) => !t.dry).length, STEP.wet * segs);
  for (const t of treads) assert.ok(Math.abs(t.h - (top - (t.k + 1) * STEP.rise)) < 1e-9);
  assert.ok(treads.filter((t) => t.dry).every((t) => t.h > 0.05));
  assert.equal(crocObstacles(CROC_KEY).length, 2);
  assert.equal(crocObstacles('1_-1').length, 0);
  assert.ok(!crocKeepOut(300, -40), 'nothing left at the round-1 spot');
});

// ---- Round 2 (reports/Kuching viral sights and river life.md) --------------------------------------------------------

test('round 2 outfit fixes: Deepavali 2025 from 9 Oct, Gawai 2026 through the 20 Jun parade', () => {
  assert.equal(outfitOn('2025-10-08'), 'none');
  assert.equal(outfitOn('2025-10-09'), 'deepavali', 'dressed in a sari on 9 Oct 2025 (Borneo Post)');
  assert.equal(outfitOn('2025-10-20'), 'deepavali');
  assert.equal(outfitOn('2026-06-20'), 'gawai', 'Gawai Niti Daun parade day');
  assert.equal(outfitOn('2026-06-21'), 'gawai');
  assert.equal(outfitOn('2026-06-22'), 'none');
  assert.equal(outfitOn('2027-06-16'), 'none', 'other years keep 15 Jun');
  assert.equal(outfitOn('2026-10-28'), 'deepavali', 'the same 11-day lead as 2025');
});

test('the event table: well formed, unique ids, valid dates and hours', () => {
  const ids = new Set<string>();
  for (const e of EVENTS) {
    assert.ok(!ids.has(e.id), e.id);
    ids.add(e.id);
    assert.ok(['V', 'S', 'U', 'I'].includes(e.conf), e.id);
    assert.ok(e.place.length > 0, e.id);
    if (e.hours) assert.ok(e.hours[0] >= 0 && e.hours[0] < e.hours[1] && e.hours[1] <= 30, e.id);
    if (e.when.kind === 'dates') for (const [a, b] of e.when.ranges) assert.ok(validDate(a) && validDate(b) && a <= b, `${e.id} ${a}..${b}`);
  }
  assert.ok(EVENTS.length >= 30);
});

test('activeEvents on the fixed test date (Saturday 2026-11-28): cruises, durian season, nothing else by day', () => {
  const at = (h: number) => activeEvents(FIXED_DATE, h).map((e) => e.id).sort();
  assert.deepEqual(at(10), ['durian-season']);
  assert.deepEqual(at(17.5), ['durian-season', 'sunset-cruise']);
  assert.deepEqual(at(20), ['durian-season', 'night-cruise'], 'Saturday night cruise');
  assert.deepEqual(eventsOn(FIXED_DATE).map((e) => e.id).sort(), ['durian-season', 'night-cruise', 'sunset-cruise']);
  assert.ok(!activeEvents('2026-11-26', 20).some((e) => e.id === 'night-cruise'), 'not on a Thursday');
});

test('activeEvents: dated events, weekday rules, and the countdown running past midnight', () => {
  const has = (d: string, h: number, id: string) => activeEvents(d, h).some((e) => e.id === id);
  assert.ok(has('2026-01-22', 14, 'siang-ti-procession'));
  assert.ok(!has('2026-01-22', 11, 'siang-ti-procession'));
  assert.ok(has('2026-06-20', 15, 'gawai-niti-daun'));
  assert.ok(has('2026-08-01', 19, 'food-fair'));
  assert.ok(has('2026-08-06', 14, 'kuan-ti-kong'));
  assert.ok(has('2025-09-27', 20, 'cat-parade'));
  assert.ok(!eventOnDate(EVENTS.find((e) => e.id === 'cat-festival')!, '2026-10-03'), 'the old 2-4 Oct listing is not used');
  // Car Free Morning: 1st and 3rd Sundays (6 and 20 Dec 2026), not the 2nd (13 Dec)
  assert.ok(has('2026-12-06', 7, 'car-free-morning'));
  assert.ok(has('2026-12-20', 7, 'car-free-morning'));
  assert.ok(!has('2026-12-13', 7, 'car-free-morning'));
  // Kuching Marathon: the last Sunday of September (27 Sep 2026)
  assert.ok(has('2026-09-27', 6, 'kuching-marathon'));
  assert.ok(!has('2026-09-20', 6, 'kuching-marathon'));
  // Christmas parade: the first Saturday of December (6 Dec 2025, 5 Dec 2026)
  assert.ok(has('2025-12-06', 19, 'christmas-parade'));
  assert.ok(has('2026-12-05', 19, 'christmas-parade'));
  assert.ok(!has('2026-12-12', 19, 'christmas-parade'));
  // the countdown: roads closed from 16:00 on 31 Dec, the show runs to 02:00 on 1 Jan
  assert.ok(!has('2026-12-31', 15, 'new-year-countdown'));
  assert.ok(has('2026-12-31', 23.9, 'new-year-countdown'));
  assert.ok(has('2027-01-01', 1.5, 'new-year-countdown'));
  assert.ok(!has('2027-01-01', 2.5, 'new-year-countdown'));
  const nyd = EVENTS.find((e) => e.id === 'new-year-countdown')!;
  assert.ok(nyd.closes.includes('Jalan Gambier'));
  assert.ok(!has('2027-06-01', 12, 'tua-pek-kong-procession'), 'undated events never run');
});

test('smoke haze: mid-August to September by date, ?smokeHaze= forces it; the light is unchanged without it', () => {
  assert.deepEqual(SMOKE_SEASON, ['08-15', '09-30']);
  assert.equal(smokeFor('', FIXED_DATE), 0, 'the test date has no haze');
  assert.equal(smokeFor('', '2026-08-22'), 1);
  assert.equal(smokeFor('', '2026-09-30'), 1);
  assert.equal(smokeFor('', '2026-10-01'), 0);
  assert.equal(smokeFor('?smokeHaze=1', FIXED_DATE), 1);
  assert.equal(smokeFor('?smokeHaze=0', '2026-08-22'), 0);
  for (const h of [6.2, 9 + 40 / 60, 14, 18, 22]) {
    const p = withWeather(phaseAt(h), 0.3);
    assert.equal(withSmoke(p, 0), p, 'a normal day is exactly as before');
  }
  const day = phaseAt(14), s = withSmoke(day, 1);
  assert.ok(s.haze > day.haze * 2, 'thicker');
  assert.ok(s.sunI < day.sunI * 0.6, 'washed-out sun');
  assert.ok(s.horizon[2] < s.horizon[0] * 0.85, 'yellow-grey, not blue');
  assert.equal(s.cover, day.cover, 'no rain clouds');
});
