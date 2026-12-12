// PLAN_ECONOMY.md E8b: helpers shared by the rental specs (desktop and touch).
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { frames } from './helpers.ts';
import { k3d, loadAt } from './econ-helpers.ts';
import { save2Home } from './econ-e5b-helpers.ts';

/** economy.json's rental numbers (the test's own copy). */
export const RENTAL = JSON.parse(readFileSync('src/play/economy.json', 'utf8')).rental;

export interface Office { i: number; x: number; z: number; street: string }

/** services.json's car rental offices, nearest the point first. */
export function officesNear(x: number, z: number): Office[] {
  const s = JSON.parse(readFileSync('public/data/kuching/services.json', 'utf8')), g = s.groups.indexOf('car_rental'), out: (Office & { d: number })[] = [];
  for (let k = 0; k < s.sites.length; k += 4) if (s.sites[k + 2] === g) out.push({ i: k / 4, x: s.sites[k], z: s.sites[k + 1], street: s.streets[s.sites[k + 3]] ?? '', d: Math.hypot(s.sites[k] - x, s.sites[k + 1] - z) });
  return out.sort((a, b) => a.d - b.d);
}

/** Stand on foot on clear ground within 20 m of the office; with `seen`, wait until the game knows the player is there. */
export async function toOffice(page: Page, o: Office, seen = true): Promise<void> {
  await loadAt(page, o.x, o.z);
  await frames(page, 10);
  await page.evaluate((o) => { (window as any).__office = o; }, o);
  const at = await k3d(page, (k) => {
    const o = (window as any).__office, c = k.world.collision;
    for (let r = 0; r <= 20; r += 2.5) for (let a = 0; a < (r ? 16 : 1); a++) {
      const x = o.x + Math.cos((a / 16) * Math.PI * 2) * r, z = o.z + Math.sin((a / 16) * Math.PI * 2) * r;
      if (!c.isLoaded(x, z) || c.inWater(x, z) || c.insideBuilding(x, z, k.world.height.sample(x, z) + 0.3, false)) continue;
      return [x, z] as [number, number];
    }
    return null;
  });
  if (!at) throw new Error(`no clear ground at office ${o.i}`);
  await page.evaluate(([x, z]) => { const k = (window as any).__k3d; k.player.teleport(x, z); k.tpc.snap(); }, at);
  await frames(page, 6);
  if (seen) await page.waitForFunction((i) => (window as any).__k3d.play.rentalOffice()?.i === i, o.i, { timeout: 15_000 });
  else await page.waitForFunction(() => (window as any).__k3d.play.nearPlaces.length > 0, null, { timeout: 15_000 });
}

/** A version 2 save with RM 50, the hatch in use and a saloon (`saloon-owned`) standing at `at`. */
export const save2Saloon = (at: { x: number; z: number; heading: number }): string => {
  const s = JSON.parse(save2Home(50));
  s.owned.push({ id: 'saloon-owned', kind: 'saloon', paint: 0x8a1c1c, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at });
  return JSON.stringify(s);
};

/** The saloon in the save: rented out since (or null), damage, saved place, and whether it is drawn in the world. */
export const saloonState = (page: Page) => k3d(page, (k) => {
  const o = k.play.book.owned.find((v: any) => v.id === 'saloon-owned');
  return { rented: o.rented ?? null, damage: o.damage, at: o.at, drawn: k.play.parked.some((q: any) => q.owned === 'saloon-owned') };
});

/** Open the Vehicles app (from wherever the phone is, or closed; `tap` on touch). */
export async function openVehicles(page: Page, touch = false): Promise<void> {
  const press = (sel: string) => (touch ? page.locator(sel).tap() : page.locator(sel).click());
  if (await page.locator('#phone.hidden').count()) await press('#btn-phone');
  while (await page.locator('#ph-garage').count() === 0) await press('#phone .ph-back');
  await press('#ph-garage');
  await expect(page.locator('#phone .ph-title')).toHaveText('Vehicles');
}
