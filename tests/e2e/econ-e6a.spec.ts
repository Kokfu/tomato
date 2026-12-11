// PLAN_ECONOMY.md E6a: courier rounds (desktop, keyboard and mouse). In the player's own hatchback in the old town,
// with 15 jobs done: the Jobs app's Courier rounds row and screen offer rounds of 3, 4 and 5 parcels from the post
// offices and depots nearby, priced a drop and a km of the planned round with a round bonus; a three-drop round is taken,
// its parcels collected at the depot, and handed over in an order of the player's choosing (the third drop first,
// picked on the phone's job card), each leg routed when the drop before it is made; each drop pays its share at once,
// a reload in the middle keeps the round in hand, and the last drop pays the round bonus (the Done-when). A round given
// up part-way keeps the drops' pay, with no bonus and no job counted. Under 15 jobs the row says how many are left;
// `?courier=0` has none of it. No courier company appears anywhere.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { start, watch } from './helpers.ts';
import { k3d, openWith, rm, startAtCar, walletLine } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { save2Rider } from './econ-e4a-helpers.ts';
import { COMPANIES, ECON, bonusOf, dropPayOf, inHand, roundFare, rounds, tenSen, toNextDrop } from './econ-e6a-helpers.ts';

async function openCourier(page: Page): Promise<void> {
  await page.keyboard.press('KeyT');
  await page.locator('#ph-app-jobs').click();
  await page.locator('#ph-courier').click();
  await expect(page.locator('#phone .ph-title')).toHaveText('Courier rounds');
}

const money = (page: Page) => k3d(page, (k) => k.play.money as number);

test.describe('E6a courier rounds', () => {
  test('Done when: a three-drop round from a depot is paid per drop and its bonus, in any order, a leg at a time, kept across a reload', async ({ page }) => {
    test.setTimeout(360_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 15) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => { k.setTime(12); k.play.seed(3); });

    // the phone: the Jobs app's Courier rounds row and screen, the rule, three rounds of 3, 4 and 5 parcels
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-courier .ph-sub')).toHaveText(`${ECON.fares.courier.dropsMin}-${ECON.fares.courier.dropsMax} parcels, any order · any vehicle`);
    await page.locator('#ph-courier').click();
    await expect(page.locator('#phone .ph-title')).toHaveText('Courier rounds');
    await expect(page.locator('#ph-courier-rule')).toContainText(`${rm(ECON.fares.courier.perDrop)} a drop + ${rm(ECON.fares.courier.perKm)} a km of the round, paid at each drop`);
    await expect(page.locator('#ph-courier-rule')).toContainText('Give up part-way and the drops made stay paid.');
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const offers = await rounds(page);
    expect(offers.map((o) => o.n)).toEqual([3, 4, 5]);
    for (const o of offers) {
      expect(o.from).toBe('courier');
      expect(o.fare).toBe(roundFare(o.n, o.trip));
      const card = page.locator(`.ph-offer[data-id="${o.id}"]`);
      await expect(card.locator('.ph-from')).toHaveText(/^a post office or depot/);
      await expect(card.locator('.ph-to')).toHaveText(new RegExp(`^to ${o.n} drops: `));
      await expect(card.locator('.ph-sub')).toContainText(`${o.n} parcels, any order · ${rm(dropPayOf(o.fare, o.n, 0))} a drop · round bonus ${rm(bonusOf(o.fare))} inside `);
      await expect(card.locator('.ph-fare')).toHaveText(`${rm(o.fare)} + bonus`);
    }
    expect(await page.locator('#phone').textContent()).not.toMatch(COMPANIES);

    // the three-drop round taken; its parcels collected at the depot (the clock starts there)
    const round = offers[0], before = await money(page);
    await page.locator(`.ph-offer[data-id="${round.id}"]`).click();
    await expect(page.locator('#toast')).toHaveText(/^Courier round accepted: 3 parcels\. Collect them at a post office or depot/);
    await expect(page.locator('#wallet-job')).toContainText(/^Courier round: collect at a post office or depot/);
    await finishStage(page, 'pickup');
    await expect(page.locator('#toast')).toContainText('3 parcels collected. Hand them over in any order: the GPS leads to the nearest, ');
    await expect(page.locator('#wallet-job')).toContainText(/ · 0 of 3 handed over$/);
    expect(await inHand(page)).toEqual({ stage: 'dropoff', done: [false, false, false], next: 0 });

    // the job card lists the drops: the GPS's is marked; the third is picked to go to first
    await page.keyboard.press('KeyT');
    await expect(page.locator('#ph-job .ph-step')).toHaveText('Hand over parcel 1 of 3 at');
    await expect(page.locator('#ph-drops .ph-row')).toHaveCount(3);
    await expect(page.locator('#ph-drop-0')).toBeDisabled();
    await expect(page.locator('#ph-drop-0 .ph-sub')).toHaveText('Next: the GPS leads here');
    await expect(page.locator('#ph-drop-2 .ph-sub')).toHaveText('Go here next');
    await page.locator('#ph-drop-2').click();
    expect((await inHand(page))!.next).toBe(2);
    await expect(page.locator('#toast')).toHaveText(/^Next drop: .+\. The GPS leads there\.$/);
    await expect(page.locator('#ph-drop-2')).toBeDisabled();
    await page.keyboard.press('KeyT');

    // the first parcel at the third drop: its share paid at once; the GPS on to the nearest left
    expect(await toNextDrop(page)).toBe(2);
    const pay0 = dropPayOf(round.fare, 3, 0);
    expect(tenSen(await money(page) - before)).toBe(pay0);
    await expect(page.locator('#toast')).toContainText(`Parcel 1 of 3 handed over: ${rm(pay0)}. 2 left: the GPS leads to the nearest, `);
    await expect(page.locator('#wallet-job')).toContainText(/ · 1 of 3 handed over$/);
    const mid = (await inHand(page))!;
    expect(mid.done).toEqual([false, false, true]);
    const d = round.drops, nearer = Math.hypot(d[0].x - d[2].x, d[0].z - d[2].z) <= Math.hypot(d[1].x - d[2].x, d[1].z - d[2].z) ? 0 : 1;
    expect(mid.next).toBe(nearer);

    // a reload in the middle of the round: still in hand, the drop made kept, the GPS on the same drop
    await page.evaluate(() => (window as any).__k3d.play.save());
    await page.reload(); await start(page, { navigate: false });
    await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.placed && !!k.play.job; }, null, { timeout: 60_000 });
    expect(await inHand(page)).toEqual(mid);
    expect(tenSen(await money(page) - before)).toBe(pay0);
    await getIn(page);
    await k3d(page, (k) => k.play.route());

    // the second and the last: the bonus inside the round's time
    await toNextDrop(page);
    await expect(page.locator('#toast')).toContainText(`Parcel 2 of 3 handed over: ${rm(dropPayOf(round.fare, 3, 1))}. 1 left`);
    await toNextDrop(page);
    expect(await k3d(page, (k) => k.play.job)).toBeNull();
    const paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid).toMatchObject({ kind: 'courier', total: tenSen(round.fare + bonusOf(round.fare)), tip: bonusOf(round.fare) });
    expect(tenSen(await money(page) - before)).toBe(tenSen(round.fare + bonusOf(round.fare)));
    await expect(page.locator('#toast')).toContainText(`Round done: 3 parcels, ${rm(round.fare)} + ${rm(bonusOf(round.fare))} round bonus.`);
    expect(await k3d(page, (k) => k.play.book.jobs.courier)).toBe(1);
    expect(await k3d(page, (k) => k.play.status().stats)).toContain(' · 1 courier · ');
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-wallet').click();
    // (this session's column began at the reload, after the first drop; the round's whole pay is in all)
    expect(await walletLine(page, '[data-cat="income:courier"]')).toEqual(['Courier rounds', rm(tenSen(paid.total - pay0)), rm(paid.total)]);
    expect(await page.locator('#phone').textContent()).not.toMatch(COMPANIES);
    expect(issues.errors).toEqual([]);
  });

  test('a round given up part-way keeps the drops made, with no bonus and no job counted', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 15) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => { k.setTime(12); k.play.seed(4); });
    await openCourier(page);
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const round = (await rounds(page))[1], before = await money(page);
    expect(round.n).toBe(4);
    await page.locator(`.ph-offer[data-id="${round.id}"]`).click();
    await finishStage(page, 'pickup');
    await toNextDrop(page);
    const pay0 = dropPayOf(round.fare, 4, 0);
    expect(tenSen(await money(page) - before)).toBe(pay0);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-cancel').click();
    await expect(page.locator('#toast')).toHaveText(`Round given up after 1 of 4 drops: the ${rm(pay0)} paid for them is yours, with no round bonus. The other parcels go back to the depot.`);
    expect(await k3d(page, (k) => k.play.job)).toBeNull();
    expect(tenSen(await money(page) - before)).toBe(pay0);
    expect(await k3d(page, (k) => [k.play.book.jobs.courier, k.play.book.streak, k.play.paid.length])).toEqual([0, 0, 0]);
    expect(issues.errors).toEqual([]);
  });

  test('under 15 jobs the row says how many are left and no round is offered; ?courier=0 has no row', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 10) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-courier .ph-sub')).toHaveText('Opens after 15 jobs done: 5 to go.');
    await page.locator('#ph-courier').click();
    await expect(page.locator('#ph-courier-block')).toHaveText('Opens after 15 jobs done: 5 to go.');
    await expect(page.locator('.ph-offer')).toHaveCount(0);
    expect(await k3d(page, async (k) => (await k.play.offers('courier')).length)).toBe(0);
    const levels = await k3d(page, (k) => k.play.status().standing?.levels.map((l: any) => l.kind));
    expect(levels).toContain('courier');
    expect(issues.errors).toEqual([]);

    await page.goto('./?hotspots=0&courier=0');
    await startAtCar(page);
    const st = await k3d(page, (k) => ({ courier: k.play.status().courier ?? null, stats: k.play.status().stats, levels: k.play.status().standing?.levels.map((l: any) => l.kind) }));
    expect(st.courier).toBeNull();
    expect(st.stats).not.toContain('courier');
    expect(st.levels).not.toContain('courier');
    expect(st.levels).toContain('sentral');
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-ride')).toBeVisible();
    await expect(page.locator('#ph-courier')).toHaveCount(0);
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-sentral')).toBeVisible();
    await expect(page.locator('#ph-courier')).toHaveCount(0);
  });
});
