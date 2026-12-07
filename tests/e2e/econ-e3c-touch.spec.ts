// PLAN_ECONOMY.md E3c on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps, in the player's own hatch: a downpour's burst of bus-stop requests shows on the Jobs app's ride row and first on
// the rides screen, its note and offers fit the screen's width, one is taken and paid as offered, nothing new overlaps
// the HUD and no shader program is compiled. At closing time, with up to four mall requests and the ordinary offers on
// one screen, the list scrolls and its last offer is still tapped; with a closing ride in hand in a hired taxi the
// upright home screen (job card, hire card, apps) still does not scroll.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { fits, k3d, openWith, overlaps, standByCar, startAtCar } from './econ-helpers.ts';
import { save2With, standBy } from './econ-helpers-e1b.ts';
import { ECON, finishStage, rideFare, tenSen } from './econ-e3a-helpers.ts';
import { burstOf, bursts, closingTime, hotShown } from './econ-e3c-helpers.ts';

const APPS = ['ph-app-jobs', 'ph-garage', 'ph-app-map', 'ph-app-wallet', 'ph-save', 'ph-pause'];

/** Nothing on the phone's screen is wider than it, or cut off sideways. */
const noSideways = (page: Page) => page.evaluate(() => {
  const body = document.querySelector('#phone .ph-body') as HTMLElement;
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { sideways: body.scrollWidth - body.clientWidth, cut };
});

test.describe('E3c e-hail hot spots by touch', () => {
  test('a downpour by taps: the ride row and the note fit, a bus-stop request taken and paid, no HUD overlap, no new program', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(10) });
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await k3d(page, (k) => { k.setTime(12); k.play.seed(7); });
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);
    await k3d(page, (k) => k.setRain('on', 1));
    await burstOf(page, 'downpour');
    await expect(page.locator('#toast')).toContainText('Pouring: people at');
    expect(await overlaps(page)).toEqual([]);

    await page.locator('#btn-phone').tap();
    await fits(page, APPS);
    await page.locator('#ph-app-jobs').tap();
    await fits(page, ['ph-delivery', 'ph-taxi', 'ph-ride']);
    await expect(page.locator('#ph-ride .ph-sub')).toContainText('Any car · Waiting in the downpour:');
    await page.locator('#ph-ride').tap();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#ph-hot')).toBeInViewport();
    expect(await noSideways(page)).toEqual({ sideways: 0, cut: [] });
    const first = (await hotShown(page))[0];
    expect(first.hot).toBe('downpour');
    expect(first.surge).toBe(ECON.surge.rainShortCap);
    const card = page.locator(`.ph-offer[data-id="${first.id}"]`);
    await expect(card.locator('.ph-sub')).toContainText('Waiting in the downpour · ');
    const box = (await card.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
    await card.tap();
    await expect(page.locator('#phone')).toBeHidden();
    await expect(page.locator('#wallet-job')).toContainText(`E-hail ride: collect at ${first.from}`);
    expect(await overlaps(page)).toEqual([]);
    // the job in hand on the home screen, above the apps
    await page.locator('#btn-phone').tap();
    await fits(page, ['ph-route', 'ph-cancel', ...APPS]);
    await page.locator('#phone .ph-close').tap();
    // no shader program is compiled by the burst, the phone, the offers, the job card or the HUD
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);
    await finishStage(page, 'pickup');
    await finishStage(page, 'dropoff');
    expect(await overlaps(page)).toEqual([]);
    const paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid.total - paid.tip).toBeCloseTo(rideFare(first.trip, first.surge), 5);
    expect(paid.tip).toBeCloseTo(tenSen(first.fare * ECON.tips.ride), 5);
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBeLessThanOrEqual(programs);
    expect(issues.errors).toEqual([]);
  });

  test('closing time in a hired taxi: the long list scrolls to its last offer; with a closing ride the upright home does not scroll', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(10) });
    await startAtCar(page);
    await k3d(page, (k) => k.play.seed(5));
    await standBy(page, { key: 'start:0' });
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.active && k.driving.kind === 'taxi'; }, null, { timeout: 10_000 });
    await frames(page, 10);
    await closingTime(page);
    await burstOf(page, 'closing');
    const n = (await bursts(page))[0].requests;

    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    await expect(page.locator('#ph-ride .ph-sub')).toContainText(`Any car · Mall closing time: ${n} requests`);
    await fits(page, ['ph-delivery', 'ph-taxi', 'ph-ride']);
    await page.locator('#ph-ride').tap();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    expect(await noSideways(page)).toEqual({ sideways: 0, cut: [] });
    const offers = await hotShown(page);
    expect(offers.filter((o) => o.hot === 'closing').length).toBe(n);
    // every offer is reached by scrolling the screen, and tapped where it is
    const last = page.locator('.ph-offer').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    const big = offers.filter((o) => o.hot).reduce((a, c) => (c.fare > a.fare ? c : a));
    const card = page.locator(`.ph-offer[data-id="${big.id}"]`);
    await card.scrollIntoViewIfNeeded();
    await card.tap();
    await expect(page.locator('#phone')).toBeHidden();
    expect(await k3d(page, (k) => k.play.job.offer.surgeWhy)).toEqual(['night', 'closing']);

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
