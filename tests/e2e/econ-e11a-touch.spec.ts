// PLAN_ECONOMY.md E11a on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps, in the player's own hatchback stopped in the lay-by at the Arrival Hall kerb: the Jobs app's Airport row is a
// full-size tap target and nothing on the Jobs screen is wider than the phone; the Airport screen (queue, arrivals board,
// zone fares) has nothing cut off sideways, upright and turned sideways, and its board is on screen; no airline name on
// it; a passenger from a landed flight is shown in the HUD's job line without overlapping anything; no new shader
// program. (The Airport screen scrolls down on a small phone: the checks are sideways, not `fits`.)
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { k3d, openWith, overlaps, standByCar, startAtCar } from './econ-helpers.ts';
import { save2Rider } from './econ-e4a-helpers.ts';
import { AIRLINES, ECON, airport, landNext, toKerb } from './econ-e11a-helpers.ts';

/** Nothing on the phone's screen is wider than it, or cut off sideways; the phone is inside the window. */
const noSideways = (page: Page) => page.evaluate(() => {
  const phone = document.getElementById('phone')!, body = phone.querySelector('.ph-body') as HTMLElement, r = phone.getBoundingClientRect();
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sideways: body.scrollWidth - body.clientWidth, cut };
});
const OK = { inside: true, sideways: 0, cut: [] };

test.describe('E11a work at the airport by touch', () => {
  test('at the Arrival Hall kerb: the Airport row and screen by taps, the board on screen, nothing wider than the phone; a passenger by a landed flight', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 10) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await toKerb(page);
    await page.waitForFunction(() => !!(window as any).__k3d.play.airportDesk.queue, null, { timeout: 10_000 });
    const joined = await airport(page);
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);

    // the Jobs app: the Airport row is a full-size tap target; nothing wider than the phone
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').tap();
    await expect(page.locator('#ph-airport .ph-sub')).toContainText(`In the queue · ${joined.queue!.ahead} ahead`);
    await page.locator('#ph-airport').scrollIntoViewIfNeeded();
    const row = (await page.locator('#ph-airport').boundingBox())!;
    expect(Math.min(row.width, row.height)).toBeGreaterThanOrEqual(38);
    expect(await noSideways(page)).toEqual(OK);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-jobs.png`, scale: 'css' });

    // the Airport screen: the queue, the board and the zone fares; nothing cut off, upright or sideways
    await page.locator('#ph-airport').tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Airport');
    await expect(page.locator('#ph-board .ph-flight')).toHaveCount(ECON.airport.board);
    await expect(page.locator('#ph-board')).toBeInViewport();
    await expect(page.locator('#ph-queue')).toBeVisible();
    await expect(page.locator('#ph-zones')).toBeVisible();
    expect(await page.locator('#phone').textContent()).not.toMatch(AIRLINES);
    expect(await noSideways(page)).toEqual(OK);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-airport.png`, scale: 'css' });
    const upright = page.viewportSize()!;
    for (const size of [{ width: upright.height, height: upright.width }, { width: 375, height: 812 }, upright]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      expect(await noSideways(page), `${size.width}x${size.height}`).toEqual(OK);
    }
    // (the board's countdown moves in place, a second at a time, without the screen growing sideways)
    const first = await page.locator('#ph-board .ph-flight').first().textContent();
    await expect(page.locator('#ph-board .ph-flight').first()).not.toHaveText(first!, { timeout: 5000 });
    expect(await noSideways(page)).toEqual(OK);
    await page.locator('#phone .ph-close').tap();

    // the cars ahead take the first flight; the player takes the next one's passenger
    await landNext(page, joined.queue!.ahead);
    await page.waitForFunction(() => (window as any).__k3d.play.airportDesk.queue?.ahead === 0, null, { timeout: 5000 });
    await landNext(page, 2);
    await page.waitForFunction(() => (window as any).__k3d.play.job?.offer.kind === 'airport', null, { timeout: 15_000 });
    await expect(page.locator('#wallet-job')).toContainText('Airport fare');
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);
    // the job in hand on the phone's home screen: nothing wider than the phone
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-job')).toBeVisible();
    expect(await noSideways(page)).toEqual(OK);
    await page.locator('#phone .ph-close').tap();
    // the airport work draws nothing new: no new shader program
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);
    expect(issues.errors).toEqual([]);
  });
});
