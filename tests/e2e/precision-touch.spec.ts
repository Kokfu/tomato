import { test, expect } from '@playwright/test';
import { start } from './helpers.ts';
import { driveRoute } from './driving-helpers.ts';
import { CHINA } from '../../src/v5/geo.ts';

test('enter the starter car, drive a precision stop and reload the record', async ({ page }) => {
  await start(page);
  await page.locator('#btn-pause').tap();
  await page.locator('#pause-drive').tap();
  await page.locator('#car-prompt').tap();
  const open = async () => {
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-nearby').tap();
  };
  await open();
  await page.locator('#ph-precision').tap();
  expect((await driveRoute(page,[CHINA.toWorld(60,0),CHINA.toWorld(25,0)],{speed:5,tolerance:2})).reached).toBe(true);
  await page.waitForFunction(() => Number.isFinite((window as any).__k3d.play.book.trials.precision));
  await open();
  await expect(page.locator('#phone')).toContainText('Personal best');
  await expect(page.locator('#phone')).toContainText('alignment');
  await page.reload();
  await start(page,{navigate:false});
  await open();
  await expect(page.locator('#phone')).toContainText('Personal best');
});
