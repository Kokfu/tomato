// E6b (PLAN_ECONOMY.md): the photo hunt (node --test). The photo check (`inView`: the distance band, the framing, the line
// of sight against the buildings of the real map), the shutter (`shoot`), the album and its sets (`collect`, `setViews`),
// the save field `album` with old saves, and the tuning.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { HeightMap } from '../../src/world/HeightMap.ts';
import { CollisionWorld } from '../../src/world/CollisionWorld.ts';
import { CHUNK_SIZE } from '../../src/world/config.ts';
import { PHOTO_SETS, collect, conditions, emptyAlbum, framing, inView, photoTargets, readAlbum, setViews, shoot } from '../../src/play/photo.ts';
import type { PhotoTarget, SightRay } from '../../src/play/photo.ts';
import { freshSave2, migrateV1, parseSave2 } from '../../src/play/save2.ts';
import { isPublicLandmark } from '../../src/play/sites.ts';
import { parseEconomy, tuning } from '../../src/play/economy.ts';
import raw from '../../src/play/economy.json' with { type: 'json' };

const D = 'public/data/kuching/';
const man = JSON.parse(readFileSync(D + 'manifest.json', 'utf8'));
const hb = readFileSync(D + man.height.file);
const height = new HeightMap(man.height, new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2));
const cw = new CollisionWorld(height);
cw.setLandmarkSites(JSON.parse(readFileSync(D + 'landmark-sites.json', 'utf8')).sites);
const LANDMARKS = JSON.parse(readFileSync(D + 'landmarks.json', 'utf8')) as { id: string; kind: string; name: string; x: number; z: number }[];
const targets = photoTargets(LANDMARKS, (x, z) => height.sample(x, z));
const known = targets.map((t) => t.id);
// the chunks within each landmark's farthest shot (and a margin), as the game streams them round the player
{
  const want = new Set<string>();
  for (const t of targets) {
    const r = Math.ceil((t.far + 300) / CHUNK_SIZE), cx = Math.floor(t.x / CHUNK_SIZE), cz = Math.floor(t.z / CHUNK_SIZE);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) want.add(`${cx + dx}_${cz + dz}`);
  }
  for (const k of want) if (existsSync(`${D}chunks/${k}.json`)) cw.addChunk(JSON.parse(readFileSync(`${D}chunks/${k}.json`, 'utf8')));
}
const ray: SightRay = (ox, oy, oz, dx, dy, dz) => cw.sightLine(ox, oy, oz, dx, dy, dz);
const T = (id: string) => targets.find((t) => t.id === id)!;
/** A camera standing at (x, z) on the ground, at about the third-person camera's height, looking at (lx, lz). */
const eyeAt = (x: number, z: number) => ({ x, y: cw.groundAt(x, z, 50).h + 2.2, z });
const look = (x: number, z: number, lx: number, lz: number) => ({ x: lx - x, y: 0, z: lz - z });
const clearGround = (x: number, z: number) => { const g = cw.groundAt(x, z, 50).h; return cw.isLoaded(x, z) && !cw.inWater(x, z) && !cw.insideBuilding(x, z, g + 0.5); };

// The Done-when places (Tua Pek Kong Temple, 30 m from its point): east of it on the open street, it is in view; on
// the far side of the row to its north, the same distance, a building is in the way. (tests/e2e/econ-e6b.spec.ts too)
const VALID = { id: 'tua-pek-kong', x: 533, z: 151 }, BEHIND = { id: 'tua-pek-kong', x: 503, z: 181 };

test('the targets: the public landmarks of the map, each with a distance band and a size', () => {
  assert.equal(targets.length, LANDMARKS.filter(isPublicLandmark).length);
  assert.ok(targets.length >= 25, `${targets.length} public landmarks`);
  for (const t of targets) {
    assert.ok(t.r > 0 && t.near >= 0 && t.near < t.far && t.far <= 600, t.id);
    assert.ok(Number.isFinite(t.y), t.id);
  }
  // no business: the malls, markets and food courts are not landmarks a photo collects
  for (const id of ['the-spring', 'satok-market', 'lau-ya-keng-food-court', 'kubah-ria']) assert.ok(!known.includes(id), id);
});

test('inView: the distance band, the framing (by the landmark\'s size) and the line of sight', () => {
  const t: PhotoTarget = { id: 'x', name: 'X', x: 0, z: 0, y: 5, r: 10, near: 6, far: 200 };
  const at = (x: number, z: number, dx: number, dz: number, r?: SightRay) => inView(t, { x, y: 2, z }, { x: dx, y: 0, z: dz }, r);
  assert.equal(at(0, 100, 0, -1).why, 'ok');
  assert.equal(at(0, 250, 0, -1).why, 'far');
  assert.equal(at(0, 3, 0, -1).why, 'near');
  assert.equal(at(0, 100, 1, 0).why, 'frame');
  // within the frame's 18 degrees plus the angle its own size takes up (atan(10 / 100) = 5.7 degrees)
  assert.equal(at(0, 100, Math.tan((23 * Math.PI) / 180), -1).why, 'ok');
  assert.equal(at(0, 100, Math.tan((25 * Math.PI) / 180), -1).why, 'frame');
  // a wall halfway across every ray: blocked; a wall within r of the landmark's point is the landmark itself
  assert.equal(at(0, 100, 0, -1, () => 0.5).why, 'blocked');
  assert.equal(at(0, 100, 0, -1, () => 0.95).why, 'ok');
  assert.equal(at(0, 100, 0, -1, () => 1).why, 'ok');
  // one ray of three clear (past a corner) is enough
  let n = 0;
  assert.equal(at(0, 100, 0, -1, () => (n++ === 2 ? 1 : 0.3)).why, 'ok');
  // no ray is cast unless the distance and the framing pass
  let cast = 0;
  at(0, 250, 0, -1, () => { cast++; return 1; });
  at(0, 100, 1, 0, () => { cast++; return 1; });
  assert.equal(cast, 0);
});

test('the real map: every public landmark can be photographed from open ground, and from somewhere it is behind a building', () => {
  const none: string[] = [], neverBlocked: string[] = [];
  for (const t of targets) {
    let ok = 0, blocked = 0;
    for (let k = 0; k < 36; k++) for (const f of [0.15, 0.3, 0.5, 0.75, 0.95]) {
      const a = (k / 36) * 2 * Math.PI, d = Math.max(t.near + 2, t.far * f), x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d;
      if (!clearGround(x, z)) continue;
      const c = inView(t, eyeAt(x, z), look(x, z, t.x, t.z), ray);
      if (c.ok) ok++;
      else if (c.why === 'blocked') blocked++;
    }
    if (!ok) none.push(t.id);
    if (!blocked) neverBlocked.push(t.id);
  }
  assert.deepEqual(none, [], 'landmarks with no place to photograph them from');
  assert.deepEqual(neverBlocked, [], 'landmarks no building ever hides');
});

test('Done when (the real map): a landmark photographed from a valid place pays once; a second shot pays nothing; one from behind a building is refused', () => {
  const t = T(VALID.id), album = emptyAlbum(), day = { night: false, rain: false };
  assert.ok(clearGround(VALID.x, VALID.z) && clearGround(BEHIND.x, BEHIND.z));
  // from behind the row: in the band and in frame, but a building is in the way
  const hidden = shoot(targets, eyeAt(BEHIND.x, BEHIND.z), look(BEHIND.x, BEHIND.z, t.x, t.z), ray, album.shots);
  assert.equal(hidden.target, null);
  assert.equal(hidden.near?.target.id, t.id);
  assert.equal(hidden.near?.check.why, 'blocked');
  // from the open street: collected and paid
  const shot = shoot(targets, eyeAt(VALID.x, VALID.z), look(VALID.x, VALID.z, t.x, t.z), ray, album.shots);
  assert.equal(shot.target?.id, t.id);
  const first = collect(album, t.id, day, known);
  assert.deepEqual([first.first, first.paid], [true, tuning('photo').landmark]);
  // the second shot: the same landmark, nothing paid
  const again = shoot(targets, eyeAt(VALID.x, VALID.z), look(VALID.x, VALID.z, t.x, t.z), ray, album.shots);
  assert.equal(again.target?.id, t.id);
  const second = collect(album, t.id, day, known);
  assert.deepEqual([second.first, second.paid], [false, 0]);
  assert.deepEqual(album.shots, [t.id]);
});

test('the classic shots across the river count: Fort Margherita and the DUN from the Waterfront by the Square Tower', () => {
  const at = { x: 149, z: -205 }; // (on the promenade, east of the Square Tower)
  assert.ok(clearGround(at.x, at.z));
  for (const id of ['fort-margherita', 'dun']) {
    const t = T(id), c = inView(t, eyeAt(at.x, at.z), look(at.x, at.z, t.x, t.z), ray);
    assert.equal(c.why, 'ok', `${id}: ${Math.round(c.dist)} m, ${c.why}`);
  }
});

test('the shutter: the subject is the landmark nearest the centre that is not yet in the album; else why not', () => {
  const a: PhotoTarget = { id: 'a', name: 'A', x: 0, z: 0, y: 5, r: 10, near: 6, far: 200 };
  const b: PhotoTarget = { id: 'b', name: 'B', x: 15, z: -20, y: 5, r: 10, near: 6, far: 200 };
  const eye = { x: 0, y: 2, z: 100 }, dir = { x: 0, y: 0, z: -1 }, clear: SightRay = () => 1;
  assert.equal(shoot([a, b], eye, dir, clear).target?.id, 'a');
  assert.equal(shoot([a, b], eye, dir, clear, ['a']).target?.id, 'b');
  assert.equal(shoot([a, b], eye, dir, clear, ['a', 'b']).target?.id, 'a');
  const blocked = shoot([a], eye, dir, () => 0.2);
  assert.deepEqual([blocked.target, blocked.near?.check.why], [null, 'blocked']);
  const far = shoot([a], { x: 0, y: 2, z: 300 }, dir, clear);
  assert.deepEqual([far.target, far.near?.check.why, far.near?.target.id], [null, 'far', 'a']);
  assert.deepEqual(shoot([a], eye, { x: 0, y: 0, z: 1 }, clear), { target: null, check: null, near: null });
  // farther than 1.5 times its farthest shot, a landmark in frame is not mentioned
  assert.deepEqual(shoot([a], { x: 0, y: 2, z: 301 }, dir, clear), { target: null, check: null, near: null });
  assert.equal(framing([a], { x: 0, y: 2, z: 301 }, dir), null);
  // the viewfinder's hint: no ray, the subject nearest the centre, else the one out of its band
  assert.equal(framing([a, b], eye, dir)?.target.id, 'a');
  assert.equal(framing([a], { x: 0, y: 2, z: 300 }, dir)?.check.why, 'far');
  assert.equal(framing([a], eye, { x: 1, y: 0, z: 0 }), null);
});

test('sets: a set completed pays its bonus once; night and rain shots count toward their sets, a landmark again at night too', () => {
  const p = tuning('photo'), album = emptyAlbum(), day = { night: false, rain: false };
  const old = PHOTO_SETS.find((s) => s.id === 'museums')!.ids!.filter((id) => known.includes(id));
  let paid = 0;
  for (const [i, id] of old.entries()) {
    const c = collect(album, id, day, known);
    paid += c.paid;
    assert.equal(c.sets.some((s) => s.id === 'museums'), i === old.length - 1, id);
  }
  // (the textile museum is in the old town too: that set is not complete yet)
  assert.equal(paid, old.length * p.landmark + p.setBonus);
  assert.ok(album.sets.includes('museums'));
  // a set already paid never pays again
  assert.equal(collect(album, old[0], day, known).paid, 0);
  // night: a landmark already photographed, again at night, counts (and pays only when the night set completes)
  const night = { night: true, rain: false };
  const shots: number[] = [];
  for (const id of old.slice(0, p.nightShots)) shots.push(collect(album, id, night, known).paid);
  assert.deepEqual(shots, [...Array(p.nightShots - 1).fill(0), p.smallSetBonus]);
  assert.equal(collect(album, old[0], night, known).paid, 0);
  // rain: a new landmark in the rain pays the landmark, and counts for the rain set
  const fresh = known.find((id) => !album.shots.includes(id))!;
  const r = collect(album, fresh, { night: false, rain: true }, known);
  assert.deepEqual([r.first, r.rain, r.paid], [true, true, p.landmark]);
  const v = setViews(album, known).find((s) => s.id === 'rain')!;
  assert.deepEqual([v.have, v.need, v.paid], [1, p.rainShots, false]);
  // a listed landmark the map lacks is left out of its set
  const lacking = setViews(emptyAlbum(), known.filter((id) => id !== 'st-joseph')).find((s) => s.id === 'worship')!;
  assert.equal(lacking.need, PHOTO_SETS.find((s) => s.id === 'worship')!.ids!.length - 1);
  // every listed landmark is on the map
  for (const s of PHOTO_SETS) for (const id of s.ids ?? []) assert.ok(known.includes(id), `${s.id}: ${id}`);
});

test('night and rain: the hours wrap past midnight; rain from its strength', () => {
  const p = tuning('photo');
  assert.equal(conditions(p.nightFrom, 0).night, true);
  assert.equal(conditions(2, 0).night, true);
  assert.equal(conditions(p.nightTo, 0).night, false);
  assert.equal(conditions(12, 0).night, false);
  assert.equal(conditions(12, p.rainFrom).rain, true);
  assert.equal(conditions(12, p.rainFrom - 0.01).rain, false);
});

test('save: the album survives a save and a reload; a save from before E6b, a damaged album and version 1 read as an empty one', () => {
  const s = freshSave2();
  assert.deepEqual(s.album, emptyAlbum());
  collect(s.album, 'square-tower', { night: true, rain: false }, known);
  collect(s.album, 'old-courthouse', { night: false, rain: true }, known);
  const back = parseSave2(JSON.stringify(s))!;
  assert.deepEqual(back.album, { shots: ['square-tower', 'old-courthouse'], night: ['square-tower'], rain: ['old-courthouse'], sets: [] });
  // the light studies' keys stay in `photos`, apart from the album
  s.photos.push('study:bazaar:0');
  assert.deepEqual(parseSave2(JSON.stringify(s))!.photos, ['study:bazaar:0']);
  // a v2 save written before E6b (no album field)
  const before = JSON.parse(JSON.stringify(freshSave2()));
  delete before.album;
  before.money = 42;
  const old = parseSave2(JSON.stringify(before))!;
  assert.equal(old.money, 42);
  assert.deepEqual(old.album, emptyAlbum());
  // damaged: a wrong type, bad ids, repeats, unknown fields
  assert.deepEqual(readAlbum('x'), emptyAlbum());
  assert.deepEqual(readAlbum([1, 2]), emptyAlbum());
  assert.deepEqual(readAlbum({ shots: ['cat-statue', 'cat-statue', 5, '<b>', 'dun'], night: 'dun', rain: [null], sets: ['oldtown'], cheat: 1 }), { shots: ['cat-statue', 'dun'], night: [], rain: [], sets: ['oldtown'] });
  assert.equal(readAlbum({ shots: Array.from({ length: 500 }, (_, i) => `l${i}`) }).shots.length, 200);
  // version 1 carried over: no photographs
  assert.deepEqual(migrateV1({ v: 1, money: 10, earned: 10, delivery: 1, taxi: 0, vehicle: null }).album, emptyAlbum());
});

test('the tuning: photo prices in range; a night or rain set no dearer than a set of landmarks', () => {
  const p = tuning('photo');
  assert.ok(p.landmark > 0 && p.setBonus > 0 && p.smallSetBonus <= p.setBonus);
  const bad = structuredClone(raw) as any;
  bad.photo.smallSetBonus = bad.photo.setBonus + 1;
  assert.throws(() => parseEconomy(bad), /night or rain set/);
  const unknown = structuredClone(raw) as any;
  unknown.photo.selfie = 1;
  assert.throws(() => parseEconomy(unknown), /photo\.selfie/);
});

test('the photo check is cheap: the viewfinder\'s hint over every landmark and a full shutter on the real map', () => {
  const eye = eyeAt(VALID.x, VALID.z), dir = look(VALID.x, VALID.z, T(VALID.id).x, T(VALID.id).z);
  let t0 = performance.now();
  for (let i = 0; i < 1000; i++) framing(targets, eye, dir);
  const hint = (performance.now() - t0) / 1000;
  t0 = performance.now();
  for (let i = 0; i < 100; i++) shoot(targets, eye, dir, ray);
  const shutter = (performance.now() - t0) / 100;
  assert.ok(hint < 0.5, `hint ${hint.toFixed(3)} ms`);
  assert.ok(shutter < 20, `shutter ${shutter.toFixed(2)} ms`);
});
