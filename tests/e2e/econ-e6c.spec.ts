// PLAN_ECONOMY.md E6c: the tour guide (desktop, keyboard and mouse). A player the tour guide is open to (10 passenger
// rides, 4.5 stars) in their own hatchback on the Waterfront opens the Jobs app's Tours row: tours from hotels near by
// (named by category only), each to three landmarks and back. One is taken: the tourist is collected at the hotel, the
// GPS leads to each landmark's tour stop, the car stands still there while the tourist takes photographs, and back at
// the hotel the tour is paid its fare, every stop, the bonus for all three and the tip (Done when: a tour with three
// stops is paid); in the Wallet under Tours. A tour in hand survives a reload at its next stop; a skipped stop pays
// nothing and loses the bonus. Locked for a new player; `?tour=0` has none of it.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch } from './helpers.ts';
import { k3d, openWith, rm, startAtCar, walletLine } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { save2Rider } from './econ-e4a-helpers.ts';
import { ECON, PHOTOGRAPHED, WATERFRONT, makeStop, noTraffic, save2Tourist, tenSen, tourMost, toursShown } from './econ-e6c-helpers.ts';
import { placeText, siteText } from './place-words.ts';

async function openTours(page: Page): Promise<void> {
  await page.keyboard.press('KeyT');
  await page.locator('#ph-app-jobs').click();
  // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
  await page.locator('#ph-more-work').click();
  await page.locator('#ph-tour').click();
  await expect(page.locator('#phone .ph-title')).toHaveText('Tours');
}

/** At the wheel of the own hatchback on the Waterfront, at midday, with no moving traffic (`noTraffic`). */
async function atWaterfront(page: Page, save: string, url = './?hotspots=0'): Promise<void> {
  await openWith(page, { 'k3d.save2': save }, url);
  await startAtCar(page);
  await noTraffic(page);
  await getIn(page);
  await k3d(page, (k) => { k.setTime(12); k.play.seed(4); });
  await carTo(page, ...WATERFRONT);
}

test.describe('E6c the tour guide', () => {
  test('Done when: a tour from a hotel to three landmarks, a stop held in view of each, back at the hotel is paid: the fare, every stop, the bonus and the tip', async ({ page }) => {
    test.setTimeout(300_000);
    const issues = watch(page);
    await atWaterfront(page, save2Tourist());

    // the phone: the Jobs app's Tours row and screen: the rule, then tours from hotels near by
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-tour .ph-sub')).toHaveText('Three landmarks and back · any car');
    await page.locator('#ph-tour').click();
    await expect(page.locator('#phone .ph-title')).toHaveText('Tours');
    await expect(page.locator('#ph-tour-rule')).toContainText(`stand still ${ECON.tour.stopSeconds} s while they take photographs. ${rm(ECON.fares.tour.perStop)} a stop, ${rm(ECON.tour.allStops)} more for all three`);
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const offers = await toursShown(page);
    expect(offers.length).toBeGreaterThanOrEqual(1);
    expect(offers.length).toBeLessThanOrEqual(ECON.tour.offers);
    for (const o of offers) {
      expect(o.kind).toBe('tour');
      expect(o.from).toBe('stay');
      expect(o.stops.length).toBe(ECON.fares.tour.stops);
      expect(new Set(o.stops.map((s) => s.name)).size).toBe(3);
      expect(o.trip).toBeGreaterThanOrEqual(ECON.tour.tripMin);
      expect(o.trip).toBeLessThanOrEqual(ECON.tour.tripMax);
      const card = page.locator(`.ph-offer[data-id="${o.id}"]`);
      await expect(card.locator('.ph-from')).toHaveText(await siteText(o.site));
      await expect(card.locator('.ph-to')).toHaveText(`to ${o.stops.map((s) => s.name).join(', ')}, and back`);
      await expect(card.locator('.ph-sub')).toContainText(`3 stops in view · ${rm(ECON.fares.tour.perStop)} a stop, ${rm(ECON.tour.allStops)} for all · `);
      await expect(card.locator('.ph-fare')).toHaveText(`up to ${rm(tourMost(o.fare, 3))} + tip`);
    }

    // taken: collect the tourist at the hotel
    const tour = offers[0];
    await page.locator(`.ph-offer[data-id="${tour.id}"]`).click();
    await expect(page.locator('#toast')).toContainText(`Tour accepted. Collect the tourist at ${await placeText(tour.site)}`);
    await expect(page.locator('#toast')).toContainText(`then ${tour.stops.map((s) => s.name).join(', ')}, and back.`);
    await finishStage(page, 'pickup');
    await expect(page.locator('#toast')).toContainText(`Tourist aboard with their camera. First stop: ${tour.stops[0].name}.`);
    await expect(page.locator('#wallet-job')).toHaveText(`Tour: take to ${tour.stops[0].name} · stop 1 of 3`);
    // (the job card: the step, the pay so far, and the way to skip the stop)
    await page.keyboard.press('KeyT');
    await expect(page.locator('#ph-job .ph-step')).toHaveText('Stop 1 of 3: stop in view of');
    await expect(page.locator('#ph-job .ph-place')).toHaveText(tour.stops[0].name);
    await expect(page.locator('#ph-job .ph-sub').first()).toHaveText(`${rm(tour.fare)} + ${rm(ECON.fares.tour.perStop)} a stop + ${rm(ECON.tour.allStops)} for all + tip`);
    await expect(page.locator('#ph-skip-stop')).toBeVisible();
    await page.keyboard.press('KeyT');

    // each stop: stand at the end of the GPS route, in view of the landmark, still for the photographs
    for (let k = 0; k < 3; k++) {
      const name = await makeStop(page);
      expect(name).toBe(tour.stops[k].name);
      await expect(page.locator('#toast')).toContainText(`Photographs taken at ${name} (${k + 1} of 3 stops): ${rm(ECON.fares.tour.perStop)}.`);
      expect(await k3d(page, (k) => k.play.job.seen)).toBe(k + 1);
    }
    await expect(page.locator('#wallet-job')).toContainText(`Tour: take to ${await placeText(tour.site)}`);

    // back at the hotel: paid
    await finishStage(page, 'dropoff');
    const paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid.kind).toBe('tour');
    expect(paid.total - paid.tip).toBeCloseTo(tourMost(tour.fare, 3), 5);
    expect(paid.tip).toBeCloseTo(tenSen(tourMost(tour.fare, 3) * ECON.tips.tour), 5);
    await expect(page.locator('#toast')).toContainText(`Tour paid: ${rm(tourMost(tour.fare, 3))}, 3 of 3 stops, with ${rm(ECON.tour.allStops)} for all 3 + ${rm(paid.tip)} tip.`);
    expect(await k3d(page, (k) => k.play.book.jobs.tour)).toBe(1);
    expect(await k3d(page, (k) => k.play.status().stats)).toContain(' · 1 tours · ');
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="income:tour"]')).toEqual(['Tours', rm(paid.total), rm(paid.total)]);
    await page.keyboard.press('KeyT');
    expect(issues.errors).toEqual([]);
  });

  test('a tour in hand survives a reload at its next stop; a skipped stop pays nothing and loses the bonus', async ({ page }) => {
    test.setTimeout(300_000);
    const issues = watch(page);
    await atWaterfront(page, save2Tourist());
    await openTours(page);
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const tour = (await toursShown(page))[0];
    await page.locator(`.ph-offer[data-id="${tour.id}"]`).click();
    await finishStage(page, 'pickup');
    expect(await makeStop(page)).toBe(tour.stops[0].name);

    // a reload: the tour comes back at its second stop, one made, the GPS on it
    await page.reload();
    await startAtCar(page);
    await noTraffic(page);
    const back = await k3d(page, (k) => ({ kind: k.play.job?.offer.kind, stage: k.play.job?.stage, at: k.play.job?.at, seen: k.play.job?.seen, stops: k.play.job?.offer.stops.map((s: any) => s.name) }));
    expect(back).toEqual({ kind: 'tour', stage: 'dropoff', at: 1, seen: 1, stops: tour.stops.map((s) => s.name) });
    if (!(await k3d(page, (k) => k.driving.active))) await getIn(page);
    await page.keyboard.press('KeyT');
    await expect(page.locator('#ph-job .ph-step')).toHaveText('Stop 2 of 3: stop in view of');
    await expect(page.locator('#ph-job .ph-sub').first()).toHaveText(`${rm(tour.fare)} + ${rm(ECON.fares.tour.perStop)} a stop (1 of 3 made) + ${rm(ECON.tour.allStops)} for all + tip`);

    // the second stop skipped from the job card: no pay for it, no bonus; the third made
    await page.locator('#ph-skip-stop').click();
    await expect(page.locator('#toast')).toContainText(`Skipped ${tour.stops[1].name}: no pay for that stop, and no bonus for all 3. Next: ${tour.stops[2].name}.`);
    await expect(page.locator('#ph-job .ph-sub').first()).toHaveText(`${rm(tour.fare)} + ${rm(ECON.fares.tour.perStop)} a stop (1 of 3 made) · no bonus + tip`);
    await page.keyboard.press('KeyT');
    expect(await makeStop(page)).toBe(tour.stops[2].name);
    await finishStage(page, 'dropoff');
    const paid = await k3d(page, (k) => k.play.paid[0]);
    const fare = tenSen(tour.fare + 2 * ECON.fares.tour.perStop);
    expect(paid.total - paid.tip).toBeCloseTo(fare, 5);
    await expect(page.locator('#toast')).toContainText(`Tour paid: ${rm(fare)}, 2 of 3 stops, no bonus`);
    expect(issues.errors).toEqual([]);
  });

  test('locked for a player without the passenger rides, or below the rating; on foot told to get into a car', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await atWaterfront(page, save2Rider('hatch', 10));
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-tour .ph-sub')).toHaveText(`Locked · after ${ECON.unlocks.tourRides} passenger rides (0 so far) and ${ECON.unlocks.tourPhotos} landmarks photographed (0 so far)`);
    await page.locator('#ph-tour').click();
    await expect(page.locator('#ph-tour-block')).toHaveText(`Tours open after ${ECON.unlocks.tourRides} passenger rides (0 so far) and ${ECON.unlocks.tourPhotos} landmarks photographed (0 so far).`);
    await expect(page.locator('.ph-offer')).toHaveCount(0);
    await page.keyboard.press('KeyT');
    // (a low rating locks it too; and too few landmarks photographed, E6b's album)
    await page.evaluate(() => { const k = (window as any).__k3d; k.play.book.jobs.taxi = 12; k.play.book.rating = 4.2; k.play.book.album.shots = ['square-tower', 'old-courthouse']; });
    await openTours(page);
    await expect(page.locator('#ph-tour-block')).toHaveText(`Tours open after a rating of 4.5 ★ (4.2 now) and ${ECON.unlocks.tourPhotos} landmarks photographed (2 so far).`);
    await page.keyboard.press('KeyT');
    await page.evaluate((ids) => { (window as any).__k3d.play.book.album.shots = ids; }, PHOTOGRAPHED.slice(0, ECON.unlocks.tourPhotos));
    await openTours(page);
    await expect(page.locator('#ph-tour-block')).toHaveText('Tours open after a rating of 4.5 ★ (4.2 now).');
    await page.keyboard.press('KeyT');
    // (open, but on foot)
    await page.evaluate(() => { const k = (window as any).__k3d; k.play.book.rating = 4.6; });
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => !(window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await openTours(page);
    await expect(page.locator('#ph-tour-block')).toHaveText('Tourists ride in a car: get into one first (your own, one on hire or one borrowed).');
    await page.keyboard.press('KeyT');
    expect(issues.errors).toEqual([]);
  });

  test('?tour=0: no Tours row, no tour offers, no tour level', async ({ page }) => {
    test.setTimeout(180_000);
    const issues = watch(page);
    await atWaterfront(page, save2Tourist(), './?hotspots=0&tour=0');
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-sentral')).toBeVisible();
    await expect(page.locator('#ph-tour')).toHaveCount(0);
    await page.keyboard.press('KeyT');
    expect(await k3d(page, async (k) => (await k.play.offers('tour')).length)).toBe(0);
    const st = await k3d(page, (k) => ({ levels: k.play.status().standing.levels.map((l: any) => l.kind), tour: k.play.status().tour }));
    expect(st.levels).not.toContain('tour');
    expect(st.tour).toBeNull();
    expect(issues.errors).toEqual([]);
  });
});
