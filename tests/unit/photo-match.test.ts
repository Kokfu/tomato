// R3 photo-match (node --test): lat/lon -> world, compass -> camera yaw, field of view, photo selection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { ORIGIN_LAT, ORIGIN_LON, worldDirToBearing } from '../../src/world/GeoProjection.ts';
import {
  compassToYaw, geoToWorld, horizontalFov, isDaylight, jpegSize, nearestOnLines, offAxis, selectPhotos, verticalFov, yawToCompass,
} from '../../tools/dev/photo-match-lib.ts';

const close = (a: number, b: number, tol: number, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} != ${b}`);

test('lat/lon -> world: origin, axes and the mapped landmarks', () => {
  const [x0, z0] = geoToWorld(ORIGIN_LAT, ORIGIN_LON);
  close(x0, 0, 1e-6); close(z0, 0, 1e-6);
  const [, zn] = geoToWorld(ORIGIN_LAT + 0.001, ORIGIN_LON), [xe, ze] = geoToWorld(ORIGIN_LAT, ORIGIN_LON + 0.001);
  close(zn, -110.57, 0.05, 'north is -z');
  close(xe, 111.28, 0.05, 'east is +x'); close(ze, 0, 0.01);
  const landmarks = JSON.parse(readFileSync('public/data/kuching/landmarks.json', 'utf8'));
  assert.ok(landmarks.length > 5);
  for (const l of landmarks) { const [x, z] = geoToWorld(l.lat, l.lon); close(x, l.x, 0.2, l.id); close(z, l.z, 0.2, l.id); }
});

test('compass -> yaw: the three.js inspection camera then looks along the compass bearing', () => {
  const cam = new THREE.PerspectiveCamera(), dir = new THREE.Vector3();
  for (const compass of [0, 1, 45, 90, 135, 180, 181, 270, 359, 360, -90, 450]) {
    const yaw = compassToYaw(compass);
    assert.ok(yaw > -Math.PI - 1e-9 && yaw <= Math.PI + 1e-9);
    cam.rotation.set(0, yaw, 0, 'YXZ'); // as FlyMode.update does
    cam.getWorldDirection(dir);
    const want = ((compass % 360) + 360) % 360;
    for (const got of [worldDirToBearing(dir.x, dir.z), worldDirToBearing(-Math.sin(yaw), -Math.cos(yaw)), yawToCompass(yaw)]) {
      close(((got - want + 540) % 360) - 180, 0, 1e-6, `compass ${compass}`);
    }
  }
  close(compassToYaw(0), 0, 1e-12, 'yaw 0 looks north');
  close(compassToYaw(90), -Math.PI / 2, 1e-12, 'east');
});

test('field of view: Mapillary focal length, default, horizontal -> vertical', () => {
  const f = horizontalFov('perspective', [0.85, 0, 0], 4 / 3);
  assert.equal(f.source, 'camera'); close(f.hfov, 60.93, 0.01);
  const portrait = horizontalFov('perspective', [0.85, 0, 0], 3 / 4);
  assert.equal(portrait.source, 'camera'); close(verticalFov(portrait.hfov, 3 / 4), 60.93, 0.01, 'the long side keeps its angle');
  close(horizontalFov('fisheye', [0.5], 4 / 3).hfov, 114.59, 0.01);
  assert.deepEqual(horizontalFov(undefined, undefined, 16 / 9), { hfov: 70, source: 'default' });
  assert.equal(horizontalFov('perspective', [50], 1.5).source, 'default'); // nonsense focal length
  close(verticalFov(90, 1), 90, 1e-9); close(verticalFov(70, 4 / 3), 55.41, 0.01);
});

test('selection: daylight and recent first, one photo per spacing step, spread out to the limit', () => {
  const noon = Date.UTC(2024, 0, 1, 4), night = Date.UTC(2025, 0, 1, 15); // 12:00 and 23:00 in Kuching
  assert.ok(isDaylight(noon) && !isDaylight(night));
  const p = (id: string, x: number, capturedAt = noon, computed = true) => ({ id, x, z: 0, capturedAt, computed });
  const got = selectPhotos([p('night', 0, night), p('old', 1), p('new', 2, noon + 1000), p('raw', 3, noon + 2000, false), p('next', 60), p('close', 80)], { spacing: 50, max: 10 });
  assert.deepEqual(got.map((c) => c.id), ['new', 'next']); // 'old', 'night', 'raw' share its step; 'close' shares next's
  const line = Array.from({ length: 11 }, (_, i) => p(`p${i}`, i * 100, noon - i));
  assert.deepEqual(selectPhotos(line, { spacing: 50, max: 3 }).map((c) => c.x), [0, 1000, 500]);
  assert.equal(selectPhotos(line, { spacing: 50, max: 3 }, [{ x: 0, z: 10 }]).some((c) => c.x === 0), false);
});

test('street fit and JPEG size', () => {
  const lines = [[0, 0, 100, 0]]; // runs east
  const n = nearestOnLines(50, 7, lines);
  close(n.d, 7, 1e-9); close(n.bearing, 90, 1e-9);
  close(offAxis(275, n.bearing), 5, 1e-9); close(offAxis(0, n.bearing), 90, 1e-9);
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 3, 0, 4, 0, 1, 1, 0x11, 0]);
  assert.deepEqual(jpegSize(jpg), { width: 1024, height: 768 });
  assert.equal(jpegSize(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), null);
});
