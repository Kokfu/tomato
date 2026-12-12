// PLAN_ECONOMY.md E9 on the emulated phone (mobile-390, Chromium touch emulation): the tambang is boarded by tapping
// its prompt, crossed to the jetty across with nothing but the touch pedals and the steering pad (fingers put down,
// moved and lifted through CDP, as a browser sends them), paid there, and left with the EXIT button. The driving HUD
// and the prompt overlap nothing at the jetty and at the helm.
import { test, expect } from '@playwright/test';
import type { CDPSession, Page } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { k3d, openWith, overlaps, rm, startAtCar } from './econ-helpers.ts';
import { atJetty, jetty, routeBetween } from './econ-e9-helpers.ts';

type Pt = { x: number; y: number; id: number };
const send = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', pts: Pt[]) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ x: p.x, y: p.y, id: p.id, radiusX: 8, radiusY: 8, force: 1 })) });
const centre = async (page: Page, sel: string, fx = 0.5): Promise<{ x: number; y: number }> => {
  const b = (await page.locator(sel).boundingBox())!;
  return { x: b.x + b.width * fx, y: b.y + b.height / 2 };
};
/** One finger lifts while the others stay down (CDP's touchEnd lifts every finger: a page-level TouchEvent instead). */
const liftOne = (page: Page, lift: Pt, keep: Pt[]) => page.evaluate(({ lift, keep }) => {
  const mk = (p: { x: number; y: number; id: number }) => new Touch({ identifier: p.id, target: document.elementFromPoint(p.x, p.y)!, clientX: p.x, clientY: p.y });
  const t = mk(lift);
  t.target.dispatchEvent(new TouchEvent('touchend', { changedTouches: [t], touches: keep.map(mk), bubbles: true, cancelable: true }));
}, { lift, keep });
const boat = (page: Page) => k3d(page, (k) => { const b = k.play.ferry.boat; return { blocked: b.blocked, x: b.x, z: b.z, heading: b.heading, vf: b.vf, speed: b.speed, afloat: b.canLie(b.x, b.z, b.heading), water: k.world.collision.inWater(b.x, b.z), paid: k.play.ferry.done.length, moveX: k.input.moveX, moveY: k.input.moveY }; });

test.describe('E9 tambang on touch', () => {
  test('tapped aboard, steered across by the touch pedals and paid, EXIT ashore; nothing overlaps', async ({ page }) => {
    test.setTimeout(480_000);
    const issues = watch(page);
    await openWith(page, {}, './?hotspots=0');
    await startAtCar(page);
    await k3d(page, (k) => { k.setTime(12); k.setSimulatedDt(1 / 60); });
    const cdp = await page.context().newCDPSession(page);
    const from = jetty('Batu Jetty');
    await atJetty(page, from);
    await frames(page, 10);

    // 1. the prompt at the jetty, clear of the joystick and everything else; tapped, it takes the helm
    await expect(page.locator('#car-prompt')).toContainText('Take the tambang');
    expect(await overlaps(page)).toEqual([]);
    await k3d(page, (k) => k.play.seed(9));
    const tap = await centre(page, '#car-prompt');
    await send(cdp, 'touchStart', [{ ...tap, id: 30 }]);
    await send(cdp, 'touchEnd', []);
    await expect.poll(() => k3d(page, (k) => k.play.ferry.active)).toBe(true);
    await expect(page.locator('#steer-pad')).toBeVisible();
    await expect(page.locator('#btn-gas')).toBeVisible();
    await expect(page.locator('#joystick')).toBeHidden();
    await expect(page.locator('#btn-exit')).not.toHaveClass(/dim/);
    await frames(page, 5);
    expect(await overlaps(page)).toEqual([]);
    const to = jetty(await k3d(page, (k) => k.play.ferry.crossing.to.name));
    const fare = await k3d(page, (k) => k.play.ferry.crossing.fare);
    const money0 = await k3d(page, (k) => k.play.money);

    // 2. across with the pedals: the gas and the steering fingers stay down; the brake finger comes and goes
    const gas = await centre(page, '#btn-gas'), brakeAt = await centre(page, '#btn-brake'), pad = (await page.locator('#steer-pad').boundingBox())!;
    const steerAt = (v: number): Pt => ({ x: pad.x + pad.width * (0.5 + Math.max(-1, Math.min(1, v)) * 0.35), y: pad.y + pad.height / 2, id: 2 });
    const G: Pt = { ...gas, id: 1 }, B: Pt = { ...brakeAt, id: 3 };
    await k3d(page, (k) => k.setStepsPerFrame(2));
    let steer = steerAt(0), braking = false;
    await send(cdp, 'touchStart', [G]);
    await send(cdp, 'touchStart', [G, steer]);
    const pts = routeBetween(from, to);
    let i = 0, aground = 0, offWater = 0, steps = 0, sawForward = false, sawTurn = false, stuck = 0, backing = 0, backs = 0;
    const t0 = Date.now();
    for (;;) {
      const s = await boat(page);
      steps++;
      if (!s.afloat) aground++;
      if (!s.water) offWater++;
      if (s.moveY > 0.9) sawForward = true;
      if (Math.abs(s.moveX) > 0.3) sawTurn = true;
      if (s.paid > 0 || Date.now() - t0 > 360_000) break;
      while (i < pts.length - 1 && Math.hypot(pts[i][0] - s.x, pts[i][1] - s.z) < 7) i++;
      const left = Math.hypot(to.dock[0] - s.x, to.dock[1] - s.z);
      const want = Math.atan2(pts[i][0] - s.x, pts[i][1] - s.z) - s.heading, err = Math.atan2(Math.sin(want), Math.cos(want));
      // (as sail() does: slow for a sharp turn; pressed against a deck or the bank, let go of the gas and back off)
      const target = left < 25 ? Math.max(0.6, left / 10) : Math.abs(err) > 0.8 ? 1.5 : 9;
      stuck = s.blocked && s.speed < 0.3 ? stuck + 1 : 0;
      if (stuck > 20 && backing === 0) {
        stuck = 0; backing = 30; backs++;
        // (every finger up through CDP, then the steering finger and the brake down again: CDP keeps its own touch list)
        braking = false; await send(cdp, 'touchEnd', []);
        steer = steerAt(err > 0 ? 1 : -1);
        await send(cdp, 'touchStart', [steer]);
        await send(cdp, 'touchStart', [steer, B]);
      }
      if (backing > 0) {
        if (--backing === 0) { await send(cdp, 'touchEnd', []); await send(cdp, 'touchStart', [G]); await send(cdp, 'touchStart', [G, steer]); }
        await frames(page, 3);
        continue;
      }
      const next = steerAt(-err * 2.5), brake = s.vf > target + 0.4;
      if (Math.abs(next.x - steer.x) > 2) { steer = next; await send(cdp, 'touchMove', braking ? [G, steer, B] : [G, steer]); }
      if (brake && !braking) { braking = true; await send(cdp, 'touchStart', [G, steer, B]); }
      else if (!brake && braking) { braking = false; await liftOne(page, B, [G, steer]); }
      await frames(page, 3);
    }
    await send(cdp, 'touchEnd', []);
    await k3d(page, (k) => k.setStepsPerFrame(1));
    console.log(`  by touch: ${from.name} -> ${to.name} in ${((Date.now() - t0) / 1000).toFixed(0)} s wall clock, ${steps} decisions, ${backs} back-offs`);
    expect(sawForward && sawTurn, 'the pedals and the pad reached the boat through Input').toBe(true);
    expect(await k3d(page, (k) => k.play.ferry.done.length), 'paid at the far jetty').toBe(1);
    expect(aground).toBe(0);
    expect(offWater).toBe(0);
    expect(await k3d(page, (k) => k.play.money)).toBeCloseTo(money0 + fare, 2);
    await expect(page.locator('#wallet-job')).toContainText('Tambang:');
    expect(await overlaps(page)).toEqual([]);
    await page.screenshot({ path: test.info().outputPath('tambang-touch.png'), scale: 'css' });

    // 3. alongside: EXIT puts the player ashore at the jetty's boarding place, back to the walking controls
    await expect.poll(() => k3d(page, (k) => k.play.ferry.canLeave)).toBe(true);
    await expect(page.locator('#btn-exit')).not.toHaveClass(/dim/);
    const exit = await centre(page, '#btn-exit');
    await send(cdp, 'touchStart', [{ ...exit, id: 31 }]);
    await send(cdp, 'touchEnd', []);
    await expect.poll(() => k3d(page, (k) => k.play.ferry.active)).toBe(false);
    const p = await k3d(page, (k) => ({ x: k.player.position.x, z: k.player.position.z }));
    expect(Math.hypot(p.x - to.stand[0], p.z - to.stand[2])).toBeLessThan(0.6);
    await expect(page.locator('#joystick')).toBeVisible();
    await expect(page.locator('#steer-pad')).toBeHidden();
    expect(await overlaps(page)).toEqual([]);
    await expect(page.locator('#wallet .money, #wallet-money, #wallet').first()).toContainText(rm(money0 + fare));
    expect(issues.errors).toEqual([]);
  });
});
