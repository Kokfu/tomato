// PLAN_ECONOMY.md E3b: the passenger rating, skill levels and the streak (desktop, keyboard and mouse), in the player's
// own hatch in rain at night. E3's Done-when for E3b: a collision on the way lowers the rating; a 3.9-star player gets
// only short offers. Also: the level's share on every fare ("not part of the surge"), the streak's bigger tip after
// three clean jobs, a level reached, a real harsh stop at the drop-off (the car's own brakes) lowering the rating, and
// `?rating=0` (E3a's game: no standing line, every offer).
// (E3c: with `?hotspots=0`: full rain would start a downpour's burst of bus-stop requests, first in the ride list.)
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch } from './helpers.ts';
import { k3d, openWith, rm, startAtCar } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { ECON, finishStage, label, tenSen } from './econ-e3a-helpers.ts';
import { harshStop, levelledRide, save2At, shownAt, standing } from './econ-e3b-helpers.ts';

async function openRides(page: Page): Promise<void> {
  await page.keyboard.press('KeyT');
  await page.locator('#ph-app-jobs').click();
  await page.locator('#ph-ride').click();
  await expect(page.locator('#phone .ph-title')).toHaveText('E-hail rides');
  await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
}

async function take(page: Page, id: number): Promise<void> {
  await page.locator(`.ph-offer[data-id="${id}"]`).click();
  await expect(page.locator('#phone')).toBeHidden();
}

test.describe('E3b rating, levels and streaks', () => {
  test('a level on every fare, the streak tip after three clean jobs, a level reached; a bump lowers the rating and ends the streak', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    // 19 clean rides (level 1, one short of level 2), three clean jobs in a row
    await openWith(page, { 'k3d.save2': save2At({ rating: 4.5, jobs: { delivery: 1, ride: 19 }, clean: { ride: 19 }, streak: 3 }) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => { k.setRain('on', 1); k.setTime('night'); k.play.seed(7); });

    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-standing')).toHaveText('Passenger rating 4.5 ★ · Levels: delivery 0, taxi 0, ride 1 (+4 %), express 0, cargo 0, airport 0, sentral 0, courier 0, tour 0 · Streak 3: clean jobs tip +20 %');
    await page.locator('#ph-ride').click();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    // (no rating note between 4.0 and 4.5)
    await expect(page.locator('#ph-rating')).toHaveCount(0);
    const offers = await shownAt(page);
    expect(offers.length).toBeGreaterThanOrEqual(2);
    for (const o of offers) {
      expect(o.level).toBe(1);
      expect(o.fare).toBeCloseTo(levelledRide(o.trip, o.surge, 1), 5);
      // the surge is the surge alone, inside its cap
      expect(o.surge).toBeLessThanOrEqual(ECON.surge.max);
    }
    const first = offers.reduce((a, b) => (b.surge > a.surge ? b : a));
    const card = page.locator(`.ph-offer[data-id="${first.id}"]`);
    await expect(card.locator('.ph-sub')).toContainText(`Surge ${label(first.surge)}`);
    await expect(card.locator('.ph-sub')).toContainText('Level 1: +4 % pay, not part of the surge');
    await expect(card.locator('.ph-fare')).toHaveText(`${rm(first.fare)} + tip`);
    await take(page, first.id);

    // a clean ride: the fare as offered, the tip 20 % higher for the streak, level 2 reached, the rating up
    await finishStage(page, 'pickup');
    await finishStage(page, 'dropoff');
    const paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid.total - paid.tip).toBeCloseTo(first.fare, 5);
    expect(paid.tip).toBeCloseTo(tenSen(tenSen(first.fare * ECON.tips.ride) * (1 + ECON.skill.streakTip)), 5);
    await expect(page.locator('#toast')).toContainText('(streak +20 %)');
    await expect(page.locator('#toast')).toContainText('Rating 4.5 ★');
    await expect(page.locator('#toast')).toContainText('Ride level 2: +8 % pay');
    let s = await standing(page);
    expect([s.rating, s.streak, s.clean.ride, s.jobs.ride]).toEqual([4.55, 4, 20, 20]);

    // the next offers at level 2; a bump on the way to the drop-off
    await k3d(page, (k) => k.play.seed(11));
    await openRides(page);
    const next = await shownAt(page);
    for (const o of next) expect(o.fare).toBeCloseTo(levelledRide(o.trip, o.surge, 2), 5);
    await expect(page.locator(`.ph-offer[data-id="${next[0].id}"] .ph-sub`)).toContainText('Level 2: +8 % pay');
    await take(page, next[0].id);
    await finishStage(page, 'pickup');
    await k3d(page, (k) => k.play['hit'](8, null, null));
    await finishStage(page, 'dropoff');
    const bumped = await k3d(page, (k) => k.play.paid[1]);
    // (E3a's tip, a fifth less for the collision, and no streak: the collision ends it)
    expect(bumped.tip).toBeCloseTo(tenSen(next[0].fare * ECON.tips.ride * (1 - ECON.tips.perCrash)), 5);
    // E3's Done-when: a collision on the way lowers the rating
    s = await standing(page);
    expect(s.rating).toBeCloseTo(4.55 - ECON.rating.perCrash, 5);
    expect([s.streak, s.clean.ride, s.jobs.ride]).toEqual([0, 20, 21]);
    await expect(page.locator('#toast')).toContainText('Rating 4.3 ★ (a bump)');
    // the rating, levels and streak survive a reload
    await page.reload();
    await startAtCar(page);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-standing')).toHaveText('Passenger rating 4.3 ★ · Levels: delivery 0, taxi 0, ride 2 (+8 %), express 0, cargo 0, airport 0, sentral 0, courier 0, tour 0 · Streak 0 of 3');

    // giving up with the passenger aboard is rated as a late ride: no way out of a bad rating
    await page.keyboard.press('KeyT');
    await getIn(page);
    await k3d(page, (k) => k.play.seed(13));
    await openRides(page);
    await take(page, (await shownAt(page))[0].id);
    await finishStage(page, 'pickup');
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await page.locator('#ph-cancel').click();
    await expect(page.locator('#toast')).toContainText('The passenger got out early: rating 4.2 ★');
    expect((await standing(page)).rating).toBeCloseTo(4.55 - ECON.rating.perCrash - ECON.rating.late, 5);
    expect(issues.errors).toEqual([]);
  });

  test("E3's Done-when: a 3.9-star player gets one short ride, its surge held low; a clean ride brings the longer offers back; a harsh stop costs a star-tenth", async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    // 3.95 stars: shown as 3.9, below 4.0
    await openWith(page, { 'k3d.save2': save2At({ rating: 3.95 }) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => { k.setRain('on', 1); k.setTime('night'); k.play.seed(7); });

    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-standing')).toContainText('Passenger rating 3.9 ★ (short offers only)');
    await page.locator('#ph-ride').click();
    await expect(page.locator('#ph-rating')).toHaveText(`Rating 3.9 ★: short offers only, surge at most ${label(ECON.rating.lowSurgeCap)}, until 4.0. On time, no bumps and a gentle stop raise it.`);
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const low = await shownAt(page);
    expect(low.length).toBe(1);
    // a short trip (the short band: 520 m in a straight line at most), and in rain at night the surge held to x1.2
    expect(low[0].straight).toBeLessThanOrEqual(520);
    expect(low[0].surge).toBe(ECON.rating.lowSurgeCap);
    await take(page, low[0].id);
    await finishStage(page, 'pickup');
    await finishStage(page, 'dropoff');
    expect((await standing(page)).rating).toBeCloseTo(4, 5);
    await expect(page.locator('#toast')).toContainText('Rating 4.0 ★ · longer offers again');

    // at 4.0: three offers again, the long one among them, at the full surge
    await k3d(page, (k) => k.play.seed(11));
    await openRides(page);
    await expect(page.locator('#ph-rating')).toHaveCount(0);
    const back = await shownAt(page);
    expect(back.length).toBeGreaterThanOrEqual(2);
    expect(Math.max(...back.map((o) => o.straight))).toBeGreaterThan(520);
    expect(Math.max(...back.map((o) => o.surge))).toBeGreaterThan(1.5);

    // a harsh stop at the drop-off (the brake stamped on at 50 km/h, 30 m short): on time and no bump, but the rating falls
    await take(page, back[0].id);
    await finishStage(page, 'pickup');
    await harshStop(page);
    expect(await k3d(page, (k) => k.play.job?.harsh)).toBe(true);
    await finishStage(page, 'dropoff');
    const paid = await k3d(page, (k) => k.play.paid[1]);
    // (the harsh stop is the rating's, not the tip's)
    expect(paid.tip).toBeCloseTo(tenSen(back[0].fare * ECON.tips.ride), 5);
    expect((await standing(page)).rating).toBeCloseTo(4 - ECON.rating.harshStop, 5);
    await expect(page.locator('#toast')).toContainText('Rating 3.9 ★ (a harsh stop) · short offers only until 4.0');
    expect(issues.errors).toEqual([]);
  });

  test('?rating=0: no standing line, every offer at a low rating, the full surge', async ({ page }) => {
    test.setTimeout(120_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2At({ rating: 3, jobs: { ride: 30 }, streak: 5 }) }, './?rating=0&hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => { k.setRain('on', 1); k.setTime('night'); k.play.seed(7); });
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-ride')).toBeVisible();
    await expect(page.locator('#ph-standing')).toHaveCount(0);
    await page.locator('#ph-ride').click();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#ph-rating')).toHaveCount(0);
    const offers = await shownAt(page);
    expect(offers.length).toBeGreaterThanOrEqual(2);
    for (const o of offers) expect(o.level).toBe(0);
    expect(Math.max(...offers.map((o) => o.surge))).toBeGreaterThan(1.5);
    expect(issues.errors).toEqual([]);
  });
});
