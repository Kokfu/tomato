import { test, expect } from '@playwright/test';
import { seedCharacter, start } from './helpers.ts';
import { walkToTarget } from './walk-to-target.ts';

test('the visitor returns at dusk to commission a Main Bazaar picture', async ({page}) => {
  await seedCharacter(page); await page.goto('./?time=19');
  await start(page,{navigate:false});
  const nearby = async () => {
    await page.locator('#btn-phone').click();
    await page.locator('#ph-nearby').click();
  };
  await nearby();
  const commission = page.locator('#ph-meet-second-look-accept');
  await expect(commission).toHaveCount(0);
  await page.locator('#ph-meet-visitor-accept').click();
  await page.locator('#ph-meet-visitor-gate').click();
  await commission.click();
  await page.locator('#ph-meet-second-look-commission').click();
  await page.locator('#ph-meet-second-look-route').click();
  await page.waitForFunction(() => !!(window as any).__k3d.minimap.nav?.route);
  await walkToTarget(page,30);
  await nearby();
  await page.locator('#ph-meet-second-look-study').click();
  await page.locator('#ph-study-bazaar-0').click();
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.locator('#ph-meet-second-look-deliver-0').click();
  await expect(page.locator('#ph-money')).toHaveText('RM 15.00');
  // the commission is not a courier round in the Wallet
  await page.getByRole('button',{name:'Close phone'}).click();
  await page.locator('#btn-phone').click();
  await page.locator('#ph-app-wallet').click();
  await expect(page.locator('#ph-wallet [data-cat="income:stories"]')).toContainText('Stories & commissions');
  await expect(page.locator('#ph-wallet [data-cat="income:courier"]')).toHaveCount(0);
});
