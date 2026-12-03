import { walkToTarget } from './walk-to-target.ts';
import { test, expect } from '@playwright/test';
import { frames, manifest, start } from './helpers.ts';
import { k3d, loadAt, standByCar } from './econ-helpers.ts';
import { CAT_COLUMN } from '../../src/world/district/padungan.ts';
import { placeCar } from './driving-helpers.ts';
import { stamps } from '../../src/play/passport.ts';

test('stamp the promenade, walk to Main Bazaar, and resume the book',async ({page}) => {
  test.setTimeout(180000);
  await start(page);
  const phone = () => page.locator('#btn-phone').click();
  const close = () => page.getByRole('button',{name:'Close phone'}).click();
  const book = async () => { await phone(); await page.locator('#ph-passport').click(); };
  await book();
  await page.locator('#ph-page-waterfront').click();
  await page.locator('#ph-stamp').click();
  await expect(page.locator('#ph-money')).toHaveText('RM 2.00');
  const fold = async () => {
    await page.locator('#ph-verse').click();
    await page.locator('#ph-fold-0').click();
  };
  await fold();
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.locator('#ph-stamps').click();
  await page.locator('#ph-page-bazaar').click();
  await page.locator('#ph-stamp-route').click();
  await page.waitForFunction(() => !!(window as any).__k3d.minimap.nav?.route);
  await walkToTarget(page,30);
  await book();
  await expect(page.locator('#ph-stamp')).toBeVisible();
  await page.locator('#ph-stamp').click();
  await expect(page.locator('#ph-money')).toHaveText('RM 4.00');
  await page.screenshot({path:'reports/gameplay-02/bazaar-stamp.png'});
  await fold();
  await page.reload();
  await start(page,{navigate:false});
  await book();
  await expect(page.locator('#ph-page-bazaar')).toContainText('Stamped');
  await expect(page.locator('#ph-money')).toHaveText('RM 4.00');
  await close();
  await loadAt(page,CAT_COLUMN.x+9,CAT_COLUMN.z);
  await book();
  await page.locator('#ph-page-column').click();
  await page.locator('#ph-stamp').click();
  await page.locator('#ph-answer-0').click();
  await expect(page.locator('#ph-note')).toContainText('Look again');
  await page.locator('#ph-answer-1').click();
  await expect(page.locator('.passport-page')).toContainText('1 / 2');
  await fold();
  await expect(page.locator('.passport-page')).toContainText('The river borrows a strip of sky.');
  await expect(page.locator('.passport-page p')).toHaveCount(3);
  await page.screenshot({path:'reports/gameplay-02/postcard.png'});
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await page.locator('#ph-copy-verse').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Four cats keep the last word');
  await page.locator('#ph-fold-1').click();
  await page.locator('#ph-verse-discard').click();
  await expect(page.locator('#ph-copy-verse')).toBeVisible();
});

test('find the car and collect the remaining street stamps from routed parking stops',async ({page}) => {
  test.setTimeout(240000);
  await start(page);
  const open = async () => { await page.locator('#btn-phone').click(); await page.locator('#ph-passport').click(); };
  await open();
  await page.locator('#ph-page-waterfront').click();
  await page.locator('#ph-stamp').click();
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.locator('#ph-garage').click();
  await page.locator('#ph-find-vehicle').click();
  await page.waitForFunction(() => (window as any).__k3d.minimap.nav?.target.id === 'parked-vehicle' && !!(window as any).__k3d.minimap.nav.route);
  expect(await standByCar(page)).toBe(true);
  await frames(page,4);
  await page.keyboard.press('KeyE');
  expect(await k3d(page,k => k.driving.active)).toBe(true);
  for (const s of stamps(manifest.spawn).slice(1)) {
    await open();
    await page.locator('#ph-stamps').click();
    await page.locator('#ph-page-'+s.id).click();
    if (await page.locator('#ph-stamp-route').count()) {
      await page.locator('#ph-stamp-route').click();
      await page.waitForFunction(id => {
        const n = (window as any).__k3d.minimap.nav;
        return n?.mode === 'drive' && n.target.id === 'passport-'+id && n.route && n.stop;
      },s.id);
      const stop = await k3d(page,k => k.minimap.nav.stop);
      await placeCar(page,stop.x,stop.z,0);
      await page.waitForFunction(({x,z}) => (window as any).__k3d.world.chunks.isReady(x,z),stop);
      await open();
    }
    await page.locator('#ph-stamp').click();
    if (s.observation) await page.getByRole('button',{name:s.observation.answer,exact:true}).click();
    await page.getByRole('button',{name:'Close phone'}).click();
  }
  await page.reload();
  await start(page,{navigate:false});
  await open();
  await expect(page.locator('.passport-page')).toContainText('Kuching Explorer');
  await expect(page.locator('.passport-page')).toContainText('City of Cats');
  await expect(page.locator('#ph-money')).toHaveText('RM 10.00');
});
