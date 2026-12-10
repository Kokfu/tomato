// PLAN_ECONOMY.md E6b: the photo hunt (desktop, keyboard and mouse). The phone's Camera app shows the album (none of the
// public landmarks photographed yet), the sets and the nearest landmarks to go and find; "Open the camera" lays the
// viewfinder over the game. On foot at Tua Pek Kong Temple: from behind the row north of it the shutter is refused (a
// building in the way); from the open street east of it the photo is collected and paid RM 5, in the Wallet under
// Photographs; a second shot pays nothing; the album survives a reload (a save from before E6b had none). At night the
// last museum completes the museums set (its bonus) and counts as a night shot. The shutter button and C both take the
// photo; the close button shuts the viewfinder; `?photo=0` has no Camera app.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { frames, start, watch } from './helpers.ts';
import { k3d, openWith, rm, walletLine } from './econ-helpers.ts';
import { CHM, ECON, TPK, VALID, BEHIND, aimFrom, album, landmarkAt, money, save2Walker } from './econ-e6b-helpers.ts';

async function openCamera(page: Page): Promise<void> {
  await page.keyboard.press('KeyT');
  await page.locator('#ph-app-camera').click();
  await expect(page.locator('#phone .ph-title')).toHaveText('Camera');
}

/** The number of public landmarks the game has (the album's total). */
const total = (page: Page): Promise<number> => k3d(page, (k) => k.play.photoDesk.targets().length);

test.describe('E6b the photo hunt', () => {
  test('Done when: from behind a building the shot is refused; from a valid place it pays once; a second shot pays nothing; the album survives a reload', async ({ page }) => {
    test.setTimeout(240_000);
    const issues = watch(page);
    await openWith(page, { 'k3d.save2': save2Walker(20) }, './?hotspots=0');
    await start(page, { navigate: false });
    await k3d(page, (k) => { k.setTime(12); k.setRain('off'); k.play.invited = true; /* (the one-time Nearby activities invitation would cover the shot's toast) */ });
    const n = await total(page);
    expect(n).toBeGreaterThanOrEqual(25);

    // the Camera app: nothing photographed yet (the save is from before E6b), the sets, the nearest landmarks, the rule
    await openCamera(page);
    await expect(page.locator('#ph-camera-sum')).toHaveText(`0 of ${n} landmarks photographed`);
    await expect(page.locator('#ph-set-oldtown')).toContainText(`The old town0 of 8 · ${rm(ECON.photo.setBonus)} bonus`);
    await expect(page.locator('#ph-set-night')).toContainText(`Kuching by night0 of ${ECON.photo.nightShots} · ${rm(ECON.photo.smallSetBonus)} bonus`);
    expect(await page.locator('[id^="ph-snap-"]').count()).toBe(5);
    await expect(page.locator('#ph-camera-rule')).toContainText(`${rm(ECON.photo.landmark)} a landmark, the first time it is photographed`);
    await expect(page.locator('#ph-camera-rule')).toContainText('Close enough, in frame and not behind a building.');
    await page.locator('#ph-shoot').click();
    await expect(page.locator('#phone')).toBeHidden();
    await expect(page.locator('#viewfinder')).toBeVisible();
    await expect(page.locator('#vf-count')).toHaveText(`0/${n}`);

    // behind the row north of the temple: framed and in its band, but a building is in the way
    const tpk = await landmarkAt(page, TPK.id);
    await aimFrom(page, BEHIND.x, BEHIND.z, tpk.x, tpk.z);
    await expect(page.locator('#vf-subject')).toHaveText(/^Tua Pek Kong Temple · \d+ m$/);
    const before = await money(page);
    await page.keyboard.press('KeyC');
    await expect(page.locator('#toast')).toHaveText('Tua Pek Kong Temple is behind a building from here: find a clear view.');
    expect(await money(page)).toBe(before);
    expect((await album(page)).shots).toEqual([]);

    // on the open street east of it: collected, RM 5
    await aimFrom(page, VALID.x, VALID.z, tpk.x, tpk.z);
    await page.keyboard.press('KeyC');
    await expect(page.locator('#toast')).toHaveText(`Photo of Tua Pek Kong Temple: +${rm(ECON.photo.landmark)}. 1 of ${n} in the album.`);
    expect(await money(page)).toBeCloseTo(before + ECON.photo.landmark, 5);
    expect((await album(page)).shots).toEqual([TPK.id]);
    await expect(page.locator('#vf-count')).toHaveText(`1/${n}`);
    await expect(page.locator('#vf-subject')).toHaveText(/^Tua Pek Kong Temple · \d+ m · in the album$/);
    await page.screenshot({ path: 'docs/economy/e6/shots/desktop-1920-viewfinder.png' });

    // the second shot: nothing paid (the shutter button with the mouse this time)
    await page.locator('#vf-shutter').click();
    await expect(page.locator('#toast')).toHaveText('Tua Pek Kong Temple is already in the album: nothing paid.');
    expect(await money(page)).toBeCloseTo(before + ECON.photo.landmark, 5);
    // the close button
    await page.locator('#vf-close').click();
    await expect(page.locator('#viewfinder')).toBeHidden();

    // the Wallet: Photographs
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-wallet').click();
    expect(await walletLine(page, '[data-cat="income:photo"]')).toEqual(['Photographs', rm(ECON.photo.landmark), rm(ECON.photo.landmark)]);
    await page.keyboard.press('KeyT');

    // a reload: the album is kept, the temple pays nothing again
    const stored = JSON.parse((await page.evaluate(() => localStorage.getItem('k3d.save2')))!);
    expect(stored.album).toEqual({ shots: [TPK.id], night: [], rain: [], sets: [] });
    expect(issues.errors).toEqual([]);
    await page.reload();
    await start(page, { navigate: false });
    issues.errors.length = 0; // (the reload aborts the requests in flight)
    await k3d(page, (k) => { k.setTime(12); k.setRain('off'); k.play.invited = true; /* (the one-time Nearby activities invitation would cover the shot's toast) */ });
    expect((await album(page)).shots).toEqual([TPK.id]);
    await openCamera(page);
    await expect(page.locator('#ph-camera-sum')).toHaveText(`1 of ${n} landmarks photographed`);
    await expect(page.locator(`#ph-snap-${TPK.id}`)).toHaveCount(0);
    await page.locator('#ph-shoot').click();
    await aimFrom(page, VALID.x, VALID.z, tpk.x, tpk.z);
    const after = await money(page);
    await page.keyboard.press('KeyC');
    await expect(page.locator('#toast')).toHaveText('Tua Pek Kong Temple is already in the album: nothing paid.');
    expect(await money(page)).toBe(after);
    expect(issues.errors).toEqual([]);
  });

  test('at night the last museum completes the museums set (its bonus) and counts toward the night set; nothing in frame says so', async ({ page }) => {
    test.setTimeout(200_000);
    const issues = watch(page);
    const three = ['borneo-cultures-museum', 'sarawak-museum', 'textile-museum'];
    await openWith(page, { 'k3d.save2': save2Walker(20, { shots: three, night: [], rain: [], sets: [] }) }, './?hotspots=0');
    await start(page, { navigate: false });
    await k3d(page, (k) => { k.setTime(21); k.setRain('off'); k.play.invited = true; });
    await openCamera(page);
    await expect(page.locator('#ph-set-museums')).toContainText('The museums3 of 4');
    await page.locator('#ph-shoot').click();
    const chm = await landmarkAt(page, CHM.id);
    // looking away from it: nothing in frame
    await aimFrom(page, CHM.at.x, CHM.at.z, CHM.at.x + (CHM.at.x - chm.x), CHM.at.z + (CHM.at.z - chm.z));
    const before = await money(page);
    await page.keyboard.press('KeyC');
    await expect(page.locator('#toast')).toHaveText('No landmark in frame. Aim at one of the city’s landmarks.');
    await aimFrom(page, CHM.at.x, CHM.at.z, chm.x, chm.z);
    await page.keyboard.press('KeyC');
    await expect(page.locator('#toast')).toHaveText(`Photo of Chinese History Museum: +${rm(ECON.photo.landmark)}. 4 of ${await total(page)} in the album. A night shot: 1 of ${ECON.photo.nightShots} for Kuching by night. The museums complete: ${rm(ECON.photo.setBonus)} bonus.`);
    expect(await money(page)).toBeCloseTo(before + ECON.photo.landmark + ECON.photo.setBonus, 5);
    expect(await album(page)).toEqual({ shots: [...three, CHM.id], night: [CHM.id], rain: [], sets: ['museums'] });
    await page.keyboard.press('KeyT');
    await page.locator('#ph-app-camera').click();
    await expect(page.locator('#ph-set-museums')).toHaveClass(/done/);
    await expect(page.locator('#ph-set-museums')).toContainText(`4 of 4 · ${rm(ECON.photo.setBonus)} paid`);
    await expect(page.locator('#ph-set-night')).toContainText(`1 of ${ECON.photo.nightShots}`);
    expect(issues.errors).toEqual([]);
  });

  test('?photo=0 has no Camera app and no viewfinder; ?econ=0 neither', async ({ page }) => {
    test.setTimeout(150_000);
    for (const url of ['./?photo=0', './?econ=0']) {
      await openWith(page, {}, url);
      await start(page, { navigate: false });
      await page.keyboard.press('KeyT');
      await expect(page.locator('#phone')).toBeVisible();
      await expect(page.locator('#ph-app-camera')).toHaveCount(0);
      await expect(page.locator('#viewfinder')).toHaveCount(0);
      expect(await k3d(page, (k) => k.play.photoDesk)).toBeNull();
      await page.keyboard.press('KeyT');
      await frames(page, 2);
    }
  });
});
