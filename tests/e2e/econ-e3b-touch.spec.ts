// PLAN_ECONOMY.md E3b on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps: the Jobs app's three rows and the standing line (rating, levels, streak) fit; a 3.9-star player's rides screen
// says why there is one short offer, and it fits; a ride with a level on it is taken and paid by taps, and nothing new
// overlaps the HUD or compiles a shader program. With a levelled ride in hand in a hired taxi, the upright home screen
// (job card, hire card, apps) still does not scroll, and the profile lists the levels.
// (E3c: with `?hotspots=0`: full rain would start a downpour's burst of bus-stop requests, first in the ride list.)
import { test, expect } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { fits, k3d, openWith, overlaps, standByCar, startAtCar } from './econ-helpers.ts';
import { standBy } from './econ-helpers-e1b.ts';
import { ECON, finishStage, label } from './econ-e3a-helpers.ts';
import { levelledRide, save2At, shownAt, standing } from './econ-e3b-helpers.ts';

const APPS = ['ph-app-jobs', 'ph-garage', 'ph-app-map', 'ph-app-wallet', 'ph-save', 'ph-pause'];

/** Nothing on the phone's screen is wider than it, or cut off sideways. */
const noSideways = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const body = document.querySelector('#phone .ph-body') as HTMLElement;
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { sideways: body.scrollWidth - body.clientWidth, cut };
});

test.describe('E3b rating, levels and streaks by touch', () => {
  test('a 3.9-star player: the standing line and the short-offer note fit; a ride by taps raises the rating', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2At({ rating: 3.95, jobs: { delivery: 12, ride: 50 }, clean: { delivery: 12, ride: 50 }, streak: 2 }) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await k3d(page, (k) => { k.setRain('on', 1); k.setTime('night'); k.play.seed(7); });
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);

    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    await expect(page.locator('#ph-standing')).toHaveText('Passenger rating 3.9 ★ (short offers only) · Levels: delivery 1 (+4 %), taxi 0, ride 5 (+20 %), express 0, cargo 0, airport 0, sentral 0, courier 0, tour 0 · Streak 2 of 3');
    // (the three rows and the standing line fit without scrolling)
    await fits(page, ['ph-delivery', 'ph-taxi', 'ph-ride']);
    await expect(page.locator('#ph-standing')).toBeInViewport();
    expect(await noSideways(page)).toEqual({ sideways: 0, cut: [] });
    await page.locator('#ph-ride').tap();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#ph-rating')).toContainText(`Rating 3.9 ★: short offers only, surge at most ${label(ECON.rating.lowSurgeCap)}`);
    await expect(page.locator('#ph-rating')).toBeInViewport();
    expect(await noSideways(page)).toEqual({ sideways: 0, cut: [] });
    const [only, ...rest] = await shownAt(page);
    expect(rest).toEqual([]);
    expect(only.straight).toBeLessThanOrEqual(520);
    expect(only.fare).toBeCloseTo(levelledRide(only.trip, only.surge, 5), 5);
    const card = page.locator(`.ph-offer[data-id="${only.id}"]`);
    await expect(card.locator('.ph-sub')).toContainText('Level 5: +20 % pay, not part of the surge');
    const box = (await card.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
    await card.tap();
    await expect(page.locator('#phone')).toBeHidden();
    expect(await overlaps(page)).toEqual([]);
    // no shader program is compiled by the phone, the notes, the offers or the HUD
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);
    await finishStage(page, 'pickup');
    await finishStage(page, 'dropoff');
    await expect(page.locator('#toast')).toContainText('Rating 4.0 ★ · longer offers again');
    expect(await overlaps(page)).toEqual([]);
    const s = await standing(page);
    expect([s.rating, s.streak, s.clean.ride]).toEqual([4, 3, 51]);
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBeLessThanOrEqual(programs);
    expect(issues.errors).toEqual([]);
  });

  test('a levelled ride in a hired taxi: the upright home does not scroll; the profile lists the levels', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2At({ rating: 4.9, jobs: { delivery: 31, taxi: 8, ride: 44 }, clean: { delivery: 31, taxi: 8, ride: 44 }, streak: 6 }) }, './?hotspots=0');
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
    // 4.9 stars: nearer pick-ups, and it says so
    await expect(page.locator('#ph-rating')).toHaveText('Rating 4.9 ★: pick-ups nearer to you.');
    expect(await noSideways(page)).toEqual({ sideways: 0, cut: [] });
    // (the longest pay line: the offer with the largest fare)
    const offers = await shownAt(page);
    for (const o of offers) expect(o.level).toBe(4);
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

    // the profile (Activities, Player profile): the rating and each kind's level
    await page.locator('#ph-more').tap();
    await page.locator('#ph-profile').tap();
    await expect(page.locator('#phone')).toContainText('4.9/5 passenger rating');
    await expect(page.locator('#ph-levels')).toHaveText('Delivery level 3 (+12 % pay), 9 clean to the next · Taxi level 0, 2 clean to the next · Ride level 4 (+16 % pay), 6 clean to the next · Express level 0, 10 clean to the next · Cargo level 0, 10 clean to the next · Airport level 0, 10 clean to the next · Sentral level 0, 10 clean to the next · Courier level 0, 10 clean to the next · Tour level 0, 10 clean to the next');
    expect(await noSideways(page)).toEqual({ sideways: 0, cut: [] });
    expect(issues.errors).toEqual([]);
  });
});
