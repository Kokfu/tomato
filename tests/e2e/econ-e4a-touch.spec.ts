// PLAN_ECONOMY.md E4a on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps, on the player's own kapcai in Padungan: the Jobs app's four rows and the standing line fit, the express offers
// fit the screen's width and say their back lanes and par, a run is taken and finished and paid its fare and full tip,
// nothing new overlaps the HUD and no shader program is added. In the hatch the express screen shows the way to a kapcai.
import { test, expect } from '@playwright/test';
import { watch, frames, waitChunks } from './helpers.ts';
import { fits, k3d, openWith, overlaps, standByCar, startAtCar } from './econ-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { ECON, RUN, expressFare, rideTo, save2Rider, tenSen } from './econ-e4a-helpers.ts';

const noSideways = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const body = document.querySelector('#phone .ph-body') as HTMLElement;
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { sideways: body.scrollWidth - body.clientWidth, cut };
});

test.describe('E4a kapcai express by touch', () => {
  test('on the kapcai in Padungan: four job rows fit, an express run by taps paid its fare and full tip', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('kapcai', 6) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.active && k.driving.kind === 'kapcai'; }, null, { timeout: 10_000 });
    await rideTo(page, RUN.from[0], RUN.from[1]);
    // (Padungan streams in after the ride: count the programs once its chunks are built and drawn)
    await waitChunks(page);
    await frames(page, 30);
    await k3d(page, (k) => k.play.seed(7));
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);
    const keys = await k3d(page, (k) => k.renderer.info.programs.map((p: any) => p.name + '|' + p.cacheKey.slice(0, 60)));

    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    await fits(page, ['ph-delivery', 'ph-taxi', 'ph-express', 'ph-ride']);
    await expect(page.locator('#ph-standing')).toBeInViewport();
    await expect(page.locator('#ph-standing')).toContainText('express 0');
    await expect(page.locator('#ph-express .ph-sub')).toHaveText('Old town back lanes · you are in Padungan');
    await page.locator('#ph-express').tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Kapcai express');
    await expect(page.locator('#ph-express-note')).toContainText('back lanes');
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    expect(await noSideways(page)).toEqual({ sideways: 0, cut: [] });
    const first = await k3d(page, (k) => { const o = k.play.offersShown[0]; return { id: o.id, kind: o.kind, trip: o.trip, fare: o.fare, lanes: o.lanes }; });
    expect(first.kind).toBe('express');
    expect(first.fare).toBeCloseTo(expressFare(first.trip), 5);
    await expect(page.locator(`.ph-offer[data-id="${first.id}"] .ph-sub`)).toContainText('Back lanes');
    await expect(page.locator(`.ph-offer[data-id="${first.id}"] .ph-sub`)).toContainText('full tip inside');
    const box = (await page.locator('.ph-offer').first().boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
    await page.locator(`.ph-offer[data-id="${first.id}"]`).tap();
    await expect(page.locator('#phone')).toBeHidden();
    await expect(page.locator('#wallet-job')).toContainText('Kapcai express: collect at');
    expect(await overlaps(page)).toEqual([]);
    // the run in hand on the upright home screen, above the apps
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-job b').first()).toHaveText('Kapcai express');
    await fits(page, ['ph-route', 'ph-cancel', 'ph-app-jobs', 'ph-garage', 'ph-app-map', 'ph-app-wallet']);
    await page.locator('#phone .ph-close').tap();
    const added = (await k3d(page, (k) => k.renderer.info.programs.map((p: any) => p.name + '|' + p.cacheKey.slice(0, 60)))).filter((x: string) => !keys.includes(x));
    expect(added).toEqual([]);
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);
    // (the kapcai may already stand at the pick-up: then it is collected at once)
    // (the job is stepped every 15 frames: let a kapcai standing at the pick-up be collected before looking)
    await frames(page, 20);
    if (await k3d(page, (k) => k.play.job?.stage) === 'pickup') await finishStage(page, 'pickup');
    await finishStage(page, 'dropoff');
    expect(await overlaps(page)).toEqual([]);
    const paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid.kind).toBe('express');
    expect(paid.total - paid.tip).toBeCloseTo(first.fare, 5);
    // (the stage helper stands the kapcai at the stop at once: inside the par, the whole 60 %)
    expect(paid.tip).toBeCloseTo(tenSen(first.fare * ECON.tips.express), 5);
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBeLessThanOrEqual(programs);
    expect(issues.errors).toEqual([]);
  });

  test('in the hatch: the express screen says why and shows the way to a parked kapcai', async ({ page }) => {
    test.setTimeout(180_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 6) }, './?hotspots=0');
    await startAtCar(page);
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    await fits(page, ['ph-delivery', 'ph-taxi', 'ph-express', 'ph-ride']);
    // (the street's parked vehicles are placed a little after the start: wait for the kapcai the screen shows the way to)
    await page.waitForFunction(() => (window as any).__k3d.play.parked.some((q: any) => q.drive === 'kapcai'), null, { timeout: 30_000 });
    await expect(page.locator('#ph-express .ph-sub')).toContainText('ridden on a kapcai');
    await page.locator('#ph-express').tap();
    await expect(page.locator('#ph-find-kapcai')).toBeVisible();
    await fits(page, ['ph-find-kapcai']);
    await page.locator('#ph-find-kapcai').tap();
    await expect(page.locator('#phone')).toBeHidden();
    await page.waitForFunction(() => { const n = (window as any).__k3d.minimap.nav; return n && n.target.name === 'a parked kapcai' && n.mode === 'walk'; }, null, { timeout: 10_000 });
    expect(await overlaps(page)).toEqual([]);
    expect(issues.errors).toEqual([]);
  });
});
