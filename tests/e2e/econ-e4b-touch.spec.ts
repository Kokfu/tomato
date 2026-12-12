// PLAN_ECONOMY.md E4b on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). E4's
// Done-when for cargo by touch: in the player's own pickup in Jalan China, the Jobs app's five rows and the standing line
// fit, the cargo offers fit the screen's width and say their load, a run is taken and finished by taps and paid its fare
// (no knock: the whole load), nothing new overlaps the HUD and no shader program is added (the load in the bed included).
// In the hatch the cargo screen says why and shows the way to a parked pickup.
import { test, expect } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { fits, k3d, openWith, overlaps, standByCar, startAtCar } from './econ-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { cargoFare, loadState, save2Rider } from './econ-e4b-helpers.ts';

const noSideways = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const body = document.querySelector('#phone .ph-body') as HTMLElement;
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { sideways: body.scrollWidth - body.clientWidth, cut };
});

test.describe('E4b pickup cargo by touch', () => {
  test('in the pickup: five job rows fit, a cargo run by taps loaded, carried and paid its fare', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('pickup', 6) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.active && k.driving.kind === 'pickup'; }, null, { timeout: 10_000 });
    await frames(page, 30);
    await k3d(page, (k) => { k.setTime(12); k.play.seed(5); });
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);
    const keys = await k3d(page, (k) => k.renderer.info.programs.map((p: any) => p.name + '|' + p.cacheKey.slice(0, 60)));

    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    await fits(page, ['ph-delivery', 'ph-taxi', 'ph-express', 'ph-cargo', 'ph-ride']);
    await expect(page.locator('#ph-standing')).toBeInViewport();
    await expect(page.locator('#ph-standing')).toContainText('cargo 0');
    await expect(page.locator('#ph-cargo .ph-sub')).toHaveText('Hardware, markets, freight · a heavy, careful drive');
    await page.locator('#ph-cargo').tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Pickup cargo');
    await expect(page.locator('#ph-cargo-note')).toContainText('every knock');
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    expect(await noSideways(page)).toEqual({ sideways: 0, cut: [] });
    const first = await k3d(page, (k) => { const o = k.play.offersShown[0]; return { id: o.id, kind: o.kind, trip: o.trip, fare: o.fare, units: o.units }; });
    expect(first.kind).toBe('cargo');
    expect(first.fare).toBeCloseTo(cargoFare(first.trip, first.units), 5);
    await expect(page.locator(`.ph-offer[data-id="${first.id}"] .ph-sub`)).toContainText(`Load ${first.units} unit`);
    await expect(page.locator(`.ph-offer[data-id="${first.id}"]`)).toContainText('× load');
    const box = (await page.locator('.ph-offer').first().boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
    await page.locator(`.ph-offer[data-id="${first.id}"]`).tap();
    await expect(page.locator('#phone')).toBeHidden();
    await expect(page.locator('#wallet-job')).toContainText('Pickup cargo: collect at');
    expect(await overlaps(page)).toEqual([]);
    // the run in hand on the upright home screen, above the apps
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-job b').first()).toHaveText('Pickup cargo');
    await fits(page, ['ph-route', 'ph-cancel', 'ph-app-jobs', 'ph-garage', 'ph-app-map', 'ph-app-wallet']);
    await page.locator('#phone .ph-close').tap();
    // (the job is stepped every 15 frames: a pickup standing at the source is loaded at once)
    await frames(page, 20);
    if (await k3d(page, (k) => k.play.job?.stage) === 'pickup') await finishStage(page, 'pickup');
    expect((await loadState(page)).load).toBe(first.units);
    await expect(page.locator('#wallet-job')).toContainText('load 100 %');
    expect(await overlaps(page)).toEqual([]);
    // the load drawn in the bed adds no shader program
    await frames(page, 10);
    const added = (await k3d(page, (k) => k.renderer.info.programs.map((p: any) => p.name + '|' + p.cacheKey.slice(0, 60)))).filter((x: string) => !keys.includes(x));
    expect(added).toEqual([]);
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBeLessThanOrEqual(programs);
    // the load's condition on the phone's job card
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-job')).toContainText('load 100 %');
    await page.locator('#phone .ph-close').tap();
    await finishStage(page, 'dropoff');
    expect(await overlaps(page)).toEqual([]);
    const paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid.kind).toBe('cargo');
    expect(paid.tip).toBe(0);
    // (the stage helper stands the pickup at the stop at once: no knock, the whole load)
    expect(paid.total).toBeCloseTo(first.fare, 5);
    expect((await loadState(page)).load).toBe(0);
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBeLessThanOrEqual(programs);
    expect(issues.errors).toEqual([]);
  });

  test('in the hatch: the cargo screen says why and shows the way to a parked pickup', async ({ page }) => {
    test.setTimeout(180_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 6) }, './?hotspots=0');
    await startAtCar(page);
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    await fits(page, ['ph-delivery', 'ph-taxi', 'ph-express', 'ph-cargo', 'ph-ride']);
    // (the street's parked vehicles are placed a little after the start: wait for the pickup the screen shows the way to)
    await page.waitForFunction(() => (window as any).__k3d.play.parked.some((q: any) => q.drive === 'pickup'), null, { timeout: 30_000 });
    await expect(page.locator('#ph-cargo .ph-sub')).toContainText('carried in a pickup');
    await page.locator('#ph-cargo').tap();
    await expect(page.locator('#ph-find-pickup')).toBeVisible();
    await fits(page, ['ph-find-pickup']);
    await page.locator('#ph-find-pickup').tap();
    await expect(page.locator('#phone')).toBeHidden();
    await page.waitForFunction(() => { const n = (window as any).__k3d.minimap.nav; return n && n.target.name === 'a parked pickup' && n.mode === 'walk'; }, null, { timeout: 10_000 });
    expect(await overlaps(page)).toEqual([]);
    expect(issues.errors).toEqual([]);
  });
});
