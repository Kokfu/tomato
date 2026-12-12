// PLAN_ECONOMY.md E4a, the kapcai express (desktop). A run is ridden for real by the route driver on the kapcai, along
// the GPS's kapcai route through Padungan's back lanes, and finished inside its par (the full 60 % tip, Wallet "Kapcai
// express"); offers in the old town are back-lane runs; the unlock and the kapcai-only rule; `?express=0` is today's game.
import { test, expect } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { k3d, openWith, rm, startAtCar, walletLine } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { driveRoute } from './driving-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { ECON, RUN, expressFare, expressPar, jobRoute, rideTo, save2Rider, takeRun, tenSen } from './econ-e4a-helpers.ts';

test.describe('E4a kapcai express', () => {
  test('a back-lane run ridden on the kapcai inside its par: the GPS takes the alleys, the full tip is paid', async ({ page }) => {
    test.setTimeout(300_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('kapcai', 6) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    expect(await k3d(page, (k) => k.driving.kind)).toBe('kapcai');
    // the phone's offers here are back-lane runs (each priced by the kapcai's own route)
    await rideTo(page, RUN.from[0], RUN.from[1]);
    const offers = await k3d(page, async (k) => (await k.play.offers('express')).map((o: any) => ({ kind: o.kind, trip: o.trip, fare: o.fare, lanes: o.lanes })));
    expect(offers.length).toBeGreaterThanOrEqual(1);
    for (const o of offers) {
      expect(o.kind).toBe('express');
      expect(o.lanes).toBeGreaterThanOrEqual(ECON.express.laneM);
      expect(o.fare).toBeCloseTo(expressFare(o.trip), 5);
    }
    const money0 = await k3d(page, (k) => k.play.money);
    const run = await takeRun(page);
    expect(run.fare).toBeCloseTo(expressFare(run.trip), 5);
    await expect(page.locator('#wallet-job')).toContainText('Kapcai express');
    // the pick-up leg is routed with the kapcai profile too (unless the kapcai already stands at the pick-up: then the
    // order is collected at once and the drop-off leg comes straight away)
    const pick = await (await page.waitForFunction(() => {
      const k = (window as any).__k3d, n = k.minimap.nav, stage = k.play.job?.stage;
      if (stage === 'dropoff') return 'collected';
      return stage === 'pickup' && n && n.target.id === 'job-goal' && n.mode === 'drive' && !!n.route ? (n.profile ?? 'car') : false;
    }, null, { timeout: 20_000 }).catch(async (e) => {
      console.log('nav', JSON.stringify(await k3d(page, (k) => { const n = k.minimap.nav, j = k.play.job; return { stage: j?.stage, from: [j?.offer.from.x, j?.offer.from.z], to: [j?.offer.to.x, j?.offer.to.z], car: [k.driving.car.x, k.driving.car.z], nav: n && { id: n.target.id, name: n.target.name, mode: n.mode, route: !!n.route, profile: n.profile, x: n.target.x, z: n.target.z } }; })));
      throw e;
    })).jsonValue();
    if (pick !== 'collected') expect(pick).toBe('kapcai');
    // (the job is stepped every 15 frames: let a kapcai standing at the pick-up be collected before looking)
    await frames(page, 20);
    if (await k3d(page, (k) => k.play.job?.stage) === 'pickup') await finishStage(page, 'pickup');

    // the drop-off leg: the GPS shows the kapcai's route, through at least one alley, as long as the run's trip
    const drop = await jobRoute(page, 'dropoff');
    expect(drop.profile).toBe('kapcai');
    expect(drop.alleys).toBeGreaterThan(50);
    expect(drop.service).toBeGreaterThanOrEqual(drop.alleys);
    const res = await driveRoute(page, drop.points.slice(1), { speed: 16, cornerSpeed: 6, speedup: 3, tolerance: 6, maxSeconds: 200 });
    if (!res.reached) console.log('drive', JSON.stringify({ x: res.x, z: res.z, impactsAt: res.impactsAt, recoveries: res.recoveries, blocked: res.blocked, seconds: res.seconds, start: drop.points[0], end: drop.points[drop.points.length - 1] }));
    expect(res.reached).toBe(true);
    await page.waitForFunction(() => !(window as any).__k3d.play.job, null, { timeout: 15_000 });
    const paid = await k3d(page, (k) => k.play.paid[k.play.paid.length - 1]);
    const game = (res.frames * 3) / 60;
    console.log(`express run: ${run.trip.toFixed(0)} m (alleys ${drop.alleys.toFixed(0)} m) in ${game.toFixed(1)} s of a par of ${expressPar(run.trip).toFixed(1)} s, ${res.impacts} impacts, paid ${paid.total}`);
    expect(game).toBeLessThan(expressPar(run.trip));
    expect(paid.kind).toBe('express');
    expect(paid.total - paid.tip).toBeCloseTo(run.fare, 5);
    // (inside the par with no collision: the whole 60 %)
    expect(paid.tip).toBeCloseTo(tenSen(run.fare * ECON.tips.express), 5);
    expect(await k3d(page, (k) => k.play.money)).toBeCloseTo(money0 + paid.total, 5);
    expect(await k3d(page, (k) => k.play.book.jobs.express)).toBe(1);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="income:express"]')).toEqual(['Kapcai express', rm(paid.total), rm(paid.total)]);
    expect(issues.errors).toEqual([]);
  });

  test('the unlock and the kapcai: 5 jobs, then only on a kapcai; a car cannot finish a run', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 4) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-express .ph-sub')).toHaveText('Opens after 5 jobs done: 1 to go.');
    await page.locator('#ph-express').click();
    await expect(page.locator('#phone .ph-note').first()).toHaveText('Opens after 5 jobs done: 1 to go.');
    await expect(page.locator('.ph-offer')).toHaveCount(0);
    // five jobs done: now the hatch is the reason, with the way to a parked kapcai
    // (the street's parked vehicles are placed a little after the start: wait for the kapcai the screen shows the way to)
    await page.waitForFunction(() => (window as any).__k3d.play.parked.some((q: any) => q.drive === 'kapcai'), null, { timeout: 30_000 });
    await k3d(page, (k) => { k.play.book.jobs.delivery = 5; k.play.phone.show('express'); });
    await expect(page.locator('#phone .ph-note').first()).toContainText('ridden on a kapcai');
    await expect(page.locator('#ph-find-kapcai')).toBeVisible();
    expect(await k3d(page, async (k) => (await k.play.offers('express')).length)).toBe(0);
    await page.keyboard.press('KeyT');
    // a run taken all the same (a saved one, say) is refused in the hatch: neither taken nor collected
    await rideTo(page, RUN.from[0], RUN.from[1]);
    await takeRun(page);
    expect(await k3d(page, (k) => k.play.job)).toBeNull();
    expect(await k3d(page, (k) => k.play.book.jobs.express)).toBe(0);
    expect(issues.errors).toEqual([]);
  });

  test('?express=0 leaves the game as it was: no row, no offers, no count', async ({ page }) => {
    test.setTimeout(180_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('kapcai', 6) }, './?hotspots=0&express=0');
    await startAtCar(page);
    await getIn(page);
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-delivery')).toBeVisible();
    await expect(page.locator('#ph-express')).toHaveCount(0);
    const st = await k3d(page, async (k) => ({ express: k.play.status().express, offers: (await k.play.offers('express')).length, stats: k.play.status().stats, levels: k.play.status().standing?.levels.map((l: any) => l.kind) }));
    expect(st.express).toBeNull();
    expect(st.offers).toBe(0);
    expect(st.stats).not.toContain('express');
    expect(st.levels).toEqual(['delivery', 'taxi', 'ride', 'cargo', 'airport', 'sentral', 'courier', 'tour']);
    await page.keyboard.press('KeyT');
    await rideTo(page, RUN.from[0], RUN.from[1]);
    await takeRun(page);
    expect(await k3d(page, (k) => k.play.job)).toBeNull();
    expect(issues.errors).toEqual([]);
  });
});
