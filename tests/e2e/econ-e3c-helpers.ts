// PLAN_ECONOMY.md E3c: helpers shared by the hot-spot specs (desktop and touch).
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { k3d } from './econ-helpers.ts';

/** The bus stops and malls of services.json (the test reads the file itself). */
function placesOf(group: string): { x: number; z: number }[] {
  const f = JSON.parse(readFileSync('public/data/kuching/services.json', 'utf8')), g = f.groups.indexOf(group), out: { x: number; z: number }[] = [];
  for (let k = 0; k < f.sites.length; k += 4) if (f.sites[k + 2] === g) out.push({ x: f.sites[k], z: f.sites[k + 1] });
  return out;
}
export const BUS_STOPS = placesOf('bus_stop'), MALLS = placesOf('mall');
/** Is (x, z) one of these mapped places (to the metre)? */
export const isOneOf = (list: { x: number; z: number }[], p: { x: number; z: number }) => list.some((q) => Math.abs(q.x - p.x) < 1 && Math.abs(q.z - p.z) < 1);

export interface BurstNow { kind: string; requests: number; left: number }
/** The bursts on the phone now, and the seconds each has left (real seconds of play). */
export const bursts = (page: Page): Promise<BurstNow[]> => k3d(page, (k) => k.play.bursts.map((b: any) => ({ kind: b.kind, requests: b.requests.length, left: b.until - k.play.time })));

/** Wait until a burst of this kind is on the phone. */
export const burstOf = (page: Page, kind: string) =>
  page.waitForFunction((kind) => (window as any).__k3d.play.bursts.some((b: any) => b.kind === kind && b.requests.length > 0), kind, { timeout: 30_000 });

/** End a burst now, as its real seconds running out would (the game lets it go at its next check). */
export async function runOut(page: Page, kind: string): Promise<void> {
  await page.evaluate((kind) => { const k = (window as any).__k3d; for (const b of k.play.bursts) if (b.kind === kind) b.until = k.play.time; }, kind);
  await page.waitForFunction((kind) => !(window as any).__k3d.play.bursts.some((b: any) => b.kind === kind), kind, { timeout: 10_000 });
}

export interface HotShown { id: number; hot: string | null; from: string; x: number; z: number; trip: number; fare: number; surge: number; why: string[]; level: number }
/** The offers the phone shows now, with the hot spot each came from (null: an ordinary offer). */
export const hotShown = (page: Page): Promise<HotShown[]> => k3d(page, (k) => k.play.offersShown.map((o: any) => ({
  id: o.id, hot: o.hot ?? null, from: o.from.name ?? o.from.group, x: o.from.x, z: o.from.z, trip: o.trip, fare: o.fare, surge: o.surge, why: o.surgeWhy, level: o.level ?? 0,
})));

/** Cross 22:00 on the game clock with a short step forward (as the running clock does), from a frozen 21:57. */
export async function closingTime(page: Page): Promise<void> {
  await k3d(page, (k) => k.setTime(21.95));
  await page.waitForFunction(() => Math.abs((window as any).__k3d.world.hour - 21.95) < 1e-6);
  // (the game reads the clock four times a second: give it one look at 21:57 before 22:01)
  await page.waitForTimeout(600);
  await k3d(page, (k) => k.setTime(22.02));
}
