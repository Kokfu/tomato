// P3 (PLAN_SOUTH.md, "Quality that adapts by itself"): the controller, fed simulated frame times (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { AdaptiveQuality, ADAPTIVE, SCALE_STEPS, DETAIL_STEPS, adaptStart } from '../../src/ui/AdaptiveQuality.ts';

/** Feed `seconds` of frames whose length (ms) depends on the controller's state; returns the changes made meanwhile. */
function run(a: AdaptiveQuality, seconds: number, frameMs: (a: AdaptiveQuality, i: number) => number, x = 0, z = 0): number {
  const before = a.log.length;
  for (let t = 0, i = 0; t < seconds; i++) {
    const ms = frameMs(a, i);
    a.tick(ms / 1000, true, x, z);
    t += ms / 1000;
  }
  return a.log.length - before;
}

/** A pixel-bound device: a fixed cost plus a cost per pixel, presented at 60 Hz steps with a share of late frames. */
const pixelBound = (fixed: number, pixels: number) => (a: AdaptiveQuality) => fixed + pixels * a.scale * a.scale;

test('a fast device is left alone', () => {
  const a = new AdaptiveQuality();
  assert.equal(run(a, 120, () => 16.7), 0);
  assert.equal(a.scale, 1);
  assert.equal(a.detailStep, 0);
});

test('over budget: the render scale steps down one at a time and stops where the frames fit', () => {
  const a = new AdaptiveQuality();
  // 29 ms at full resolution, 21 ms at scale 0.8
  run(a, 120, pixelBound(6.8, 22.2));
  assert.ok(a.scale < 1 && a.scale >= 0.75, `scale ${a.scale}`);
  assert.ok(6.8 + 22.2 * a.scale ** 2 <= ADAPTIVE.overMs, 'settled within the budget');
  assert.equal(a.detailStep, 0, 'detail is not touched while the scale is enough');
  for (let i = 1; i < a.log.length; i++) {
    assert.ok(a.log[i].t - a.log[i - 1].t >= ADAPTIVE.windowS, 'never faster than a window');
    assert.equal(SCALE_STEPS.indexOf(a.log[i].scale), SCALE_STEPS.indexOf(a.log[i - 1].scale) + 1, 'one step at a time');
  }
});

test('the scale never goes below the floor; then the detail steps follow, one at a time', () => {
  const a = new AdaptiveQuality();
  run(a, 200, pixelBound(20, 30));
  assert.equal(a.scale, 0.75);
  assert.equal(Math.min(...a.log.map((c) => c.scale)), 0.75);
  assert.equal(a.detailStep, DETAIL_STEPS.length - 1);
  const detail = a.log.map((c) => c.detail).filter((d) => d > 0);
  assert.deepEqual(detail, DETAIL_STEPS.slice(1).map((_, i) => i + 1));
  assert.deepEqual(a.detail, DETAIL_STEPS[DETAIL_STEPS.length - 1]);
});

test('headroom: detail comes back first, then the scale, slowly', () => {
  const a = new AdaptiveQuality();
  run(a, 200, pixelBound(20, 30));
  const n = a.log.length;
  run(a, 200, () => 16.7);
  assert.equal(a.scale, 1);
  assert.equal(a.detailStep, 0);
  const up = a.log.slice(n);
  assert.ok(up.every((c) => c.why === 'headroom'));
  assert.equal(up[0].detail, 0);
  assert.equal(up[0].scale, 0.75, 'the detail comes back before the scale');
  for (let i = 1; i < up.length; i++) assert.ok(up[i].t - up[i - 1].t >= ADAPTIVE.upWindows * ADAPTIVE.windowS);
});

test('between the two thresholds nothing changes', () => {
  const a = new AdaptiveQuality();
  assert.equal(run(a, 300, () => (ADAPTIVE.overMs + ADAPTIVE.underMs) / 2), 0);
});

test('a step up that does not hold is retried ever more rarely (no oscillation)', () => {
  const a = new AdaptiveQuality();
  // the worst case for hysteresis: over budget at 0.95 and above, clear headroom at 0.9 and below
  const jump = (c: AdaptiveQuality) => (c.scale > 0.92 ? 26 : 17);
  run(a, 900, jump);
  const ups = a.log.filter((c) => c.why === 'headroom').map((c) => c.t);
  assert.ok(ups.length >= 2 && ups.length <= 7, `${ups.length} tries in 15 minutes`);
  const gaps = ups.slice(1).map((t, i) => t - ups[i]);
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] >= gaps[i - 1] - 1, `gaps grow: ${gaps.join(', ')}`);
  assert.ok(gaps[gaps.length - 1] >= ADAPTIVE.backoffMaxS * 0.9 || gaps.length < 4, `last gap ${gaps[gaps.length - 1]}`);
});

test('a capped frame rate (30 Hz battery saver, a throttled window) gets its full quality back and is left alone', () => {
  for (const ms of [33.3, 66.7]) {
    const a = new AdaptiveQuality();
    run(a, 60, (_c, i) => ms + ((i % 5) - 2) * 0.6); // with the usual jitter
    assert.equal(a.scale, 1, `${ms}`);
    assert.equal(a.detailStep, 0);
    assert.equal(a.log[a.log.length - 1].why, 'capped');
    assert.equal(run(a, 120, () => ms), 0, 'locked');
  }
});

test('a capped display is looked at again ever more rarely', () => {
  const a = new AdaptiveQuality();
  run(a, 1500, () => 33.3);
  const at = a.log.filter((c) => c.why === 'capped').map((c) => c.t);
  assert.ok(at.length >= 2 && at.length <= 4, `${at.length} verdicts in 25 minutes`);
  for (let i = 2; i < at.length; i++) assert.ok(at[i] - at[i - 1] > at[i - 1] - at[i - 2], `gaps grow: ${at.join(', ')}`);
});

test('a descent that worked is forgotten: a later stretch at 30 fps is not taken for a cap', () => {
  const a = new AdaptiveQuality();
  run(a, 60, (c) => (c.scale > 0.76 ? 33.3 : 20)); // within budget only at the floor
  assert.equal(a.scale, 0.75);
  run(a, 15, () => 33.3); // a heavy place, every frame two refreshes
  assert.equal(a.scale, 0.75);
  assert.ok(!a.log.some((c) => c.why === 'capped' || c.why === 'not-pixels'), JSON.stringify(a.log));
});

test('not limited by pixels: the resolution comes back, then detail steps are tried', () => {
  const a = new AdaptiveQuality();
  run(a, 25, (_c, i) => (i % 2 ? 24 : 36)); // CPU-bound: the same whatever the scale
  assert.ok(a.log.some((c) => c.why === 'not-pixels'), JSON.stringify(a.log));
  assert.equal(a.scale, 1);
  run(a, 40, (_c, i) => (i % 2 ? 24 : 36));
  assert.equal(a.scale, 1, 'the scale is locked');
  assert.ok(a.detailStep > 0);
});

test('pause, teleports and stalls are not measured', () => {
  const a = new AdaptiveQuality();
  for (let i = 0; i < 2000; i++) a.tick(0.05, false);
  assert.equal(a.windows, 0);
  for (let i = 0; i < 100; i++) a.tick(0.6, true);
  assert.equal(a.windows, 0, 'stalls');
  for (let i = 0; i < 100; i++) a.tick(0.05, true, i * 100, 0); // a new place every frame
  assert.equal(a.windows, 0, 'jumps');
  assert.equal(a.scale, 1);
});

test('off: nothing changes; reset goes back to the preset', () => {
  const a = new AdaptiveQuality();
  run(a, 60, pixelBound(20, 30));
  assert.ok(a.scale < 1);
  a.reset();
  assert.equal(a.scale, 1);
  assert.equal(a.detailStep, 0);
  a.enabled = false;
  assert.equal(run(a, 60, () => 60), 0);
  assert.equal(a.scale, 1);
});

test('force holds the given steps (a measuring aid)', () => {
  const a = new AdaptiveQuality();
  a.force(9, 9);
  assert.equal(a.scale, 0.75);
  assert.equal(a.detailStep, DETAIL_STEPS.length - 1);
  assert.equal(run(a, 60, () => 60), 0);
  a.reset();
  assert.equal(a.scale, 0.75, 'a new preset keeps the forced steps');
});

test('start-up setting: the address, then the saved choice; off in an automated browser unless asked', () => {
  assert.equal(adaptStart('', null, false), true);
  assert.equal(adaptStart('', '0', false), false);
  assert.equal(adaptStart('?adapt=0', '1', false), false);
  assert.equal(adaptStart('?adapt=1', '0', false), true);
  assert.equal(adaptStart('', null, true), false);
  assert.equal(adaptStart('?adapt=1', null, true), true);
});

test('phone speed: frames at one or two vsyncs with a mean under the budget but a p95 over it still step down', () => {
  // the phone in Jalan China after the HUD blur went: mean 21 ms, 28 % of frames at two vsyncs (p95 36 ms) at full
  // resolution, none at 0.75
  const share = (a: AdaptiveQuality) => Math.max(0, 0.28 * (a.scale - 0.75) / 0.25);
  const vsync = (a: AdaptiveQuality, i: number) => (((i * 0.618034) % 1) < share(a) ? 33.4 : 16.7);
  const a = new AdaptiveQuality();
  run(a, 240, vsync);
  assert.ok(a.scale < 1, 'stepped down');
  assert.ok(share(a) <= 0.1, `settled where at most 10 % of frames take two vsyncs (scale ${a.scale})`);
  assert.equal(a.detailStep, 0, 'the crowd stays');
  const settled = a.log.length;
  run(a, 600, vsync);
  assert.ok(a.log.length - settled <= 4, `no oscillation (${a.log.length - settled} changes in 10 min)`);
});
