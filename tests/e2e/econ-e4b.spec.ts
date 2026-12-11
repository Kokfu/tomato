// PLAN_ECONOMY.md E4b, pickup cargo (desktop). E4's Done-when for cargo: a cargo run is finished by pickup and a knock on
// the way lowers the pay by the condition lost. The load goes into the bed at the pick-up (drawn there, the pickup pulls
// and brakes worse) and comes out at the drop-off; the drop-off leg is driven for real by the route driver. The unlock
// and the pickup-only rule; the dawn market run; `?cargo=0` is today's game.
// (E12b: `durian=0` keeps these to E4b's own offers: the automated browser's date is in durian season, whose extra
// offer econ-e12b covers)
import { test, expect } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { k3d, openWith, rm, startAtCar, walletLine } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { carTo, zeroToFifty } from './econ-e2b-helpers.ts';
import { driveRoute } from './driving-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { jobRoute, rideTo } from './econ-e4a-helpers.ts';
import { ECON, afterKnock, cargoFare, loadState, save2Rider, tenSen } from './econ-e4b-helpers.ts';
import { CAR_START, VEHICLE_SPECS } from '../../src/vehicle/VehiclePhysics.ts';

test.describe('E4b pickup cargo', () => {
  test('a cargo run by pickup: loaded at the source (drawn in the bed, heavier), a knock on the way lowers the pay by the condition lost', async ({ page }) => {
    test.setTimeout(300_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('pickup', 6) }, './?hotspots=0&durian=0');
    await startAtCar(page);
    await getIn(page);
    expect(await k3d(page, (k) => k.driving.kind)).toBe('pickup');
    const empty = await loadState(page);
    expect(empty.load).toBe(0);
    expect(empty.engine).toBe(VEHICLE_SPECS.pickup.engine);
    expect(empty.bedCount).toBeLessThan(empty.bedFull);
    await carTo(page, CAR_START.x, CAR_START.z, CAR_START.heading);
    const pullEmpty = await zeroToFifty(page);
    // the offers from the old town: loads from a hardware shop, market or freight yard, priced by trip and units
    await k3d(page, (k) => { k.setTime(12); k.play.seed(5); });
    const offers = await k3d(page, async (k) => (await k.play.offers('cargo')).map((o: any) => ({ id: o.id, kind: o.kind, trip: o.trip, fare: o.fare, units: o.units, from: o.from.group, to: o.to.group, dawn: !!o.dawn })));
    expect(offers.length).toBeGreaterThanOrEqual(2);
    for (const o of offers) {
      expect(o.kind).toBe('cargo');
      expect(o.from).toBe('cargo');
      expect(['flats', 'terrace', 'shop', 'food']).toContain(o.to);
      expect(o.dawn).toBe(false);
      expect(o.fare).toBeCloseTo(cargoFare(o.trip, o.units), 5);
    }
    const run = offers.reduce((a: any, b: any) => (b.trip < a.trip ? b : a));
    const money0 = await k3d(page, (k) => k.play.money);
    await page.evaluate((id) => { const p = (window as any).__k3d.play; p.accept(p.offersShown.find((o: any) => o.id === id)); }, run.id);
    await expect(page.locator('#wallet-job')).toContainText('Pickup cargo: collect at');
    await frames(page, 20);
    if (await k3d(page, (k) => k.play.job?.stage) === 'pickup') await finishStage(page, 'pickup');

    // loaded: the boxes are drawn in the bed (the same mesh, more of it), and the pickup pulls and brakes worse
    const loaded = await loadState(page);
    expect(loaded.load).toBe(run.units);
    expect(loaded.condition).toBe(1);
    expect(loaded.bedCount).toBeGreaterThan(empty.bedCount);
    expect(loaded.engine).toBeCloseTo(VEHICLE_SPECS.pickup.engine * (1 - ECON.cargo.engineLoss * run.units), 6);
    expect(loaded.brake).toBeCloseTo(VEHICLE_SPECS.pickup.brake * (1 - ECON.cargo.brakeLoss * run.units), 6);
    await expect(page.locator('#wallet-job')).toContainText('Pickup cargo: take to');
    await expect(page.locator('#wallet-job')).toContainText('load 100 %');
    const back = await k3d(page, (k) => [k.driving.car.x, k.driving.car.z, k.driving.car.heading] as [number, number, number]);
    await carTo(page, CAR_START.x, CAR_START.z, CAR_START.heading);
    const pullLoaded = await zeroToFifty(page);
    console.log(`0-50 km/h: empty ${pullEmpty.toFixed(2)} s, ${run.units} units ${pullLoaded.toFixed(2)} s`);
    expect(pullLoaded).toBeGreaterThan(pullEmpty * 1.04);
    await carTo(page, ...back);

    // a knock (the collision event of crash.ts, at 6 m/s): the load loses its share, on the HUD and in a toast
    await k3d(page, (k) => k.play['hit'](6, null, null));
    const knocked = afterKnock(6);
    expect((await loadState(page)).condition).toBeCloseTo(knocked, 6);
    await expect(page.locator('#wallet-job')).toContainText(`load ${Math.round(knocked * 100)} %`);
    await expect(page.locator('#toast')).toContainText('The load took a knock');

    // the drop-off leg driven for real, loaded
    const drop = await jobRoute(page, 'dropoff');
    const res = await driveRoute(page, drop.points.slice(1), { speed: 14, cornerSpeed: 5, speedup: 3, tolerance: 6, maxSeconds: 260 });
    if (!res.reached) console.log('drive', JSON.stringify({ x: res.x, z: res.z, impactsAt: res.impactsAt, recoveries: res.recoveries, blocked: res.blocked, seconds: res.seconds, start: drop.points[0], end: drop.points[drop.points.length - 1] }));
    expect(res.reached).toBe(true);
    await page.waitForFunction(() => !(window as any).__k3d.play.job, null, { timeout: 15_000 });
    const paid = await k3d(page, (k) => k.play.paid[k.play.paid.length - 1]), condition = paid.condition as number | undefined;
    console.log(`cargo run: ${run.trip.toFixed(0)} m, ${run.units} units, fare ${run.fare}, load ${condition} at the end (${res.impacts} impacts on the drive), paid ${paid.total}`);
    expect(paid.kind).toBe('cargo');
    expect(paid.tip).toBe(0);
    // (the knock's share is gone from the pay; any bump on the drive costs more)
    expect(condition).toBeDefined();
    expect(condition!).toBeLessThanOrEqual(knocked + 1e-9);
    expect(paid.total).toBeCloseTo(tenSen(run.fare * condition!), 5);
    expect(paid.total).toBeLessThanOrEqual(tenSen(run.fare * knocked) + 1e-9);
    expect(await k3d(page, (k) => k.play.money)).toBeCloseTo(money0 + paid.total, 5);
    expect(await k3d(page, (k) => k.play.book.jobs.cargo)).toBe(1);
    // unloaded at the drop-off: the bed is empty and the pickup handles as before
    const after = await loadState(page);
    expect(after.load).toBe(0);
    expect(after.engine).toBe(VEHICLE_SPECS.pickup.engine);
    expect(after.bedCount).toBe(empty.bedCount);
    await expect(page.locator('#toast')).toContainText('Cargo delivered');
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="income:cargo"]')).toEqual(['Pickup cargo', rm(paid.total), rm(paid.total)]);
    expect(issues.errors).toEqual([]);
  });

  test('the unlock and the pickup: 5 jobs, then only in a pickup; the dawn market run from a market at x1.3', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 4) }, './?hotspots=0&durian=0');
    await startAtCar(page);
    await getIn(page);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-cargo .ph-sub')).toHaveText('Opens after 5 jobs done: 1 to go.');
    await page.locator('#ph-cargo').click();
    await expect(page.locator('#phone .ph-note').first()).toHaveText('Opens after 5 jobs done: 1 to go.');
    await expect(page.locator('.ph-offer')).toHaveCount(0);
    // five jobs done: now the hatch is the reason (with the way to a parked pickup when one stands near)
    await k3d(page, (k) => { k.play.book.jobs.delivery = 5; k.play.phone.show('cargo'); });
    await expect(page.locator('#phone .ph-note').first()).toContainText('carried in a pickup');
    if (await k3d(page, (k) => k.play.status().cargo.pickupNear) !== null) await expect(page.locator('#ph-find-pickup')).toBeVisible();
    expect(await k3d(page, async (k) => (await k.play.offers('cargo')).length)).toBe(0);
    await page.keyboard.press('KeyT');
    // a run taken all the same is refused in the hatch
    await page.evaluate(() => { const p = (window as any).__k3d.play; p.accept({ id: 9100, kind: 'cargo', from: { x: 334, z: 23, group: 'cargo' }, to: { x: 140, z: -20, group: 'food' }, approach: 100, trip: 600, units: 2, fare: 12.1 }); });
    expect(await k3d(page, (k) => k.play.job)).toBeNull();

    // in a pickup at dawn, by the market on Jalan Setia Raja: a dawn market run to a restaurant comes first, at x1.3
    // (150 m south of it: the primary road nearest the market is a one-way piece with no route out)
    await k3d(page, (k) => { k.play.book.jobs.delivery = 6; k.driving.setVehicle('pickup', k.driving.paint, 0, 1); k.setTime(6); k.play.seed(2); });
    await rideTo(page, 3700, 4500);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-cargo .ph-sub')).toHaveText(`Dawn market run: x${ECON.fares.cargo.dawnFactor} until 08:00`);
    const dawn = await k3d(page, async (k) => (await k.play.offers('cargo')).map((o: any) => ({ trip: o.trip, fare: o.fare, units: o.units, from: o.from.group, to: o.to.group, dawn: !!o.dawn })));
    expect(dawn[0].dawn).toBe(true);
    expect(dawn[0].from).toBe('market');
    expect(dawn[0].to).toBe('food');
    expect(dawn[0].fare).toBeCloseTo(cargoFare(dawn[0].trip, dawn[0].units, true), 5);
    expect(dawn.slice(1).every((o: any) => !o.dawn && o.from === 'cargo')).toBe(true);
    await k3d(page, (k) => k.play.phone.show('cargo'));
    await expect(page.locator('#ph-cargo-note')).toContainText('Dawn market run');
    await expect(page.locator('.ph-offer').first().locator('.ph-sub')).toContainText('Dawn market run');
    expect(issues.errors).toEqual([]);
  });

  test('?cargo=0 leaves the game as it was: no row, no offers, no count, no load', async ({ page }) => {
    test.setTimeout(180_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('pickup', 6) }, './?hotspots=0&cargo=0');
    await startAtCar(page);
    await getIn(page);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-delivery')).toBeVisible();
    await expect(page.locator('#ph-express')).toBeVisible();
    await expect(page.locator('#ph-cargo')).toHaveCount(0);
    const st = await k3d(page, async (k) => ({ cargo: k.play.status().cargo, offers: (await k.play.offers('cargo')).length, stats: k.play.status().stats, levels: k.play.status().standing?.levels.map((l: any) => l.kind) }));
    expect(st.cargo).toBeNull();
    expect(st.offers).toBe(0);
    expect(st.stats).not.toContain('cargo');
    expect(st.levels).toEqual(['delivery', 'taxi', 'ride', 'express', 'airport', 'sentral', 'courier', 'tour']);
    await page.keyboard.press('KeyT');
    await page.evaluate(() => { const p = (window as any).__k3d.play; p.accept({ id: 9100, kind: 'cargo', from: { x: 334, z: 23, group: 'cargo' }, to: { x: 140, z: -20, group: 'food' }, approach: 100, trip: 600, units: 2, fare: 12.1 }); });
    expect(await k3d(page, (k) => k.play.job)).toBeNull();
    const s = await loadState(page);
    expect(s.load).toBe(0);
    expect(s.engine).toBe(VEHICLE_SPECS.pickup.engine);
    expect(issues.errors).toEqual([]);
  });
});
