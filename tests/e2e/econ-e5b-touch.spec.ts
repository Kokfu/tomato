// PLAN_ECONOMY.md E5b on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps at a block of flats: the Home app is on the home screen's grid, and the grid still fits upright, sideways and at
// 375x812; the Home screen fits; a room is rented by two taps; sleeping by a tap moves the clock to 07:00; the Vehicles
// app's "Bring it home" row fits; nothing overlaps the HUD; no new shader program.
import { test, expect } from '@playwright/test';
import { frames, waitChunks, watch } from './helpers.ts';
import { fits, k3d, openWith, overlaps, startAtCar } from './econ-helpers.ts';
import { HOME, homesNear, homeState, openHome, save2Home, takeOnScreen, toDoor } from './econ-e5b-helpers.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

const APPS = ['ph-app-jobs', 'ph-garage', 'ph-app-map', 'ph-app-wallet', 'ph-app-home', 'ph-save', 'ph-pause'];

test.describe('E5b a home by touch', () => {
  test('at a block of flats: the Home app by taps, a room rented, sleep to 07:00, bring the car home; everything fits', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Home(60) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    const flats = homesNear('flats', CAR_START.x, CAR_START.z)[0];
    await toDoor(page, flats);
    await waitChunks(page);
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);

    // the home screen with five apps fits, upright, sideways and at 375x812
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-app-home')).toContainText('Rent here');
    const upright = page.viewportSize()!;
    for (const size of [upright, { width: upright.height, height: upright.width }, { width: 375, height: 812 }]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      await fits(page, APPS);
    }
    await page.setViewportSize(upright);
    await frames(page, 4);

    // the Home app: rent a room by two taps; the screen fits
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-grid.png`, scale: 'css' });
    await openHome(page, true);
    await fits(page, ['ph-take-rent']);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-rent.png`, scale: 'css' });
    await takeOnScreen(page, 'rent', true);
    expect(await homeState(page)).toMatchObject({ money: 60 - HOME.roomPerDay, home: { site: flats.i, tier: 'room' } });
    await fits(page, ['ph-sleep']);
    // sleeping by a tap: 07:00
    await page.evaluate(() => (window as any).__k3d.setTime(21));
    await page.locator('#phone .ph-back').tap();
    await page.locator('#ph-app-home').tap();
    await page.locator('#ph-sleep').tap();
    await expect(page.locator('#ph-note')).toContainText('You slept until 07:00');
    expect(await homeState(page)).toMatchObject({ hour: HOME.wakeHour, day: 1, money: 60 - 2 * HOME.roomPerDay });
    await fits(page, []);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-slept.png`, scale: 'css' });

    // the Vehicles app: "Bring the Car home" fits, nothing wider than the phone; a tap brings it
    await page.locator('#phone .ph-back').tap();
    await page.locator('#ph-garage').tap();
    await expect(page.locator('#ph-bring-hatch')).toBeVisible();
    await page.locator('#ph-bring-hatch').scrollIntoViewIfNeeded();
    const b = (await page.locator('#ph-bring-hatch').boundingBox())!;
    expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(38);
    expect(await page.evaluate(() => { const body = document.querySelector('#phone .ph-body') as HTMLElement; return body.scrollWidth - body.clientWidth; })).toBe(0);
    await page.locator('#ph-bring-hatch').tap();
    await expect(page.locator('#ph-note')).toContainText('has been brought home');
    // the home screen, with a home held, still fits upright and sideways
    await page.locator('#phone .ph-back').tap();
    await expect(page.locator('#ph-app-home')).toContainText('here');
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-home-held.png`, scale: 'css' });
    for (const size of [upright, { width: upright.height, height: upright.width }]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      await fits(page, APPS);
    }
    await page.setViewportSize(upright);
    await page.locator('#phone .ph-close').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.placed, null, { timeout: 30_000 });
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);
    // the car brought home is the player's own model: no new shader program
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);
    expect(issues.errors).toEqual([]);
  });
});
