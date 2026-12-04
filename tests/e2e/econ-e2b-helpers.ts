// PLAN_ECONOMY.md E2b: helpers shared by the workshop specs (desktop and touch).
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { frames } from './helpers.ts';
import { k3d, loadAt } from './econ-helpers.ts';
import { save2With } from './econ-helpers-e1b.ts';
import { placeCar } from './driving-helpers.ts';

/** economy.json (the test's own copy of the numbers). */
const ECON = JSON.parse(readFileSync('src/play/economy.json', 'utf8'));
export const REPAIR = ECON.repair, UPGRADES = ECON.upgrades, PAINT = ECON.paint;
const tenSen = (v: number) => Math.round(v * 10 + 1e-6) / 10;
const kindFactor = (kind: string) => (kind === 'kapcai' ? REPAIR.kapcaiFactor : kind === 'pickup' ? REPAIR.pickupFactor : kind === 'suv' ? REPAIR.suvFactor : 1);
/** A repair at a workshop, and by the mobile mechanic, as the plan prices them. */
export const workshopPrice = (kind: string, damage: number) => tenSen((REPAIR.base + REPAIR.perDamage * Math.min(1, damage)) * kindFactor(kind));
export const mobilePrice = (kind: string, damage: number) => tenSen(workshopPrice(kind, damage) * REPAIR.mobileFactor + REPAIR.mobileFee);

/** A new player's save with `money` and the own hatch at `damage`. */
export const save2Damaged = (money: number, damage: number): string => {
  const s = JSON.parse(save2With(money));
  s.owned[0].damage = damage;
  return JSON.stringify(s);
};

/** The mapped places of a group in services.json, nearest the point first. */
export function placesNear(group: string, x: number, z: number): { x: number; z: number; street: string }[] {
  const s = JSON.parse(readFileSync('public/data/kuching/services.json', 'utf8'));
  const g = s.groups.indexOf(group), out: { x: number; z: number; street: string; d: number }[] = [];
  for (let k = 0; k < s.sites.length; k += 4) if (s.sites[k + 2] === g) out.push({ x: s.sites[k], z: s.sites[k + 1], street: s.streets[s.sites[k + 3]] ?? '', d: Math.hypot(s.sites[k] - x, s.sites[k + 1] - z) });
  return out.sort((a, b) => a.d - b.d);
}

/**
 * Stand the player's vehicle, stopped, in the bay of one of the places of `group` nearest `from` (the first where a clear
 * pose is found within 20 m of its mapped point). Returns the place.
 */
export async function toBay(page: Page, group: string, from: { x: number; z: number }): Promise<{ x: number; z: number; street: string }> {
  for (const st of placesNear(group, from.x, from.z).slice(0, 8)) {
    // (at the wheel the world streams round the vehicle, not the walker: the vehicle goes first)
    if (await k3d(page, (k) => k.driving.active)) {
      await placeCar(page, st.x, st.z, 0);
      await page.waitForFunction(([x, z]) => { const k = (window as any).__k3d; return k.world.collision.isLoaded(x, z) && k.world.chunks.isReady(x, z); }, [st.x, st.z], { timeout: 60_000 });
    } else await loadAt(page, st.x, st.z);
    await frames(page, 10);
    await page.evaluate((st) => { (window as any).__bay = st; }, st);
    const p = await k3d(page, (k) => {
      const st = (window as any).__bay, car = k.driving.car, c = k.world.collision;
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
  throw new Error(`no ${group} with room for the vehicle near here`);
}

/** At the wheel: stand the vehicle at a pose far away, once the world has streamed in round it (test set-up only). */
export async function carTo(page: Page, x: number, z: number, heading: number): Promise<void> {
  await placeCar(page, x, z, heading);
  await page.waitForFunction(([x, z]) => { const k = (window as any).__k3d; return k.world.collision.isLoaded(x, z) && k.world.chunks.isReady(x, z); }, [x, z], { timeout: 60_000 });
  await frames(page, 5);
  await placeCar(page, x, z, heading);
}

/**
 * Seconds from rest to 50 km/h of the player's vehicle at full throttle, measured on its own body in the world as it
 * stands (stepped at 1/120 s), then put back where it was. The pose must have 30 m clear ahead.
 */
export const zeroToFifty = (page: Page): Promise<number> => k3d(page, (k) => {
  const car = k.driving.car, x = car.x, z = car.z, h = car.heading;
  car.place(x, z, h);
  let t = 0;
  while (car.vf * 3.6 < 50 && t < 30) { car.update(1 / 120, { throttle: 1, steer: 0, handbrake: false }); t += 1 / 120; }
  car.place(x, z, h);
  return t;
});

/** The money, the damage, the vehicle in use's upgrades and paint, and what the Wallet has on repairs, upgrades and paint. */
export const shopState = (page: Page) => k3d(page, (k) => {
  const b = k.play.book, o = b.owned.find((v: any) => v.id === b.using);
  return {
    money: k.play.money, damage: k.driving.damage, kind: k.driving.kind, paint: k.driving.paint, engine: k.driving.car.spec.engine,
    upgrades: o ? { ...o.upgrades } : null, using: b.using, bay: !!k.play.desk?.bay, mechanic: k.play.desk?.mechanicLeft ?? 0,
    repair: b.ledger.out.repair ?? 0, upgrade: b.ledger.out.upgrades ?? 0, painted: b.ledger.out.paint ?? 0,
  };
});
