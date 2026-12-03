import {test,expect} from '@playwright/test';
import {start} from './helpers.ts';

test('read the first career unlock and accept or cancel a guide commission by touch',async ({page}) => {
  await start(page);
  const tap = (id:string) => page.locator('#'+id).tap();
  await tap('btn-phone'); await tap('ph-profile');
  await expect(page.locator('#phone')).toContainText('Finish two taxi fares');
  await page.getByRole('button',{name:'Back',exact:true}).tap();
  await tap('ph-shops'); await tap('ph-shop-waterfront'); await tap('ph-meet-guide-accept');
  await tap('ph-meet-guide-joinery'); await tap('ph-meet-guide-cancel');
  await expect(page.locator('#ph-money')).toHaveText('RM 0.00');
  await expect(page.locator('#ph-meet-guide-accept')).toHaveCount(0);
});
