import { test, expect } from '@playwright/test';
import { frames } from './helpers.ts';
import { V1, openWith, startAtCar, standByCar, k3d } from './econ-helpers.ts';
import { placeCar } from './driving-helpers.ts';

test.use({ viewport: { width:375, height:812 } });
test('parked driver accepts by touch and completes both routed stops',async ({page}) => {
  test.setTimeout(240_000);
  await openWith(page,{'k3d.save':JSON.stringify(V1)});
  await startAtCar(page);
  expect(await standByCar(page)).toBe(true);
  await expect(page.locator('#car-prompt')).toContainText('Enter Taxi');
  await page.locator('#car-prompt').tap();
  const open = async () => {
    await page.locator('#btn-phone').tap();
    await page.locator('#ph-adventure').tap();
  };
  const close = () => page.getByRole('button',{name:'Close phone'}).tap();
  await open();
  await page.locator('#adv-start').tap();
  await close();
  await expect(page.locator('#wallet-money')).toHaveText('RM 16.40');
  await open();
  await page.locator('#adv-street').tap();
  await page.screenshot({path:'reports/which-cat/06-mobile.png'});
  await page.locator('#adv-great').tap();
  const follow = async () => {
    await page.locator('#adv-gps').tap();
    await page.waitForFunction(() => {
      const nav = (window as any).__k3d.minimap.nav;
      return nav?.target.id === 'adventure-goal' && nav.mode === 'drive' && nav.route;
    });
    const stop = await k3d(page,k => k.minimap.nav.stop as {x:number;z:number});
    await placeCar(page,stop.x,stop.z,0);
    await frames(page,40);
  };
  await follow();
  await expect(page.locator('#wallet-job')).toHaveText('Spot your friend');
  await open();
  await page.locator('#adv-paifang').tap();
  await page.locator('#adv-gate').tap();
  await page.locator('#adv-china').tap();
  await follow();
  await expect(page.locator('#wallet-money')).toHaveText('RM 34.40');
  await open();
  await expect(page.locator('.adv-letter')).toContainText('by vehicle');
});

