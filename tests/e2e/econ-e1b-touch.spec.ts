// PLAN_ECONOMY.md E1b on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps: the take prompt shows the price, hiring the starter kapcai takes the fee, the meter runs while it is ridden and
// stops at the EXIT button, the phone shows the meter (upright, sideways and at 375x812, with nothing to scroll), the
// owned hatch costs nothing, and nothing overlaps the HUD. ?econ=0 takes the kapcai for free.
import { test, expect } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { k3d, openWith, startAtCar, overlaps, fits } from './econ-helpers.ts';
import { STARTER_KAPCAI, save2With, standBy, hireState, meterTo, moneyIs } from './econ-helpers-e1b.ts';

const APPS = ['ph-app-jobs', 'ph-garage', 'ph-app-map', 'ph-app-wallet', 'ph-save', 'ph-pause'];

/** The phone's home and Vehicles screens fit as they are now, upright, sideways and at 375x812. */
async function phoneFits(page: import('@playwright/test').Page): Promise<void> {
  const upright = page.viewportSize()!;
  for (const size of [upright, { width: upright.height, height: upright.width }, { width: 375, height: 812 }]) {
    await page.setViewportSize(size);
    await frames(page, 4);
    await fits(page, APPS);
    await expect(page.locator('#ph-hire')).toBeVisible();
  }
  await page.setViewportSize(upright);
  await frames(page, 4);
  await page.locator('#ph-garage').tap();
  await fits(page, []);
  await expect(page.locator('#ph-hire')).toBeVisible();
  await page.locator('#phone .ph-back').tap();
}

test.describe('E1b hire and own by touch', () => {
  test('hire the starter kapcai by taps: the fee, the meter while ridden, stopped at EXIT; the own hatch is free', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(10) });
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);

    await standBy(page, { key: STARTER_KAPCAI });
    const prompt = page.locator('#car-prompt');
    await expect(prompt).toContainText('Hire this kapcai');
    await expect(prompt.locator('.price')).toHaveText('RM 2.00 + RM 0.30 a minute');
    expect(await overlaps(page)).toEqual([]);
    await prompt.tap();
    await frames(page, 10);
    expect(await hireState(page)).toMatchObject({ money: 8, active: true, kind: 'kapcai', hire: { kind: 'kapcai' }, session: 2 });
    expect(await overlaps(page)).toEqual([]);

    // the meter runs while ridden
    await meterTo(page, 0.3);
    await moneyIs(page, 7.9);

    // the phone shows it, and fits
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-meter')).toHaveText('RM 0.10');
    await phoneFits(page);
    await page.locator('#phone .ph-close').tap();
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);

    // off at the EXIT button: the meter stops
    await page.locator('#btn-exit').tap();
    await frames(page, 10);
    const off = await hireState(page);
    expect(off).toMatchObject({ active: false, money: 7.9 });
    await page.waitForTimeout(2500);
    expect(await hireState(page)).toMatchObject({ money: 7.9, hire: { minutes: off.hire!.minutes } });
    expect(await overlaps(page)).toEqual([]);

    // the owned hatch: no price, no fee
    await standBy(page, { owned: 'hatch' });
    await expect(prompt).toContainText('Enter Car');
    await expect(prompt.locator('.price')).toHaveCount(0);
    await prompt.tap();
    await frames(page, 10);
    expect(await hireState(page)).toMatchObject({ active: true, kind: 'hatch', using: 'hatch', hire: null });
    await page.waitForTimeout(1500);
    expect((await hireState(page)).money).toBeCloseTo(7.9, 5);
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-hire')).toHaveCount(0);
    await page.locator('#phone .ph-close').tap();
    expect(issues.errors).toEqual([]);
  });

  test('a job and a hire together: the upright home does not scroll, the activities are one tap away', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(10) });
    await startAtCar(page);
    await standBy(page, { key: STARTER_KAPCAI });
    await page.locator('#car-prompt').tap();
    await frames(page, 10);
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    await page.locator('#ph-delivery').tap();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    await page.locator('.ph-offer').first().tap();
    await expect(page.locator('#phone')).toBeHidden();
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-job')).toBeVisible();
    await expect(page.locator('#ph-hire')).toBeVisible();

    const home = ['ph-route', 'ph-cancel', ...APPS, 'ph-more'];
    const upright = page.viewportSize()!;
    for (const size of [{ width: 360, height: 800 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      await fits(page, home);
      const low = await page.evaluate((ids) => ids.filter((id) => document.getElementById(id)!.getBoundingClientRect().height < 44), ['ph-route', 'ph-cancel', 'ph-save', 'ph-pause', 'ph-more']);
      expect(low).toEqual([]);
      const cut = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#phone .ph-body *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.textContent));
      expect(cut).toEqual([]);
    }
    await page.setViewportSize(upright);
    await frames(page, 4);

    await page.locator('#ph-more').tap();
    const activities = ['ph-nearby', 'ph-daily', 'ph-shops', 'ph-profile', 'ph-passport', 'ph-adventure'];
    await fits(page, activities);
    await page.locator('#ph-profile').tap();
    await page.locator('#phone .ph-back').tap();
    await expect(page.locator('#ph-more')).toBeVisible();
    expect(issues.errors).toEqual([]);
  });

  test('?econ=0: the kapcai is taken for free by a tap', async ({ page }) => {
    const issues = watch(page);
    await openWith(page, {}, './?econ=0');
    await startAtCar(page);
    await standBy(page, { key: STARTER_KAPCAI });
    await expect(page.locator('#car-prompt')).toContainText('Ride Kapcai');
    await expect(page.locator('#car-prompt .price')).toHaveCount(0);
    await page.locator('#car-prompt').tap();
    await frames(page, 10);
    expect(await hireState(page)).toMatchObject({ money: 0, active: true, kind: 'kapcai', session: 0 });
    expect(issues.errors).toEqual([]);
  });
});
