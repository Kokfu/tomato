// PLAN_ECONOMY.md E2b on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps: in a car workshop's bay the Workshop button is on top, big enough and overlaps nothing of the HUD; it opens the
// Workshop screen, whose rows and paint card fit the phone's width; a repair, a tier-1 upgrade (two taps) and a paint job
// by taps; away from the bay the mobile mechanic by taps, and the home screen still fits with "Mechanic in n s".
import { test, expect } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { k3d, openWith, startAtCar, overlaps, fits, standByCar, rm } from './econ-helpers.ts';
import { mobilePrice, PAINT, save2Damaged, shopState, toBay, UPGRADES, workshopPrice } from './econ-e2b-helpers.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

const APPS = ['ph-app-jobs', 'ph-garage', 'ph-app-map', 'ph-app-wallet', 'ph-save', 'ph-pause'];

test.describe('E2b workshops by touch', () => {
  test('the Workshop button and screen by taps: repair, a brakes upgrade, paint; the mobile mechanic; everything fits', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    const dmg = 0.3, work = workshopPrice('hatch', dmg);
    await openWith(page, { 'k3d.save2': save2Damaged(400, dmg) });
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    await toBay(page, 'car_workshop', CAR_START);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 3);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    const btn = page.locator('#workshop-open');
    await expect(btn).toBeVisible({ timeout: 10_000 });
    expect(await overlaps(page)).toEqual([]);
    const box = (await btn.boundingBox())!, vp = page.viewportSize()!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
    expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= vp.width && box.y + box.height <= vp.height).toBe(true);
    expect(await page.evaluate(() => { const r = document.getElementById('workshop-open')!.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button')?.id; })).toBe('workshop-open');
    await btn.tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Workshop');
    // nothing on the Workshop screen is wider than the phone; the swatches are finger-sized
    expect(await page.evaluate(() => { const b = document.querySelector('#phone .ph-body') as HTMLElement; return b.scrollWidth - b.clientWidth; })).toBe(0);
    const sw = (await page.locator('#ph-paint-1f4f8a').boundingBox())!;
    expect(Math.min(sw.width, sw.height)).toBeGreaterThanOrEqual(38);

    // the repair, by a tap
    await page.locator('#ph-repair-here').tap();
    let s = await shopState(page);
    expect(s.damage).toBe(0);
    expect(s.money).toBeCloseTo(400 - work, 5);
    // brakes tier 1: a tap asks, the second buys
    await page.locator('#ph-up-brakes').scrollIntoViewIfNeeded();
    await page.locator('#ph-up-brakes').tap();
    await expect(page.locator('#ph-up-brakes')).toContainText('Confirm');
    await page.locator('#ph-up-brakes').tap();
    s = await shopState(page);
    expect(s.upgrades).toEqual({ engine: 0, brakes: 1, tyres: 0 });
    expect(s.money).toBeCloseTo(400 - work - UPGRADES.brakes[0], 5);
    // paint by taps
    await page.locator('#ph-paint-a82a2a').scrollIntoViewIfNeeded();
    await page.locator('#ph-paint-a82a2a').tap();
    await page.locator('#ph-paint-confirm').scrollIntoViewIfNeeded();
    await page.locator('#ph-paint-confirm').tap();
    s = await shopState(page);
    expect(s.paint).toBe(0xa82a2a);
    expect(s.money).toBeCloseTo(400 - work - UPGRADES.brakes[0] - PAINT.vehicle, 5);
    await page.locator('#phone .ph-close').tap();

    // away from the bay (moved off it), hurt: the mobile mechanic by taps from Vehicles
    await k3d(page, (k) => { k.driving.hurt(0.3); const c = k.driving.car; c.place(c.x + 200, c.z, c.heading); });
    await page.waitForFunction(() => !(window as any).__k3d.play.desk.bay, null, { timeout: 10_000 });
    await expect(btn).toBeHidden();
    const mobile = mobilePrice('hatch', dmg);
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-garage').tap();
    await page.locator('#ph-mechanic').scrollIntoViewIfNeeded();
    await expect(page.locator('#ph-mechanic')).toContainText(rm(mobile));
    await page.locator('#ph-mechanic').tap();
    await expect(page.locator('#ph-mechanic-coming')).toBeVisible();
    expect((await shopState(page)).money).toBeCloseTo(400 - work - UPGRADES.brakes[0] - PAINT.vehicle - mobile, 5);
    // the home screen says so and still fits upright, sideways and at 375x812
    await page.locator('#phone .ph-back').tap();
    await expect(page.locator('#ph-garage .ph-sub')).toHaveText(/^Mechanic in \d+ s$/);
    const upright = page.viewportSize()!;
    for (const size of [upright, { width: upright.height, height: upright.width }, { width: 375, height: 812 }]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      await fits(page, APPS);
    }
    await page.setViewportSize(upright);
    expect(issues.errors).toEqual([]);
  });
});
