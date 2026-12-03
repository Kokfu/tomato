import { expect, test } from '@playwright/test';
import { start, seedCharacter } from './helpers.ts';
import { walkToTarget } from './walk-to-target.ts';

test('give directions, carry a sketchbook in the rain and walk back with fritters', async ({ page }) => {
  await seedCharacter(page);
  await page.goto('./?rain=on');
  await start(page,{navigate:false});
  const open = async () => {
    await page.locator('#btn-phone').click();
    await page.locator('#ph-nearby').click();
  };
  const choose = (action: string) => page.locator('#ph-meet-'+action).click();
  await open();
  await choose('visitor-accept');
  await choose('visitor-column');
  await expect(page.locator('#ph-note')).toContainText('another one');
  await choose('visitor-gate');
  await choose('rain-accept');
  await choose('rain-carry');
  await choose('rain-route');
  await page.waitForFunction(() => !!(window as any).__k3d.minimap.nav?.route);
  await walkToTarget(page,30);
  await open();
  await choose('rain-deliver-0');
  await choose('fritters-accept');
  await choose('fritters-one');
  await choose('fritters-route');
  await page.waitForFunction(() => !!(window as any).__k3d.minimap.nav?.route);
  await walkToTarget(page,20);
  await open();
  await choose('fritters-deliver-0');
  await expect(page.locator('#ph-money')).toHaveText('RM 12.00');
  await page.reload();
  await start(page,{navigate:false});
  await open();
  await expect(page.locator('#ph-money')).toHaveText('RM 12.00');
  await expect(page.locator('#ph-meet-visitor-accept')).toHaveCount(0);
});
