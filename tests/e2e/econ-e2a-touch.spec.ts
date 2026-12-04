// PLAN_ECONOMY.md E2a on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps: at a petrol station the Fill up button fills the tank for its price, and neither it nor the fuel gauge overlaps
// the HUD; with the tank low the home screen says so and still fits; with it empty a can is ordered from Vehicles.
import { test, expect } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { k3d, openWith, startAtCar, overlaps, fits, standByCar, rm } from './econ-helpers.ts';
import { canPriceOf, fillPrice, fuelState, save2Fuel, toForecourt } from './econ-e2a-helpers.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

const APPS = ['ph-app-jobs', 'ph-garage', 'ph-app-map', 'ph-app-wallet', 'ph-save', 'ph-pause'];

test.describe('E2a fuel by touch', () => {
  test('fill up by tap at the pumps; the gauge and the button fit the HUD; low and empty on the phone; a can by taps', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Fuel(30, 0.25) });
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    await toForecourt(page, CAR_START);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 3);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    const fill = page.locator('#fuel-fill');
    const price = fillPrice('hatch', 0.25);
    await expect(fill).toBeVisible({ timeout: 10_000 });
    await expect(fill).toContainText(`Fill up · ${rm(price)}`);
    await expect(page.locator('#speedo-fuel')).toBeVisible();
    // nothing overlaps: the HUD's own pieces, and the new button and the gauge (inside the speedometer)
    expect(await overlaps(page)).toEqual([]);
    const box = (await fill.boundingBox())!, vp = page.viewportSize()!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
    expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= vp.width && box.y + box.height <= vp.height).toBe(true);
    // (the button is on top where it is tapped)
    expect(await page.evaluate(() => { const r = document.getElementById('fuel-fill')!.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button')?.id; })).toBe('fuel-fill');
    await fill.tap();
    let s = await fuelState(page);
    expect(s.fuel).toBe(1);
    expect(s.money).toBeCloseTo(30 - price, 5);
    await expect(fill).toBeHidden();

    // low: the home screen says so, and still fits upright, sideways and at 375x812
    await k3d(page, (k) => k.driving.setFuel(0.09));
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-garage .ph-sub')).toHaveText('Fuel 9% · low');
    const upright = page.viewportSize()!;
    for (const size of [upright, { width: upright.height, height: upright.width }, { width: 375, height: 812 }]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      await fits(page, APPS);
    }
    await page.setViewportSize(upright);
    await frames(page, 4);

    // empty: Vehicles, a can, by taps
    await page.locator('#phone .ph-close').tap();
    await k3d(page, (k) => k.driving.setFuel(0));
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-garage .ph-sub')).toHaveText('Out of fuel');
    await page.locator('#ph-garage').tap();
    const can = canPriceOf('hatch');
    await expect(page.locator('#ph-can')).toContainText(rm(can));
    await page.locator('#ph-can').scrollIntoViewIfNeeded();
    await page.locator('#ph-can').tap();
    await expect(page.locator('#ph-can-coming')).toBeVisible();
    s = await fuelState(page);
    expect(s.money).toBeCloseTo(30 - price - can, 5);
    expect(issues.errors).toEqual([]);
  });
});
