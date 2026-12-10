// PLAN_ECONOMY.md E5a on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps, on foot on a motorcycle dealer's forecourt: the Dealer button is on top, big enough and overlaps nothing of the
// HUD; it opens the Dealer screen, which fits the phone; a used kapcai is bought by two taps and handed over on the
// forecourt; the owned list says where each vehicle stands; the home screen still fits; no new shader program.
import { test, expect } from '@playwright/test';
import { frames, waitChunks, watch } from './helpers.ts';
import { fits, k3d, openWith, overlaps, startAtCar } from './econ-helpers.ts';
import { save2With } from './econ-helpers-e1b.ts';
import { buyOnScreen, dealersNear, fleetState, toForecourt, VEHICLES } from './econ-e5a-helpers.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

const APPS = ['ph-app-jobs', 'ph-garage', 'ph-app-map', 'ph-app-wallet', 'ph-save', 'ph-pause'];

test.describe('E5a the dealer by touch', () => {
  test('on foot at a motorcycle dealer: the Dealer button and screen by taps, a used kapcai bought; everything fits', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(250) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    const moto = dealersNear('moto_dealer', CAR_START.x, CAR_START.z)[0];
    await toForecourt(page, moto);
    await waitChunks(page);
    await frames(page, 30);
    const btn = page.locator('#dealer-open');
    await expect(btn).toBeVisible();
    expect(await overlaps(page)).toEqual([]);
    const box = (await btn.boundingBox())!, vp = page.viewportSize()!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
    expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= vp.width && box.y + box.height <= vp.height).toBe(true);
    expect(await page.evaluate(() => { const r = document.getElementById('dealer-open')!.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button')?.id; })).toBe('dealer-open');
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);

    await btn.tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Motorcycle dealer');
    await fits(page, ['ph-deal-kapcai']);
    await buyOnScreen(page, 'kapcai', true);
    const s = await fleetState(page);
    expect(s).toMatchObject({ money: 250 - VEHICLES.usedKapcai, using: 'hatch', hire: null, vehicles: VEHICLES.usedKapcai });
    expect(s.owned.map((o: any) => o.id)).toEqual(['hatch', 'kapcai-owned']);
    await fits(page, []);

    // the Vehicles app: the way back into the dealer, and where each owned vehicle stands
    await page.locator('#phone .ph-back').tap();
    await expect(page.locator('#ph-dealer')).toBeVisible();
    await expect(page.locator('#ph-owned-kapcai-owned .ph-sub')).toHaveText(/(here|\d+ m)( · walk to it to switch)$/);
    expect(await page.evaluate(() => { const b = document.querySelector('#phone .ph-body') as HTMLElement; return b.scrollWidth - b.clientWidth; })).toBe(0);
    // the home screen still fits, upright, sideways and at 375x812
    await page.locator('#phone .ph-back').tap();
    const upright = page.viewportSize()!;
    for (const size of [upright, { width: upright.height, height: upright.width }, { width: 375, height: 812 }]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      await fits(page, APPS);
    }
    await page.setViewportSize(upright);
    await page.locator('#phone .ph-close').tap();
    // sideways, the Dealer button still overlaps nothing
    await page.setViewportSize({ width: upright.height, height: upright.width });
    await frames(page, 6);
    expect(await overlaps(page)).toEqual([]);
    await page.setViewportSize(upright);
    // the bought kapcai is drawn as a parked vehicle of a kind the world already has: no new shader program
    await frames(page, 30);
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);
    expect(issues.errors).toEqual([]);
  });
});
