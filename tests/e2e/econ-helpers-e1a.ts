// PLAN_ECONOMY.md E1a: helpers shared by the desktop and touch specs of "Find the nearest..." and the minimap icons.
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { DATA } from './helpers.ts';
import { placeCar } from './driving-helpers.ts';
import { k3d } from './econ-helpers.ts';

/** The mapped places of one group in the generated file, as [x, z]. */
export function mapped(group: string): [number, number][] {
  const f = JSON.parse(readFileSync(`${DATA}/services.json`, 'utf8')) as { groups: string[]; sites: number[] };
  const g = f.groups.indexOf(group), out: [number, number][] = [];
  for (let i = 0; i < f.sites.length; i += 4) if (f.sites[i + 2] === g) out.push([f.sites[i], f.sites[i + 1]]);
  return out;
}

/** Every request for services.json (to check the version and that `?econ=0` asks for none). */
export function watchServices(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (r) => { if (r.url().includes('services.json')) urls.push(r.url()); });
  return urls;
}

export interface Goal { id: string; name: string; mode: string; route: boolean; x: number; z: number; i: number; group: string; street: string; end: [number, number, number] | null }

/** After a "Find the nearest..." tap: the GPS target, and the place it was set from. */
export async function gpsGoal(page: Page): Promise<Goal> {
  await page.waitForFunction(() => { const k = (window as any).__k3d, n = k.minimap.nav; return n?.target.id === 'service-goal' && !!n.route; }, null, { timeout: 30_000 });
  return k3d(page, (k) => {
    const n = k.minimap.nav, p = k.play.serviceGoal, r = n.route.points, m = r.length;
    return {
      id: n.target.id, name: n.target.name, mode: n.mode, route: !!n.route, x: n.target.x, z: n.target.z, i: p.i, group: p.group, street: p.street,
      end: m >= 4 ? [r[m - 2], r[m - 1], Math.atan2(r[m - 2] - r[m - 4], r[m - 1] - r[m - 3])] : null,
    };
  });
}

/** The goal is a mapped petrol station, labelled by category and street. */
export function checkFuelGoal(goal: Goal): void {
  expect(goal).toMatchObject({ id: 'service-goal', route: true, group: 'fuel' });
  expect(mapped('fuel').some(([x, z]) => x === goal.x && z === goal.z)).toBe(true);
  expect(goal.name).toBe(goal.street ? `a petrol station, ${goal.street}` : 'a petrol station');
}

/** Stand the car at the end of the GPS route: the goal's icon is on the minimap there. */
export async function iconAtGoal(page: Page, goal: Goal): Promise<void> {
  expect(goal.end).not.toBeNull();
  const [x, z, heading] = goal.end!;
  // (at the wheel the world streams round the car: stand it there, wait for the ground, and stand it again on it)
  await placeCar(page, x, z, heading);
  await page.waitForFunction(([x, z]) => { const k = (window as any).__k3d; return k.world.collision.isLoaded(x, z) && k.world.chunks.isReady(x, z); }, [x, z], { timeout: 90_000 });
  await placeCar(page, x, z, heading);
  await k3d(page, (k) => { k.minimap.range = 400; });
  await page.waitForFunction((i) => { const k = (window as any).__k3d; return k.play.nearPlaces.some((p: any) => p.i === i) && k.minimap.servicesDrawn.some((p: any) => p.i === i); }, goal.i, { timeout: 15_000 });
}

/** With `?econ=0`: no place data, no icons, no "Find the nearest..." (call with the game started, phone closed). */
export async function noneOfIt(page: Page, urls: string[]): Promise<void> {
  await page.waitForFunction(() => (window as any).__k3d.play.time > 2, null, { timeout: 30_000 }).catch(() => undefined);
  expect(await k3d(page, (k) => [k.play.services, k.minimap.services, k.minimap.servicesDrawn.length, k.play.nearPlaces.length])).toEqual([null, null, 0, 0]);
  expect(urls).toEqual([]);
}
