// PLAN_ECONOMY.md E7: helpers shared by the time trial specs (desktop and touch).
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { k3d } from './econ-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { START_PAINT } from '../../src/vehicle/VehiclePhysics.ts';

/** economy.json, the test's own copy of the numbers. */
export const ECON = JSON.parse(readFileSync('src/play/economy.json', 'utf8'));
export const TRIALS = ECON.trials;

/** A save with the player's own hatchback and `money` in the wallet (and, optionally, course records). */
export const save2Trials = (money: number, courses: Record<string, unknown> = {}): string => JSON.stringify({
  v: 2, money, earned: money, spent: 0, ledger: { in: { delivery: money }, out: {} }, jobs: { delivery: 3 }, clean: { delivery: 3 }, rating: 4.5,
  owned: [{ id: 'hatch', kind: 'hatch', paint: START_PAINT, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: null }],
  using: 'hatch', hire: null, home: null, day: 0, photos: [], trials: {}, fines: [], outfit: {}, walker: null, courses,
});

export interface CourseInfo {
  id: string; name: string; length: number; start: { x: number; z: number; heading: number }; edges: number[];
  points: [number, number][]; checkpoints: { x: number; z: number }[]; times: { gold: number; silver: number; bronze: number }; limit: number;
}

/** A course as the game built it (the road map loads on first use). */
export async function courseInfo(page: Page, id: string): Promise<CourseInfo> {
  await page.waitForFunction(() => !!(window as any).__k3d.play.trialsDesk.list(), null, { timeout: 30_000 });
  return page.evaluate((id) => {
    const c = (window as any).__k3d.play.trialsDesk.courseOf(id), pts: [number, number][] = [];
    for (let i = 0; i < c.points.length; i += 2) pts.push([c.points[i], c.points[i + 1]]);
    return { id: c.id, name: c.name, length: c.length, start: c.start, edges: c.edges, points: pts, checkpoints: c.checkpoints.map((q: any) => ({ x: q.x, z: q.z })), times: c.times, limit: c.limit };
  }, id);
}

/** Stand the player's vehicle at a course's start, facing along it, stopped. */
export const toStart = (page: Page, c: CourseInfo) => carTo(page, c.start.x, c.start.z, c.start.heading);

/**
 * Watch the traffic every frame from now on: vehicles on the course's edges while a run is under way (`bad`), the most
 * vehicles holding at once, and the frames watched (window.__e7).
 */
export const watchCourse = (page: Page, edges: number[]) => page.evaluate((edges) => {
  const set = new Set(edges), w = { frames: 0, running: 0, bad: [] as string[], holding: 0, vehicles: 0 };
  (window as any).__e7 = w;
  const tick = () => {
    const k = (window as any).__k3d, t = k.life?.traffic;
    if (t) {
      w.frames++;
      if (k.play.trialsDesk.run) {
        w.running++;
        let hold = 0;
        for (const v of t.vehicles) {
          if (set.has(v.cur.e) && w.bad.length < 20) w.bad.push(`${v.id} on edge ${v.cur.e} at ${v.x.toFixed(0)},${v.z.toFixed(0)}`);
          if (v.why === 'hold') hold++;
        }
        w.holding = Math.max(w.holding, hold);
        w.vehicles = Math.max(w.vehicles, t.vehicles.length);
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, edges);

export const watched = (page: Page) => page.evaluate(() => (window as any).__e7 as { frames: number; running: number; bad: string[]; holding: number; vehicles: number });

/** Wait for Go (the count-down runs in real seconds). */
export const waitForGo = (page: Page) => page.waitForFunction(() => (window as any).__k3d.play.trialsDesk.run?.countdown === 0, null, { timeout: 15_000 });

/** The finished runs of this session. */
export const results = (page: Page) => k3d(page, (k) => k.play.trialsDesk.results.map((r: any) => ({ ...r })) as { id: string; time: number; medal: number; paid: number; best: boolean }[]);

/** What a finished run pays, given the medal paid before: the test's own copy of the rule. */
export function prize(medal: number, paid: number): number {
  if (medal === 3 && paid === 3) return TRIALS.repeatGold;
  let sum = 0;
  for (let m = paid + 1; m <= medal; m++) sum += [0, TRIALS.bronze, TRIALS.silver, TRIALS.gold][m];
  return sum;
}
