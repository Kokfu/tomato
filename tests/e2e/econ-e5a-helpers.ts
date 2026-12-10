// PLAN_ECONOMY.md E5a: helpers shared by the dealer specs (desktop and touch).
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { frames } from './helpers.ts';
import { k3d, loadAt } from './econ-helpers.ts';
import { placeCar } from './driving-helpers.ts';
import { stockAt } from '../../src/play/dealer.ts';

/** economy.json's vehicle prices (the test's own copy). */
export const VEHICLES = JSON.parse(readFileSync('src/play/economy.json', 'utf8')).vehicles;

export interface Dealer { i: number; x: number; z: number; group: string; street: string; stock: string[] }

/** The mapped dealers of a group in services.json, with their stock, nearest the point first. */
export function dealersNear(group: 'car_dealer' | 'moto_dealer', x: number, z: number): Dealer[] {
  const s = JSON.parse(readFileSync('public/data/kuching/services.json', 'utf8'));
  const g = s.groups.indexOf(group), out: (Dealer & { d: number })[] = [];
  for (let k = 0; k < s.sites.length; k += 4) {
    if (s.sites[k + 2] !== g) continue;
    const p = { i: k / 4, x: s.sites[k], z: s.sites[k + 1], group, street: s.streets[s.sites[k + 3]] ?? '' };
    out.push({ ...p, stock: stockAt(p), d: Math.hypot(p.x - x, p.z - z) });
  }
  return out.sort((a, b) => a.d - b.d);
}

/**
 * Stand on the forecourt of a dealer: on foot (the walker on clear ground within 20 m of its mapped point), or at the
 * wheel (the vehicle stopped there), once the world has streamed in round it. Waits until the game sees the forecourt.
 */
export async function toForecourt(page: Page, p: Dealer): Promise<void> {
  const driving = await k3d(page, (k) => k.driving.active);
  if (driving) {
    await placeCar(page, p.x, p.z, 0);
    await page.waitForFunction(([x, z]) => { const k = (window as any).__k3d; return k.world.collision.isLoaded(x, z) && k.world.chunks.isReady(x, z); }, [p.x, p.z], { timeout: 60_000 });
  } else await loadAt(page, p.x, p.z);
  await frames(page, 10);
  await page.evaluate((p) => { (window as any).__dealer = p; }, p);
  const at = await k3d(page, (k) => {
    const p = (window as any).__dealer, c = k.world.collision, car = k.driving.car, drive = k.driving.active;
    for (let r = 0; r <= 20; r += 2) for (let a = 0; a < (r ? 16 : 1); a++) {
      const x = p.x + Math.cos((a / 16) * Math.PI * 2) * r, z = p.z + Math.sin((a / 16) * Math.PI * 2) * r;
      if (!c.isLoaded(x, z) || c.inWater(x, z) || c.insideBuilding(x, z, k.world.height.sample(x, z) + 0.3, false)) continue;
      if (!drive) return [x, z, 0] as [number, number, number];
      for (let h = 0; h < 4; h++) { const heading = (h * Math.PI) / 2; if (car.canOccupy(x, z, heading)) return [x, z, heading] as [number, number, number]; }
    }
    return null;
  });
  if (!at) throw new Error(`no clear ground on the forecourt of ${p.group} ${p.i}`);
  if (driving) await placeCar(page, ...at);
  else await page.evaluate(([x, z]) => { const k = (window as any).__k3d; k.player.teleport(x, z); k.tpc.snap(); }, at);
  await page.waitForFunction((i) => (window as any).__k3d.play.dealer?.forecourt?.i === i, p.i, { timeout: 15_000 });
}

/** Money, the owned vehicles (id, kind, where each stands), the hire and what the Wallet has as vehicles. */
export const fleetState = (page: Page) => k3d(page, (k) => ({
  money: k.play.money, using: k.play.book.using, hire: k.play.book.hire,
  owned: k.play.book.owned.map((o: any) => ({ id: o.id, kind: o.kind, at: o.at })),
  vehicles: k.play.book.ledger.out.vehicles ?? 0,
}));

/** Buy a vehicle on the open Dealer screen: the first press asks, the second buys (`tap` on touch). */
export async function buyOnScreen(page: Page, kind: string, touch = false): Promise<void> {
  const row = page.locator(`#ph-deal-${kind}`);
  await (touch ? row.tap() : row.click());
  await expect(row).toContainText('Confirm');
  await (touch ? row.tap() : row.click());
  await expect(page.locator('#ph-note')).toContainText('bought for');
}
