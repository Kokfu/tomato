// PLAN_ECONOMY.md E2a: helpers shared by the fuel specs (desktop and touch).
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { frames } from './helpers.ts';
import { k3d, loadAt, standByCar } from './econ-helpers.ts';
import { save2With } from './econ-helpers-e1b.ts';
import { placeCar } from './driving-helpers.ts';

/** economy.json's fuel section (read as the test's own copy of the numbers). */
export const FUEL = JSON.parse(readFileSync('src/play/economy.json', 'utf8')).fuel;
const tenSen = (v: number) => Math.round(v * 10 + 1e-6) / 10;
/** What filling a tank of this kind from `fuel` costs, and what a can costs. */
export const fillPrice = (kind: string, fuel: number) => tenSen((1 - fuel) * FUEL[kind].rangeKm * FUEL[kind].perKm);
export const canPriceOf = (kind: string) => tenSen(FUEL.can.share * FUEL[kind].rangeKm * FUEL[kind].perKm * FUEL.can.factor + FUEL.can.fee);

/** A new player's save with `money` and the own hatch's tank at `fuel`. */
export const save2Fuel = (money: number, fuel: number): string => {
  const s = JSON.parse(save2With(money));
  s.owned[0].fuel = fuel;
  return JSON.stringify(s);
};

/** The mapped petrol stations of services.json, nearest the point first. */
export function stationsNear(x: number, z: number): { x: number; z: number; street: string }[] {
  const s = JSON.parse(readFileSync('public/data/kuching/services.json', 'utf8'));
  const g = s.groups.indexOf('fuel'), out: { x: number; z: number; street: string; d: number }[] = [];
  for (let k = 0; k < s.sites.length; k += 4) if (s.sites[k + 2] === g) out.push({ x: s.sites[k], z: s.sites[k + 1], street: s.streets[s.sites[k + 3]] ?? '', d: Math.hypot(s.sites[k] - x, s.sites[k + 1] - z) });
  return out.sort((a, b) => a.d - b.d);
}

/** Get into the player's own vehicle where it stands (E beside it). */
export async function getIn(page: Page): Promise<void> {
  expect(await standByCar(page)).toBe(true);
  await frames(page, 3);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window as any).__k3d.driving.active, null, { timeout: 10_000 });
}

/**
 * Stand the player's vehicle, stopped, on the forecourt of one of the petrol stations nearest `from` (the first where a
 * clear pose is found within 20 m of its mapped point), with the walker beside it. Returns the station.
 */
export async function toForecourt(page: Page, from: { x: number; z: number }): Promise<{ x: number; z: number; street: string }> {
  for (const st of stationsNear(from.x, from.z).slice(0, 6)) {
    await loadAt(page, st.x, st.z);
    await frames(page, 10);
    // (the station is handed to the page first: k3d passes only a function)
    await page.evaluate((st) => { (window as any).__station = st; }, st);
    const p = await k3d(page, (k) => {
      const st = (window as any).__station, car = k.driving.car, c = k.world.collision;
      for (let r = 0; r <= 20; r += 2) for (let a = 0; a < (r ? 16 : 1); a++) {
        const x = st.x + Math.cos((a / 16) * Math.PI * 2) * r, z = st.z + Math.sin((a / 16) * Math.PI * 2) * r;
        if (!c.isLoaded(x, z) || c.inWater(x, z) || c.insideBuilding(x, z, k.world.height.sample(x, z) + 0.3, false)) continue;
        for (let h = 0; h < 4; h++) { const heading = (h * Math.PI) / 2; if (car.canOccupy(x, z, heading)) return [x, z, heading] as [number, number, number]; }
      }
      return null;
    });
    if (!p) continue;
    await placeCar(page, ...p);
    return st;
  }
  throw new Error('no petrol station with room for the car near here');
}

/** The tank, the money and what the Wallet has spent on fuel. */
export const fuelState = (page: Page) => k3d(page, (k) => ({
  fuel: k.driving.fuel, money: k.play.money, kind: k.driving.kind, active: k.driving.active,
  session: k.play.session.out.fuel ?? 0, all: k.play.book.ledger.out.fuel ?? 0,
}));
