// The integration of E6a (courier rounds), E6b (the photo hunt), E6c (the tour guide) and E7 (time trials), built in
// parallel from e470a470 and merged in one branch (docs/economy/integration-e6-e7/NOTES.md). What each branch tested
// alone, but not together: save v2 with both new fields (E6b's `album` and E7's `courses`) and the saves each branch,
// and every older build, wrote; the job kinds wired everywhere in the same order; the tour's unlock with the album.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave2, JOB_NAMES, migrateV1, parseSave2 } from '../../src/play/save2.ts';
import { JOB_KINDS, readJob } from '../../src/play/missions.ts';
import type { Job } from '../../src/play/missions.ts';
import type { Site } from '../../src/play/sites.ts';
import { INCOME, INCOME_LABEL, SPENDING } from '../../src/play/ledger.ts';
import { collect, emptyAlbum } from '../../src/play/photo.ts';
import { packGhost, recordRun } from '../../src/play/trials.ts';
import { tourLock } from '../../src/play/tourDesk.ts';
import { tuning } from '../../src/play/economy.ts';

const known = ['square-tower', 'old-courthouse', 'plaza-merdeka', 'textile-museum', 'st-thomas', 'dun'];
const day = { night: false, rain: false };

/** A save as the integration writes it: money, an album with two shots (one at night), a trial record with its ghost. */
function both() {
  const s = freshSave2();
  s.money = 77;
  collect(s.album, 'square-tower', { night: true, rain: false }, known);
  collect(s.album, 'old-courthouse', day, known);
  recordRun(s.courses, 'waterfront', 101.3, 2, packGhost('hatch', [1, 2, 3, 0.5, 4, 5, 6, 0.6]), [50, 101.3]);
  return s;
}

test('save v2 with both new fields: the album and the course records survive a save and a reload together', () => {
  const s = both();
  const back = parseSave2(JSON.stringify(s))!;
  assert.ok(back);
  assert.equal(back.money, 77);
  assert.deepEqual(back.album, { shots: ['square-tower', 'old-courthouse'], night: ['square-tower'], rain: [], sets: [] });
  assert.deepEqual(back.courses, s.courses);
  assert.equal(back.courses.waterfront.best, 101.3);
  // and again (a second round trip changes nothing)
  assert.deepEqual(parseSave2(JSON.stringify(back)), back);
});

test('save v2 with neither field (written before E6b and E7, as at e470a470): an empty album and no course records', () => {
  const old = JSON.parse(JSON.stringify(freshSave2()));
  delete old.album; delete old.courses;
  old.money = 42; old.trials = { precision: 80 }; old.photos = ['study:bazaar:0'];
  const back = parseSave2(JSON.stringify(old))!;
  assert.ok(back, 'it loads');
  assert.equal(back.money, 42);
  assert.deepEqual(back.album, emptyAlbum());
  assert.deepEqual(back.courses, {});
  assert.deepEqual(back.trials, { precision: 80 }, 'the precision-stop records are not the courses');
  assert.deepEqual(back.photos, ['study:bazaar:0'], 'the light studies are not the album');
});

test('each parallel branch\'s own saves load: E6b\'s (an album, no courses) and E7\'s (courses, no album)', () => {
  const s = both();
  const e6b = JSON.parse(JSON.stringify(s)); delete e6b.courses;
  const fromE6b = parseSave2(JSON.stringify(e6b))!;
  assert.deepEqual(fromE6b.album.shots, ['square-tower', 'old-courthouse']);
  assert.deepEqual(fromE6b.courses, {});
  const e7 = JSON.parse(JSON.stringify(s)); delete e7.album;
  const fromE7 = parseSave2(JSON.stringify(e7))!;
  assert.deepEqual(fromE7.album, emptyAlbum());
  assert.deepEqual(fromE7.courses, s.courses);
  // damaged fields cost only themselves
  const bad = parseSave2(JSON.stringify({ ...s, album: 'x', courses: [1, 2] }))!;
  assert.equal(bad.money, 77);
  assert.deepEqual(bad.album, emptyAlbum());
  assert.deepEqual(bad.courses, {});
});

test('a version 1 save migrates to both fields empty', () => {
  const v2 = migrateV1({ v: 1, money: 12, earned: 30, delivery: 2, taxi: 1, vehicle: null });
  assert.deepEqual(v2.album, emptyAlbum());
  assert.deepEqual(v2.courses, {});
});

test('a courier round and a tour in hand each survive a reload beside the album and the course records', () => {
  const site = (x: number, z: number, group: Site['group'], name?: string): Site => ({ x, z, group, ...(name ? { name } : {}) });
  const round: Job = {
    stage: 'dropoff', time: 30, crashes: 0, firstDone: false, firstBonus: 0, done: [true, false, false], next: 2,
    offer: { id: 1, kind: 'courier', from: site(0, 0, 'courier'), to: site(300, 0, 'shop'), approach: 100, trip: 1500, fare: 14, drops: [site(100, 0, 'office'), site(200, 0, 'flats'), site(300, 0, 'shop')] },
  };
  const tour: Job = {
    stage: 'dropoff', time: 30, crashes: 0, firstDone: false, firstBonus: 0, at: 1, seen: 1,
    offer: { id: 2, kind: 'tour', from: site(0, 0, 'stay'), to: site(0, 0, 'stay'), approach: 100, trip: 4000, fare: 10, stops: [site(50, 50, 'landmark', 'Square Tower'), site(80, 90, 'landmark', 'Old Courthouse'), site(120, 60, 'landmark', 'Plaza Merdeka')] },
  };
  for (const job of [round, tour]) {
    const s = both();
    s.activeJob = job;
    const back = parseSave2(JSON.stringify(s))!;
    assert.ok(back.activeJob, `${job.offer.kind} kept`);
    assert.equal(back.activeJob!.offer.kind, job.offer.kind);
    assert.deepEqual(back.album.shots, ['square-tower', 'old-courthouse']);
    assert.ok(back.courses.waterfront);
  }
  assert.deepEqual(readJob(JSON.parse(JSON.stringify(round)))!.done, [true, false, false]);
  assert.equal(readJob(JSON.parse(JSON.stringify(tour)))!.at, 1);
  // a tour's fields on a courier round (or the other way round) are refused
  assert.equal(readJob(JSON.parse(JSON.stringify({ ...round, offer: { ...round.offer, stops: tour.offer.stops } }))), null);
  assert.equal(readJob(JSON.parse(JSON.stringify({ ...tour, offer: { ...tour.offer, drops: round.offer.drops } }))), null);
});

test('the job kinds in one order everywhere: missions, save v2\'s job counts and the ledger', () => {
  assert.deepEqual([...JOB_KINDS], ['delivery', 'taxi', 'ride', 'express', 'cargo', 'airport', 'sentral', 'courier', 'tour', 'freight']);
  assert.deepEqual(JOB_NAMES.filter((n) => n !== 'ferry'), [...JOB_KINDS], 'save v2 counts every job kind, in the same order (ferry is E9\'s; E14 appended freight after it)');
  for (const k of [...JOB_KINDS, 'photo', 'trials'] as const) assert.ok((INCOME as readonly string[]).includes(k) && INCOME_LABEL[k], `${k} in the ledger`);
  assert.ok((SPENDING as readonly string[]).includes('trials'), 'trial entries are spending');
  const s = freshSave2();
  for (const k of JOB_KINDS) assert.equal(s.jobs[k], 0);
});

test('the tour guide\'s unlock with the photo hunt merged: rides, the rating and tourPhotos landmarks in the album', () => {
  const u = tuning('unlocks');
  assert.equal(u.tourPhotos, 5);
  const s = both();
  assert.match(tourLock(u.tourRides, u.tourRating, s.album.shots.length), /5 landmarks photographed \(2 so far\)/);
  for (const id of ['plaza-merdeka', 'textile-museum', 'st-thomas']) collect(s.album, id, day, known);
  assert.equal(tourLock(u.tourRides, u.tourRating, s.album.shots.length), '');
  assert.equal(tourLock(u.tourRides, u.tourRating, null), '', 'with ?photo=0 the album is not counted');
});
