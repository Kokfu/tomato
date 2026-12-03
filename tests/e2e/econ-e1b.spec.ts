// PLAN_ECONOMY.md E1b on desktop-1920: hire and own. Hiring the starter kapcai takes the unlock fee; the meter runs
// while it is ridden and stops when the player gets off; the owned hatch costs nothing; a hire in progress and the
// hatch left behind survive a reload without charging twice; an empty wallet cannot hire; ?econ=0 and ?hire=0 take
// any vehicle for free as night 2 did. (The meter's minutes are moved on by the test so as not to wait 20 s a step;
// the meter itself then takes the money in play.)
import { test, expect } from '@playwright/test';
import { watch, start, frames } from './helpers.ts';
import { k3d, openWith, startAtCar, walletLine, rm } from './econ-helpers.ts';
import { STARTER_KAPCAI, save2With, standBy, hireState, meterTo, moneyIs } from './econ-helpers-e1b.ts';

test.describe('E1b hire and own', () => {
  test('the starter kapcai is hired for the fee; the meter runs while ridden and stops off it; the own hatch is free', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(10) });
    await startAtCar(page);

    // the prompt shows the price
    await standBy(page, { key: STARTER_KAPCAI });
    const prompt = page.locator('#car-prompt');
    await expect(prompt).toContainText('Hire this kapcai');
    await expect(prompt.locator('.price')).toHaveText('RM 2.00 + RM 0.30 a minute');

    // hired: the fee is taken, under its own category
    await page.keyboard.press('KeyE');
    await frames(page, 10);
    expect(await hireState(page)).toMatchObject({ money: 8, active: true, kind: 'kapcai', using: null, hire: { kind: 'kapcai' }, session: 2, all: 2 });
    await expect(page.locator('#wallet-money')).toHaveText('RM 8.00');

    // the meter runs while the kapcai is ridden: 10 sen once a third of a minute has gone by
    await meterTo(page, 0.3);
    await moneyIs(page, 7.9);
    await meterTo(page, 1);
    await moneyIs(page, 7.7);

    // the phone shows the meter, on the home screen and in the Vehicles app; no shader program is compiled
    const programs = await k3d(page, (k) => k.renderer.info.programs.length);
    await page.keyboard.press('KeyT');
    await expect(page.locator('#ph-hire')).toContainText('Kapcai on hire');
    await expect(page.locator('#ph-meter')).toHaveText('RM 0.30');
    await expect(page.locator('#ph-hire')).toContainText('the meter is running');
    await expect(page.locator('#ph-garage')).toContainText('On hire · RM 0.30');
    await page.locator('#ph-garage').click();
    await expect(page.locator('#ph-hire')).toBeVisible();
    await expect(page.locator('#phone .ph-note')).toContainText('Your own car costs nothing');
    await page.locator('#phone .ph-back').click();
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="spending:hire"]')).toEqual(['Vehicle hire', 'RM 2.30', 'RM 2.30']);
    await page.keyboard.press('KeyT');
    expect(await k3d(page, (k) => k.renderer.info.programs.length)).toBe(programs);

    // off the kapcai: the meter stops
    await page.keyboard.press('KeyE');
    await frames(page, 10);
    const off = await hireState(page);
    expect(off).toMatchObject({ active: false, money: 7.7, hire: { kind: 'kapcai' } });
    await page.waitForTimeout(3000);
    const later = await hireState(page);
    expect(later.money).toBe(7.7);
    expect(later.hire!.minutes).toBe(off.hire!.minutes);
    await page.keyboard.press('KeyT');
    await expect(page.locator('#ph-hire')).toContainText('stopped while you are out');
    await page.keyboard.press('KeyT');

    // back on the same kapcai: no second fee, and the meter runs on from where it stopped
    await expect(prompt).toContainText('Ride Kapcai');
    await expect(prompt.locator('.price')).toHaveCount(0);
    await page.keyboard.press('KeyE');
    await frames(page, 10);
    expect(await hireState(page)).toMatchObject({ money: 7.7, active: true, kind: 'kapcai', session: 2.3 });
    await page.keyboard.press('KeyE');
    await frames(page, 10);

    // the hatch that waits in Jalan China is the player's own: no price, no fee, no meter, and the kapcai's hire ends
    await standBy(page, { owned: 'hatch' });
    await expect(prompt).toContainText('Enter Car');
    await expect(prompt.locator('.price')).toHaveCount(0);
    await page.keyboard.press('KeyE');
    await frames(page, 10);
    const own = await hireState(page);
    expect(own).toMatchObject({ active: true, kind: 'hatch', using: 'hatch', hire: null });
    expect(own.money).toBeCloseTo(7.7, 5);
    await page.waitForTimeout(2500);
    expect((await hireState(page)).money).toBeCloseTo(7.7, 5);
    // (the kapcai stands where it was left, for hire again)
    expect(await k3d(page, (k) => k.play.parked.some((q: any) => q.drive === 'kapcai' && !q.key && !q.owned))).toBe(true);
    expect(issues.errors).toEqual([]);
  });

  test('a hire in progress and the hatch left behind survive a reload; the meter does not charge twice', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(10) });
    await startAtCar(page);
    await standBy(page, { key: STARTER_KAPCAI });
    await page.keyboard.press('KeyE');
    await frames(page, 10);
    await meterTo(page, 2.5);
    await moneyIs(page, 7.3);
    await page.keyboard.press('KeyE');
    await frames(page, 10);
    expect(await k3d(page, (k) => k.play.save())).toBe(true);
    const saved = await hireState(page);

    await page.reload();
    await start(page, { navigate: false });
    await frames(page, 30);
    const back = await hireState(page);
    expect(back).toMatchObject({ money: 7.3, active: false, kind: 'kapcai', using: null, hire: { kind: 'kapcai' }, all: 2.7 });
    expect(back.hire!.minutes).toBeCloseTo(saved.hire!.minutes, 3);
    // (the player's own hatch is put back where it was left, and free)
    await standBy(page, { owned: 'hatch' });
    await expect(page.locator('#car-prompt')).toContainText('Enter Car');
    await expect(page.locator('#car-prompt .price')).toHaveCount(0);

    // back on the kapcai: the minutes paid before the reload are not paid again; the next step is
    expect(await k3d(page, (k) => { const s = k.driving.standSpot(); if (!s) return false; k.player.teleport(s[0], s[1]); k.tpc.snap(); return true; })).toBe(true);
    await frames(page, 6);
    await page.keyboard.press('KeyE');
    await frames(page, 10);
    expect(await hireState(page)).toMatchObject({ active: true, kind: 'kapcai', money: 7.3 });
    await page.waitForTimeout(1500);
    expect((await hireState(page)).money).toBe(7.3);
    await meterTo(page, 2.66);
    await moneyIs(page, 7.2);
    expect(issues.errors).toEqual([]);
  });

  test('an empty wallet cannot hire: the vehicle stays put and the player is told the price', async ({ page }) => {
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2With(1.5) });
    await startAtCar(page);
    await standBy(page, { key: STARTER_KAPCAI });
    await expect(page.locator('#car-prompt .price')).toHaveText('RM 2.00 + RM 0.30 a minute');
    await page.keyboard.press('KeyE');
    await frames(page, 10);
    expect(await hireState(page)).toMatchObject({ money: 1.5, active: false, kind: 'hatch', using: 'hatch', hire: null, session: 0 });
    await expect(page.locator('#toast')).toContainText(`costs RM 2.00; you have ${rm(1.5)}`);
    expect(issues.errors).toEqual([]);
  });

  for (const url of ['./?econ=0', './?hire=0']) {
    test(`${url.slice(3)}: any parked vehicle is taken for free, as in night 2`, async ({ page }) => {
      const issues = watch(page);
      await openWith(page, {}, url);
      await startAtCar(page);
      await standBy(page, { key: STARTER_KAPCAI });
      await expect(page.locator('#car-prompt')).toContainText('Ride Kapcai');
      await expect(page.locator('#car-prompt .price')).toHaveCount(0);
      await page.keyboard.press('KeyE');
      await frames(page, 10);
      expect(await hireState(page)).toMatchObject({ money: 0, active: true, kind: 'kapcai', session: 0 });
      await page.waitForTimeout(1500);
      expect((await hireState(page)).money).toBe(0);
      expect(issues.errors).toEqual([]);
    });
  }
});
