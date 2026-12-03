import { test, expect } from '@playwright/test';
import { start, frames } from './helpers.ts';
import { k3d, standByCar } from './econ-helpers.ts';
import { driveRoute } from './driving-helpers.ts';
import { CHINA } from '../../src/v5/geo.ts';

test('drive a laksa order from Jalan China and keep the payment after reload',async ({page}) => {
  test.setTimeout(900000);
  await start(page);
  await page.waitForFunction(() => (window as any).__k3d.driving.placed);
  await k3d(page,k => k.play.seed(20261126));
  expect(await standByCar(page)).toBe(true);
  await frames(page,4);
  await page.keyboard.press('KeyE');
  await page.keyboard.press('KeyT');
  await page.locator('#ph-app-jobs').click();
  await page.locator('#ph-delivery').click();
  await page.locator('#ph-soup').click();
  await page.locator('.ph-offer').first().click();
  const fare = await k3d(page,k => k.play.job.offer.fare as number);
  const lane = [[60,0],[30,0],[-4.5,0],[-3.5,8],[-3,14]].map(([s,o]) => CHINA.toWorld(s,o));
  expect((await driveRoute(page,lane,{speed:6,speedup:3,maxSeconds:120})).reached).toBe(true);
  for (const stage of ['pickup','dropoff']) {
    for (let i=0;i<8;i++) {
      if (await k3d(page,k => k.play.job?.stage) !== stage) break;
      await page.waitForFunction(() => !!(window as any).__k3d.minimap.nav?.route);
      const points = await k3d(page,k => {
        const coords = k.minimap.nav.route.points, car = k.driving.car;
        const route: [number,number][] = [];
        let nearest = 0, best = Infinity;
        for (let j=0;j<coords.length;j+=2) {
          const dist = Math.hypot(coords[j]-car.x,coords[j+1]-car.z);
          if (dist<best) { best=dist; nearest=route.length; }
          route.push([coords[j],coords[j+1]]);
        }
        return route.slice(nearest+1);
      });
      if (points.length) expect((await driveRoute(page,points,{speed:9,speedup:3,tolerance:6,maxSeconds:420})).everInWater).toBe(false);
      await frames(page,25);
    }
    expect(await k3d(page,k => k.play.job?.stage)).not.toBe(stage);
  }
  const paid = await k3d(page,k => k.play.paid);
  expect(paid).toHaveLength(1);
  expect([fare, Math.round((fare+Math.round(fare*.4*10)/10)*10)/10]).toContain(paid[0].total);
  await page.reload();
  await start(page,{navigate:false});
  await expect(page.locator('#wallet-money')).toHaveText('RM '+paid[0].total.toFixed(2));
});
