// PLAN_ECONOMY.md E14 on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). In
// the player's own lorry at Jalan China: the Jobs app keeps its rows on one screen with the More work group, which gains
// Lorry freight; the hauls fit the screen's width and say their pallets; a haul is taken and finished by taps and paid
// its fare (no knock: the whole load); nothing new overlaps the HUD and no shader program is added (the pallets on the
// deck included).
import { test, expect } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { fits, k3d, openWith, overlaps, standByCar, startAtCar } from './econ-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { loadState } from './econ-e4b-helpers.ts';
import { freightFare, save2Hauler } from './econ-e14-helpers.ts';

const noSideways = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const body = document.querySelector('#phone .ph-body') as HTMLElement;
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { sideways: body.scrollWidth - body.clientWidth, cut };
});

test.describe('E14 lorry freight by touch', () => {
  test('in the lorry: the Jobs rows fit, Lorry freight in More work, a haul by taps loaded, carried and paid its fare', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Hauler('lorry') }, './?hotspots=0&durian=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.active && k.driving.kind === 'lorry'; }, null, { timeout: 10_000 });
    await frames(page, 30);
    await k3d(page, (k) => { k.setTime(12); k.play.seed(5); });
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);
    const keys = await k3d(page, (k) => k.renderer.info.programs.map((p: any) => p.name + '|' + p.cacheKey.slice(0, 60)));
    expect(await overlaps(page)).toEqual([]);

    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    // (the Jobs screen's own rows and the More work row: still one screen)
    await fits(page, ['ph-delivery', 'ph-taxi', 'ph-express', 'ph-cargo', 'ph-ride', 'ph-more-work']);
    await expect(page.locator('#ph-more-work .ph-sub')).toContainText('Lorry freight');
    await page.locator('#ph-more-work').tap();
    await fits(page, ['ph-freight']);
    await expect(page.locator('#ph-freight .ph-sub')).toHaveText('Port roads, yards and factories · pay by the load');
    await page.locator('#ph-freight').tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Lorry freight');
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    expect(await noSideways(page)).toEqual({ sideways: 0, cut: [] });
    const first = await k3d(page, (k) => { const o = k.play.offersShown[0]; return { id: o.id, kind: o.kind, trip: o.trip, fare: o.fare, units: o.units }; });
    expect(first.kind).toBe('freight');
    expect(first.fare).toBeCloseTo(freightFare(first.trip, first.units), 5);
    await expect(page.locator(`.ph-offer[data-id="${first.id}"] .ph-sub`)).toContainText(`${first.units} pallet`);
    await expect(page.locator(`.ph-offer[data-id="${first.id}"]`)).toContainText('× load');
    const box = (await page.locator('.ph-offer').first().boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
    await page.locator(`.ph-offer[data-id="${first.id}"]`).tap();
    await expect(page.locator('#phone')).toBeHidden();
    await expect(page.locator('#wallet-job')).toContainText('Lorry freight: collect at');
    expect(await overlaps(page)).toEqual([]);
    // the haul in hand on the upright home screen, above the apps
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-job b').first()).toHaveText('Lorry freight');
    await fits(page, ['ph-route', 'ph-cancel', 'ph-app-jobs', 'ph-garage', 'ph-app-map', 'ph-app-wallet']);
    await page.locator('#phone .ph-close').tap();
    await frames(page, 20);
    if (await k3d(page, (k) => k.play.job?.stage) === 'pickup') await finishStage(page, 'pickup');
    expect((await loadState(page)).load).toBe(first.units);
    await expect(page.locator('#wallet-job')).toContainText('load 100 %');
    expect(await overlaps(page)).toEqual([]);
    // the pallets drawn on the deck add no shader program
    await frames(page, 10);
    const added = (await k3d(page, (k) => k.renderer.info.programs.map((p: any) => p.name + '|' + p.cacheKey.slice(0, 60)))).filter((x: string) => !keys.includes(x));
    expect(added).toEqual([]);
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBeLessThanOrEqual(programs);
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-job')).toContainText('load 100 %');
    await page.locator('#phone .ph-close').tap();
    await finishStage(page, 'dropoff');
    expect(await overlaps(page)).toEqual([]);
    const paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid.kind).toBe('freight');
    expect(paid.tip).toBe(0);
    // (the stage helper stands the lorry at the stop at once: no knock, the whole load)
    expect(paid.total).toBeCloseTo(first.fare, 5);
    expect((await loadState(page)).load).toBe(0);
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBeLessThanOrEqual(programs);
    expect(issues.errors).toEqual([]);
  });
});
