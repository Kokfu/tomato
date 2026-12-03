import {test,expect} from '@playwright/test';
import {openWith,startAtCar,standByCar,k3d,V1} from './econ-helpers.ts';
import {frames,start} from './helpers.ts';
import {CHINA} from '../../src/v5/geo.ts';
import {driveRoute} from './driving-helpers.ts';

for (const kind of ['taxi','delivery'] as const) {
  test('drive the three Jalan China stops · '+kind,async ({page}) => {
    const save={...V1,vehicle:{...V1.vehicle,damage:0}};
    await openWith(page,{'k3d.save':JSON.stringify(save)});
    await startAtCar(page);
    expect(await standByCar(page)).toBe(true);
    await frames(page,6); await page.keyboard.press('KeyE');
    await page.keyboard.press('KeyT'); await page.locator('#ph-app-jobs').click();
    await page.locator('#ph-'+kind).click();
    if (kind === 'taxi') await expect(page.locator('.ph-offer').filter({hasText:'Inez'})).toHaveCount(1);
    await expect(page.locator('.ph-offer').filter({hasText:'middle frontage'})).toContainText('Once a day');
    await page.locator('.ph-offer').filter({hasText:'middle frontage'}).click();
    await page.evaluate(() => { const w=window as any; w.__round=w.__k3d.play.offersShown.find((o:any) => o.starter); });
    // The first stop is at s=75, in the gap between two offset parked rows: the blind test driver clips a parked car if
    // it has to end there. s=80 is well inside the 14 m arrival reach.
    for (const [index,along] of [80,42,9].entries()) {
      const result=await driveRoute(page,[CHINA.toWorld(along,0)],{speed:4,tolerance:2,speedup:2});
      expect(result.reached).toBe(true);
      await frames(page,35);
      const state=await k3d(page,k => ({stage:k.play.job?.stage,first:k.play.job?.firstDone,paid:k.play.paid.length}));
      if (index === 0) expect(state.stage).toBe('dropoff');
      if (index === 1) expect(state.first).toBe(true);
      expect(state.paid).toBe(index === 2 ? 1 : 0);
    }
    const paid=await k3d(page,k => k.play.money);
    // once a day for each kind: gone from this list (the offer just finished cannot be taken again), still on the other
    const other=kind === 'taxi' ? 'delivery' : 'taxi';
    const rounds=(k:string) => page.evaluate(async k => (await (window as any).__k3d.play.offers(k)).filter((o:any) => o.starter).length,k);
    expect(await rounds(kind)).toBe(0);
    expect(await rounds(other)).toBe(1);
    expect(await page.evaluate(() => { const w=window as any; w.__k3d.play.accept(w.__round); return w.__k3d.play.job; })).toBeNull();
    if (kind === 'taxi') {
      // a fare taken after leaving the taxi says why nothing happens
      await page.keyboard.press('KeyE'); await frames(page,10);
      await page.evaluate(() => { const w=window as any; w.__k3d.play.accept({...w.__round,starter:false}); });
      await expect(page.locator('#toast')).toContainText('Get back into the taxi');
      expect(await k3d(page,k => k.play.job)).toBeNull();
    }
    await page.reload(); await start(page,{navigate:false});
    await page.waitForFunction(() => (window as any).__k3d.driving.placed);
    expect(await k3d(page,k => k.play.money)).toBe(paid);
    expect(await k3d(page,k => k.play.job)).toBeNull();
    expect(await rounds(kind)).toBe(0);
    // the next Malaysia day it is offered again
    await page.evaluate(k => { (window as any).__k3d.play.book.trials['lane:'+k]-=1; },kind);
    expect(await rounds(kind)).toBe(1);
  });
}
