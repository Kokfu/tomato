// PLAN_ECONOMY.md E6a on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps, in the player's own hatchback in the old town with 15 jobs done: the Jobs app's Courier rounds row is a
// full-size tap target and nothing on the Jobs screen is wider than the phone; the Courier rounds screen (the rule, three
// rounds with their drops listed) has nothing cut off sideways, upright and turned sideways; no courier company on it; a
// round taken by a tap and its parcels collected: the HUD's job line counts the drops without overlapping anything, and
// the job card's drop list (each drop a full-size tap target) fits the phone and picks the next drop by a tap; no new
// shader program. (The screens scroll down on a small phone: the checks are sideways, not `fits`.)
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { k3d, openWith, overlaps, standByCar, startAtCar } from './econ-helpers.ts';
import { finishStage } from './econ-e3a-helpers.ts';
import { save2Rider } from './econ-e4a-helpers.ts';
import { COMPANIES, inHand, rounds } from './econ-e6a-helpers.ts';

/** Nothing on the phone's screen is wider than it, or cut off sideways; the phone is inside the window. */
const noSideways = (page: Page) => page.evaluate(() => {
  const phone = document.getElementById('phone')!, body = phone.querySelector('.ph-body') as HTMLElement, r = phone.getBoundingClientRect();
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sideways: body.scrollWidth - body.clientWidth, cut };
});
const OK = { inside: true, sideways: 0, cut: [] };

test.describe('E6a courier rounds by touch', () => {
  test('the Courier rounds row and screen by taps, nothing wider than the phone; a round taken, the drops on the job card picked by a tap', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Rider('hatch', 15) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await k3d(page, (k) => { k.setTime(12); k.play.seed(3); });
    await frames(page, 30);

    // the Jobs app: the Courier rounds row is a full-size tap target; nothing wider than the phone
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    await page.locator('#ph-courier').scrollIntoViewIfNeeded();
    const row = (await page.locator('#ph-courier').boundingBox())!;
    expect(Math.min(row.width, row.height)).toBeGreaterThanOrEqual(38);
    expect(await noSideways(page)).toEqual(OK);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-jobs-courier.png`, scale: 'css' });

    // the Courier rounds screen: the rule and three rounds; nothing cut off, upright or sideways
    await page.locator('#ph-courier').tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Courier rounds');
    await expect(page.locator('#ph-courier-rule')).toBeVisible();
    await expect(page.locator('.ph-offer')).toHaveCount(3, { timeout: 30_000 });
    expect(await page.locator('#phone').textContent()).not.toMatch(COMPANIES);
    expect(await noSideways(page)).toEqual(OK);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-courier.png`, scale: 'css' });
    const upright = page.viewportSize()!;
    for (const size of [{ width: upright.height, height: upright.width }, { width: 375, height: 812 }, upright]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      expect(await noSideways(page), `${size.width}x${size.height}`).toEqual(OK);
    }

    // a five-drop round by a tap; its parcels collected: the HUD's job line counts the drops, overlapping nothing
    const round = (await rounds(page)).find((o) => o.n === 5)!;
    await page.locator(`.ph-offer[data-id="${round.id}"]`).scrollIntoViewIfNeeded();
    await page.locator(`.ph-offer[data-id="${round.id}"]`).tap();
    await finishStage(page, 'pickup');
    await expect(page.locator('#wallet-job')).toContainText(/^Courier round: take to .+ · 0 of 5 handed over$/);
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);
    // (the programs counted at the depot once the world round it has finished streaming in: steady over 3 x 30 frames)
    let programs = await k3d(page, (k) => k.renderer.info.programs.length);
    for (let steady = 0, tries = 0; steady < 3 && tries < 20; tries++) {
      await frames(page, 30);
      const now = await k3d(page, (k) => k.renderer.info.programs.length);
      steady = now === programs ? steady + 1 : 0;
      programs = now;
    }

    // the job card on the phone's home screen: five drops, each a full-size tap target; one picked next by a tap
    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-job')).toBeVisible();
    await expect(page.locator('#ph-drops .ph-row')).toHaveCount(5);
    for (let i = 0; i < 5; i++) {
      const b = (await page.locator(`#ph-drop-${i}`).boundingBox())!;
      expect(Math.min(b.width, b.height), `drop ${i}`).toBeGreaterThanOrEqual(38);
    }
    expect(await noSideways(page)).toEqual(OK);
    if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-courier-round.png`, scale: 'css' });
    await page.locator('#ph-drop-3').scrollIntoViewIfNeeded();
    await page.locator('#ph-drop-3').tap();
    expect((await inHand(page))!.next).toBe(3);
    await expect(page.locator('#ph-drop-3')).toBeDisabled();
    expect(await noSideways(page)).toEqual(OK);
    expect(await page.locator('#phone').textContent()).not.toMatch(COMPANIES);
    await page.locator('#phone .ph-close').tap();
    await frames(page, 10);
    expect(await overlaps(page)).toEqual([]);
    // courier rounds draw nothing new: no new shader program
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBeLessThanOrEqual(programs);
    expect(issues.errors).toEqual([]);
  });
});
