// PLAN_ECONOMY.md E11b on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps, in the player's own hatchback stopped at the taxi rank at Kuching Sentral: the Jobs app's Kuching Sentral row is
// a full-size tap target and nothing on the Jobs screen is wider than the phone; the Sentral screen (the bus board, the
// rule, the passengers' offers) has nothing cut off sideways, upright and turned sideways, and its board is on screen;
// no bus company on it; a passenger taken from the rank is shown in the HUD's job line without overlapping anything; no
// new shader program. (The Sentral screen scrolls down on a small phone: the checks are sideways, not `fits`.)
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { k3d, openWith, overlaps, standByCar, startAtCar } from './econ-helpers.ts';
import { save2Rider } from './econ-e4a-helpers.ts';
import { BUS_COMPANIES, ECON, busNow, toRank } from './econ-e11b-helpers.ts';

/** Nothing on the phone's screen is wider than it, or cut off sideways; the phone is inside the window. */
const noSideways = (page: Page) => page.evaluate(() => {
  const phone = document.getElementById('phone')!, body = phone.querySelector('.ph-body') as HTMLElement, r = phone.getBoundingClientRect();
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sideways: body.scrollWidth - body.clientWidth, cut };
});
const OK = { inside: true, sideways: 0, cut: [] };

test.describe('E11b work at Kuching Sentral by touch', () => {
  test('at the taxi rank: the Kuching Sentral row and screen by taps, the bus board on screen, nothing wider than the phone; a bus passenger taken home', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 10) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await k3d(page, (k) => { k.setTime(12); k.play.seed(3); });
    await toRank(page);
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);
    const bus = await busNow(page, 3);
    await expect(page.locator('#toast')).toContainText(`The bus from ${bus.from} is in at Kuching Sentral: 3 passengers want a taxi.`);
    await frames(page, 10);
    expect(await overlaps(page)).toEqual([]);

    // the Jobs app: the Kuching Sentral row is a full-size tap target; nothing wider than the phone
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').tap();
    await expect(page.locator('#ph-sentral .ph-sub')).toHaveText(/^3 passengers waiting · \d:\d\d left$/);
    await page.locator('#ph-sentral').scrollIntoViewIfNeeded();
    const row = (await page.locator('#ph-sentral').boundingBox())!;
    expect(Math.min(row.width, row.height)).toBeGreaterThanOrEqual(38);
    expect(await noSideways(page)).toEqual(OK);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-jobs-sentral.png`, scale: 'css' });

    // the Sentral screen: the board, the rule and the offers; nothing cut off, upright or sideways
    await page.locator('#ph-sentral').tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Kuching Sentral');
    await expect(page.locator('#ph-buses .ph-flight:not(.landed)')).toHaveCount(ECON.sentral.board);
    await expect(page.locator('#ph-buses')).toBeInViewport();
    await expect(page.locator('#ph-sentral-rule')).toBeVisible();
    await expect(page.locator('.ph-offer').first()).toBeAttached({ timeout: 30_000 });
    expect(await page.locator('#phone').textContent()).not.toMatch(BUS_COMPANIES);
    expect(await noSideways(page)).toEqual(OK);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-sentral.png`, scale: 'css' });
    const upright = page.viewportSize()!;
    for (const size of [{ width: upright.height, height: upright.width }, { width: 375, height: 812 }, upright]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      expect(await noSideways(page), `${size.width}x${size.height}`).toEqual(OK);
    }
    // (the board's countdown moves in place, a second at a time, without the screen growing sideways)
    const first = await page.locator('#ph-buses .ph-flight').last().textContent();
    await expect(page.locator('#ph-buses .ph-flight').last()).not.toHaveText(first!, { timeout: 5000 });
    expect(await noSideways(page)).toEqual(OK);

    // a passenger by a tap: aboard at once, shown in the HUD's job line without overlapping anything
    const id = await k3d(page, (k) => k.play.offersShown.find((o: any) => !o.shuttle).id);
    await page.locator(`.ph-offer[data-id="${id}"]`).scrollIntoViewIfNeeded();
    await page.locator(`.ph-offer[data-id="${id}"]`).tap();
    await page.waitForFunction(() => (window as any).__k3d.play.job?.stage === 'dropoff', null, { timeout: 10_000 });
    await expect(page.locator('#wallet-job')).toContainText('Bus passenger: take to ');
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);
    // the job in hand on the phone's home screen: nothing wider than the phone
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-job')).toBeVisible();
    expect(await noSideways(page)).toEqual(OK);
    await page.locator('#phone .ph-close').tap();
    // the Sentral work draws nothing new: no new shader program
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);
    expect(issues.errors).toEqual([]);
  });
});
