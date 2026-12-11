// PLAN_ECONOMY.md E12b on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). In
// the player's own pickup on the automated browser's date (in durian season): the Jobs screen keeps seven rows or fewer
// that fit; the cargo list ends with the durian load, which fits the screen's width and says it bruises; it is taken by
// a tap, loaded and delivered whole for its whole fare, with nothing overlapping the HUD.
import { test, expect } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { fits, k3d, openWith, overlaps, standByCar, startAtCar } from './econ-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { cargoFare, loadState, save2Rider } from './econ-e4b-helpers.ts';
import { jobRows, squeezed } from './econ-e12a-helpers.ts';

const noSideways = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const body = document.querySelector('#phone .ph-body') as HTMLElement;
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { sideways: body.scrollWidth - body.clientWidth, cut };
});

test.describe('E12b durian season runs by touch', () => {
  test('in the pickup: Jobs fits, the durian load last on the cargo list, taken by a tap and paid whole', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('pickup', 6) }, './?hotspots=0');
    await startAtCar(page);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.active && k.driving.kind === 'pickup'; }, null, { timeout: 10_000 });
    await frames(page, 30);
    await k3d(page, (k) => { k.setTime(12); k.play.seed(3); });

    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    const rows = await jobRows(page);
    expect(rows.length).toBeLessThanOrEqual(7);
    await fits(page, rows);
    expect(await squeezed(page)).toEqual([]);
    await page.locator('#ph-cargo').tap();
    await expect(page.locator('.ph-offer').last()).toContainText('Durian season', { timeout: 30_000 });
    expect(await noSideways(page)).toEqual({ sideways: 0, cut: [] });
    const d = await k3d(page, (k) => { const o = k.play.offersShown[k.play.offersShown.length - 1]; return { id: o.id, durian: !!o.durian, trip: o.trip, fare: o.fare, to: o.to.group }; });
    expect(d.durian).toBe(true);
    expect(['flats', 'terrace', 'food']).toContain(d.to);
    expect(d.fare).toBeCloseTo(cargoFare(d.trip, 3), 5);
    const card = page.locator(`.ph-offer[data-id="${d.id}"]`);
    await expect(card).toContainText('every knock costs pay');
    await card.scrollIntoViewIfNeeded();
    const box = (await card.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
    await card.tap();
    await expect(page.locator('#phone')).toBeHidden();
    await expect(page.locator('#wallet-job')).toContainText('Pickup cargo: collect at');
    expect(await overlaps(page)).toEqual([]);
    await frames(page, 20);
    if (await k3d(page, (k) => k.play.job?.stage) === 'pickup') await finishStage(page, 'pickup');
    expect((await loadState(page)).load).toBe(3);
    await finishStage(page, 'dropoff');
    await page.waitForFunction(() => !(window as any).__k3d.play.job, null, { timeout: 15_000 });
    const paid = await k3d(page, (k) => k.play.paid[k.play.paid.length - 1]);
    expect(paid.kind).toBe('cargo');
    expect(paid.total).toBeCloseTo(d.fare, 5);
    expect(await overlaps(page)).toEqual([]);
    expect(issues.errors).toEqual([]);
  });
});
