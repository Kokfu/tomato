// PLAN_ECONOMY.md E7 on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps, in the player's own hatchback: the Jobs app's Time trials row is a full-size tap target and nothing on the Jobs
// screen is wider than the phone; the Time trials screen (the rule, the three courses with their medal times and best)
// has nothing cut off sideways, upright and turned sideways; at the Padang course's start a tap starts a run (the course
// closes to traffic, the entry is paid), and the HUD's job line (the count-down, then the clock and the checkpoint)
// overlaps nothing; the running trial's card on the phone has nothing cut off, and a tap on Stop ends it with the course
// open again and the entry not paid back; no new shader program. (The screen scrolls down on a small phone: the checks
// are sideways, not `fits`.)
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { k3d, openWith, overlaps, rm, standByCar, startAtCar } from './econ-helpers.ts';
import { TRIALS, courseInfo, save2Trials, toStart, waitForGo } from './econ-e7-helpers.ts';

/** Nothing on the phone's screen is wider than it, or cut off sideways; the phone is inside the window. */
const noSideways = (page: Page) => page.evaluate(() => {
  const phone = document.getElementById('phone')!, body = phone.querySelector('.ph-body') as HTMLElement, r = phone.getBoundingClientRect();
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sideways: body.scrollWidth - body.clientWidth, cut };
});
const OK = { inside: true, sideways: 0, cut: [] };

/** A best on the Padang course already (bronze paid): its line shows on the card. */
const BOOK = { padang: { best: 160.2, paid: 1, runs: 3, ghost: null, splits: [] } };

test.describe('E7 time trials by touch', () => {
  test('the Time trials row and screen by taps, nothing wider than the phone; a run started at the start and stopped by taps, the HUD line clear', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Trials(100, BOOK) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await k3d(page, (k) => k.setTime(12));
    const c = await courseInfo(page, 'padang');
    await toStart(page, c);
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);

    // the Jobs app: the Time trials row is a full-size tap target; nothing wider than the phone
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').tap();
    await expect(page.locator('#ph-trials .ph-sub')).toHaveText('3 closed courses · medals 1 of 9');
    await page.locator('#ph-trials').scrollIntoViewIfNeeded();
    const row = (await page.locator('#ph-trials').boundingBox())!;
    expect(Math.min(row.width, row.height)).toBeGreaterThanOrEqual(38);
    expect(await noSideways(page)).toEqual(OK);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-jobs-trials.png`, scale: 'css' });

    // the Time trials screen: the rule and the three courses; nothing cut off, upright or sideways
    await page.locator('#ph-trials').tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Time trials');
    await expect(page.locator('#ph-trials-rule')).toBeVisible();
    await expect(page.locator('.ph-course')).toHaveCount(3);
    await expect(page.locator('#ph-course-padang .ph-best')).toHaveText('Best 2:40.2 · bronze');
    await expect(page.locator('#ph-course-padang .ph-prize')).toHaveText(`Next prize: silver ${rm(TRIALS.silver)}`);
    await expect(page.locator('#ph-trial-start-padang')).toBeVisible();
    await expect(page.locator('#ph-trial-go-waterfront')).toBeAttached();
    expect(await noSideways(page)).toEqual(OK);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-trials.png`, scale: 'css' });
    const upright = page.viewportSize()!;
    for (const size of [{ width: upright.height, height: upright.width }, { width: 375, height: 812 }, upright]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      expect(await noSideways(page), `${size.width}x${size.height}`).toEqual(OK);
    }

    // a run by a tap at the start: the phone closes, the course closes to traffic, the entry is paid; the HUD's job line
    // (the count-down, then the clock) overlaps nothing
    await page.locator('#ph-trial-start-padang').scrollIntoViewIfNeeded();
    await page.locator('#ph-trial-start-padang').tap();
    await expect(page.locator('#phone')).toBeHidden();
    await expect(page.locator('#wallet-job')).toContainText(`Time trial: ${c.name} · starts in`);
    expect(await k3d(page, (k) => ({ closed: k.life.traffic.closed, money: k.play.money }))).toEqual({ closed: ['trial'], money: 100 - TRIALS.entry });
    await frames(page, 10);
    expect(await overlaps(page)).toEqual([]);
    await waitForGo(page);
    await frames(page, 30);
    await expect(page.locator('#wallet-job')).toContainText(new RegExp(`^Time trial: ${c.name} · \\d:\\d\\d\\.\\d · checkpoint 1 of ${c.checkpoints.length}$`));
    expect(await overlaps(page)).toEqual([]);

    // the running trial on the phone: its card, nothing cut off; Stop by a tap ends it, the course open again
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    // (the E6/E7 integration: airport, Kuching Sentral, tours and time trials are on the "More work" screen)
    await page.locator('#ph-more-work').tap();
    await page.locator('#ph-trials').tap();
    await expect(page.locator('#ph-trial-run')).toBeVisible();
    await expect(page.locator('#ph-trial-start-padang')).toHaveCount(0);
    expect(await noSideways(page)).toEqual(OK);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-trial-run.png`, scale: 'css' });
    await page.locator('#ph-trial-stop').tap();
    await expect(page.locator('#ph-trial-run')).toHaveCount(0);
    expect(await k3d(page, (k) => ({ run: k.play.trialsDesk.run, closed: k.life.traffic.closed, money: k.play.money, best: k.play.book.courses.padang.best }))).toEqual({ run: null, closed: [], money: 100 - TRIALS.entry, best: 160.2 });
    expect(await noSideways(page)).toEqual(OK);
    await page.locator('#phone .ph-close').tap();
    await frames(page, 10);
    expect(await overlaps(page)).toEqual([]);
    // the trials draw nothing new: no new shader program
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);
    expect(issues.errors).toEqual([]);
  });
});
