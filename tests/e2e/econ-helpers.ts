// PLAN_ECONOMY.md E0: helpers shared by the economy specs (desktop and touch).
import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { seedCharacter, start } from './helpers.ts';
import { placeCar } from './driving-helpers.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

export const k3d = <T>(page: Page, fn: (k: any) => T): Promise<T> => page.evaluate(`(${fn.toString()})(window.__k3d)`) as Promise<T>;

/** A version 1 save as night 2 writes it: a dented red taxi left where the first car waits. */
export const V1 = {
  v: 1, money: 12.4, earned: 42.2, delivery: 2, taxi: 3,
  vehicle: { kind: 'taxi', x: CAR_START.x, z: CAR_START.z, heading: CAR_START.heading, damage: 0.28, paint: 0xcc2222 },
};

/** Put saved values into the browser once, before the game first reads them (a later reload keeps what the game wrote). */
export async function openWith(page: Page, saved: Record<string, string>, url = './'): Promise<void> {
  await seedCharacter(page);
  await page.addInitScript((saved) => {
    if (sessionStorage.getItem('seeded')) return;
    for (const [key, value] of Object.entries(saved)) localStorage.setItem(key, value);
    sessionStorage.setItem('seeded', '1');
  }, saved);
  await page.goto(url);
}

export const stored = (page: Page, key: string): Promise<string | null> => page.evaluate((key) => localStorage.getItem(key), key);

/** Press Start and wait until the player's vehicle stands in the world with the traffic round it. */
export async function startAtCar(page: Page): Promise<void> {
  await start(page, { navigate: false });
  await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.placed && k.life?.active; }, null, { timeout: 60_000 });
}

/** Stand the walker beside the player's own vehicle, clear of its body. */
export const standByCar = (page: Page) => page.evaluate(() => {
  const k = (window as any).__k3d, spot = k.driving.standSpot();
  if (!spot) return false;
  k.player.teleport(spot[0], spot[1]);
  k.tpc.snap();
  return true;
});

/** Stream the world round a place (the walker is stood there: test set-up only). */
export async function loadAt(page: Page, x: number, z: number): Promise<void> {
  await page.evaluate(([x, z]) => { const k = (window as any).__k3d; k.player.teleport(x, z); k.tpc.snap(); }, [x, z]);
  await page.waitForFunction(([x, z]) => { const k = (window as any).__k3d; return k.world.collision.isLoaded(x, z) && k.world.chunks.isReady(x, z); }, [x, z], { timeout: 60_000 });
}

/**
 * With an offer just taken at the wheel: stand the vehicle at the pick-up and then at the drop-off (the end of each
 * GPS route), until the fare is paid.
 */
export async function finishJob(page: Page): Promise<void> {
  for (const stage of ['pickup', 'dropoff'] as const) {
    await page.waitForFunction((stage) => { const k = (window as any).__k3d, n = k.minimap.nav; return k.play.job?.stage === stage && n && n.target.id === 'job-goal' && n.mode === 'drive' && !!n.route && n.target.name.startsWith(stage === 'pickup' ? 'pick-up' : 'drop-off'); }, stage, { timeout: 20_000 });
    const end = await k3d(page, (k) => { const r = k.minimap.nav.route.points, n = r.length; return [r[n - 2], r[n - 1], Math.atan2(r[n - 2] - r[n - 4], r[n - 1] - r[n - 3])] as [number, number, number]; });
    await loadAt(page, end[0], end[1]);
    await placeCar(page, ...end);
    await page.waitForFunction((stage) => { const j = (window as any).__k3d.play.job; return !j || j.stage !== stage; }, stage, { timeout: 15_000 });
  }
}

/** A line of the Wallet: the text of its three cells (category, this session, in all). */
export async function walletLine(page: Page, sel: string): Promise<string[]> {
  const row: Locator = page.locator(`#ph-wallet ${sel}`);
  await expect(row).toHaveCount(1);
  return row.locator('th,td').allTextContents();
}

export const rm = (v: number) => `RM ${v.toFixed(2)}`;
