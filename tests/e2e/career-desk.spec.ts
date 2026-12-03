import {expect,test} from '@playwright/test';
import {start} from './helpers.ts';
import {walkToTarget} from './walk-to-target.ts';

test('guide a visitor, print the first souvenir and resume the mystery',async ({page}) => {
  test.setTimeout(300000);
  page.setDefaultTimeout(15000);
  await start(page);
  const button=(id:string) => page.locator('#'+id);
  const app=async (id:string) => {await button('btn-phone').click(); await button(id).click();};
  const close=() => page.getByRole('button',{name:'Close phone'}).click();
  const stamp=async (id:string) => {await app('ph-passport'); if (await button('ph-stamps').isVisible()) await button('ph-stamps').click(); await button('ph-page-'+id).click(); await button('ph-stamp').click(); await close();};
  await stamp('waterfront');
  await app('ph-shops'); await button('ph-shop-waterfront').click();
  await button('ph-meet-guide-accept').click(); await button('ph-meet-guide-river').click();
  await button('ph-meet-guide-route').click();
  await page.waitForFunction(() => !!(window as any).__k3d.minimap.nav?.route);
  await walkToTarget(page,30);
  await stamp('bazaar');
  await app('ph-nearby'); await button('ph-meet-guide-retry-0').click();
  await button('ph-meet-guide-deliver-0').click();
  await expect(button('ph-money')).toHaveText('RM 12.00');
  await button('ph-river-ink').click();
  await expect(button('ph-river-ink')).toBeDisabled();
  await button('ph-press').click();
  await button('ph-type-bazaar').click(); await button('ph-type-waterfront').click();
  await expect(button('ph-note')).toContainText('Proof signed');
  // the river ink that was paid for shows: dark lettering on the light print
  const print=page.locator('#phone .adv-letter.studio-print').first();
  await expect(print).toHaveCSS('background-color','rgb(237, 248, 243)');
  await expect(print.locator('h2')).toHaveCSS('color','rgb(24, 48, 52)');
  await expect(print.locator('p')).toHaveCSS('color','rgb(24, 88, 88)');
  await print.screenshot({path:test.info().outputPath('river-ink.png')});
  await close(); await app('ph-nearby');
  await button('ph-meet-proof-accept').click(); await button('ph-meet-proof-ripples').click();
  await page.reload(); await start(page,{navigate:false});
  await app('ph-nearby');
  await expect(button('ph-money')).toHaveText('RM 8.00');
  await button('ph-meet-proof-route').click();
  await page.waitForFunction(() => !!(window as any).__k3d.minimap.nav?.route);
  await walkToTarget(page,20);
  await app('ph-nearby'); await button('ph-meet-proof-deliver-0').click();
  await button('ph-meet-proof-route').click();
  await page.waitForFunction(() => !!(window as any).__k3d.minimap.nav?.route);
  await walkToTarget(page,22,true);
  await app('ph-nearby'); await button('ph-meet-proof-deliver-1').click();
  await expect(button('ph-money')).toHaveText('RM 22.00');
  // both stories are told once: the desks say so, and with the cooldowns over neither is offered again
  await close(); await app('ph-shops');
  await expect(page.locator('#phone .adv-letter').filter({hasText:'River Thread Walks'})).toContainText('Completed');
  await expect(page.locator('#phone .adv-letter').filter({hasText:'Second Impression Studio'})).toContainText('Completed');
  await close();
  for (const [stop,id] of [['waterfront','guide'],['bazaar','proof']]) {
    await page.evaluate(stop => {
      const k=(window as any).__k3d, at=k.play.stops.find((s:any) => s.id===stop).at;
      k.play.book.encounters.cooldown={};
      k.player.teleport(at.x,at.z); k.tpc.snap();
    },stop);
    await page.waitForFunction(stop => (window as any).__k3d.play.meeting().here(stop),stop);
    await app('ph-nearby');
    await expect(button('ph-meet-'+id+'-accept')).toHaveCount(0);
    await close();
  }
});
