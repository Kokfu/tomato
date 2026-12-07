// PLAN_ECONOMY.md E3a: e-hail rides (desktop, keyboard and mouse). In the player's own hatch, with rain on at full
// strength and a night hour, the Jobs app's rides show a surge above x1.5 on the offer, and a ride is paid its fare (the
// ride fare times the surge fixed on the offer) plus the tip, entered in the Wallet as "E-hail rides"; a collision on
// the way costs the tip's share and dents the car (E2b's damage). On a dry day the surge is gone (or only the x1.15 of
// a hotel or mall near the pick-up). Rides need a car: on foot or on a kapcai they are refused. A hired taxi takes
// rides too (with its hire meter running). A ride in hand survives a reload with its surge. `?ride=0` has no rides.
// (E3c: with `?hotspots=0`: full rain would start a downpour's burst of bus-stop requests, first in the ride list.)
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch } from './helpers.ts';
import { k3d, openWith, rm, startAtCar, walletLine } from './econ-helpers.ts';
import { save2With, standBy } from './econ-helpers-e1b.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { ECON, finishStage, label, rideFare, shown, tenSen } from './econ-e3a-helpers.ts';
import { NIGHT_HOUR } from '../../src/world/dayCycle.ts';

async function openRides(page: Page): Promise<void> {
  await page.keyboard.press('KeyT');
  await page.locator('#ph-app-jobs').click();
  await page.locator('#ph-ride').click();
  await expect(page.locator('#phone .ph-title')).toHaveText('E-hail rides');
}

test.describe('E3a e-hail rides', () => {
  test('rain and night: offers above x1.5, a ride paid fare x surge + tip, in the Wallet; a bump costs tip and dents the car', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(10) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => { k.setRain('on', 1); k.setTime('night'); k.play.seed(7); });
    expect(await k3d(page, (k) => [k.world.weather.rain, Math.round(k.world.hour)])).toEqual([1, NIGHT_HOUR]);

    await page.keyboard.press('KeyT');
    await expect(page.locator('#ph-app-jobs .ph-sub')).toHaveText('Delivery, rides, taxi');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-ride .ph-sub')).toHaveText('Any car · surge x1.9 · rain, night now');
    await page.locator('#ph-ride').click();
    await expect(page.locator('#ph-surge')).toContainText('Surge now: x1.9 · rain, night');
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const offers = await shown(page);
    expect(offers.length).toBeGreaterThanOrEqual(2);
    for (const o of offers) {
      expect(o.kind).toBe('ride');
      expect(o.why.slice(0, 2)).toEqual(['rain', 'night']);
      // a short ride in the rain at most x1.4 (owner); a longer one 1.6 x 1.2 = 1.92 (x1.15 more near a hotel or mall, to x2)
      if (o.trip <= ECON.surge.shortKm * 1000) expect(o.surge).toBe(ECON.surge.rainShortCap);
      else expect(o.surge).toBeGreaterThan(1.5);
      expect(o.fare).toBeCloseTo(rideFare(o.trip, o.surge), 5);
    }
    // the surge is on the offer before it is taken
    const best = offers.reduce((a, b) => (b.surge > a.surge ? b : a));
    expect(best.surge).toBeGreaterThan(1.5);
    const card = page.locator(`.ph-offer[data-id="${best.id}"]`);
    await expect(card.locator('.ph-sub')).toContainText(`Surge ${label(best.surge)} · rain, night`);
    await expect(card.locator('.ph-fare')).toHaveText(`${rm(best.fare)} + tip`);
    await card.click();
    await expect(page.locator('#phone')).toBeHidden();
    expect(await k3d(page, (k) => [k.play.job.offer.kind, k.play.job.offer.surge])).toEqual(['ride', best.surge]);

    // the weather and hour change after the offer was taken: the fare stays as offered
    await k3d(page, (k) => { k.setRain('off', 0); k.setTime('day'); });
    await finishStage(page, 'pickup');
    await finishStage(page, 'dropoff');
    const paid = await k3d(page, (k) => ({ ...k.play.paid[0], money: k.play.money, rides: k.play.book.jobs.ride }));
    expect(paid.kind).toBe('ride');
    expect(paid.rides).toBe(1);
    expect(paid.total - paid.tip).toBeCloseTo(best.fare, 5);
    expect(paid.tip).toBeCloseTo(tenSen(best.fare * ECON.tips.ride), 5);
    expect(paid.money).toBeCloseTo(10 + paid.total, 5);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="income:ride"]')).toEqual(['E-hail rides', rm(paid.total), rm(paid.total)]);
    await page.locator('#phone .ph-back').click();

    // a dry day: no surge, or only the x1.15 of a hotel or mall by the pick-up
    await k3d(page, (k) => { k.setTime(9.7); k.play.seed(11); });
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-ride .ph-sub')).toHaveText('Any car · no surge just now');
    await page.locator('#ph-ride').click();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const dry = await shown(page);
    for (const o of dry) {
      expect([1, ECON.surge.nearHotelsAndMalls]).toContain(o.surge);
      expect(o.fare).toBeCloseTo(rideFare(o.trip, o.surge), 5);
    }
    if (dry.some((o) => o.surge === 1)) await expect(page.locator('.ph-offer .ph-sub', { hasText: 'No surge' }).first()).toBeVisible();

    // a bump on the way: the tip loses its share and the car is dented (E2b's damage, repaired at a workshop)
    await page.locator(`.ph-offer[data-id="${dry[0].id}"]`).click();
    await expect(page.locator('#phone')).toBeHidden();
    // (collected first: a bump only counts on the way to the drop-off)
    await finishStage(page, 'pickup');
    const damage0 = await k3d(page, (k) => k.driving.damage);
    await k3d(page, (k) => k.play['hit'](8, null, null));
    expect(await k3d(page, (k) => k.play.job.crashes)).toBe(1);
    expect(await k3d(page, (k) => k.driving.damage)).toBeGreaterThan(damage0);
    await finishStage(page, 'dropoff');
    const bumped = await k3d(page, (k) => k.play.paid[1]);
    expect(bumped.total - bumped.tip).toBeCloseTo(dry[0].fare, 5);
    expect(bumped.tip).toBeLessThan(tenSen(dry[0].fare * ECON.tips.ride) + 1e-6);
    expect(bumped.tip).toBeCloseTo(tenSen(dry[0].fare * ECON.tips.ride * (1 - ECON.tips.perCrash)), 5);
    expect(issues.errors).toEqual([]);
  });

  test('rides need a car: refused on foot and on a kapcai; a hired taxi takes them with its meter; a ride survives a reload', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(20) }, './?hotspots=0');
    await startAtCar(page);
    await k3d(page, (k) => { k.setRain('on', 0.6); k.setTime('day'); k.play.seed(3); });

    // on foot: the row says why, and the screen offers the way to the car
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-ride .ph-sub')).toContainText('Rides are driven in a car');
    await page.locator('#ph-ride').click();
    await expect(page.locator('#ph-ride-car')).toBeVisible();
    await expect(page.locator('.ph-offer')).toHaveCount(0);
    await page.keyboard.press('KeyT');

    // on a hired kapcai: refused, also when an offer is pressed through the game
    await standBy(page, { key: 'start:1' });
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.active && k.driving.kind === 'kapcai'; }, null, { timeout: 10_000 });
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-ride .ph-sub')).toHaveText('Rides need a car: a kapcai has no room for a passenger and their bags.');
    await page.keyboard.press('KeyT');
    const offered = await k3d(page, async (k) => { const list = await k.play.offers('ride'); k.play.accept(list[0]); return [list.length, !!k.play.job]; });
    expect(offered).toEqual([expect.any(Number), false]);

    // a hired taxi is a car: rides with the hire meter running; rain by day (it builds from 0.6 towards full: x1.35 up)
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => !(window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await standBy(page, { key: 'start:0' });
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.active && k.driving.kind === 'taxi'; }, null, { timeout: 10_000 });
    expect(await k3d(page, (k) => k.play.book.hire?.kind)).toBe('taxi');
    await openRides(page);
    await expect(page.locator('#ph-surge')).toContainText(/Surge now: x1\.\d+ · rain/);
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const offers = await shown(page);
    for (const o of offers) { expect(o.why).toContain('rain'); expect(o.surge).toBeGreaterThanOrEqual(1.3); }
    await page.locator(`.ph-offer[data-id="${offers[0].id}"]`).click();
    await expect(page.locator('#wallet-job')).toContainText('E-hail ride');

    // saved and read back with its surge, its fare and its kind
    expect(await k3d(page, (k) => k.play.save())).toBe(true);
    await page.reload();
    await startAtCar(page);
    const back = await k3d(page, (k) => k.play.job && { kind: k.play.job.offer.kind, surge: k.play.job.offer.surge, fare: k.play.job.offer.fare, why: k.play.job.offer.surgeWhy });
    expect(back).toEqual({ kind: 'ride', surge: offers[0].surge, fare: offers[0].fare, why: offers[0].why });
    expect(issues.errors).toEqual([]);
  });

  test('?ride=0: no rides on the phone, and the Jobs app is as before', async ({ page }) => {
    test.setTimeout(120_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(5) }, './?ride=0');
    await startAtCar(page);
    await getIn(page);
    await page.keyboard.press('KeyT');
    await expect(page.locator('#ph-app-jobs .ph-sub')).toHaveText('Delivery, taxi');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-delivery')).toBeVisible();
    await expect(page.locator('#ph-ride')).toHaveCount(0);
    expect(await k3d(page, async (k) => (await k.play.offers('ride')).length)).toBe(0);
    expect(issues.errors).toEqual([]);
  });
});
