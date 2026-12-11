// PLAN_ECONOMY.md E13: regulars (desktop, keyboard and mouse). The Done-when through the real game: a third delivery to
// one place offers a contract (the place's first two are in the save, the third is driven); it is agreed on the phone's
// Regulars screen (Jobs, More work); the contract survives a reload; its order appears when the next game day starts and
// is taken by one click as a delivery at the contract's fare; five days done pay the RM 10 retainer once; a missed day
// ends a contract with nothing charged. The Jobs screen keeps its seven rows; `?regulars=0` has none of it, nor has
// `?home=0` (no game-day counter).
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch } from './helpers.ts';
import { finishJob, k3d, openWith, rm, startAtCar } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { save2Rider } from './econ-e4a-helpers.ts';
import { passMidnight } from './econ-e5b-helpers.ts';
import { ECON, save2Regular } from './econ-e13-helpers.ts';

const R = ECON.regulars;
const JOBS = ['ph-delivery', 'ph-taxi', 'ph-express', 'ph-cargo', 'ph-courier', 'ph-ride', 'ph-more-work'];
const rows = (page: Page) => page.locator('#phone .ph-body > .ph-row').evaluateAll((rs) => rs.map((r) => r.id));
const money = (page: Page) => k3d(page, (k) => k.play.money as number);
const regulars = (page: Page) => k3d(page, (k) => JSON.parse(JSON.stringify(k.play.book.regulars)));

/** The phone's Regulars screen: Jobs, More work, Regulars. */
async function openRegulars(page: Page): Promise<void> {
  if (!(await page.locator('#phone').isVisible())) await page.keyboard.press('KeyT');
  await page.locator('#ph-app-jobs').click();
  await page.locator('#ph-more-work').click();
  await page.locator('#ph-regulars').click();
  await expect(page.locator('#phone .ph-title')).toHaveText('Regulars');
}
const closePhone = (page: Page) => page.locator('#phone .ph-close').click();

test.describe('E13 regulars', () => {
  test('Done when: a third delivery offers a contract; agreed, it survives a reload; its order comes each game day; five days pay the retainer once', async ({ page }) => {
    test.setTimeout(420_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 5, 20) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => { k.setTime(12); k.play.seed(3); });

    // the Jobs screen keeps seven rows; the Regulars row is in the More work group, its screen says the rule
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    expect(await rows(page)).toEqual(JOBS);
    await expect(page.locator('#ph-more-work .ph-sub')).toHaveText('Airport · Kuching Sentral · Tours · Time trials · Regulars');
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-regulars .ph-sub')).toHaveText(`The same place ${R.deliveries} times: a contract`);
    await page.locator('#ph-regulars').click();
    await expect(page.locator('#ph-reg-rule')).toHaveText(`Deliver to the same place ${R.deliveries} times and it may offer a contract: one order at the start of each game day for ${R.days} days, at the fare x${R.fareFactor}, done before the next day starts, and ${rm(R.retainer)} when all ${R.days} are done. A missed day ends it, with nothing charged. At most ${R.maxOpen} at once.`);
    await expect(page.locator('#ph-reg-offer')).toHaveCount(0);

    // a food delivery taken; its customer has had two deliveries already (in the save): the third is driven
    await page.locator('#phone .ph-back').click();
    await page.locator('#phone .ph-back').click();
    await page.locator('#ph-delivery').click();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    await page.locator('.ph-offer').first().click();
    const to = await k3d(page, (k) => k.play.job.offer.to);
    await page.evaluate(([x, z]) => { (window as any).__k3d.play.book.regulars.counts[`${Math.round(x)},${Math.round(z)}`] = 2; }, [to.x, to.z]);
    await finishJob(page);
    await expect(page.locator('#toast')).toContainText(`would like you as its regular: an order each game day for ${R.days} days at RM `, { timeout: 15_000 });
    let s = await regulars(page);
    expect(s.offer).toMatchObject({ place: { x: to.x, z: to.z }, day: 0 });
    expect(s.offer.from.group).toBe('food');
    expect(s.offer.trip).toBeGreaterThanOrEqual(150);
    const fare = s.offer.fare as number;

    // the offer on the Regulars screen, agreed by a click: no order today, the first comes tomorrow
    await openRegulars(page);
    await expect(page.locator('#ph-regulars')).toHaveCount(0);
    await expect(page.locator('#ph-reg-offer .ph-place')).toHaveText(`${rm(fare)} an order + tip · ${rm(R.retainer)} at the end`);
    await page.locator('#ph-reg-accept').click();
    await expect(page.locator('#ph-note')).toContainText('Contract agreed with ');
    await expect(page.locator('#ph-reg-offer')).toHaveCount(0);
    await expect(page.locator('#ph-reg-1 .ph-place')).toHaveText(`0 of ${R.days} days done · ${rm(fare)} an order + tip`);
    await expect(page.locator('#ph-reg-when-1')).toHaveText('The first order comes when the next game day starts.');
    await expect(page.locator('#ph-reg-take-1')).toHaveCount(0);
    s = await regulars(page);
    expect(s.open).toHaveLength(1);
    expect(s.open[0]).toMatchObject({ id: 1, start: 1, done: 0, last: 0, fare });
    expect(s.counts[`${Math.round(to.x)},${Math.round(to.z)}`]).toBeUndefined();

    // Done-when: the open contract survives a reload
    await closePhone(page);
    await page.reload();
    await startAtCar(page);
    expect((await regulars(page)).open).toEqual(s.open);
    await getIn(page);
    await k3d(page, (k) => { k.setTime(12); k.play.seed(3); });
    await openRegulars(page);
    await expect(page.locator('#ph-reg-1 .ph-place')).toHaveText(`0 of ${R.days} days done · ${rm(fare)} an order + tip`);
    await closePhone(page);

    // Done-when: its order appears when the next game day starts, and is taken by a click as a delivery at its fare
    await passMidnight(page);
    await expect(page.locator('#toast')).toContainText("Day 2. Your regular, ");
    await expect(page.locator('#toast')).toContainText("has today's order: Jobs, More work, Regulars.");
    await openRegulars(page);
    await expect(page.locator('#ph-reg-take-1 .ph-sub')).toHaveText('Before the next game day starts');
    let before = await money(page);
    await page.locator('#ph-reg-take-1').click();
    await expect(page.locator('#phone')).toBeHidden();
    const job = await k3d(page, (k) => k.play.job.offer);
    expect(job).toMatchObject({ kind: 'delivery', regular: 1, fare, to: { x: to.x, z: to.z }, trip: s.open[0].trip });
    await page.keyboard.press('KeyT');
    await expect(page.locator('#ph-job b')).toHaveText("A regular's order");
    await closePhone(page);
    await finishJob(page);
    let paid = await k3d(page, (k) => k.play.paid[k.play.paid.length - 1]);
    expect(paid.kind).toBe('delivery');
    expect(paid.total - paid.tip).toBeCloseTo(fare, 5);
    expect(await money(page)).toBeCloseTo(before + paid.total, 5);
    await expect(page.locator('#toast')).toContainText(`day 1 of ${R.days} done. The next order comes when the next game day starts.`, { timeout: 15_000 });
    expect((await regulars(page)).open[0]).toMatchObject({ done: 1, last: 1 });
    // (done for today: no second order)
    await openRegulars(page);
    await expect(page.locator('#ph-reg-when-1')).toHaveText("Today's order is done: the next comes tomorrow.");
    await closePhone(page);

    // days 2 to 4 go as day 1 did (set in the save); day 5's order pays the retainer, once
    await page.evaluate(() => { const c = (window as any).__k3d.play.book.regulars.open[0]; c.done = 4; c.last = 4; (window as any).__k3d.play.book.day = 4; });
    await passMidnight(page);
    await openRegulars(page);
    await expect(page.locator('#ph-reg-1 .ph-place')).toHaveText(`4 of ${R.days} days done · ${rm(fare)} an order + tip`);
    before = await money(page);
    const ledger = await k3d(page, (k) => k.play.book.ledger.in.delivery as number);
    await page.locator('#ph-reg-take-1').click();
    await finishJob(page);
    paid = await k3d(page, (k) => k.play.paid[k.play.paid.length - 1]);
    await expect(page.locator('#toast')).toContainText(`all ${R.days} days done. Retainer paid: ${rm(R.retainer)}.`, { timeout: 15_000 });
    expect(await money(page)).toBeCloseTo(before + paid.total + R.retainer, 5);
    expect(await k3d(page, (k) => k.play.book.ledger.in.delivery as number)).toBeCloseTo(ledger + paid.total + R.retainer, 5);
    s = await regulars(page);
    expect(s.open).toEqual([]);
    expect(s.finished).toBe(1);
    // (once: the next game day pays nothing more, and nothing is on the Regulars screen)
    const after = await money(page);
    await passMidnight(page);
    await page.waitForTimeout(5_000);
    expect(await money(page)).toBe(after);
    await openRegulars(page);
    await expect(page.locator('#phone .ph-job')).toHaveCount(0);
    expect(issues.errors).toEqual([]);
  });

  test('Done when: a missed day ends the contract with nothing charged; ?regulars=0 and ?home=0 have no Regulars', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Regular() }, './?hotspots=0');
    await startAtCar(page);
    await k3d(page, (k) => k.setTime(12));
    // the contract in the save: day 1's order done
    await openRegulars(page);
    await expect(page.locator('#ph-reg-1 b')).toHaveText('an office');
    await expect(page.locator('#ph-reg-1 .ph-place')).toHaveText(`1 of ${R.days} days done · ${rm(7.2)} an order + tip`);
    await expect(page.locator('#ph-reg-when-1')).toHaveText("Today's order is done: the next comes tomorrow.");
    await closePhone(page);
    // day 2: its order is waiting
    await passMidnight(page);
    await expect(page.locator('#toast')).toContainText("Day 3. Your regular, an office, has today's order");
    await openRegulars(page);
    await expect(page.locator('#ph-reg-take-1')).toBeVisible();
    await closePhone(page);
    // ... and not taken: when day 3 starts the contract ends, and nothing is charged
    const before = await k3d(page, (k) => ({ money: k.play.money, spent: k.play.book.spent, earned: k.play.book.earned }));
    await passMidnight(page);
    await expect(page.locator('#toast')).toContainText('An office has ended its contract: an order was missed. Nothing is charged.');
    expect(await k3d(page, (k) => ({ money: k.play.money, spent: k.play.book.spent, earned: k.play.book.earned }))).toEqual(before);
    const s = await regulars(page);
    expect(s).toMatchObject({ open: [], missed: 1, finished: 0 });
    await openRegulars(page);
    await expect(page.locator('#phone .ph-job')).toHaveCount(0);
    await page.locator('#phone .ph-back').click();
    await expect(page.locator('#ph-regulars .ph-sub')).toHaveText(`The same place ${R.deliveries} times: a contract`);
    expect(issues.errors).toEqual([]);

    // ?regulars=0: no Regulars row on More work
    await page.goto('./?hotspots=0&regulars=0');
    await startAtCar(page);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-more-work .ph-sub')).toHaveText('Airport · Kuching Sentral · Tours · Time trials');
    await page.locator('#ph-more-work').click();
    expect(await rows(page)).toEqual(['ph-airport', 'ph-sentral', 'ph-tour', 'ph-trials']);
    // ?home=0: no game-day counter, so no regulars either (the contract in the save is kept, untouched)
    await page.goto('./?hotspots=0&home=0');
    await startAtCar(page);
    expect(await k3d(page, (k) => k.play.regularsDesk)).toBeNull();
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await page.locator('#ph-more-work').click();
    expect(await rows(page)).toEqual(['ph-airport', 'ph-sentral', 'ph-tour', 'ph-trials']);
  });
});
