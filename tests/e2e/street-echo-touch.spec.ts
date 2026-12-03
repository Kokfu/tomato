import { expect, test } from '@playwright/test';
import { start } from './helpers.ts';

test('watch, tap and replay the Waterfront call', async ({page}) => {
  await start(page);
  for (const id of ['btn-phone','ph-nearby','ph-echo']) await page.locator('#'+id).tap();
  const play = async () => {
    await page.locator('#ph-echo-listen').tap();
    const hit=page.locator('#ph-echo-tap');
    await expect(hit).toBeEnabled();
    const rect=(await hit.boundingBox())!;
    const start=performance.now();
    for (const at of [0,400,1200,1600]) {
      await page.waitForTimeout(Math.max(0,start+at-performance.now()));
      await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
    }
  };
  await play();
  await expect(page.locator('#ph-note')).toContainText('Echo collected');
  await play();
  await expect(page.locator('#ph-money')).toHaveText('RM 3.00');
});
