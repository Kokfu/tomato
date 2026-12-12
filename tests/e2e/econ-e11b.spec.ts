// PLAN_ECONOMY.md E11b: work at Kuching Sentral (desktop, keyboard and mouse). In the player's own hatchback at the taxi
// rank of the bus terminal, a bus comes in ("the bus from Sibu": place names only, never a bus company) and its 2-3
// passengers wait to be taken home to the tamans on the taxi meter; the phone's Jobs app has a Kuching Sentral row and
// screen with the bus board; one passenger is taken home and paid the meter with the Sentral tip, in the Wallet under
// Kuching Sentral. A bus in at 06:00 has its fares at the dawn rate (x1.1 since E8b); a passenger who flies on takes the airport
// shuttle at its fixed fare to the Departure Hall, up on the deck. The parcel counter puts a bus parcel first among the
// deliveries. A kapcai at the rank is refused; `?sentral=0` has none of it. No bus company appears anywhere.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch } from './helpers.ts';
import { k3d, openWith, rm, startAtCar, walletLine } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { save2Rider } from './econ-e4a-helpers.ts';
import { BUS_COMPANIES, BUS_ORIGINS, ECON, SHUTTLE_TO, busNow, fareFor, meter, tenSen, toRank, waiting } from './econ-e11b-helpers.ts';

async function openSentral(page: Page): Promise<void> {
  await page.keyboard.press('KeyT');
  await page.locator('#ph-app-jobs').click();
  // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
  await page.locator('#ph-more-work').click();
  await page.locator('#ph-sentral').click();
  await expect(page.locator('#phone .ph-title')).toHaveText('Kuching Sentral');
}

/** The offers on the Sentral screen, as Play made them. */
interface Shown { id: number; kind: string; bus: string; fare: number; trip: number; dawn: boolean; shuttle: boolean; to: string; toName: string | null; from: string }
const shown = (page: Page): Promise<Shown[]> => k3d(page, (k) => k.play.offersShown.map((o: any) => ({ id: o.id, kind: o.kind, bus: o.bus, fare: o.fare, trip: o.trip, dawn: !!o.dawn, shuttle: !!o.shuttle, to: o.to.group, toName: o.to.name ?? null, from: o.from.name })));

test.describe('E11b work at Kuching Sentral', () => {
  test('Done when: a bus in at the rank offers 2-3 fares to taman homes on the meter; one taken home in a hatchback pays the meter and the tip', async ({ page }) => {
    test.setTimeout(300_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 10) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => { k.setTime(12); k.play.seed(5); });
    await toRank(page);
    const board = await k3d(page, (k) => k.play.sentralDesk.buses.buses.length);
    expect(board).toBe(ECON.sentral.board);

    // the phone: the Jobs app's Kuching Sentral row and screen, the bus board by place names, no passenger yet
    await openSentral(page);
    const lines = await page.locator('#ph-buses .ph-flight').allTextContents();
    expect(lines.length).toBe(ECON.sentral.board);
    for (const line of lines) {
      const m = line.match(/^From (.+) · arrives in \d+:\d\d$/);
      expect(m, line).not.toBeNull();
      expect(BUS_ORIGINS).toContain(m![1]);
    }
    await expect(page.locator('#ph-sentral-rule')).toContainText(`on the taxi meter, in any car with a boot; one may fly on, on the airport shuttle (${rm(ECON.fares.sentral.shuttle)} fixed, to the Departure Hall)`);
    await expect(page.locator('#ph-sentral-rule')).toContainText(`Buses in from 05:00 to 08:00: fares x${ECON.fares.sentral.dawnFactor}.`);
    await expect(page.locator('#phone')).toContainText('No bus passenger is waiting at the rank just now: the next bus brings more.');
    // (the countdown moves in place, a second at a time)
    const first = await page.locator('#ph-buses .ph-flight').first().textContent();
    await expect(page.locator('#ph-buses .ph-flight').first()).not.toHaveText(first!, { timeout: 5000 });
    expect(await page.locator('#phone').textContent()).not.toMatch(BUS_COMPANIES);
    await page.keyboard.press('KeyT');

    // a bus comes in with three passengers: a car at the rank is told; they wait at the rank
    const bus = await busNow(page, 3);
    await expect(page.locator('#toast')).toHaveText(`The bus from ${bus.from} is in at Kuching Sentral: 3 passengers want a taxi. Phone, Jobs, Kuching Sentral.`);
    const w = await waiting(page);
    expect(w.length).toBe(3);
    expect(w.filter((x) => x.shuttle).length).toBeLessThanOrEqual(1);
    for (const x of w) if (!x.shuttle) expect(['flats', 'terrace']).toContain(x.group);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-sentral .ph-sub')).toHaveText(/^3 passengers waiting · \d:\d\d left$/);
    await page.locator('#ph-sentral').click();
    await expect(page.locator('#ph-buses .ph-flight.landed')).toHaveText(new RegExp(`^From ${bus.from} · in · 3 waiting for a taxi · \\d:\\d\\d left$`));
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const offers = await shown(page);
    expect(offers.length).toBeGreaterThanOrEqual(2);
    expect(offers.length).toBeLessThanOrEqual(3);
    for (const o of offers) {
      expect(o).toMatchObject({ kind: 'sentral', bus: bus.from, from: 'the taxi rank, Kuching Sentral', dawn: false });
      const card = page.locator(`.ph-offer[data-id="${o.id}"]`);
      if (o.shuttle) {
        expect(o.fare).toBe(ECON.fares.sentral.shuttle);
        await expect(card.locator('.ph-to')).toHaveText('to Departure Hall, Kuching International Airport');
        await expect(card.locator('.ph-sub')).toContainText(/ · airport shuttle, fixed fare · /);
        continue;
      }
      expect(['flats', 'terrace']).toContain(o.to);
      expect(o.fare).toBe(meter(o.trip, false));
      expect(o.trip).toBeGreaterThanOrEqual(ECON.sentral.tripMin);
      expect(o.trip).toBeLessThanOrEqual(ECON.sentral.tripMax);
      await expect(card.locator('.ph-to')).toHaveText(/^to (terrace houses|a block of flats)/);
      await expect(card.locator('.ph-sub')).toContainText(new RegExp(`^The bus from ${bus.from} · \\d:\\d\\d left · on the meter · `));
      await expect(card.locator('.ph-fare')).toHaveText(`${rm(o.fare)} + tip`);
    }
    expect(await page.locator('#phone').textContent()).not.toMatch(BUS_COMPANIES);

    // one taken home: at the rank the passenger gets in at once; driven home, the meter and the Sentral tip
    const home = offers.find((o) => !o.shuttle)!;
    await page.locator(`.ph-offer[data-id="${home.id}"]`).click();
    // (at the rank the pick-up follows at once: its toast may already have replaced the acceptance's)
    await expect(page.locator('#toast')).toHaveText(new RegExp(`^(Fare accepted\\. Collect the passenger off the bus from ${bus.from}: the taxi rank, Kuching Sentral\\.|Passenger aboard with their bags\\.)`));
    expect((await waiting(page)).length).toBe(2);
    await page.waitForFunction(() => (window as any).__k3d.play.job?.stage === 'dropoff', null, { timeout: 10_000 });
    await expect(page.locator('#toast')).toContainText('Passenger aboard with their bags. Take them to ');
    await expect(page.locator('#wallet-job')).toContainText(/^Bus passenger: take to (terrace houses|a block of flats)/);
    await finishStage(page, 'dropoff');
    const paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid.kind).toBe('sentral');
    expect(paid.total - paid.tip).toBeCloseTo(home.fare, 5);
    expect(paid.tip).toBeCloseTo(tenSen(home.fare * ECON.tips.sentral), 5);
    await expect(page.locator('#toast')).toContainText(`Bus passenger fare paid: ${rm(home.fare)} + ${rm(paid.tip)} tip.`);
    expect(await k3d(page, (k) => k.play.book.jobs.sentral)).toBe(1);
    expect(await k3d(page, (k) => k.play.status().stats)).toContain(' · 1 Sentral · ');
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="income:sentral"]')).toEqual(['Kuching Sentral', rm(paid.total), rm(paid.total)]);
    expect(await page.locator('#phone').textContent()).not.toMatch(BUS_COMPANIES);
    await page.keyboard.press('KeyT');
    // (the other passengers give up after waiting their time)
    await k3d(page, (k) => { for (const x of k.play.sentralDesk.waiting) x.until = k.play.time; });
    await page.waitForFunction(() => (window as any).__k3d.play.sentralDesk.waiting.length === 0, null, { timeout: 5000 });
    expect(issues.errors).toEqual([]);
  });

  test('the dawn rate at 06:00; the airport shuttle at its fixed fare to the Departure Hall deck; a bus parcel first among the deliveries', async ({ page }) => {
    test.setTimeout(360_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 10) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => { k.setTime(6); k.play.seed(7); });
    await toRank(page);
    const bus = await busNow(page, 3);
    await expect(page.locator('#toast')).toContainText(`passengers want a taxi, at the dawn rate x${ECON.fares.sentral.dawnFactor}.`);
    expect((await waiting(page)).every((x) => x.dawn)).toBe(true);

    // (one of them flies on: the shuttle, as a share of the buses has)
    await page.evaluate((to) => {
      const d = (window as any).__k3d.play.sentralDesk, w = d.waiting.find((x: any) => !x.shuttle);
      // (a passenger already flying on becomes a home fare's again: one shuttle per bus)
      for (const x of d.waiting) if (x.shuttle) { x.shuttle = false; x.to = w.to; x.trip = undefined; }
      w.shuttle = true; w.to = to; w.trip = undefined;
    }, SHUTTLE_TO);
    await openSentral(page);
    await expect(page.locator('#ph-sentral-dawn')).toHaveText(`Dawn: the overnight buses' fares are x${ECON.fares.sentral.dawnFactor} until 08:00`);
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const offers = await shown(page);
    for (const o of offers.filter((x) => !x.shuttle)) {
      expect(o.dawn).toBe(true);
      expect(o.fare).toBe(meter(o.trip, true));
      expect(o.fare).toBeGreaterThan(fareFor('taxi', o.trip));
      await expect(page.locator(`.ph-offer[data-id="${o.id}"] .ph-sub`)).toContainText(` · dawn x${ECON.fares.sentral.dawnFactor} · on the meter · `);
    }
    const shuttle = offers.find((o) => o.shuttle)!;
    expect(shuttle).toMatchObject({ dawn: false, fare: ECON.fares.sentral.shuttle, toName: 'Departure Hall, Kuching International Airport' });
    expect(shuttle.fare).toBeLessThanOrEqual(ECON.fares.airport.zoneA);
    await expect(page.locator(`.ph-offer[data-id="${shuttle.id}"] .ph-fare`)).toHaveText(`${rm(shuttle.fare)} + tip`);
    await page.locator(`.ph-offer[data-id="${shuttle.id}"]`).click();
    await expect(page.locator('#toast')).toHaveText(new RegExp(`^(Airport shuttle accepted\\. Collect the passenger off the bus from ${bus.from}|Passenger aboard with their bags\\.)`));
    await page.waitForFunction(() => (window as any).__k3d.play.job?.stage === 'dropoff', null, { timeout: 10_000 });
    await expect(page.locator('#wallet-job')).toContainText('Airport shuttle: take to Departure Hall, Kuching International Airport');
    await finishStage(page, 'dropoff');
    let paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid.kind).toBe('sentral');
    expect(paid.total - paid.tip).toBeCloseTo(ECON.fares.sentral.shuttle, 5);
    expect(paid.tip).toBeCloseTo(tenSen(ECON.fares.sentral.shuttle * ECON.tips.sentral), 5);
    await expect(page.locator('#toast')).toContainText(`Airport shuttle paid: ${rm(ECON.fares.sentral.shuttle)} + ${rm(paid.tip)} tip.`);
    // (dropped up on the departure deck, not the arrival lanes below)
    expect(await k3d(page, (k) => k.driving.car.y)).toBeGreaterThan(28);

    // back at the rank: the parcel counter's bus parcel comes first among the deliveries
    await toRank(page);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await page.locator('#ph-delivery').click();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const parcel = (await k3d(page, (k) => k.play.offersShown.map((o: any) => ({ id: o.id, parcel: !!o.parcel, kind: o.kind, from: o.from.name ?? null, fare: o.fare, trip: o.trip, level: o.level ?? 0, to: o.to.group }))))[0];
    expect(parcel).toMatchObject({ parcel: true, kind: 'delivery', from: 'the bus parcel counter, Kuching Sentral' });
    // (the delivery fare, at the player's delivery level: ten deliveries in the save are level 1, +4 %)
    expect(parcel.level).toBe(1);
    expect(parcel.fare).toBe(tenSen(fareFor('delivery', parcel.trip) * (1 + parcel.level * ECON.skill.perLevel)));
    expect(parcel.trip).toBeGreaterThanOrEqual(ECON.sentral.parcelTripMin);
    const card = page.locator(`.ph-offer[data-id="${parcel.id}"]`);
    await expect(card.locator('.ph-from')).toHaveText('the bus parcel counter, Kuching Sentral');
    await expect(card.locator('.ph-sub')).toContainText(/^Bus parcel · /);
    await card.click();
    await expect(page.locator('#toast')).toHaveText(/^(Parcel accepted\. Collect it at the bus parcel counter, Kuching Sentral\.|Parcel collected from the counter\.)/);
    await page.waitForFunction(() => (window as any).__k3d.play.job?.stage === 'dropoff', null, { timeout: 10_000 });
    await expect(page.locator('#toast')).toContainText('Parcel collected from the counter. Deliver it to ');
    await expect(page.locator('#wallet-job')).toContainText('Bus parcel: take to ');
    await finishStage(page, 'dropoff');
    paid = await k3d(page, (k) => k.play.paid[1]);
    expect(paid.kind).toBe('delivery');
    expect(paid.total - paid.tip).toBeCloseTo(parcel.fare, 5);
    await expect(page.locator('#toast')).toContainText(`Parcel delivered: ${rm(parcel.fare)}`);
    expect(await k3d(page, (k) => [k.play.book.jobs.sentral, k.play.book.jobs.delivery])).toEqual([1, 11]);
    expect(issues.errors).toEqual([]);
  });

  test('a kapcai at the rank is refused with a short line, and told of no bus; the board is there', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('kapcai', 10) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await toRank(page);
    await busNow(page, 2);
    await page.waitForTimeout(1000);
    await expect(page.locator('#toast')).not.toContainText('is in at Kuching Sentral');
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-sentral .ph-sub')).toHaveText(/^2 passengers waiting · \d:\d\d left · needs a car with a boot$/);
    await page.locator('#ph-sentral').click();
    await expect(page.locator('#ph-sentral-block')).toHaveText('Bags and a kapcai do not mix: bus passengers ride in a car with a boot.');
    // (the bus that is in stays on the board above the next ones)
    await expect(page.locator('#ph-buses .ph-flight.landed')).toHaveCount(1);
    await expect(page.locator('#ph-buses .ph-flight:not(.landed)')).toHaveCount(ECON.sentral.board);
    await expect(page.locator('.ph-offer')).toHaveCount(0);
    expect(issues.errors).toEqual([]);
  });

  test('?sentral=0: no Kuching Sentral row, no buses, no bus parcel at the rank', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 10) }, './?hotspots=0&sentral=0');
    await startAtCar(page);
    await getIn(page);
    expect(await k3d(page, (k) => k.play.sentralDesk)).toBeNull();
    const st = await k3d(page, (k) => ({ sentral: k.play.status().sentral ?? null, stats: k.play.status().stats, levels: k.play.status().standing?.levels.map((l: any) => l.kind) }));
    expect(st.sentral).toBeNull();
    expect(st.stats).not.toContain('Sentral');
    expect(st.levels).not.toContain('sentral');
    expect(st.levels).toContain('airport');
    await toRank(page);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-airport')).toBeVisible();
    await expect(page.locator('#ph-sentral')).toHaveCount(0);
    await page.locator('#phone .ph-back').click();
    await page.locator('#ph-delivery').click();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    expect(await k3d(page, (k) => k.play.offersShown.some((o: any) => o.parcel))).toBe(false);
    expect(issues.errors).toEqual([]);
  });
});
