// PLAN_ECONOMY.md E14, lorry freight (desktop). A haul is finished in the player's own lorry: offered in the Jobs app's
// More work group once a lorry is owned, loaded at the yard (the pallets drawn on the deck, the lorry pulls and brakes
// worse), a knock on the way lowers the pay by the condition lost, the drop-off leg driven for real by the route driver,
// paid the fare times what arrives (Wallet "Lorry freight"). Without a lorry no row; out of it the reason; `?freight=0`
// is the game before E14.
import { test, expect } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { k3d, openWith, rm, startAtCar, walletLine } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { driveRoute } from './driving-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { jobRoute } from './econ-e4a-helpers.ts';
import { afterKnock, loadState } from './econ-e4b-helpers.ts';
import { ECON, FREIGHT_FROM, FREIGHT_TO, freightFare, save2Hauler, tenSen, zeroToThirty } from './econ-e14-helpers.ts';
import { save2Rider } from './econ-e4a-helpers.ts';
import { CAR_START, VEHICLE_SPECS } from '../../src/vehicle/VehiclePhysics.ts';

test.describe('E14 lorry freight', () => {
  test('a haul in the owned lorry: in More work, loaded at the yard (pallets on the deck, heavier), a knock costs the load, the drop-off driven, paid by what arrives', async ({ page }) => {
    test.setTimeout(900_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Hauler('lorry') }, './?hotspots=0&durian=0');
    await startAtCar(page);
    await getIn(page);
    expect(await k3d(page, (k) => k.driving.kind)).toBe('lorry');
    const empty = await loadState(page);
    expect(empty.load).toBe(0);
    expect(empty.engine).toBe(VEHICLE_SPECS.lorry.engine);
    expect(empty.bedCount).toBeLessThan(empty.bedFull);
    await carTo(page, CAR_START.x, CAR_START.z, CAR_START.heading);
    const pullEmpty = await zeroToThirty(page, CAR_START);

    // the phone: Jobs -> More work -> Lorry freight, with the hauls on offer
    await k3d(page, (k) => { k.setTime(12); k.play.seed(5); });
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-freight')).toHaveCount(0);
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-freight .ph-sub')).toHaveText('Port roads, yards and factories · pay by the load');
    await page.locator('#ph-freight').click();
    await expect(page.locator('#phone .ph-title')).toHaveText('Lorry freight');
    await expect(page.locator('#ph-freight-note')).toContainText('Every knock on the way costs the load');
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.ph-offer').first()).toContainText('× load');
    await expect(page.locator('.ph-offer .ph-sub').first()).toContainText('pallet');
    await page.keyboard.press('KeyT');
    const offers = await k3d(page, (k) => k.play.offersShown.map((o: any) => ({ id: o.id, kind: o.kind, trip: o.trip, fare: o.fare, units: o.units, from: o.from.group, to: o.to.group, level: o.level ?? 0 })));
    expect(offers.length).toBeGreaterThanOrEqual(2);
    for (const o of offers) {
      expect(o.kind).toBe('freight');
      expect(FREIGHT_FROM).toContain(o.from);
      expect(FREIGHT_TO).toContain(o.to);
      expect(o.units).toBeGreaterThanOrEqual(1);
      expect(o.units).toBeLessThanOrEqual(ECON.freight.maxPallets);
      expect(o.level).toBe(0);
      expect(o.fare).toBeCloseTo(freightFare(o.trip, o.units), 5);
    }
    const run = offers.reduce((a: any, b: any) => (b.trip < a.trip ? b : a));
    const money0 = await k3d(page, (k) => k.play.money);
    await page.evaluate((id) => { const p = (window as any).__k3d.play; p.accept(p.offersShown.find((o: any) => o.id === id)); }, run.id);
    await expect(page.locator('#wallet-job')).toContainText('Lorry freight: collect at');
    await frames(page, 20);
    if (await k3d(page, (k) => k.play.job?.stage) === 'pickup') await finishStage(page, 'pickup');

    // loaded: the pallets stand on the deck (the same mesh, more of it), and the lorry pulls and brakes worse
    const loaded = await loadState(page);
    expect(loaded.load).toBe(run.units);
    expect(loaded.condition).toBe(1);
    expect(loaded.bedCount).toBeGreaterThan(empty.bedCount);
    expect(loaded.engine).toBeCloseTo(VEHICLE_SPECS.lorry.engine * (1 - ECON.freight.engineLoss * run.units), 6);
    expect(loaded.brake).toBeCloseTo(VEHICLE_SPECS.lorry.brake * (1 - ECON.freight.brakeLoss * run.units), 6);
    await expect(page.locator('#wallet-job')).toContainText('Lorry freight: take to');
    await expect(page.locator('#wallet-job')).toContainText('load 100 %');
    await expect(page.locator('#toast')).toContainText(`${run.units} pallet`);
    // (the drop-off leg is read here, at the yard: moved away, the GPS leads from the new place)
    const drop = await jobRoute(page, 'dropoff');
    const back = await k3d(page, (k) => [k.driving.car.x, k.driving.car.z, k.driving.car.heading] as [number, number, number]);
    await carTo(page, CAR_START.x, CAR_START.z, CAR_START.heading);
    const pullLoaded = await zeroToThirty(page, CAR_START);
    console.log(`lorry 0-30 km/h: empty ${pullEmpty.t.toFixed(2)} s, ${run.units} pallets ${pullLoaded.t.toFixed(2)} s`);
    expect([pullEmpty.impact, pullLoaded.impact]).toEqual([0, 0]);
    expect(pullLoaded.t).toBeGreaterThan(pullEmpty.t * 1.04);
    await carTo(page, ...back);

    // a knock (the collision event of crash.ts, at 6 m/s): the load loses its share, on the HUD and in a toast
    await k3d(page, (k) => k.play['hit'](6, null, null));
    const knocked = afterKnock(6);
    expect((await loadState(page)).condition).toBeCloseTo(knocked, 6);
    await expect(page.locator('#wallet-job')).toContainText(`load ${Math.round(knocked * 100)} %`);
    await expect(page.locator('#toast')).toContainText('The load took a knock');

    // the drop-off leg driven for real, loaded (gently: the lorry is long and slow to turn)
    // (on an empty road: the route driver steers by a car's width and clips the traffic in a lorry, a few knocks a haul, so
    // the load's condition and the pay would be the traffic's luck; the knock above is the one that counts)
    await k3d(page, (k) => { k.life.crowd = 0; k.life.traffic.clear(); });
    const res = await driveRoute(page, drop.points.slice(1), { speed: 12, cornerSpeed: 4, speedup: 3, tolerance: 7, maxSeconds: 560 });
    if (!res.reached) console.log('drive', JSON.stringify({ x: res.x, z: res.z, impactsAt: res.impactsAt, recoveries: res.recoveries, blocked: res.blocked, seconds: res.seconds, start: drop.points[0], end: drop.points[drop.points.length - 1] }));
    expect(res.reached).toBe(true);
    await page.waitForFunction(() => !(window as any).__k3d.play.job, null, { timeout: 15_000 });
    const paid = await k3d(page, (k) => k.play.paid[k.play.paid.length - 1]), condition = paid.condition as number | undefined;
    console.log(`freight haul: ${run.trip.toFixed(0)} m, ${run.units} pallets, fare ${run.fare}, load ${condition} at the end (${res.impacts} impacts on the drive), paid ${paid.total}`);
    expect(paid.kind).toBe('freight');
    expect(paid.tip).toBe(0);
    expect(condition).toBeDefined();
    expect(condition!).toBeLessThanOrEqual(knocked + 1e-9);
    expect(paid.total).toBeCloseTo(tenSen(run.fare * condition!), 5);
    expect(await k3d(page, (k) => k.play.money)).toBeCloseTo(money0 + paid.total, 5);
    expect(await k3d(page, (k) => k.play.book.jobs.freight)).toBe(1);
    // unloaded at the drop-off: the deck is bare and the lorry handles as before
    const after = await loadState(page);
    expect(after.load).toBe(0);
    expect(after.engine).toBe(VEHICLE_SPECS.lorry.engine);
    expect(after.bedCount).toBe(empty.bedCount);
    await expect(page.locator('#toast')).toContainText('Freight delivered');
    // (the job count, the level and the Wallet's line)
    expect(await k3d(page, (k) => k.play.status().stats)).toContain('1 freight');
    expect(await k3d(page, (k) => k.play.status().standing?.levels.map((l: any) => l.kind))).toContain('freight');
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="income:freight"]')).toEqual(['Lorry freight', rm(paid.total), rm(paid.total)]);
    expect(issues.errors).toEqual([]);
  });

  // (one save a test: openWith seeds the browser's storage once a page)
  test('no lorry: no row, no level and no hauls', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 6) }, './?hotspots=0&durian=0');
    await startAtCar(page);
    await getIn(page);
    const none = await k3d(page, async (k) => ({ freight: k.play.status().freight, offers: (await k.play.offers('freight')).length, levels: k.play.status().standing?.levels.map((l: any) => l.kind) }));
    expect(none.freight).toBeNull();
    expect(none.offers).toBe(0);
    expect(none.levels).not.toContain('freight');
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    if (await page.locator('#ph-more-work').count()) await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-freight')).toHaveCount(0);
    expect(issues.errors).toEqual([]);
  });

  test('a lorry owned, the hatch at the wheel: the reason in place of the hauls, and a haul is refused', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Hauler('hatch') }, './?hotspots=0&durian=0');
    await startAtCar(page);
    await getIn(page);
    expect(await k3d(page, (k) => k.driving.kind)).toBe('hatch');
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-freight .ph-sub')).toHaveText('Freight is hauled in your lorry: drive it.');
    await page.locator('#ph-freight').click();
    await expect(page.locator('#ph-freight-block')).toHaveText('Freight is hauled in your lorry: drive it.');
    await expect(page.locator('.ph-offer')).toHaveCount(0);
    await page.keyboard.press('KeyT');
    expect(await k3d(page, async (k) => (await k.play.offers('freight')).length)).toBe(0);
    // (a haul taken all the same is refused, with the reason)
    await page.evaluate(() => {
      const p = (window as any).__k3d.play, s = { x: 0, z: 0, group: 'yard' };
      p.accept({ id: 9100, kind: 'freight', from: s, to: { ...s, group: 'warehouse', x: 500 }, approach: 100, trip: 600, units: 2, fare: 40 });
    });
    expect(await k3d(page, (k) => k.play.job)).toBeNull();
    await expect(page.locator('#toast')).toContainText('Freight is hauled in your lorry: drive it.');
    expect(issues.errors).toEqual([]);
  });

  test('?freight=0: no row, no hauls, no level, even with a lorry owned', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Hauler('lorry') }, './?hotspots=0&durian=0&freight=0');
    await startAtCar(page);
    await getIn(page);
    // (the lorry is the player's: the save was read)
    expect(await k3d(page, (k) => k.driving.kind)).toBe('lorry');
    const off = await k3d(page, async (k) => ({ freight: k.play.status().freight, offers: (await k.play.offers('freight')).length, levels: k.play.status().standing?.levels.map((l: any) => l.kind), stats: k.play.status().stats }));
    expect(off.freight).toBeNull();
    expect(off.offers).toBe(0);
    expect(off.levels).not.toContain('freight');
    expect(off.stats).not.toContain('freight');
    expect(issues.errors).toEqual([]);
  });
});
