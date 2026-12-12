// PLAN_ECONOMY.md E8b on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps, at a car rental office: the Vehicles app's rent-out rows are full-size tap targets, nothing cut off sideways
// (also turned sideways and at 375x812); the saloon rented out by a tap, then taken back by a tap; the Find app's list
// with the car rental office still fits; the HUD has nothing overlapping. Screenshots with K3D_SHOTS.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { k3d, openWith, overlaps, startAtCar } from './econ-helpers.ts';
import { RENTAL, officesNear, openVehicles, save2Saloon, saloonState, toOffice } from './econ-e8b-helpers.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

const rm = (v: number) => `RM ${v.toFixed(2)}`;
/** The phone inside the screen, nothing wider than it; and each button on top and big enough for a finger (once scrolled to). */
const layout = (page: Page, ids: string[]) => page.evaluate((ids) => {
  const phone = document.getElementById('phone')!, body = phone.querySelector('.ph-body') as HTMLElement, r = phone.getBoundingClientRect();
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  const buttons = ids.map((id) => {
    const el = document.getElementById(id)!;
    el.scrollIntoView({ block: 'nearest' });
    const b = el.getBoundingClientRect();
    return [id, document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('button')?.id ?? '', Math.min(b.width, b.height) >= 38];
  });
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sideways: body.scrollWidth - body.clientWidth, cut, buttons };
}, ids);
const good = (ids: string[]) => ({ inside: true, sideways: 0, cut: [], buttons: ids.map((id) => [id, id, true]) });
const shot = async (page: Page, name: string) => { if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-${name}.png`, scale: 'css' }); };

test.describe('E8b rental by touch', () => {
  test('at a car rental office the saloon is rented out by a tap and taken back by a tap; the screens fit the phone', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    const office = officesNear(CAR_START.x, CAR_START.z)[0];
    await openWith(page, { 'k3d.save2': save2Saloon({ x: office.x + 6, z: office.z + 6, heading: 0 }) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);

    // the Find list with the car rental office on it
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-map').tap();
    await page.locator('#ph-find').tap();
    await expect(page.locator('#ph-find-car_rental .ph-sub')).toHaveText(/^about \d/, { timeout: 15_000 });
    expect(await layout(page, ['ph-find-fuel', 'ph-find-car_rental'])).toEqual(good(['ph-find-fuel', 'ph-find-car_rental']));
    await shot(page, 'find-rental');
    await page.locator('#phone .ph-close').tap();

    await toOffice(page, office);
    await page.waitForFunction(() => (window as any).__k3d.play.parked.some((q: any) => q.owned === 'saloon-owned'), null, { timeout: 15_000 });
    await openVehicles(page, true);
    const ids = ['ph-owned-saloon-owned', 'ph-rentout-saloon-owned'];
    await expect(page.locator('#ph-rentout-saloon-owned')).toContainText(`Rent out the Saloon · ${rm(RENTAL.saloon)} a game day`);
    expect(await layout(page, ids)).toEqual(good(ids));
    await shot(page, 'vehicles-rent-out');
    const upright = page.viewportSize()!;
    for (const size of [{ width: upright.height, height: upright.width }, { width: 375, height: 812 }, upright]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      expect(await layout(page, ids), `${size.width}x${size.height}`).toEqual(good(ids));
    }

    await page.locator('#ph-rentout-saloon-owned').tap();
    await expect(page.locator('#ph-note')).toContainText('Your saloon is rented out');
    expect(await saloonState(page)).toMatchObject({ drawn: false, at: null });
    const back = ['ph-owned-saloon-owned', 'ph-takeback-saloon-owned'];
    await expect(page.locator('#ph-takeback-saloon-owned')).toContainText('Take the Saloon back');
    expect(await layout(page, ['ph-takeback-saloon-owned'])).toEqual(good(['ph-takeback-saloon-owned']));
    await expect(page.locator(`#${back[0]} .ph-sub`)).toHaveText(`Rented out · ${rm(RENTAL.saloon)} a game day`);
    await shot(page, 'vehicles-rented');
    await page.locator('#ph-takeback-saloon-owned').tap();
    await expect(page.locator('#ph-note')).toContainText('Your saloon is back, parked at the kerb');
    expect(await saloonState(page)).toMatchObject({ rented: null, drawn: true });

    await page.locator('#phone .ph-close').tap();
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);
    expect(issues.errors).toEqual([]);
  });
});
