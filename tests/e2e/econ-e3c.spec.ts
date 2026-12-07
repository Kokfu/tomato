// PLAN_ECONOMY.md E3c: e-hail hot spots (desktop, keyboard and mouse). In the player's own hatch: full rain brings a
// burst of ride requests from the mapped bus stops near the player (a toast, the Jobs app's ride row, the first offers
// of the rides screen), short trips at the owner's x1.4 rain cap; one is taken and paid as offered; the burst goes when
// its real seconds run out, and the same shower brings no second one, the next shower does. At 22:00 the malls near the
// player send 3-4 requests at the closing surge (x1.25 in place of the near-a-mall factor: x1.5 at night), for two real
// minutes whatever the game clock does; setting the clock past 22:00 starts nothing. A 3.9-star player gets one short
// request with the surge held to x1.2. `?hotspots=0` has none.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch } from './helpers.ts';
import { k3d, openWith, startAtCar } from './econ-helpers.ts';
import { save2With } from './econ-helpers-e1b.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { ECON, finishStage, label, rideFare, tenSen } from './econ-e3a-helpers.ts';
import { save2At } from './econ-e3b-helpers.ts';
import { BUS_STOPS, MALLS, burstOf, bursts, closingTime, hotShown, isOneOf, runOut } from './econ-e3c-helpers.ts';

const HOT = ECON.hotspots;

async function openRides(page: Page): Promise<void> {
  await page.keyboard.press('KeyT');
  await page.locator('#ph-app-jobs').click();
  await page.locator('#ph-ride').click();
  await expect(page.locator('#phone .ph-title')).toHaveText('E-hail rides');
  await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
}

test.describe('E3c e-hail hot spots', () => {
  test('a downpour: requests from the bus stops near you at x1.4, one taken and paid; the burst runs out; one a shower', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(10) });
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => { k.setTime(12); k.play.seed(7); });
    expect(await bursts(page)).toEqual([]);

    await k3d(page, (k) => k.setRain('on', 1));
    await burstOf(page, 'downpour');
    const [b] = await bursts(page);
    expect(b.requests).toBeGreaterThanOrEqual(1);
    expect(b.requests).toBeLessThanOrEqual(HOT.stops);
    expect(b.left).toBeGreaterThan(HOT.downpourSeconds - 5);
    await expect(page.locator('#toast')).toContainText(/Pouring: people at (a bus stop|\d bus stops) near you want a ride, for 1\.5 minutes\. Phone: E-hail rides\./);

    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-ride .ph-sub')).toHaveText(new RegExp(`^Any car · Waiting in the downpour: ${b.requests} requests?, 1:[0-9]{2} left$`));
    await page.keyboard.press('KeyT');
    await openRides(page);
    await expect(page.locator('#ph-hot')).toContainText('Waiting in the downpour');
    const offers = await hotShown(page);
    const hot = offers.filter((o) => o.hot === 'downpour');
    expect(hot.length).toBe(b.requests);
    // the burst's requests come first; each from a mapped bus stop, a short trip at the rain cap
    expect(offers.slice(0, hot.length).every((o) => o.hot === 'downpour')).toBe(true);
    for (const o of hot) {
      expect(o.from).toMatch(/^a bus stop, \S/);
      expect(isOneOf(BUS_STOPS, o)).toBe(true);
      expect(o.trip).toBeGreaterThanOrEqual(HOT.downpourTripMin);
      expect(o.trip).toBeLessThanOrEqual(HOT.downpourTripMax);
      expect(o.surge).toBe(ECON.surge.rainShortCap);
      expect(o.why[0]).toBe('rain');
      expect(o.fare).toBeCloseTo(rideFare(o.trip, o.surge), 5);
    }
    const first = hot[0], card = page.locator(`.ph-offer[data-id="${first.id}"]`);
    await expect(card.locator('.ph-from')).toHaveText(first.from);
    await expect(card.locator('.ph-sub')).toContainText(/^Waiting in the downpour · 1:[0-9]{2} left · Surge x1\.4 · rain/);
    await card.click();
    await expect(page.locator('#phone')).toBeHidden();
    await expect(page.locator('#toast')).toContainText(`Ride accepted at x1.4. Collect the passenger: ${first.from}.`);
    // (taken: no longer waiting at the stop)
    expect((await bursts(page))[0]?.requests ?? 0).toBe(b.requests - 1);
    await finishStage(page, 'pickup');
    await finishStage(page, 'dropoff');
    const paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid.kind).toBe('ride');
    expect(paid.total - paid.tip).toBeCloseTo(first.fare, 5);
    expect(paid.tip).toBeCloseTo(tenSen(first.fare * ECON.tips.ride), 5);

    // the burst runs out in real seconds; the same shower brings no other, the next one does
    if ((await bursts(page)).length) await runOut(page, 'downpour');
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-ride .ph-sub')).toHaveText('Any car · surge x1.6 · rain now');
    await page.keyboard.press('KeyT');
    await page.waitForTimeout(2_000);
    expect(await bursts(page)).toEqual([]);
    await k3d(page, (k) => k.setRain('off', 0));
    await page.waitForTimeout(600);
    await k3d(page, (k) => k.setRain('on', 1));
    await burstOf(page, 'downpour');
    expect(issues.errors).toEqual([]);
  });

  test('closing time: 3-4 requests from the malls near you at x1.5 for two real minutes; setting the clock starts nothing', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(10) });
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => k.play.seed(7));
    // a jump of the clock (a setting, `?time=`) past 22:00 is not closing time
    await k3d(page, (k) => k.setTime(23));
    await page.waitForTimeout(1_500);
    expect(await bursts(page)).toEqual([]);

    await closingTime(page);
    await burstOf(page, 'closing');
    const [b] = await bursts(page);
    expect(b.requests).toBeGreaterThanOrEqual(HOT.closingMin);
    expect(b.requests).toBeLessThanOrEqual(HOT.closingMax);
    await expect(page.locator('#toast')).toContainText(`The malls are closing: ${b.requests} ride requests near you for 2 minutes, closing surge x1.25. Phone: E-hail rides.`);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-ride .ph-sub')).toHaveText(new RegExp(`^Any car · Mall closing time: ${b.requests} requests, [12]:[0-9]{2} left$`));
    await page.keyboard.press('KeyT');
    await openRides(page);
    const offers = await hotShown(page), hot = offers.filter((o) => o.hot === 'closing');
    expect(hot.length).toBe(b.requests);
    expect(offers.slice(0, hot.length).every((o) => o.hot === 'closing')).toBe(true);
    for (const o of hot) {
      expect(o.from).toMatch(/^a shopping mall, \S/);
      expect(isOneOf(MALLS, o)).toBe(true);
      expect(o.trip).toBeGreaterThanOrEqual(HOT.closingTripMin);
      expect(o.trip).toBeLessThanOrEqual(HOT.closingTripMax);
      // night x1.2 x closing x1.25 (in place of near-a-mall x1.15), a dry evening
      expect(o.surge).toBe(1.5);
      expect(o.why).toEqual(['night', 'closing']);
      expect(o.fare).toBeCloseTo(rideFare(o.trip, 1.5), 5);
    }
    // the ordinary offers below are as before (no closing surge on them)
    for (const o of offers.slice(hot.length)) expect(o.why).not.toContain('closing');
    const big = hot.reduce((a, c) => (c.fare > a.fare ? c : a));
    await expect(page.locator(`.ph-offer[data-id="${big.id}"] .ph-sub`)).toContainText(/^Mall closing time · [12]:[0-9]{2} left · Surge x1\.5 · night, mall closing · /);
    await page.locator(`.ph-offer[data-id="${big.id}"]`).click();
    await expect(page.locator('#phone')).toBeHidden();
    expect(await k3d(page, (k) => [k.play.job.offer.surge, k.play.job.offer.surgeWhy])).toEqual([1.5, ['night', 'closing']]);
    await finishStage(page, 'pickup');
    await finishStage(page, 'dropoff');
    const paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid.total - paid.tip).toBeCloseTo(big.fare, 5);
    await expect(page.locator('#toast')).toContainText(`Ride paid: RM ${big.fare.toFixed(2)} (surge ${label(1.5)})`);

    // the burst lives in real seconds: the game clock running on to midnight does not end it (nor start another)
    await k3d(page, (k) => k.setTime(23.9));
    await page.waitForTimeout(800);
    const still = await bursts(page);
    expect(still.map((q) => [q.kind, q.requests])).toEqual([['closing', b.requests - 1]]);
    expect(still[0].left).toBeGreaterThan(0);
    // the rides screen open as the burst runs out: drawn again without it, and a request kept from before is refused
    await openRides(page);
    await expect(page.locator('#ph-hot')).toBeVisible();
    await k3d(page, (k) => { (window as any).staleHot = k.play.offersShown.find((o: any) => o.hot); });
    await runOut(page, 'closing');
    await expect(page.locator('#ph-hot')).toHaveCount(0);
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    expect((await hotShown(page)).filter((o) => o.hot)).toEqual([]);
    await k3d(page, (k) => k.play.accept((window as any).staleHot));
    expect(await k3d(page, (k) => k.play.job)).toBeNull();
    await expect(page.locator('#toast')).toContainText('That request has gone');
    await page.locator('#phone .ph-back').click();
    await expect(page.locator('#ph-ride .ph-sub')).toHaveText('Any car · surge x1.2 · night now');
    expect(issues.errors).toEqual([]);
  });

  test('a 3.9-star player: one short request, its surge held to x1.2; ?hotspots=0: no bursts', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2At({ rating: 3.95 }) });
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => k.play.seed(7));
    await closingTime(page);
    await burstOf(page, 'closing');
    expect((await bursts(page))[0].requests).toBe(1);
    await openRides(page);
    await expect(page.locator('#ph-rating')).toContainText('Rating 3.9 ★: short offers only, surge at most x1.2');
    const hot = (await hotShown(page)).filter((o) => o.hot);
    expect(hot.length).toBe(1);
    expect(hot[0].trip).toBeLessThanOrEqual(520 * 2.5);
    expect(hot[0].surge).toBe(ECON.rating.lowSurgeCap);
    expect(hot[0].fare).toBeCloseTo(rideFare(hot[0].trip, ECON.rating.lowSurgeCap), 5);
    await page.keyboard.press('KeyT');

    // the flag off: neither the rain nor the clock brings a burst, and the ride row is E3b's
    await page.goto('./?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => k.setRain('on', 1));
    await closingTime(page);
    await page.waitForTimeout(2_000);
    expect(await bursts(page)).toEqual([]);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-ride .ph-sub')).toHaveText(/^Any car · surge x1\.2 · rain, night now$/);
    expect(await k3d(page, async (k) => (await k.play.offers('ride')).filter((o: any) => o.hot).length)).toBe(0);
    expect(issues.errors).toEqual([]);
  });
});
