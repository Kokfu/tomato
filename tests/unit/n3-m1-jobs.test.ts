// PLAN_N3.md N3-M1: a person at each end of a job, and places called by their mapped category (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { JobPeople } from '../../src/life/jobPeople.ts';
import type { JobPlayer, JobSpot } from '../../src/life/jobPeople.ts';
import { PlaceWords, wordOf } from '../../src/play/placeWords.ts';
import { describeSite, setPlaceWords, sitesOf } from '../../src/play/sites.ts';
import type { Site } from '../../src/play/sites.ts';

/** A road 8 m wide along z at x = 0, footpaths, and a building from x = 8 on. */
const host = { ground: () => 0, clear: (x: number) => x < 8, road: (x: number) => (Math.abs(x) < 14 ? { dist: Math.abs(x), width: 8 } : null) };
const at = (z: number, v = 0): JobPlayer => ({ x: -2, z, driving: true, car: { x: -2, z, hx: 0, hz: 1, vx: 0, vz: v, halfLen: 2, halfWid: 0.9 } });
const spot = (o: Partial<JobSpot> = {}): JobSpot => ({ key: 'a', stop: { x: 0, z: 0 }, place: { x: 12, z: 0 }, wait: 1, look: 40, ...o });
const run = (j: JobPeople, p: JobPlayer, s: number, each?: () => void) => { for (let i = 0; i < s * 20; i++) { j.update(0.05, p); each?.(); } };

test('someone waits at the kerb on the side of the place, off the road, once the player is near', () => {
  const j = new JobPeople(host);
  j.goal(spot());
  run(j, at(-400), 1);
  assert.equal(j.list.length, 0, 'not from 400 m');
  run(j, at(-60), 1);
  assert.equal(j.list.length, 1);
  const w = j.list[0];
  assert.ok(w.x > 4.3 && w.x < 8, `at the kerb (${w.x})`);
  j.goal(spot()); run(j, at(-20), 1);
  assert.equal(j.list[0], w, 'the same person');
  j.goal(null); run(j, at(-20), 0.1);
  assert.equal(j.list.length, 0);
});

test('in a lane that fills the space between its walls, they wait at its edge', () => {
  const j = new JobPeople({ ...host, clear: (x) => Math.abs(x) < 3.4 });
  j.goal(spot()); run(j, at(-60), 1);
  assert.equal(j.list.length, 1);
  assert.ok(Math.abs(j.list[0].x) > 2.8, `against the wall (${j.list[0].x})`);
});

test('a passenger walks to the vehicle and gets in, never through it, and gets out at the end by the same looks', () => {
  const j = new JobPeople(host), p = at(-3);
  j.goal(spot()); run(j, p, 1);
  const w = j.list[0], x0 = w.x;
  j.done('in', p, 0);
  let nearest = Infinity;
  run(j, p, 6, () => { for (const q of j.list) { const left = Math.abs(q.x + 2), a = Math.abs(q.z + 3); assert.ok(left > 1.1 || a > 2.2, 'not in the body'); nearest = Math.min(nearest, left); } });
  assert.ok(nearest < 1.6 && x0 > 4, `came to the door (${nearest.toFixed(2)})`);
  assert.equal(j.list.length, 0, 'aboard');
  j.goal(spot({ key: 'b', wait: 0, stop: { x: 0, z: 90 }, place: { x: 12, z: 90 } }));
  run(j, at(90), 1);
  assert.equal(j.list.length, 0, 'nobody waits at a passenger\'s drop-off');
  j.done('out', at(90), 0); j.goal(null);
  run(j, at(90), 0.1);
  assert.equal(j.list.length, 1); assert.equal(j.list[0].look, w.look);
  run(j, at(90), 8);
  assert.ok(j.list[0].x > 4.3, 'on the footpath');
  run(j, at(300), 1);
  assert.equal(j.list.length, 0, 'gone when the player is');
});

test('a parcel: they come, hand over, and go back; the vehicle that leaves early does not drag them along', () => {
  for (const early of [false, true]) {
    const j = new JobPeople(host), p = at(0);
    j.goal(spot()); run(j, p, 1);
    const w = j.list[0], home = w.x;
    j.done('hand', p, 0);
    let nearest = Infinity;
    run(j, p, early ? 0.6 : 3, () => { nearest = Math.min(nearest, w.x); });
    if (early) run(j, at(5, 9), 5); else { assert.ok(nearest < 0, `reached the vehicle (${nearest.toFixed(1)})`); run(j, p, 6); }
    assert.equal(j.list[0], w);
    assert.ok(Math.abs(w.x - home) < 0.2, `back at the kerb (${w.x.toFixed(2)})`);
  }
});

test('two share a taxi; giving up with a passenger aboard lets them out', () => {
  const j = new JobPeople(host);
  j.goal(spot({ wait: 2 })); run(j, at(-20), 0.5);
  assert.equal(j.list.length, 2);
  assert.ok(Math.hypot(j.list[0].x - j.list[1].x, j.list[0].z - j.list[1].z) > 0.6);
  j.done('in', at(0), 0); run(j, at(0), 7);
  assert.equal(j.list.length, 0);
  j.cancel(true, at(40), 0, 3); run(j, at(40), 0.2);
  assert.equal(j.list.length, 1);
  j.cancel(false, at(40), 0); run(j, at(40), 0.2);
  assert.equal(j.list.length, 1, 'whoever is out stays out');
});

test('the words of a place: its mapped category; a name only for a mapped place to eat or shop, never invented', () => {
  const p = (cat: string, name?: string, v = 1) => wordOf({ x: 0, z: 0, cat, name, v, src: v === 1 ? 'osm' : v === 0 ? 'overture' : 'manual' });
  assert.deepEqual(p('bakery', 'Roti Satu'), { word: 'a bakery', name: 'Roti Satu' });
  assert.deepEqual(p('bakery', 'Roti Satu', 0), { word: 'a bakery' }, 'only listed by Overture: no name');
  assert.deepEqual(p('bakery', 'Roti Satu', 2), { word: 'a bakery' }, 'typed in this browser: no name');
  assert.deepEqual(p('guest_house', 'Somebody\'s House'), { word: 'a guesthouse' });
  assert.deepEqual(p('clinic', 'Klinik X'), { word: 'a clinic' });
  assert.deepEqual(p('coffee_shop', 'Kedai Kopi Y', 0), { word: 'a kopitiam' });
  assert.deepEqual(p('coffee_shop', 'Y Coffee', 0), { word: 'a coffee shop' });
  assert.deepEqual(p('restaurant', 'A name far too long for the card'), { word: 'a restaurant' });
  assert.equal(p('theatre', 'Z'), null);
});

test('on the real data: every place of a job finds its words; every name shown is mapped at that very place; a contract names nobody', async () => {
  const D = 'public/data/kuching/', files = new Set(readdirSync(D + 'places'));
  const read = (k: string) => (files.has(`${k}.json`) ? JSON.parse(readFileSync(`${D}places/${k}.json`, 'utf8')) : null);
  const words = new PlaceWords(async (k) => read(k)?.places ?? []), sites = sitesOf(JSON.parse(readFileSync(D + 'jobs.json', 'utf8')));
  const before = JSON.stringify(sites), plain = sites.map((s) => describeSite(s));
  await words.load(sites);
  // (those left with the group's word are found too: their category says no more than the group)
  const general = ['place_of_worship', 'attraction', 'community_and_government', 'education', 'place_of_learning', 'professional_service', 'shop'];
  for (const s of sites.filter((q) => !words.of(q))) {
    const here = [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((k) => read(`${Math.floor(s.x / 256) + i}_${Math.floor(s.z / 256) + k}`)?.places ?? [])).filter((q: { x: number; z: number }) => Math.round(q.x) === s.x && Math.round(q.z) === s.z);
    assert.ok(here.some((q: { cat: string }) => general.includes(q.cat)), `${s.group} at ${s.x}, ${s.z}`);
  }
  assert.equal(JSON.stringify(sites), before, 'nothing is added to a site (the save keeps its format)');
  let named = 0;
  for (const s of sites) {
    const n = words.of(s)?.name;
    if (!n) continue;
    named++;
    assert.ok(s.group === 'food' || s.group === 'shop');
    const near = [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((k) => read(`${Math.floor(s.x / 256) + i}_${Math.floor(s.z / 256) + k}`)?.places ?? []));
    if (named % 40 === 0) assert.ok(near.some((q: { name: string; x: number; z: number; src: string }) => q.name.trim() === n && q.src === 'osm' && Math.round(q.x) === s.x && Math.round(q.z) === s.z), n);
  }
  assert.ok(named > 100, `${named} named`);
  try {
    setPlaceWords((s) => words.of(s));
    const i = sites.findIndex((s) => words.of(s)?.name && words.of(s)?.word), w = words.of(sites[i])!;
    assert.equal(describeSite({ ...sites[i], street: 'Jalan Satu' }), `${w.name}, Jalan Satu`);
    assert.equal(describeSite({ ...sites[i], street: 'Jalan Satu' }, false), `${w.word}, Jalan Satu`);
    assert.equal(describeSite({ x: 0, z: 0, group: 'yard' } as Site), 'a freight yard');
  } finally { setPlaceWords(null); }
  assert.deepEqual(sites.map((s) => describeSite(s)), plain, 'without the flag: the words of before');
});
