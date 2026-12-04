// PLAN_ECONOMY.md E3a: helpers shared by the ride specs (desktop and touch).
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { k3d, loadAt } from './econ-helpers.ts';
import { placeCar } from './driving-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';

/** economy.json, the test's own copy of the numbers. */
export const ECON = JSON.parse(readFileSync('src/play/economy.json', 'utf8'));
export const tenSen = (v: number) => Math.round(v * 10 + 1e-6) / 10;

/** The ride fare for a trip (the taper above 5 km), times a surge: the test's own copy of the rule. */
export function rideFare(trip: number, surge: number): number {
  const km = trip / 1000, { fromKm, rate } = ECON.fares.taper, paid = km <= fromKm ? km : fromKm + (km - fromKm) * rate;
  return tenSen(tenSen(ECON.fares.ride.base + ECON.fares.ride.perKm * paid) * surge);
}

/** "x1.6", "x1.15": as the phone writes a surge. */
export const label = (f: number) => `x${f.toFixed(Math.abs(f * 10 - Math.round(f * 10)) < 1e-6 ? 1 : 2)}`;

export interface ShownOffer { id: number; kind: string; trip: number; fare: number; surge: number; why: string[] }
/** The offers the phone shows now. */
export const shown = (page: Page): Promise<ShownOffer[]> => k3d(page, (k) => k.play.offersShown.map((o: any) => ({ id: o.id, kind: o.kind, trip: o.trip, fare: o.fare, surge: o.surge, why: o.surgeWhy })));

/** One stage of the job in hand (as `finishJob` does both): stand the car at the end of the GPS route, until it passes. */
export async function finishStage(page: Page, stage: 'pickup' | 'dropoff'): Promise<void> {
  await page.waitForFunction((stage) => { const k = (window as any).__k3d, n = k.minimap.nav; return k.play.job?.stage === stage && n && n.target.id === 'job-goal' && n.mode === 'drive' && !!n.route && n.target.name.startsWith(stage === 'pickup' ? 'pick-up' : 'drop-off'); }, stage, { timeout: 20_000 });
  const end = await k3d(page, (k) => { const r = k.minimap.nav.route.points, n = r.length; return [r[n - 2], r[n - 1], Math.atan2(r[n - 2] - r[n - 4], r[n - 1] - r[n - 3])] as [number, number, number]; });
  // (at the wheel the world streams round the vehicle, not the walker: the vehicle goes first, as E2b's carTo)
  if (await k3d(page, (k) => k.driving.active)) await carTo(page, ...end);
  else { await loadAt(page, end[0], end[1]); await placeCar(page, ...end); }
  await page.waitForFunction((stage) => { const j = (window as any).__k3d.play.job; return !j || j.stage !== stage; }, stage, { timeout: 15_000 });
}
