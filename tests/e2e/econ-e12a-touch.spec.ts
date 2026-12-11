// PLAN_ECONOMY.md E12a on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). On a
// Food Fair day at 19:00, by the fair, in the player's own hatchback: the Jobs screen keeps seven rows or fewer that fit
// upright with none squeezed; the delivery list starts with the Food Fair's deliveries, which fit the screen's width and
// say so; one is taken by a tap and its pick-up is on the HUD with nothing overlapping.
import { test, expect } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { fits, k3d, openWith, overlaps, standByCar, startAtCar } from './econ-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { EVENTS, FAIR, FAIR_DAY, atHour, jobRows, save2Rider, squeezed } from './econ-e12a-helpers.ts';

const noSideways = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const body = document.querySelector('#phone .ph-body') as HTMLElement;
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { sideways: body.scrollWidth - body.clientWidth, cut };
});

test.describe('E12a the city\'s calendar by touch', () => {
  test('a Food Fair day by the fair: Jobs fits with seven rows or fewer, Food Fair deliveries first, one taken by a tap', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 3) }, `./?hotspots=0&date=${FAIR_DAY}&time=19`);
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await k3d(page, async (k) => { await k.play.load(); k.play.seed(5); });
    await atHour(page, 19);
    const at = await page.evaluate(([x, z]) => {
      const g = (window as any).__k3d.play.graph, s = g.snap(x, z, 200)[0], p = g.epts[s.edge];
      return [s.x, s.z, Math.atan2(p[2] - p[0], p[3] - p[1])] as [number, number, number];
    }, [FAIR.x, FAIR.z]);
    await carTo(page, ...at);
    await frames(page, 30);

    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    const rows = await jobRows(page);
    expect(rows.length).toBeLessThanOrEqual(7);
    await fits(page, rows);
    expect(await squeezed(page)).toEqual([]);
    await page.locator('#ph-delivery').tap();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const first = await k3d(page, (k) => { const o = k.play.offersShown[0]; return { id: o.id, event: o.event ?? null }; });
    expect(first.event).toBe('food-fair');
    const card = page.locator(`.ph-offer[data-id="${first.id}"]`);
    await expect(card).toContainText(`Food Fair x${EVENTS.factor}`);
    await expect(card).toContainText('Kuching Festival Food Fair');
    expect(await noSideways(page)).toEqual({ sideways: 0, cut: [] });
    const box = (await card.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
    await card.tap();
    await expect(page.locator('#phone')).toBeHidden();
    // (parked at the fair, the pick-up can happen within a frame of taking the job, and the wallet then names the drop:
    // check the job in hand, then a wallet line of that job)
    expect(await k3d(page, (k) => { const o = k.play.job?.offer; return o ? { id: o.id, event: o.event, from: o.from.name } : null; }))
      .toEqual({ id: first.id, event: 'food-fair', from: 'a stall, Kuching Festival Food Fair' });
    await expect(page.locator('#wallet-job')).toContainText(/Kuching Festival Food Fair|take to/);
    expect(await overlaps(page)).toEqual([]);
    expect(issues.errors).toEqual([]);
  });
});
