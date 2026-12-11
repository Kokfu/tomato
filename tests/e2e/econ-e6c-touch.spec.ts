// PLAN_ECONOMY.md E6c on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps, in the player's own hatchback on the Waterfront, the tour guide open: the Jobs app's Tours row is a full-size tap
// target and nothing on the Jobs screen is wider than the phone; the Tours screen (the rule, the tours from hotels) has
// nothing cut off sideways, upright and turned sideways; a tour taken by a tap and the tourist collected: the HUD's job
// line overlaps nothing, and the job card with its "Skip this stop" fits the phone; a stop skipped by a tap; a stop
// made in view of its landmark; no new shader program, by id (the tour stop's beacon is the job beacon, recoloured).
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { k3d, openWith, overlaps, standByCar, startAtCar } from './econ-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { WATERFRONT, makeStop, noTraffic, save2Tourist } from './econ-e6c-helpers.ts';

/** Nothing on the phone's screen is wider than it, or cut off sideways; the phone is inside the window. */
const noSideways = (page: Page) => page.evaluate(() => {
  const phone = document.getElementById('phone')!, body = phone.querySelector('.ph-body') as HTMLElement, r = phone.getBoundingClientRect();
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sideways: body.scrollWidth - body.clientWidth, cut };
});
const OK = { inside: true, sideways: 0, cut: [] };

test.describe('E6c the tour guide by touch', () => {
  test('on the Waterfront: the Tours row and screen by taps, nothing wider than the phone; a tour taken, a stop skipped and one made', async ({ page }) => {
    test.setTimeout(300_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Tourist() }, './?hotspots=0');
    await startAtCar(page);
    await noTraffic(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await k3d(page, (k) => { k.setTime(12); k.play.seed(4); });
    await carTo(page, ...WATERFRONT);
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);
    // (by id: streaming the town as the car moves can release a program, so the count alone may fall)
    const programs = await k3d(page, (k) => Math.max(...k.renderer.info.programs.map((p: any) => p.id)));

    // the Jobs app: the Tours row is a full-size tap target; nothing wider than the phone
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').tap();
    await expect(page.locator('#ph-tour .ph-sub')).toHaveText('Three landmarks and back · any car');
    await page.locator('#ph-tour').scrollIntoViewIfNeeded();
    const row = (await page.locator('#ph-tour').boundingBox())!;
    expect(Math.min(row.width, row.height)).toBeGreaterThanOrEqual(38);
    expect(await noSideways(page)).toEqual(OK);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-jobs-tour.png`, scale: 'css' });

    // the Tours screen: the rule and the tours; nothing cut off, upright or sideways
    await page.locator('#ph-tour').tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Tours');
    await expect(page.locator('#ph-tour-rule')).toBeVisible();
    await expect(page.locator('.ph-offer').first()).toBeAttached({ timeout: 30_000 });
    expect(await noSideways(page)).toEqual(OK);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-tours.png`, scale: 'css' });
    const upright = page.viewportSize()!;
    for (const size of [{ width: upright.height, height: upright.width }, { width: 375, height: 812 }, upright]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      expect(await noSideways(page), `${size.width}x${size.height}`).toEqual(OK);
    }

    // a tour by a tap; the tourist collected at the hotel; the HUD's job line overlaps nothing
    const id = await k3d(page, (k) => k.play.offersShown[0].id);
    await page.locator(`.ph-offer[data-id="${id}"]`).scrollIntoViewIfNeeded();
    await page.locator(`.ph-offer[data-id="${id}"]`).tap();
    await finishStage(page, 'pickup');
    await expect(page.locator('#wallet-job')).toContainText(/^Tour: take to .+ · stop 1 of 3$/);
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);

    // the job card with "Skip this stop": a full-size tap target, nothing wider than the phone; the first stop skipped by a tap
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-job')).toBeVisible();
    await expect(page.locator('#ph-skip-stop')).toBeVisible();
    const skip = (await page.locator('#ph-skip-stop').boundingBox())!;
    expect(Math.min(skip.width, skip.height)).toBeGreaterThanOrEqual(38);
    expect(await noSideways(page)).toEqual(OK);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-tour-job.png`, scale: 'css' });
    await page.locator('#ph-skip-stop').tap();
    await expect(page.locator('#toast')).toContainText('Skipped ');
    expect(await k3d(page, (k) => ({ at: k.play.job.at, seen: k.play.job.seen }))).toEqual({ at: 1, seen: 0 });
    expect(await noSideways(page)).toEqual(OK);
    await page.locator('#phone .ph-close').tap();

    // the second stop made, standing still in view of it; the HUD stays clear
    const name = await makeStop(page);
    await expect(page.locator('#toast')).toContainText(`Photographs taken at ${name} (1 of 3 stops)`);
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);
    // the tour draws nothing new: no new shader program
    expect(await k3d(page, (k) => Math.max(...k.renderer.info.programs.map((p: any) => p.id)))).toBeLessThanOrEqual(programs);
    expect(issues.errors).toEqual([]);
  });
});
