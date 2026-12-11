// PLAN_ECONOMY.md E12b, durian season runs (desktop). E12's Done-when for durians: a durian load is never offered to a
// hotel, and a knock lowers its pay by the condition lost. On the automated browser's date (28 Nov, in the season) the
// cargo list ends with a durian load from a fruit seller or a market to a home or a restaurant, priced as cargo; one is
// carried, knocked once and paid its fare times the load left. Out of season (`?date=` in July) and with `?durian=0`,
// none is offered.
import { test, expect } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { k3d, openWith, startAtCar } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { afterKnock, cargoFare, loadState, save2Rider, tenSen } from './econ-e4b-helpers.ts';

interface CargoOffer { id: number; trip: number; fare: number; units: number; durian: boolean; from: string; to: string; level: number }
const cargoOffers = (page: import('@playwright/test').Page) => k3d(page, async (k) => (await k.play.offers('cargo')).map((o: any) => ({ id: o.id, trip: o.trip, fare: o.fare, units: o.units, durian: !!o.durian, from: o.from.group, to: o.to.group, level: o.level ?? 0 }))) as unknown as Promise<CargoOffer[]>;

test.describe('E12b durian season runs', () => {
  test('in season: a durian load last on the cargo list, never to a hotel; carried, knocked and paid its fare times the load left', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('pickup', 6) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => { k.setTime(12); });
    // many draws: each list's durian load (when one is found) is last, from a seller or market, to a home or restaurant
    let seen = 0;
    for (let seed = 1; seed <= 12; seed++) {
      await page.evaluate((s) => (window as any).__k3d.play.seed(s), seed);
      const list = await cargoOffers(page);
      const d = list.filter((o) => o.durian);
      expect(d.length).toBeLessThanOrEqual(1);
      if (!d.length) continue;
      seen++;
      expect(list[list.length - 1].durian).toBe(true);
      expect(['fruit', 'market']).toContain(d[0].from);
      expect(['flats', 'terrace', 'food']).toContain(d[0].to);
      expect(d[0].to).not.toBe('stay');
      expect(d[0].units).toBe(3);
      expect(d[0].fare).toBeCloseTo(cargoFare(d[0].trip, 3), 5);
      expect(list.filter((o) => !o.durian).every((o) => o.from === 'cargo')).toBe(true);
    }
    expect(seen).toBeGreaterThanOrEqual(10);

    // the phone's cargo list says so
    await page.evaluate(() => (window as any).__k3d.play.seed(3));
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await page.locator('#ph-cargo').click();
    await expect(page.locator('.ph-offer').last()).toContainText('Durian season', { timeout: 30_000 });
    await expect(page.locator('.ph-offer').last()).toContainText(/a fruit seller|a market/);
    const run = await k3d(page, (k) => { const o = k.play.offersShown[k.play.offersShown.length - 1]; return { id: o.id, fare: o.fare, durian: !!o.durian, units: o.units }; });
    expect(run.durian).toBe(true);
    await page.locator(`.ph-offer[data-id="${run.id}"]`).click();
    await expect(page.locator('#wallet-job')).toContainText('Pickup cargo: collect at');
    await expect(page.locator('#toast')).toContainText('3 units of durians');
    await frames(page, 20);
    if (await k3d(page, (k) => k.play.job?.stage) === 'pickup') await finishStage(page, 'pickup');
    expect((await loadState(page)).load).toBe(3);
    // a knock: the load loses its share, and so does the pay
    await k3d(page, (k) => k.play['hit'](6, null, null));
    const knocked = afterKnock(6);
    expect((await loadState(page)).condition).toBeCloseTo(knocked, 6);
    await expect(page.locator('#wallet-job')).toContainText(`load ${Math.round(knocked * 100)} %`);
    await finishStage(page, 'dropoff');
    await page.waitForFunction(() => !(window as any).__k3d.play.job, null, { timeout: 15_000 });
    const paid = await k3d(page, (k) => k.play.paid[k.play.paid.length - 1]);
    expect(paid.kind).toBe('cargo');
    expect(paid.tip).toBe(0);
    expect(paid.total).toBeCloseTo(tenSen(run.fare * knocked), 5);
    expect(paid.total).toBeLessThan(run.fare);
    expect(issues.errors).toEqual([]);
  });

  test('out of season (`?date=` in July) and with `?durian=0`: no durian load', async ({ page }) => {
    test.setTimeout(180_000);
    for (const url of ['./?hotspots=0&date=2026-07-30', './?hotspots=0&durian=0']) {
      await openWith(page, { 'k3d.save2': save2Rider('pickup', 6) }, url);
      await startAtCar(page);
      await getIn(page);
      await k3d(page, (k) => { k.setTime(12); });
      for (let seed = 1; seed <= 4; seed++) {
        await page.evaluate((s) => (window as any).__k3d.play.seed(s), seed);
        const list = await cargoOffers(page);
        expect(list.length).toBeGreaterThan(0);
        expect(list.some((o) => o.durian), url).toBe(false);
      }
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    }
  });
});
