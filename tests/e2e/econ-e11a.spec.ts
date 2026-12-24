// PLAN_ECONOMY.md E11a: work at the airport (desktop, keyboard and mouse). In the player's own hatchback stopped in the
// lay-by at the Arrival Hall kerb, the taxi queue takes the player behind a few cars; the arrivals board on the phone
// lists flights by place name only; landed flights move the queue, and the next one gives the player a passenger at the
// fixed fare of the drop-off's zone, paid with the airport tip; after a zone A fare the player returns to the head of
// the queue. A kapcai is refused with a short line. Deadline transfers from a hotel near the Waterfront: the sunset
// cruise reached inside its real-second deadline pays the on-time bonus and raises the rating; a Departure Hall transfer
// reached late pays its zone fare without the bonus and costs 0.1 star, with no fail screen. `?airportJobs=0` has none
// of it. No airline name appears anywhere.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch } from './helpers.ts';
import { k3d, openWith, rm, startAtCar, walletLine } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { save2Rider } from './econ-e4a-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { AIRLINES, ECON, LAYBY, ORIGINS, airport, landNext, tenSen, toKerb, zoneFare, zoneOf } from './econ-e11a-helpers.ts';
import { placeText } from './place-words.ts';

async function openAirport(page: Page): Promise<void> {
  await page.keyboard.press('KeyT');
  await page.locator('#ph-app-jobs').click();
  // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
  await page.locator('#ph-more-work').click();
  await page.locator('#ph-airport').click();
  await expect(page.locator('#phone .ph-title')).toHaveText('Airport');
}

test.describe('E11a work at the airport', () => {
  test('the queue at the Arrival Hall: joined in a hatchback, moved by landed flights, a passenger at the zone\'s fixed fare; back to its head after zone A', async ({ page }) => {
    test.setTimeout(300_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 10) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await toKerb(page);
    await page.waitForFunction(() => !!(window as any).__k3d.play.airportDesk.queue, null, { timeout: 10_000 });
    const joined = await airport(page);
    expect(joined.queue!.ahead).toBeGreaterThanOrEqual(ECON.airport.queueMin);
    expect(joined.queue!.ahead).toBeLessThanOrEqual(ECON.airport.queueMax);
    expect(joined.flights.length).toBe(ECON.airport.board);

    // the phone: the Jobs app's Airport row, and the Airport screen with the queue, the board and the zone fares
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-airport .ph-sub')).toHaveText(new RegExp(`^In the queue · ${joined.queue!.ahead} ahead · next flight in \\d+:\\d\\d$`));
    await page.locator('#ph-airport').click();
    await expect(page.locator('#ph-queue')).toHaveText(`In the taxi queue at the Arrival Hall: ${joined.queue!.ahead} car${joined.queue!.ahead === 1 ? '' : 's'} ahead. The cars move up as flights land.`);
    const board = await page.locator('#ph-board .ph-flight').allTextContents();
    expect(board.length).toBe(ECON.airport.board);
    for (const line of board) {
      const m = line.match(/^From (.+) · lands in \d+:\d\d$/);
      expect(m, line).not.toBeNull();
      expect(ORIGINS).toContain(m![1]);
    }
    await expect(page.locator('#ph-zones')).toContainText(`zone A (up to ${ECON.airport.zoneAKm} km) ${rm(zoneFare('A'))} · B (${ECON.airport.zoneAKm}-${ECON.airport.zoneBKm} km) ${rm(zoneFare('B'))} · C (${ECON.airport.zoneBKm}-${ECON.airport.zoneCKm} km) ${rm(zoneFare('C'))}`);
    // (the countdown moves in place, a second at a time)
    const first = await page.locator('#ph-board .ph-flight').first().textContent();
    await expect(page.locator('#ph-board .ph-flight').first()).not.toHaveText(first!, { timeout: 5000 });
    expect(await page.locator('#phone').textContent()).not.toMatch(AIRLINES);
    await page.keyboard.press('KeyT');

    // a flight lands with as many passengers as there are cars ahead: they take those cars, the player is at the head
    await landNext(page, joined.queue!.ahead);
    await page.waitForFunction(() => (window as any).__k3d.play.airportDesk.queue?.ahead === 0, null, { timeout: 5000 });
    await expect(page.locator('#toast')).toContainText('landed: its passengers took the cars ahead. 0 cars ahead now.');
    expect(await k3d(page, (k) => k.play.job)).toBeNull();
    // the next flight's passenger is the player's
    const flight = await landNext(page, 2);
    await page.waitForFunction(() => (window as any).__k3d.play.job?.offer.kind === 'airport', null, { timeout: 15_000 });
    const job = await k3d(page, (k) => { const j = k.play.job; return { stage: j.stage, zone: j.offer.zone, fare: j.offer.fare, trip: j.offer.trip, flight: j.offer.flight, to: j.offer.to.group, transfer: j.offer.transfer ?? null }; });
    expect(job).toMatchObject({ stage: 'dropoff', flight: flight.from, transfer: null });
    expect(job.zone).toBe(zoneOf(job.trip));
    expect(job.fare).toBe(zoneFare(job.zone!));
    await expect(page.locator('#toast')).toContainText(`A passenger from ${flight.from} with two suitcases: to `);
    await expect(page.locator('#toast')).toContainText(`Zone ${job.zone}, fixed fare ${rm(job.fare)} + tip`);
    expect((await airport(page)).queue).toBeNull();

    // driven to the drop-off: the zone's fare and the airport tip
    await finishStage(page, 'dropoff');
    const paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid.kind).toBe('airport');
    expect(paid.total - paid.tip).toBeCloseTo(zoneFare(job.zone!), 5);
    expect(paid.tip).toBeCloseTo(tenSen(zoneFare(job.zone!) * ECON.tips.airport), 5);
    await expect(page.locator('#toast')).toContainText(`Airport fare paid: zone ${job.zone} ${rm(job.fare)} + ${rm(paid.tip)} tip`);
    expect(await k3d(page, (k) => k.play.book.jobs.airport)).toBe(1);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="income:airport"]')).toEqual(['Airport', rm(paid.total), rm(paid.total)]);
    await page.keyboard.press('KeyT');

    // after a zone A fare the head of the queue waits returnSeconds for the player (else the queue is joined behind cars)
    const after = await airport(page);
    if (job.zone === 'A') expect(after.headUntil).toBeCloseTo(after.time + ECON.airport.returnSeconds, 0);
    else expect(after.headUntil).toBe(-Infinity);
    await k3d(page, (k) => { k.play.airportDesk.headUntil = k.play.time + 100; });
    await toKerb(page);
    await page.waitForFunction(() => (window as any).__k3d.play.airportDesk.queue?.ahead === 0, null, { timeout: 10_000 });
    await expect(page.locator('#toast')).toContainText('You are at the head of the taxi queue at the Arrival Hall.');
    expect(issues.errors).toEqual([]);
  });

  test('a kapcai at the kerb is refused with a short line; the queue is not joined', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('kapcai', 10) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await toKerb(page);
    await expect(page.locator('#toast')).toHaveText('Two suitcases do not fit on a kapcai: the taxi queue is for cars with a boot.', { timeout: 10_000 });
    await page.waitForTimeout(1500);
    expect((await airport(page)).queue).toBeNull();
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-airport .ph-sub')).toHaveText(/^Needs a car with a boot · next flight in \d+:\d\d$/);
    await page.locator('#ph-airport').click();
    await expect(page.locator('#ph-airport-block')).toHaveText('Two suitcases do not fit on a kapcai: the queue is for cars with a boot.');
    // (the board is there for a kapcai rider too; no transfer is offered)
    await expect(page.locator('#ph-board .ph-flight')).toHaveCount(ECON.airport.board);
    await expect(page.locator('.ph-offer')).toHaveCount(0);
    expect(issues.errors).toEqual([]);
  });

  test('transfers: the sunset cruise on time pays the bonus; the Departure Hall late pays its zone fare without it and costs 0.1 star', async ({ page }) => {
    test.setTimeout(360_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 10) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => { k.setTime(12); k.play.seed(3); });
    expect(await k3d(page, (k) => k.play.book.rating)).toBe(4.5);

    // the cruise, from a hotel near the old town: on time
    await openAirport(page);
    await expect(page.locator('#ph-transfers')).toBeVisible();
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const offers = await k3d(page, (k) => k.play.offersShown.map((o: any) => ({ id: o.id, transfer: o.transfer, fare: o.fare, bonus: o.bonus, deadline: o.deadline, trip: o.trip, zone: o.zone ?? null, from: o.from.group, site: o.from })));
    expect(offers.map((o: any) => o.transfer)).toEqual(['departure', 'cruise']);
    for (const o of offers) {
      expect(o.from).toBe('stay');
      expect(o.deadline).toBe(Math.round(o.trip / ECON.airport.deadlinePace + ECON.airport.deadlineExtra));
    }
    const cruise = offers[1];
    expect(cruise.bonus).toBe(ECON.fares.airport.onTimeShow);
    const card = page.locator(`.ph-offer[data-id="${cruise.id}"]`);
    await expect(card.locator('.ph-to')).toHaveText('to the cruise jetty, Kuching Waterfront');
    await expect(card.locator('.ph-sub')).toContainText(/^The 17:30 cruise leaves \d+:\d\d after the pick-up · on time RM \d+\.\d\d more · on the meter · /);
    await expect(card.locator('.ph-fare')).toHaveText(`${rm(cruise.fare)} + ${rm(cruise.bonus)} on time`);
    await card.click();
    await expect(page.locator('#toast')).toContainText(`Sunset cruise transfer accepted. Collect the traveller: ${await placeText(cruise.site)}`);
    await finishStage(page, 'pickup');
    await expect(page.locator('#toast')).toContainText('Traveller aboard with their luggage. Take them to the cruise jetty, Kuching Waterfront. The 17:30 cruise leaves in');
    await expect(page.locator('#wallet-job')).toContainText(/Sunset cruise transfer: take to the cruise jetty, Kuching Waterfront · The 17:30 cruise leaves in \d+:\d\d/);
    await finishStage(page, 'dropoff');
    let paid = await k3d(page, (k) => k.play.paid[0]);
    expect(paid).toMatchObject({ kind: 'airport' });
    expect(paid.tip).toBe(cruise.bonus);
    expect(paid.total).toBeCloseTo(cruise.fare + cruise.bonus, 5);
    await expect(page.locator('#toast')).toContainText(`Sunset cruise transfer paid: ${rm(cruise.fare)} + ${rm(cruise.bonus)} on time.`);
    expect(await k3d(page, (k) => k.play.book.rating)).toBe(4.55);

    // the Departure Hall, from a hotel in town (zone B or C), reached late: no bonus, -0.1 star, no fail
    await openAirport(page);
    await expect(page.locator('.ph-offer').first()).toBeVisible({ timeout: 30_000 });
    const dep = (await k3d(page, (k) => k.play.offersShown.map((o: any) => ({ id: o.id, transfer: o.transfer, fare: o.fare, bonus: o.bonus, deadline: o.deadline, trip: o.trip, zone: o.zone ?? null })))).find((o: any) => o.transfer === 'departure')!;
    expect(['B', 'C']).toContain(dep.zone);
    expect(dep.zone).toBe(zoneOf(dep.trip));
    expect(dep.fare).toBe(zoneFare(dep.zone!));
    expect(dep.bonus).toBe(ECON.fares.airport.onTimeDeparture);
    await expect(page.locator(`.ph-offer[data-id="${dep.id}"] .ph-to`)).toHaveText('to Departure Hall, Kuching International Airport');
    await page.locator(`.ph-offer[data-id="${dep.id}"]`).click();
    await finishStage(page, 'pickup');
    // (the traveller aboard, the clock runs past the deadline)
    await k3d(page, (k) => { k.play.job.time = k.play.job.offer.deadline + 5; });
    await expect(page.locator('#wallet-job')).toContainText(/late by 0:0\d: no on-time bonus/);
    await finishStage(page, 'dropoff');
    paid = await k3d(page, (k) => k.play.paid[1]);
    expect(paid.tip).toBe(0);
    expect(paid.total).toBeCloseTo(dep.fare, 5);
    await expect(page.locator('#toast')).toContainText(`Flight transfer paid: ${rm(dep.fare)}, late: no on-time bonus. Rating 4.4 ★ (late)`);
    expect(await k3d(page, (k) => k.play.book.rating)).toBe(4.45);
    expect(await k3d(page, (k) => k.play.job)).toBeNull();
    // (the drop-off is up on the departure deck, not the arrival lanes below)
    expect(await k3d(page, (k) => k.driving.car.y)).toBeGreaterThan(28);
    expect(await k3d(page, (k) => k.play.book.jobs.airport)).toBe(2);
    expect(issues.errors).toEqual([]);
  });

  test('?airportJobs=0: no Airport row, and the kerb is only a kerb', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 10) }, './?hotspots=0&airportJobs=0');
    await startAtCar(page);
    await getIn(page);
    expect(await k3d(page, (k) => k.play.airportDesk)).toBeNull();
    const st = await k3d(page, (k) => ({ airport: k.play.status().airport ?? null, stats: k.play.status().stats, levels: k.play.status().standing?.levels.map((l: any) => l.kind) }));
    expect(st.airport).toBeNull();
    expect(st.stats).not.toContain('airport');
    expect(st.levels).not.toContain('airport');
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-ride')).toBeVisible();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-airport')).toHaveCount(0);
    await page.keyboard.press('KeyT');
    await carTo(page, ...LAYBY);
    await page.waitForTimeout(2000);
    await expect(page.locator('#toast')).not.toContainText('taxi queue');
    expect(issues.errors).toEqual([]);
  });
});
