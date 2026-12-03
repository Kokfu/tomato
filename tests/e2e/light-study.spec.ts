import { expect, test } from '@playwright/test';
import { start } from './helpers.ts';
import { walkToTarget } from './walk-to-target.ts';

test('compose and copy two observations from the promenade and shophouses',async ({page,context}) => {
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  await start(page);
  const book = async () => {
    for (const id of ['btn-phone','ph-nearby','ph-studies']) await page.locator('#'+id).click();
  };
  await book();
  await page.locator('#ph-study-waterfront-0').click();
  await page.locator('#ph-study-waterfront-0').click();
  await expect(page.locator('#ph-money')).toHaveText('RM 5.00');
  await page.locator('#ph-view-bazaar').click();
  await page.waitForFunction(() => !!(window as any).__k3d.minimap.nav?.route);
  await walkToTarget(page,30);
  await book();
  await page.locator('#ph-study-bazaar-1').click();
  await page.reload(); await start(page,{navigate:false});
  await book();
  await page.locator('#ph-copy-study').click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('Kuching Waterfront');
  expect(text).toContain('shopping list');
  expect(text).not.toContain('RM');
  await expect(page.locator('#ph-money')).toHaveText('RM 10.00');
});
