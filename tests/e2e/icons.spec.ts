import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch, start, teleport, waitChunks, seedCharacter, frames } from './helpers.ts';

// Kuching icons Q1-Q3 in the default game (flag `icons`): the bronze crocodiles on the waterfront with their show-time
// water jets, the banana fritter cart on Carpenter Street that opens 13:00-15:00 and shuts in heavy rain, and the
// Great Cat's festival outfits. An automated browser's date is 2026-11-28 (no festival); `?catOutfit=` forces one.

/** Find an object by name in the loaded chunks or the street section. */
const probe = (page: Page, name: string) => page.evaluate((name) => {
  const k = (window as any).__k3d;
  let hit: any = null;
  for (const root of [k.world.chunks.group, k.v5?.scene?.group]) root?.traverse((o: any) => { if (!hit && o.name === name) hit = o; });
  return hit ? { visible: hit.visible, tris: hit.userData?.triangles ?? 0, children: hit.children?.length ?? 0 } : null;
}, name);

const open = async (page: Page, query: string) => { await seedCharacter(page); await page.goto(`./${query}`); await start(page, { navigate: false }); };

test.describe('Kuching icons Q1-Q3', () => {
  test('Q1: the bronze crocodiles stand on the waterfront, block a walker, and spout water only during the show', async ({ page }) => {
    const issues = watch(page);
    await start(page);
    await teleport(page, 300, -40);
    await waitChunks(page);
    const day = await probe(page, 'bronze-crocodiles');
    expect(day).not.toBeNull();
    expect(day!.tris).toBeGreaterThan(400);
    const jets = () => probe(page, 'bronze-crocodiles-jets');
    expect((await jets())!.visible).toBe(false); // 09:40
    const solid = await page.evaluate(() => {
      const c = (window as any).__k3d.world.collision, at = (x: number, z: number) => c.insideBuilding(x, z, c.groundAt(x, z, 1e6).h + 0.5);
      return { plinth: at(305.19, -52.92), walk: at(306.8, -47) };
    });
    expect(solid.plinth).toBe(true);
    expect(solid.walk).toBe(false);
    await page.evaluate(() => (window as any).__k3d.setTime(20.6));
    await frames(page, 3);
    expect((await jets())!.visible).toBe(true);
    await page.evaluate(() => (window as any).__k3d.setTime(20.8));
    await frames(page, 3);
    expect((await jets())!.visible).toBe(false);
    expect(issues.errors).toEqual([]);
  });

  test('Q2: the fritter cart opens 13:00-15:00 with a vendor and a queue, and shuts outside those hours and in heavy rain', async ({ page }) => {
    const issues = watch(page);
    await start(page);
    await teleport(page, 121, 4);
    await waitChunks(page);
    await page.waitForFunction(() => { const l = (window as any).__k3d.life; return !l || (l.active && l.render.walkerTriangles > 0); }, null, { timeout: 60_000 });
    const state = async () => ({ open: (await probe(page, 'fritter-cart-open'))?.visible, shut: (await probe(page, 'fritter-cart-shut'))?.visible, queue: await page.evaluate(() => (window as any).__k3d.life?.queue.length ?? -1) });
    expect(await state()).toEqual({ open: false, shut: true, queue: 0 }); // 09:40
    await page.evaluate(() => (window as any).__k3d.setTime(14));
    await frames(page, 4);
    expect(await state()).toEqual({ open: true, shut: false, queue: 4 });
    await page.evaluate(() => (window as any).__k3d.setRain('on', 1));
    await frames(page, 4);
    expect(await state()).toEqual({ open: false, shut: true, queue: 0 });
    await page.evaluate(() => { const k = (window as any).__k3d; k.setRain('off', 0); k.setTime(15.2); });
    await frames(page, 4);
    expect(await state()).toEqual({ open: false, shut: true, queue: 0 });
    expect(issues.errors).toEqual([]);
  });

  test('Q3: the Great Cat wears the outfit of the date, and a sari and lights at Deepavali; ?icons=0 is the plain cat and the old cart', async ({ page }) => {
    const issues = watch(page);
    const cat = async (query: string) => {
      await open(page, query);
      await teleport(page, 1585, 553);
      await waitChunks(page);
      return probe(page, 'padungan-paifang');
    };
    const plain = await cat('');
    const raya = await cat('?date=2026-03-20');
    expect(plain).not.toBeNull();
    expect(raya!.tris).toBeGreaterThan(plain!.tris + 200);
    const lit = await cat('?catOutfit=deepavali');
    expect(lit!.tris).toBeGreaterThan(plain!.tris + 500); // round 2: the sari
    expect(await probe(page, 'great-cat-lights')).not.toBeNull();
    const off = await cat('?icons=0&date=2026-03-20');
    expect(off!.tris).toBe(plain!.tris);
    expect(await probe(page, 'great-cat-lights')).toBeNull();
    await teleport(page, 121, 4);
    await waitChunks(page);
    expect(await probe(page, 'fritter-cart-open')).toBeNull();
    expect(issues.errors).toEqual([]);
  });

  test('round 2: smoke haze from the date (thick, yellow-grey fog), off with ?smokeHaze=0; the Deepavali sari by date', async ({ page }) => {
    const issues = watch(page);
    const sky = () => page.evaluate(() => {
      const k = (window as any).__k3d, f = k.world.scene.fog;
      return { smoke: k.world.smoke, density: f.density, r: f.color.r, b: f.color.b };
    });
    await open(page, '?date=2026-08-22');
    const hazy = await sky();
    expect(hazy.smoke).toBe(1);
    expect(hazy.b).toBeLessThan(hazy.r * 0.9); // yellow-grey, not blue-white
    await page.evaluate(() => (window as any).__k3d.world.setSmoke(0));
    const clear = await sky();
    expect(hazy.density).toBeGreaterThan(clear.density * 2);
    await open(page, '?date=2026-08-22&smokeHaze=0');
    const forcedOff = await sky();
    expect(forcedOff.smoke).toBe(0);
    expect(forcedOff.density).toBeCloseTo(clear.density, 6);
    await open(page, '');
    expect((await sky()).smoke).toBe(0); // the fixed test date, 28 Nov
    await open(page, '?date=2025-10-09');
    await teleport(page, 1585, 553);
    await waitChunks(page);
    const sari = await probe(page, 'padungan-paifang');
    expect(sari!.tris).toBeGreaterThan(1470 + 500);
    expect(await probe(page, 'great-cat-lights')).not.toBeNull();
    expect(issues.errors).toEqual([]);
  });
});
