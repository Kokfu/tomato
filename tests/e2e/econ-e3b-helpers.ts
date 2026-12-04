// PLAN_ECONOMY.md E3b: helpers shared by the rating, levels and streak specs (desktop and touch).
import type { Page } from '@playwright/test';
import { k3d } from './econ-helpers.ts';
import { save2With } from './econ-helpers-e1b.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { ECON, rideFare, tenSen } from './econ-e3a-helpers.ts';

/** A version 2 save with `money`, a passenger rating, jobs done and clean jobs by kind, and a streak. */
export function save2At(o: { money?: number; rating: number; jobs?: Record<string, number>; clean?: Record<string, number>; streak?: number }): string {
  const s = JSON.parse(save2With(o.money ?? 10));
  s.rating = o.rating;
  s.jobs = { ...s.jobs, ...o.jobs };
  s.clean = { ...s.jobs, ...o.clean };
  s.streak = o.streak ?? 0;
  return JSON.stringify(s);
}

/** A ride's fare at a skill level: the ride fare times the surge, then the level's share (the test's own copy of the rule). */
export const levelledRide = (trip: number, surge: number, level: number) => tenSen(rideFare(trip, surge) * (1 + level * ECON.skill.perLevel));

/** What the player's standing is, read from the game. */
export const standing = (page: Page) => k3d(page, (k) => ({ rating: k.play.book.rating, streak: k.play.book.streak, clean: { ...k.play.book.clean }, jobs: { ...k.play.book.jobs } }));

/** The offers the phone shows now, with where their pick-up and drop-off are (straight metres) and their level. */
export interface OfferAt { id: number; kind: string; trip: number; fare: number; surge: number; level: number; straight: number; away: number }
export const shownAt = (page: Page): Promise<OfferAt[]> => k3d(page, (k) => {
  const p = k.player.position;
  return k.play.offersShown.map((o: any) => ({
    id: o.id, kind: o.kind, trip: o.trip, fare: o.fare, surge: o.surge ?? 1, level: o.level ?? 0,
    straight: Math.hypot(o.to.x - o.from.x, o.to.z - o.from.z), away: Math.hypot(o.from.x - p.x, o.from.z - p.z),
  }));
});

/**
 * On the drop-off leg: put the vehicle on the GPS route about 30 m short of the drop-off (it stops out of the arrival reach), moving towards it at 14 m/s (50 km/h),
 * and stamp on the brake (S held) until it stops: a real harsh stop by the car's own physics, inside `harshM`.
 */
export async function harshStop(page: Page): Promise<void> {
  await page.waitForFunction(() => { const k = (window as any).__k3d, n = k.minimap.nav; return k.play.job?.stage === 'dropoff' && n && n.target.id === 'job-goal' && !!n.route; }, null, { timeout: 20_000 });
  const at = await k3d(page, (k) => {
    const r = k.minimap.nav.route.points as number[];
    let i = r.length - 2, left = 30;
    // (walk back along the route from its end)
    while (i >= 2) {
      const d = Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]);
      if (d >= left) { const t = left / d; return [r[i] + (r[i - 2] - r[i]) * t, r[i + 1] + (r[i - 1] - r[i + 1]) * t, Math.atan2(r[i] - r[i - 2], r[i + 1] - r[i - 1])]; }
      left -= d;
      i -= 2;
    }
    return [r[0], r[1], Math.atan2(r[2] - r[0], r[3] - r[1])];
  });
  await carTo(page, at[0], at[1], at[2]);
  await k3d(page, (k) => { k.driving.car.vf = 14; });
  await page.keyboard.down('KeyS');
  await page.waitForFunction(() => Math.abs((window as any).__k3d.driving.car.vf) < 0.5, null, { timeout: 5_000 }).finally(() => page.keyboard.up('KeyS'));
}
