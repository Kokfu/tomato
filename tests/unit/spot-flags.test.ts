// "Flag this spot": the record, the texts made from a list, and what the dev server accepts and writes (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { geoToWorld } from '../../src/world/GeoProjection.ts';
import {
  NOTE_MAX, buildFlag, headingOfYaw, htmlReport, isSpotFlag, lookPoint, markdownList, photoMatchPoints, viewFromCamera,
} from '../../src/spotflags/record.ts';
import type { FlagInput, SpotFlag } from '../../src/spotflags/record.ts';
import { batchName, jpegBytes, refuse, writeBatch } from '../../tools/dev/flags-server.ts';

// (the smallest bytes the server takes for a JPEG: start and end of image)
const THUMB = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64')}`;
const [X, Z] = geoToWorld(1.558, 110.345);

const input = (over: Partial<FlagInput> = {}): FlagInput => ({
  view: viewFromCamera({ x: X, y: 12, z: Z }, { x: 1, y: 0, z: 0 }, 60, 2, 'c'),
  link: 'http://localhost:3000/?view=1,2,3,0,0,60&render=c',
  hour: 9 + 40 / 60, rain: 0, quality: 'medium', mode: 'walk', thumb: THUMB,
  now: new Date(2026, 11, 4, 15, 30, 5), rand: 0.5,
  ...over,
});
const flag = (over: Partial<FlagInput> = {}): SpotFlag => buildFlag(input(over));

test('a view from a camera: yaw, pitch, height above ground, lat / lon', () => {
  const east = viewFromCamera({ x: X, y: 12, z: Z }, { x: 1, y: 0, z: 0 }, 60, 2, 'c');
  assert.ok(Math.abs(east.yaw + Math.PI / 2) < 1e-4);
  assert.equal(east.pitch, 0);
  assert.equal(east.above, 10);
  assert.equal(east.mode, 'c');
  assert.ok(Math.abs(east.lat - 1.558) < 1e-5 && Math.abs(east.lon - 110.345) < 1e-5);
  const down = viewFromCamera({ x: 0, y: 5, z: 0 }, { x: 0, y: -Math.SQRT1_2, z: -Math.SQRT1_2 }, 45, 0);
  assert.ok(Math.abs(down.yaw) < 1e-4 && Math.abs(down.pitch + Math.PI / 4) < 1e-4);
  assert.equal(down.fov, 45);
});

test('compass heading of a yaw (the camera looks along -sin, -cos; +z is south)', () => {
  assert.equal(headingOfYaw(0), 0);
  assert.equal(headingOfYaw(-Math.PI / 2), 90);
  assert.equal(headingOfYaw(Math.PI), 180);
  assert.equal(headingOfYaw(Math.PI / 2), 270);
  assert.equal(headingOfYaw(Math.PI / 2 - 2 * Math.PI), 270);
});

test('the record: id, one-line note, category, view, link, position, time, rain, quality, date, picture', () => {
  const f = flag({ note: '  Wrong   storeys:\n three, not two  ', category: 'road', rain: 0.4567 });
  assert.match(f.id, /^[a-z0-9]+-[a-z0-9]{4}$/);
  assert.equal(f.note, 'Wrong storeys: three, not two');
  assert.equal(f.category, 'road');
  assert.equal(f.heading, 90);
  assert.equal(f.hour, 9.667);
  assert.equal(f.rain, 0.46);
  assert.equal(f.quality, 'medium');
  assert.equal(f.lat, f.view.lat);
  assert.equal(f.date, new Date(2026, 11, 4, 15, 30, 5).toISOString());
  assert.equal(f.thumb, THUMB);
  assert.equal(flag().category, 'building');
  assert.equal(flag({ note: 'x'.repeat(900) }).note.length, NOTE_MAX);
  assert.ok(isSpotFlag(f));
  assert.ok(isSpotFlag(JSON.parse(JSON.stringify(f))));
  for (const bad of [null, {}, { ...f, view: undefined }, { ...f, lat: 'x' }, { ...f, category: 'nope' }, { ...f, thumb: 1 }]) assert.ok(!isSpotFlag(bad));
});

test('markdown list: numbered oldest first, with notes, coordinates and links, notes cannot add structure', () => {
  const later = flag({ note: 'second [x](http://evil) <img>', category: 'nature', now: new Date(2026, 11, 4, 16, 0), mode: 'fly', rain: 1 });
  const first = flag({ note: '' });
  const md = markdownList([later, first]);
  assert.match(md, /^Kuching 3D: 2 flagged spots\n/);
  assert.ok(md.indexOf('1. **Building** · (no note)') < md.indexOf('2. **Tree & ground** · second'));
  assert.ok(md.includes('second \\[x\\](http://evil) \\<img\\>'));
  assert.ok(md.includes('1.558000, 110.345000 · heading 90° · 10.0 m above ground · FOV 60°'));
  assert.ok(md.includes('2026-12-04 16:00 · fly · game time 09:40 · rain 100% · medium quality'));
  assert.ok(md.includes(`View: <${later.link}>`));
  assert.ok(!md.includes('data:image'));
  assert.match(markdownList([first]), /1 flagged spot\n/);
});

test('the self-contained HTML: pictures embedded, notes escaped, the data recoverable', () => {
  const f = flag({ note: 'a </script><script>alert(1)</script> note' });
  const html = htmlReport([f], f.date);
  assert.ok(html.includes(`src="${THUMB}"`));
  assert.ok(!html.includes('<script>alert'));
  const data = /<script type="application\/json" id="spot-flags">(.*)<\/script>/.exec(html)![1];
  assert.deepEqual(JSON.parse(data).flags, [f]);
});

test('photo-match points: a low camera is the point; a high one is where it looks on the ground', () => {
  const low = flag(), high = flag({ view: viewFromCamera({ x: X, y: 52, z: Z }, { x: 0, y: -Math.SQRT1_2, z: -Math.SQRT1_2 }, 60, 2) });
  assert.deepEqual(lookPoint(low), { lat: low.lat, lon: low.lon });
  const p = lookPoint(high); // 50 m up, 45° down, looking north: 50 m north
  assert.ok(Math.abs((p.lat - high.lat) * 111_320 - 50) < 0.5, String((p.lat - high.lat) * 111_320));
  assert.ok(Math.abs(p.lon - high.lon) < 1e-6);
  assert.deepEqual(photoMatchPoints([low]), [{ name: '01-building', lat: low.lat, lon: low.lon, heading: 90, radius: 40 }]);
});

test('the dev server takes flags only from this computer’s own page', () => {
  const ok = { method: 'POST', remote: '127.0.0.1', host: 'localhost:3000', origin: 'http://localhost:3000', contentType: 'application/json' };
  assert.equal(refuse(ok), null);
  assert.equal(refuse({ ...ok, remote: '::1', host: '[::1]:3000', origin: 'http://[::1]:3000' }), null);
  assert.equal(refuse({ ...ok, origin: undefined }), null);
  assert.equal(refuse({ ...ok, method: 'GET' })![0], 405);
  assert.equal(refuse({ ...ok, remote: '192.168.0.9' })![0], 403);
  assert.equal(refuse({ ...ok, remote: '203.0.113.5' })![0], 403);
  assert.equal(refuse({ ...ok, host: 'kuching.duckdns.org:3000' })![0], 403);
  assert.equal(refuse({ ...ok, origin: 'https://example.com' })![0], 403);
  assert.equal(refuse({ ...ok, contentType: 'text/plain' })![0], 415);
});

test('a batch on disk: flags.json, numbered pictures, README and points; a second batch gets its own folder', () => {
  const root = mkdtempSync(join(tmpdir(), 'k3d-flags-test-'));
  try {
    const now = new Date(2026, 11, 4, 17, 5, 9);
    assert.equal(batchName(now), '2026-12-04-170509');
    const a = flag({ note: 'first' }), b = { ...flag({ note: 'second', now: new Date(2026, 11, 4, 16, 0), thumb: 'data:image/png;base64,AAAA' }), sentAt: 'x' };
    const r = writeBatch(root, [b, a], now);
    assert.equal(r.count, 2);
    const j = JSON.parse(readFileSync(join(r.dir, 'flags.json'), 'utf8'));
    assert.deepEqual(j.flags.map((f: any) => [f.number, f.note, f.image]), [[1, 'first', '01.jpg'], [2, 'second', null]]);
    assert.ok(!('thumb' in j.flags[0]) && !('sentAt' in j.flags[1]));
    assert.deepEqual([...readFileSync(join(r.dir, '01.jpg'))], [0xff, 0xd8, 0xff, 0xd9]);
    assert.ok(!existsSync(join(r.dir, '02.jpg')));
    const md = readFileSync(join(r.dir, 'README.md'), 'utf8');
    assert.ok(md.includes('## 01 · Building') && md.includes('first') && md.includes('![flag 01](01.jpg)') && md.includes(a.link));
    assert.equal(JSON.parse(readFileSync(join(r.dir, 'points.json'), 'utf8')).length, 2);
    assert.equal(writeBatch(root, [a], now).batch, '2026-12-04-170509-2');
    assert.equal(jpegBytes('data:image/jpeg;base64,AAAA'), null);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
