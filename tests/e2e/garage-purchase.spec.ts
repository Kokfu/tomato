import { expect, test } from '@playwright/test';
import { start } from './helpers.ts';
import { openWith, startAtCar } from './econ-helpers.ts';
import { save2With, standBy, STARTER_KAPCAI } from './econ-helpers-e1b.ts';

test('converting an existing hire to ownership costs the listed price once', async ({page}) => {
  await openWith(page,{'k3d.save2':save2With(200)});
  await startAtCar(page);
  await standBy(page,{key:STARTER_KAPCAI});
  await page.keyboard.press('KeyE');
  const garage = async () => {
    await page.locator('#btn-phone').click();
    await page.locator('#ph-garage').click();
  };
  await garage();
  await page.locator('#ph-buy-hire').click();
  await expect(page.locator('#ph-money')).toHaveText('RM 198.00');
  await page.locator('#ph-keep-hire').click();
  await page.locator('#ph-buy-hire').click();
  // a step of the hire meter changes the figures and leaves the confirmation where it is
  await page.evaluate(() => { (window as any).__k3d.play.book.hire.minutes = 0.4; });
  await expect(page.locator('#ph-money')).toHaveText('RM 197.90');
  await expect(page.locator('#ph-meter')).toHaveText('RM 0.10');
  await expect(page.locator('#ph-confirm-hire')).toBeVisible();
  await page.locator('#ph-confirm-hire').click();
  await expect(page.locator('#ph-money')).toHaveText('RM 117.90');
  await expect(page.locator('#ph-owned-kapcai-owned')).toContainText('Current vehicle');
  await expect(page.locator('#ph-buy-hire')).toHaveCount(0);
  await page.reload(); await start(page,{navigate:false});
  await garage();
  await expect(page.locator('#ph-money')).toHaveText('RM 117.90');
  await expect(page.locator('#ph-owned-kapcai-owned')).toBeVisible();
  await page.locator('#ph-owned-hatch').click();
  await page.waitForFunction(() => (window as any).__k3d.minimap.nav?.target.id === 'owned-hatch');
});
