// PLAN_ECONOMY.md E3a on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps, in the player's own hatch in rain at night: the Jobs app's three rows fit, the ride offers show their surge and
// fit the screen's width, a ride is taken and paid fare x surge + tip, and nothing new overlaps the HUD. With a ride in
// hand in a hired taxi, the upright home screen (job card with the surge, hire card, apps) still does not scroll.
// (E3c: with `?hotspots=0`: full rain would start a downpour's burst of bus-stop requests, first in the ride list.)
import { test, expect } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { fits, k3d, openWith, overlaps, standByCar, startAtCar } from './econ-helpers.ts';
import { save2With, standBy } from './econ-helpers-e1b.ts';
import { ECON, finishStage, label, rideFare, shown, tenSen } from './econ-e3a-helpers.ts';

const APPS = ['ph-app-jobs', 'ph-garage', 'ph-app-map', 'ph-app-wallet', 'ph-save', 'ph-pause'];

/** Nothing on the phone's screen is wider than it, or cut off sideways. */
const noSideways = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const body = document.querySelector('#phone .ph-body') as HTMLElement;
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { sideways: body.scrollWidth - body.clientWidth, cut };
});

test.describe('E3a e-hail rides by touch', () => {
  test('in rain at night: three job rows fit, ride offers show the surge, a ride by taps paid fare x surge + tip', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(10) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    // (the player's own hatch, in use, is not among the parked vehicles: stand by it the E0 way)
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await k3d(page, (k) => { k.setRain('on', 1); k.setTime('night'); k.play.seed(7); });
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);

    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-app-jobs .ph-sub')).toHaveText('Delivery, rides, taxi');
    await fits(page, APPS);
    await page.locator('#ph-app-jobs').tap();
    await fits(page, ['ph-delivery', 'ph-taxi', 'ph-ride']);
    await expect(page.locator('#ph-ride .ph-sub')).toHaveText('Any car · surge x1.9 · rain, night now');
    await page.locator('#ph-ride').tap();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    expect(await noSideways(page)).toEqual({ sideways: 0, cut: [] });
    const offers = await shown(page);
    const first = offers[0];
    await expect(page.locator(`.ph-offer[data-id="${first.id}"] .ph-sub`)).toContainText(`Surge ${label(first.surge)}`);
    expect(first.fare).toBeCloseTo(rideFare(first.trip, first.surge), 5);
    const box = (await page.locator('.ph-offer').first().boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
    await page.locator(`.ph-offer[data-id="${first.id}"]`).tap();
    await expect(page.locator('#phone')).toBeHidden();
    await expect(page.locator('#wallet-job')).toContainText('E-hail ride: collect at');
    expect(await overlaps(page)).toEqual([]);

    // the job in hand on the home screen, with its surge, above the apps
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-job .ph-sub').first()).toContainText(`surge ${label(first.surge)}`);
    await fits(page, ['ph-route', 'ph-cancel', ...APPS]);
    await page.locator('#phone .ph-close').tap();
    // no shader program is compiled by the phone, the offers, the job card or the HUD
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);
    await finishStage(page, 'pickup');
    await finishStage(page, 'dropoff');
    expect(await overlaps(page)).toEqual([]);
    const paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid.kind).toBe('ride');
    expect(paid.total - paid.tip).toBeCloseTo(first.fare, 5);
    expect(paid.tip).toBeCloseTo(tenSen(first.fare * ECON.tips.ride), 5);
    // (the drive across town may free a district's program as it unloads: none is added)
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBeLessThanOrEqual(programs);
    expect(issues.errors).toEqual([]);
  });

  test('a ride in a hired taxi: the upright home with the job card and the hire card does not scroll', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(10) }, './?hotspots=0');
    await startAtCar(page);
    await k3d(page, (k) => { k.setRain('on', 1); k.setTime('night'); k.play.seed(5); });
    await standBy(page, { key: 'start:0' });
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.active && k.driving.kind === 'taxi'; }, null, { timeout: 10_000 });
    await frames(page, 10);
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    await page.locator('#ph-ride').tap();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    // (the longest pay line: the offer with the largest fare)
    const offers = await shown(page);
    const big = offers.reduce((a, b) => (b.fare > a.fare ? b : a));
    await page.locator(`.ph-offer[data-id="${big.id}"]`).tap();
    await expect(page.locator('#phone')).toBeHidden();
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-job')).toBeVisible();
    await expect(page.locator('#ph-hire')).toBeVisible();

    const home = ['ph-route', 'ph-cancel', ...APPS, 'ph-more'];
    const upright = page.viewportSize()!;
    for (const size of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 375, height: 812 }]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      await fits(page, home);
      expect(await noSideways(page)).toEqual({ sideways: 0, cut: [] });
    }
    await page.setViewportSize(upright);
    await frames(page, 4);
    expect(issues.errors).toEqual([]);
  });
});
