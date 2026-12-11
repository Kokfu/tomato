// PLAN_ECONOMY.md E13 on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps, with a contract whose order is waiting today and a second place's offer: the Jobs screen keeps its seven rows
// and fits without scrolling; More work holds five rows, Regulars among them, each a full-size tap target; the
// Regulars screen (the offer, the contract with its order, the rule) fits the phone upright without scrolling and has
// nothing cut off sideways (also turned sideways and at 375x812); the offer agreed by a tap; today's order taken by a
// tap: the phone closes, the order is in hand, and the HUD has nothing overlapping. Screenshots with K3D_SHOTS.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, watch } from './helpers.ts';
import { fits, k3d, openWith, overlaps, standByCar, startAtCar } from './econ-helpers.ts';
import { save2Regular } from './econ-e13-helpers.ts';

const noSideways = (page: Page) => page.evaluate(() => {
  const phone = document.getElementById('phone')!, body = phone.querySelector('.ph-body') as HTMLElement, r = phone.getBoundingClientRect();
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sideways: body.scrollWidth - body.clientWidth, cut };
});
const OK = { inside: true, sideways: 0, cut: [] };
const squeezed = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#phone .ph-body > .ph-row')].filter((r) => r.scrollHeight > r.clientHeight + 1).map((r) => r.id));
const rows = (page: Page) => page.locator('#phone .ph-body > .ph-row').evaluateAll((rs) => rs.map((r) => r.id));
const JOBS = ['ph-delivery', 'ph-taxi', 'ph-express', 'ph-cargo', 'ph-courier', 'ph-ride', 'ph-more-work'];
const WORK = ['ph-airport', 'ph-sentral', 'ph-tour', 'ph-trials', 'ph-regulars'];
const shot = async (page: Page, name: string) => { if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-${name}.png`, scale: 'css' }); };

test.describe('E13 regulars by touch', () => {
  test('Jobs keeps seven rows; More work and the Regulars screen fit the phone; the offer agreed and today\'s order taken by taps', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Regular({ today: 'due', offer: true }) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    expect(await standByCar(page)).toBe(true);
    await frames(page, 10);
    await page.locator('#car-prompt').tap();
    await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
    await k3d(page, (k) => k.setTime(12));
    await frames(page, 30);

    // Jobs: seven rows, no scrolling, none squeezed; More work: five rows, Regulars says today's order
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-app-jobs').tap();
    expect(await rows(page)).toEqual(JOBS);
    await fits(page, JOBS);
    expect(await squeezed(page)).toEqual([]);
    await page.locator('#ph-more-work').tap();
    expect(await rows(page)).toEqual(WORK);
    await fits(page, WORK);
    expect(await squeezed(page)).toEqual([]);
    await expect(page.locator('#ph-regulars .ph-sub')).toHaveText('1 order today from your regulars');
    await shot(page, 'more-work-regulars');

    // the Regulars screen: the offer and the contract with its order, the rule; every button a full-size tap target
    await page.locator('#ph-regulars').tap();
    await expect(page.locator('#phone .ph-title')).toHaveText('Regulars');
    await expect(page.locator('#ph-reg-offer b')).toHaveText('Offer: a school');
    await expect(page.locator('#ph-reg-1 b')).toHaveText('an office');
    await expect(page.locator('#ph-reg-rule')).toBeVisible();
    await fits(page, ['ph-reg-accept', 'ph-reg-decline', 'ph-reg-take-1']);
    expect(await noSideways(page)).toEqual(OK);
    await shot(page, 'regulars');
    const upright = page.viewportSize()!;
    for (const size of [{ width: upright.height, height: upright.width }, { width: 375, height: 812 }, upright]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      expect(await noSideways(page), `${size.width}x${size.height}`).toEqual(OK);
    }

    // the offer agreed by a tap: two contracts now, the new one's first order tomorrow
    await page.locator('#ph-reg-accept').tap();
    await expect(page.locator('#ph-note')).toContainText('Contract agreed with a school');
    await expect(page.locator('#ph-reg-when-2')).toHaveText('The first order comes when the next game day starts.');
    expect(await k3d(page, (k) => k.play.book.regulars.open.map((c: any) => [c.id, c.start]))).toEqual([[1, 1], [2, 2]]);
    expect(await noSideways(page)).toEqual(OK);
    await shot(page, 'regulars-two');

    // today's order taken by a tap: the phone closes, the order is in hand, nothing on the HUD overlaps
    await page.locator('#ph-reg-take-1').scrollIntoViewIfNeeded();
    await page.locator('#ph-reg-take-1').tap();
    await expect(page.locator('#phone')).toBeHidden();
    expect(await k3d(page, (k) => ({ kind: k.play.job.offer.kind, regular: k.play.job.offer.regular, fare: k.play.job.offer.fare }))).toEqual({ kind: 'delivery', regular: 1, fare: 7.2 });
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);
    expect(issues.errors).toEqual([]);
  });
});
