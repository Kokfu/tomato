// PLAN_ECONOMY.md E8a on the emulated phone (mobile-390 / mobile-360: Chromium touch emulation, not a real phone). By
// taps, with two unpaid summonses in the save, one of them late (doubled): the Wallet app's line says them; the Wallet
// screen lists each with its Pay button and a Pay all, every button a full-size tap target, nothing cut off sideways
// (also turned sideways and at 375x812); one summons paid by a tap, then the other; the HUD has nothing
// overlapping. Screenshots with K3D_SHOTS.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { frames, watch } from './helpers.ts';
import { fits, k3d, openWith, overlaps, startAtCar } from './econ-helpers.ts';
import { save2Rider } from './econ-e4a-helpers.ts';

const FINES = JSON.parse(readFileSync('src/play/economy.json', 'utf8')).fines;
const noSideways = (page: Page) => page.evaluate(() => {
  const phone = document.getElementById('phone')!, body = phone.querySelector('.ph-body') as HTMLElement, r = phone.getBoundingClientRect();
  const cut = [...body.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.id || e.className);
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sideways: body.scrollWidth - body.clientWidth, cut };
});
const OK = { inside: true, sideways: 0, cut: [] };
const shot = async (page: Page, name: string) => { if (process.env.K3D_SHOTS) await page.locator('#phone').screenshot({ path: `${process.env.K3D_SHOTS}/${test.info().project.name}-${name}.png`, scale: 'css' }); };
const rm = (v: number) => `RM ${v.toFixed(2)}`;

test.describe('E8a fines by touch', () => {
  test('the Wallet lists the summonses, fits the phone, and pays them one tap each', async ({ page }) => {
    test.setTimeout(180_000);
    const issues = watch(page);
    const save = JSON.parse(save2Rider('hatch', 5, 200));
    save.day = FINES.dueDays + 1;
    save.fines = [
      { kind: 'redLight', amount: FINES.redLight, day: save.day, street: 'Jalan Tun Abang Haji Openg' },
      { kind: 'oneWay', amount: FINES.oneWay, day: 0, street: 'Jalan Carpenter' },
    ];
    await openWith(page, { 'k3d.save2': JSON.stringify(save) }, './?hotspots=0');
    await startAtCar(page);
    expect(await k3d(page, () => document.body.classList.contains('touch'))).toBe(true);
    const all = FINES.redLight + FINES.oneWay * FINES.lateFactor;

    await page.locator('#btn-phone').tap();
    await expect(page.locator('#ph-app-wallet .ph-sub')).toContainText('2 summonses');
    await page.locator('#ph-app-wallet').tap();
    await expect(page.locator('#ph-summons-0')).toContainText(`Pay: red light · ${rm(FINES.redLight)}`);
    await expect(page.locator('#ph-summons-0')).toContainText(`Pay within ${FINES.dueDays} game days, or it doubles`);
    await expect(page.locator('#ph-summons-1')).toContainText(`Pay: against a one-way street · ${rm(FINES.oneWay * FINES.lateFactor)}`);
    await expect(page.locator('#ph-summons-1')).toContainText(`Jalan Carpenter · Not paid in time: doubled from ${rm(FINES.oneWay)}`);
    await expect(page.locator('#ph-summons-all')).toContainText(`Pay all · ${rm(all)}`);
    await expect(page.locator('#ph-summons-rule')).toBeVisible();
    await fits(page, ['ph-summons-0', 'ph-summons-1', 'ph-summons-all']);
    expect(await noSideways(page)).toEqual(OK);
    await shot(page, 'wallet-summonses');
    const upright = page.viewportSize()!;
    for (const size of [{ width: upright.height, height: upright.width }, { width: 375, height: 812 }, upright]) {
      await page.setViewportSize(size);
      await frames(page, 4);
      expect(await noSideways(page), `${size.width}x${size.height}`).toEqual(OK);
    }

    // one paid by a tap; then the other (with one left, the Wallet has no Pay all)
    const before = await k3d(page, (k) => k.play.money as number);
    await page.locator('#ph-summons-0').tap();
    await expect(page.locator('#ph-note')).toHaveText(`Summons paid: ${rm(FINES.redLight)}.`);
    await expect(page.locator('#ph-summons-0')).toContainText('against a one-way street');
    await expect(page.locator('#ph-summons-all')).toHaveCount(0);
    await page.locator('#ph-summons-0').tap();
    await expect(page.locator('#ph-note')).toHaveText(`Summons paid: ${rm(FINES.oneWay * FINES.lateFactor)}. Nothing more is owed.`);
    expect(await k3d(page, (k) => k.play.book.fines.length)).toBe(0);
    expect(await k3d(page, (k) => k.play.money as number)).toBeCloseTo(before - all, 2);
    await shot(page, 'wallet-paid');

    await page.locator('#phone .ph-close').tap();
    await frames(page, 30);
    expect(await overlaps(page)).toEqual([]);
    expect(issues.errors).toEqual([]);
  });
});
