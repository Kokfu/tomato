// PLAN_ECONOMY.md E7: time trials on closed courses (desktop, keyboard and mouse). The Jobs app's Time trials row and
// screen list the three courses; "Go to the start" points the GPS there; stopped at the start of the loop round Padang
// Merdeka in the player's own hatchback, the run is started from the phone: the entry is paid and the course is closed
// to the traffic. Driven through every checkpoint (the real car, the normal input path), it finishes with a medal,
// paid once: the same course again pays only a better medal. No ambient vehicle is on the course's edges on any frame
// of either run, and the course opens again after. The best time, its medal and its ghost survive a reload, and the
// ghost drives in the second run as one parked-vehicle instance. `?trials=0` has none of it.
import { test, expect } from '@playwright/test';
import { watch, frames } from './helpers.ts';
import { k3d, openWith, rm, startAtCar, walletLine } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { driveRoute } from './driving-helpers.ts';
import { TRIALS, courseInfo, prize, results, save2Trials, toStart, waitForGo, watchCourse, watched } from './econ-e7-helpers.ts';
import type { CourseInfo } from './econ-e7-helpers.ts';
import type { Page } from '@playwright/test';

async function openTrials(page: Page): Promise<void> {
  await page.keyboard.press('KeyT');
  await page.locator('#ph-app-jobs').click();
  // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
  await page.locator('#ph-more-work').click();
  await page.locator('#ph-trials').click();
  await expect(page.locator('#phone .ph-title')).toHaveText('Time trials');
}

/** Start the course from the phone at its start, wait for Go, drive it through, and wait for the result. */
async function runCourse(page: Page, c: CourseInfo, speed: number): Promise<{ id: string; time: number; medal: number; paid: number; best: boolean }> {
  const before = (await results(page)).length;
  await toStart(page, c);
  await frames(page, 10);
  await openTrials(page);
  const start = page.locator(`#ph-trial-start-${c.id}`);
  await expect(start).toContainText(`Start · ${rm(TRIALS.entry)} entry`);
  await start.click();
  await expect(page.locator('#phone')).toBeHidden();
  await expect(page.locator('#wallet-job')).toContainText(`Time trial: ${c.name} · starts in`);
  expect(await k3d(page, (k) => k.life.traffic.closed)).toEqual(['trial']);
  await waitForGo(page);
  const r = await driveRoute(page, c.points.slice(1), { speed, cornerSpeed: 6, speedup: 3, maxSeconds: c.limit + 30, tolerance: 6 });
  expect(r.reached, `drove the course (${r.recoveries} recoveries, ${r.impacts} impacts)`).toBe(true);
  await page.waitForFunction((n) => (window as any).__k3d.play.trialsDesk.results.length > n, before, { timeout: 15_000 });
  return (await results(page))[before];
}

test.describe('E7 time trials', () => {
  test('Done when: a course finished through every checkpoint, a medal paid once, the best surviving a reload, no traffic on the course', async ({ page }) => {
    test.setTimeout(600_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Trials(30) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await k3d(page, (k) => k.setTime(12));
    const c = await courseInfo(page, 'padang');
    expect(c.name).toBe('Round Padang Merdeka');

    // the phone: the Jobs app's Time trials row, the screen with the three courses, the GPS to the start
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-trials .ph-sub')).toHaveText('3 closed courses · medals 0 of 9');
    await page.locator('#ph-trials').click();
    await expect(page.locator('#ph-trials-rule')).toContainText(`Entry ${rm(TRIALS.entry)} a run, paid at the start. The course is closed to traffic while you run it.`);
    await expect(page.locator('.ph-course')).toHaveCount(3);
    for (const [id, name] of [['padang', 'Round Padang Merdeka'], ['waterfront', 'The Waterfront roads'], ['padungan', 'Padungan to the Cat Statue']]) {
      const card = page.locator(`#ph-course-${id}`);
      await expect(card.locator('b')).toHaveText(name);
      await expect(card.locator('.ph-times')).toHaveText(/^Gold \d:\d\d · Silver \d:\d\d · Bronze \d:\d\d$/);
      await expect(card.locator('.ph-best')).toHaveText('No run yet');
      await expect(card.locator('.ph-prize')).toHaveText(`Next prize: bronze ${rm(TRIALS.bronze)}`);
    }
    await expect(page.locator('#ph-course-padang .ph-size')).toHaveText(/^1\.\d+ km · 2 laps · 5 checkpoints$/);
    await page.locator('#ph-trial-go-padang').click();
    await page.waitForFunction(() => { const n = (window as any).__k3d.minimap.nav; return n?.target.id === 'trial-goal' && n.target.name === 'Round Padang Merdeka: the start'; }, null, { timeout: 20_000 });

    // run 1: closed, timed through every checkpoint, a medal paid
    await watchCourse(page, c.edges);
    const money0 = await k3d(page, (k) => k.play.money);
    const run1 = await runCourse(page, c, 13);
    expect(run1.id).toBe('padang');
    expect(run1.medal, `${run1.time} s against ${JSON.stringify(c.times)}`).toBeGreaterThanOrEqual(1);
    expect(run1.paid).toBe(prize(run1.medal, 0));
    expect(run1.best).toBe(true);
    expect(await k3d(page, (k) => k.play.money)).toBeCloseTo(money0 - TRIALS.entry + run1.paid, 2);
    const desk = await k3d(page, (k) => ({ next: k.play.trialsDesk.run, closed: k.life.traffic.closed, book: k.play.book.courses.padang, mark: k.play.beacon.visible }));
    expect(desk.next).toBeNull();
    expect(desk.closed, 'the course is open again').toEqual([]);
    expect(desk.book.best).toBeCloseTo(run1.time, 1);
    expect(desk.book.paid).toBe(run1.medal);
    expect(desk.book.splits.length).toBe(c.checkpoints.length);
    expect(desk.book.ghost.pts.length / 4).toBeGreaterThan(50);
    expect(desk.mark).toBe(false);
    await expect(page.locator('#toast')).toContainText(/^Round Padang Merdeka: \d:\d\d\.\d\. (Bronze|Bronze, silver|Bronze, silver, gold) won: RM [\d.]+\. Your first time on this course\.$/);

    // run 2, slower: the ghost of run 1 drives ahead of the car as one parked vehicle (drawn first in the list
    // LifeRender draws); the medal won is one paid already, so it is not paid again
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);
    await page.evaluate(() => {
      const k = (window as any).__k3d, w = { seen: 0 };
      (window as any).__ghost = w;
      const tick = () => { const p = k.life.parked; if (p[0]?.id === -7007) w.seen++; if (k.play.trialsDesk.run || !w.seen) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    const money1 = await k3d(page, (k) => k.play.money);
    const run2 = await runCourse(page, c, 10);
    expect(run2.paid).toBe(prize(run2.medal, run1.medal));
    expect(run2.medal).toBeLessThanOrEqual(run1.medal);
    expect(run2.paid, 'a medal pays once').toBe(run2.medal === 3 ? TRIALS.repeatGold : 0);
    expect(run2.best).toBe(false);
    expect(await k3d(page, (k) => k.play.money)).toBeCloseTo(money1 - TRIALS.entry + run2.paid, 2);
    const ghost = await page.evaluate(() => (window as any).__ghost);
    expect(ghost.seen, 'the ghost was drawn').toBeGreaterThan(20);
    expect(await k3d(page, (k) => k.renderer.info.programs.length), 'no new shader program').toBe(programs);

    // no ambient vehicle on the course's edges on any frame of either run
    const w = await watched(page);
    console.log(`  watched ${w.running} running frames, up to ${w.vehicles} vehicles, up to ${w.holding} holding at the course's ends`);
    expect(w.running).toBeGreaterThan(300);
    expect(w.bad).toEqual([]);
    expect(await k3d(page, (k) => k.life.traffic.intrusions)).toBe(0);

    // the Wallet: entries and prizes under Time trials
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-wallet').click();
    const paid = run1.paid + run2.paid;
    if (paid > 0) expect(await walletLine(page, '[data-cat="income:trials"]')).toEqual(['Time trials', rm(paid), rm(paid)]);
    expect(await walletLine(page, '[data-cat="spending:trials"]')).toEqual(['Time trial entries', rm(2 * TRIALS.entry), rm(2 * TRIALS.entry)]);
    await page.keyboard.press('KeyT');

    // the best time, its medal and its ghost survive a reload
    const best = await k3d(page, (k) => ({ ...k.play.book.courses.padang, ghost: k.play.book.courses.padang.ghost.pts.length }));
    expect(await k3d(page, (k) => k.play.save())).toBe(true);
    await page.reload();
    await startAtCar(page);
    const back = await k3d(page, (k) => ({ ...k.play.book.courses.padang, ghost: k.play.book.courses.padang.ghost?.pts.length ?? 0 }));
    expect(back).toEqual(best);
    await openTrials(page);
    await expect(page.locator('#ph-course-padang .ph-best')).toHaveText(new RegExp(`^Best \\d:\\d\\d\\.\\d · ${['', 'bronze', 'silver', 'gold'][best.paid]}$`));
    expect(issues.errors).toEqual([]);
  });

  test('?trials=0: no Time trials row, no desk, no closure', async ({ page }) => {
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Trials(30) }, './?hotspots=0&trials=0');
    await startAtCar(page);
    expect(await k3d(page, (k) => k.play.trialsDesk)).toBeNull();
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-jobs').click();
    await expect(page.locator('#ph-delivery')).toBeVisible();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').click();
    await expect(page.locator('#ph-trials')).toHaveCount(0);
    expect(await k3d(page, (k) => k.life.traffic.closed)).toEqual([]);
    expect(issues.errors).toEqual([]);
  });
});
