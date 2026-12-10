// PLAN_ECONOMY.md E5b: helpers shared by the home specs (desktop and touch).
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { frames } from './helpers.ts';
import { k3d, loadAt } from './econ-helpers.ts';
import { START_PAINT } from '../../src/vehicle/VehiclePhysics.ts';

/** economy.json's home numbers (the test's own copy). */
export const HOME = JSON.parse(readFileSync('src/play/economy.json', 'utf8')).home;

export interface HomePlace { i: number; x: number; z: number; group: string; street: string }

/** The mapped blocks of flats or terrace streets in services.json, nearest the point first. */
export function homesNear(group: 'flats' | 'terrace', x: number, z: number): HomePlace[] {
  const s = JSON.parse(readFileSync('public/data/kuching/services.json', 'utf8'));
  const g = s.groups.indexOf(group), out: (HomePlace & { d: number })[] = [];
  for (let k = 0; k < s.sites.length; k += 4) {
    if (s.sites[k + 2] !== g) continue;
    const p = { i: k / 4, x: s.sites[k], z: s.sites[k + 1], group, street: s.streets[s.sites[k + 3]] ?? '' };
    out.push({ ...p, d: Math.hypot(p.x - x, p.z - z) });
  }
  return out.sort((a, b) => a.d - b.d);
}

/** A version 2 save with `money`, the hatch in Jalan China and `extra` fields (a home, rent paid on time). */
export const save2Home = (money: number, extra: Record<string, unknown> = {}): string => JSON.stringify({
  v: 2, money, earned: money, spent: 0, ledger: { in: money > 0 ? { delivery: money } : {}, out: {} }, jobs: { delivery: money > 0 ? 1 : 0 }, rating: 4.5,
  owned: [{ id: 'hatch', kind: 'hatch', paint: START_PAINT, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: null }],
  using: 'hatch', hire: null, home: null, rentOnTime: 0, day: 0, photos: [], trials: {}, fines: [], outfit: {}, walker: null, ...extra,
});

/**
 * Stand on foot at a block of flats or terrace street: on clear ground within 25 m of its mapped point, once the world
 * has streamed in round it. Waits until the game sees the door.
 */
export async function toDoor(page: Page, p: HomePlace): Promise<void> {
  await loadAt(page, p.x, p.z);
  await frames(page, 10);
  await page.evaluate((p) => { (window as any).__door = p; }, p);
  const at = await k3d(page, (k) => {
    const p = (window as any).__door, c = k.world.collision;
    for (let r = 0; r <= 25; r += 2.5) for (let a = 0; a < (r ? 16 : 1); a++) {
      const x = p.x + Math.cos((a / 16) * Math.PI * 2) * r, z = p.z + Math.sin((a / 16) * Math.PI * 2) * r;
      if (!c.isLoaded(x, z) || c.inWater(x, z) || c.insideBuilding(x, z, k.world.height.sample(x, z) + 0.3, false)) continue;
      return [x, z] as [number, number];
    }
    return null;
  });
  if (!at) throw new Error(`no clear ground at ${p.group} ${p.i}`);
  await page.evaluate(([x, z]) => { const k = (window as any).__k3d; k.player.teleport(x, z); k.tpc.snap(); }, at);
  await frames(page, 6);
  await page.waitForFunction((i) => (window as any).__k3d.play.homeDesk?.door?.i === i, p.i, { timeout: 15_000 });
}

/** Money, the day, the home, rent paid on time, what the Wallet has as home, and where the owned vehicles stand. */
export const homeState = (page: Page) => k3d(page, (k) => ({
  money: k.play.money, day: k.play.book.day, home: k.play.book.home, rentOnTime: k.play.book.rentOnTime,
  spent: k.play.book.ledger.out.home ?? 0, hour: k.world.hour,
  owned: k.play.book.owned.map((o: any) => ({ id: o.id, at: o.at })),
}));

/** Open the Home app (from wherever the phone is, or closed). */
export async function openHome(page: Page, touch = false): Promise<void> {
  if (await page.locator('#phone.hidden').count()) await (touch ? page.locator('#btn-phone').tap() : page.locator('#btn-phone').click());
  await expect(page.locator('#phone')).toBeVisible();
  if ((await page.locator('#phone .ph-title').textContent()) !== 'Home') {
    while (await page.locator('#ph-app-home').count() === 0) await (touch ? page.locator('#phone .ph-back').tap() : page.locator('#phone .ph-back').click());
    await (touch ? page.locator('#ph-app-home').tap() : page.locator('#ph-app-home').click());
  }
  await expect(page.locator('#phone .ph-title')).toHaveText('Home');
}

/** Take the home on the open Home app: the first press asks, the second rents or buys (`tap` on touch). */
export async function takeOnScreen(page: Page, how: 'rent' | 'buy', touch = false): Promise<void> {
  const row = page.locator(`#ph-take-${how}`);
  await (touch ? row.tap() : row.click());
  await expect(row).toContainText('Confirm');
  await (touch ? row.tap() : row.click());
  await expect(page.locator('#ph-note')).toContainText(how === 'buy' ? 'is yours' : 'rented');
}

/** Let the clock run from just before midnight until a game day has passed (an automated browser freezes it at 09:40). */
export async function passMidnight(page: Page): Promise<void> {
  const day = await k3d(page, (k) => k.play.book.day);
  await page.evaluate(() => { const k = (window as any).__k3d; k.setTime(23.97); k.setTime('auto'); });
  await page.waitForFunction((day) => (window as any).__k3d.play.book.day === day + 1, day, { timeout: 20_000 });
  // (frozen again, by day, so nothing else moves on)
  await page.evaluate(() => (window as any).__k3d.setTime(9.5));
}
