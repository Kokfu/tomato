// R3 photo-match (node --test): lat/lon -> world, compass -> camera yaw, field of view, photo selection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { ORIGIN_LAT, ORIGIN_LON, worldDirToBearing } from '../../src/world/GeoProjection.ts';
import {
  compassToYaw, geoToWorld, horizontalFov, isDaylight, jpegSize, nearestOnLines, offAxis, parseToken, pitchFromRotation, selectPhotos,
  verticalFov, yawToCompass,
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

test('pitch from the camera rotation', () => {
  // the OpenSfM (world -> camera, angle-axis) rotation of a camera looking along `compass`, tilted `up` degrees
  const rotation = (compass: number, up: number) => {
    const cam = new THREE.PerspectiveCamera();
    cam.rotation.set((up * Math.PI) / 180, compassToYaw(compass), 0, 'YXZ');
    // three.js camera axes (right, up, back) -> (right, down, forward); three.js world (east, up, south) -> (east, north, up)
    const toWorld = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0));
    const m = new THREE.Matrix4().makeRotationX(Math.PI).multiply(new THREE.Matrix4().makeRotationFromQuaternion(cam.quaternion).transpose()).multiply(toWorld);
    const q = new THREE.Quaternion().setFromRotationMatrix(m), angle = 2 * Math.acos(Math.min(1, q.w)), n = Math.hypot(q.x, q.y, q.z);
    return [q.x, q.y, q.z].map((v) => (v / n) * angle);
  };
  for (const [compass, up] of [[0, 0], [96.5, 11.2], [209, -1.3], [328, 4]]) close(pitchFromRotation(rotation(compass, up), compass)!, up, 1e-6, `compass ${compass}`);
  assert.equal(pitchFromRotation(rotation(90, 10), 270), null); // disagrees with the compass
  assert.equal(pitchFromRotation(rotation(90, 40), 90), null); // too steep
  assert.equal(pitchFromRotation(undefined, 0), null);
});

test('selection: daylight and recent first, one photo per spacing step, spread out to the limit', () => {
  const noon = Date.UTC(2024, 0, 1, 4), night = Date.UTC(2025, 0, 1, 15); // 12:00 and 23:00 in Kuching
  assert.ok(isDaylight(noon) && !isDaylight(night));
  const p = (id: string, x: number, capturedAt = noon, computed = true) => ({ id, x, z: 0, capturedAt, computed });
  const got = selectPhotos([p('night', 0, night), p('old', 1), p('new', 2, noon + 1000), p('raw', 3, noon + 2000, false), p('next', 60), p('close', 80)], { spacing: 50, max: 10 });
  assert.deepEqual(got.map((c) => c.id), ['new', 'next']); // 'old', 'night', 'raw' share its step; 'close' shares next's
  const side = { ...p('side', 0, noon + 5000), offAxis: 85 }, along = { ...p('along', 4), offAxis: 3 };
  assert.deepEqual(selectPhotos([side, along], { spacing: 50, max: 10 }).map((c) => c.id), ['along']);
  const line = Array.from({ length: 11 }, (_, i) => p(`p${i}`, i * 100, noon - i));
  assert.deepEqual(selectPhotos(line, { spacing: 50, max: 3 }).map((c) => c.x), [0, 1000, 500]);
  assert.equal(selectPhotos(line, { spacing: 50, max: 3 }, [{ x: 0, z: 10 }]).some((c) => c.x === 0), false);
});

test('token: a named line, or a line holding only the token', () => {
  const t = 'MLY|123|0a1b'; // made-up
  for (const env of [`MAPILLARY_TOKEN=${t}`, `A=1\r\nMAPILLARY_TOKEN="${t}"\r\n`, t, `﻿${t}\r\n`]) assert.equal(parseToken(env), t);
  for (const env of ['', 'MAPILLARY_TOKEN=', `OTHER=${t}`, `# ${t}`]) assert.equal(parseToken(env), null);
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
