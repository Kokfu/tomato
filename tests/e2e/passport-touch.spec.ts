import { test, expect } from '@playwright/test';
import { start } from './helpers.ts';

test('tap a first stamp and choose a spill-free order',async ({page}) => {
  await start(page);
  await page.locator('#btn-phone').tap();
  await page.locator('#ph-passport').tap();
  await page.locator('#ph-page-waterfront').tap();
  await page.locator('#ph-stamp').tap();
  await expect(page.locator('#ph-money')).toHaveText('RM 2.00');
  await page.screenshot({path:'reports/gameplay-02/phone-'+page.viewportSize()!.width+'.png'});
  await page.locator('#ph-verse').tap();
  await page.locator('#ph-fold-1').tap();
  await expect(page.locator('#phone')).toContainText('1 / 3 lines folded');
  await page.locator('#ph-verse-discard').tap();
  await expect(page.locator('#phone')).toContainText('0 / 3 lines folded');
  await page.getByRole('button',{name:'Back',exact:true}).tap();
  await page.getByRole('button',{name:'Back',exact:true}).tap();
  await page.locator('#ph-app-jobs').tap();
  await page.locator('#ph-delivery').tap();
  await page.locator('#ph-soup').tap();
  await expect(page.locator('#ph-soup')).toHaveAttribute('aria-pressed','true');
  await page.locator('.ph-offer').first().tap();
  await page.locator('#btn-phone').tap();
  await expect(page.locator('#ph-job')).toContainText('Laksa delivery');
  await page.locator('#ph-cancel').tap();
  await expect(page.locator('#ph-job')).toHaveCount(0);
});
