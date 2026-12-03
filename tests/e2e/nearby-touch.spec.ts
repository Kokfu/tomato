import { expect, test } from '@playwright/test';
import { start } from './helpers.ts';

test('discover the Waterfront from the phone and return to see the earned stamp', async ({ page }) => {
  await start(page);
  const phone = page.getByRole('button', { name: 'Phone', exact: true });
  const nearby = page.locator('#ph-nearby');
  await phone.tap();
  await nearby.tap();
  const stop = page.locator('#ph-near-waterfront');
  await expect(stop).toContainText('Start here');
  await stop.tap();
  await page.locator('#ph-stamp').tap();
  await expect(page.locator('#ph-money')).toHaveText('RM 2.00');
  await page.getByRole('button', { name: 'Back', exact: true }).tap();
  await expect(stop).toContainText('Stamped');
  await page.locator('#ph-near-story').tap();
  await expect(page.locator('#phone')).toContainText('Accept the envelope run');
});
