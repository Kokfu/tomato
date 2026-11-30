// PLAN_ECONOMY.md E1b: helpers shared by the hire specs (desktop and touch).
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { START_PAINT } from '../../src/vehicle/VehiclePhysics.ts';
import { frames } from './helpers.ts';
import { k3d } from './econ-helpers.ts';

/** A version 2 save of a new player who has earned `money` and spent nothing: the hatch in Jalan China is theirs. */
export const save2With = (money: number): string => JSON.stringify({
  v: 2, money, earned: money, spent: 0, ledger: { in: money > 0 ? { delivery: money } : {}, out: {} }, jobs: { delivery: money > 0 ? 1 : 0 }, rating: 4.5,
  owned: [{ id: 'hatch', kind: 'hatch', paint: START_PAINT, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: null }],
  using: 'hatch', hire: null, home: null, day: 0, photos: [], trials: {}, fines: [], outfit: {}, walker: null,
});

/** The starter kapcai on the riverside footpath of Jalan Main Bazaar (parked.ts STARTERS[1]). */
export const STARTER_KAPCAI = 'start:1';

/**
 * Stand the walker beside a parked vehicle (by its `key`, or the player's own one left standing: `owned`), once it
 * stands in the world, so that E would take it. Tries both sides of it and its ends.
 */
export async function standBy(page: Page, which: { key?: string; owned?: string }): Promise<void> {
  await page.waitForFunction((w) => (window as any).__k3d.play.parked.some((q: any) => (w.key ? q.key === w.key : q.owned === w.owned)), which, { timeout: 60_000 });
  for (let side = 0; side < 4; side++) {
    await page.evaluate(([w, side]) => {
      const k = (window as any).__k3d, q = k.play.parked.find((p: any) => (w.key ? p.key === w.key : p.owned === w.owned));
      const s = Math.sin(q.heading), c = Math.cos(q.heading);
      // (beside it: 1.6 m out from its middle on either side; or 2.6 m beyond either end)
      const [ox, oz] = side < 2 ? [c * 1.6 * (side ? -1 : 1), -s * 1.6 * (side ? -1 : 1)] : [s * 2.6 * (side === 2 ? 1 : -1), c * 2.6 * (side === 2 ? 1 : -1)];
      k.player.teleport(q.x + ox, q.z + oz);
      k.tpc.snap();
    }, [which, side] as const);
    await frames(page, 6);
    const ok = await page.evaluate((w) => { const n = (window as any).__k3d.play.near; return !!n && (w.key ? n.key === w.key : n.owned === w.owned); }, which);
    if (ok) return;
  }
  throw new Error(`could not stand in reach of ${JSON.stringify(which)}`);
}

/** Money, the hire in progress and what the Wallet has as hire, read from the game. */
export const hireState = (page: Page) => k3d(page, (k) => ({
  money: k.play.money, active: k.driving.active, kind: k.driving.kind, using: k.play.book.using,
  hire: k.play.book.hire ? { kind: k.play.book.hire.kind, minutes: k.play.book.hire.minutes } : null,
  session: k.play.session.out.hire ?? 0, all: k.play.book.ledger.out.hire ?? 0,
}));

/** Move the meter on to just before `minutes` at the wheel (test set-up only: the meter itself then runs on in play). */
export const meterTo = (page: Page, minutes: number) => page.evaluate((m) => { (window as any).__k3d.play.book.hire.minutes = m; }, minutes);

/** Wait for the game to take money down to `money` (the meter runs four checks a second). */
export const moneyIs = (page: Page, money: number, timeout = 15_000) =>
  expect.poll(() => k3d(page, (k) => k.play.money), { timeout }).toBeCloseTo(money, 5);
