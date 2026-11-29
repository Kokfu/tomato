// PLAN_ECONOMY.md E1a on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// touch: "Find the nearest petrol station" routes the GPS to a mapped one and its minimap icon shows; the list of kinds
// fits the screen upright, sideways and at 375x812, every button on top and big enough for a finger; nothing overlaps
// the HUD; ?econ=0 shows none of it.
import { test, expect } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { k3d, openWith, startAtCar, standByCar, overlaps, fits } from './econ-helpers.ts';
import { checkFuelGoal, gpsGoal, iconAtGoal, noneOfIt, watchServices } from './econ-helpers-e1a.ts';

const KINDS = ['fuel', 'car_workshop', 'moto_workshop', 'paint', 'car_dealer', 'moto_dealer', 'clothes', 'cargo', 'courier', 'flats', 'jetty'].map((g) => `ph-find-${g}`);

test.describe('E1a places to spend on, by touch', () => {
  test('Find the nearest petrol station by taps; the list fits; its icon shows; nothing overlaps the HUD', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    const urls = watchServices(page);
    await openWith(page, {});
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    // (the minimap zoomed out to the lookup's 400 m: at its usual 160 m the nearest may be off the disc)
    await k3d(page, (k) => { k.minimap.range = 400; });
    await page.waitForFunction(() => (window as any).__k3d.minimap.servicesDrawn.length > 0, null, { timeout: 30_000 });
    expect(urls).toHaveLength(1);

    expect(await standByCar(page)).toBe(true);
    await expect(page.locator('#car-prompt')).toBeVisible();
    await page.locator('#car-prompt').tap();
    await frames(page, 20);
    expect(await k3d(page, (k) => k.driving.active)).toBe(true);
    expect(await overlaps(page)).toEqual([]);
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);

    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-map').tap();
    await fits(page, ['ph-map', 'ph-gps', 'ph-find']);
    await page.locator('#ph-find').tap();
    await expect(page.locator('#ph-find-fuel .ph-sub')).toHaveText(/^about \d/, { timeout: 15_000 });
    await fits(page, KINDS);
    // sideways, and at 375x812
    const upright = page.viewportSize()!;
    for (const size of [{ width: upright.height, height: upright.width }, { width: 375, height: 812 }, upright]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      await fits(page, KINDS);
    }
    await page.locator('#ph-find-fuel').tap();
    await expect(page.locator('#phone')).toBeHidden({ timeout: 30_000 });
    const goal = await gpsGoal(page);
    checkFuelGoal(goal);
    expect(goal.mode).toBe('drive');
    await expect(page.locator('#nav-hint')).toBeVisible();
    expect(await overlaps(page)).toEqual([]);
    await page.setViewportSize({ width: 375, height: 812 });
    await frames(page, 4);
    expect(await overlaps(page)).toEqual([]);
    await page.setViewportSize(upright);

    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);
    // (no program check after this: the far place's chunks hold other materials than the start's)
    await iconAtGoal(page, goal);
    expect(await overlaps(page)).toEqual([]);
    expect(issues.errors).toEqual([]);
  });

  test('?econ=0: no place data, no icons, no Find the nearest', async ({ page }) => {
    const issues = watch(page);
    const urls = watchServices(page);
    await openWith(page, {}, './?econ=0');
    await startAtCar(page);
    await noneOfIt(page, urls);
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#phone .ph-app')).toHaveCount(0);
    await expect(page.locator('#ph-find')).toHaveCount(0);
    expect(issues.errors).toEqual([]);
  });
});
