// PLAN_ECONOMY.md E6b: helpers shared by the photo hunt specs (desktop and touch).
import type { Page } from '@playwright/test';
import { START_PAINT } from '../../src/vehicle/VehiclePhysics.ts';
import { frames } from './helpers.ts';
import { k3d, loadAt } from './econ-helpers.ts';
import { ECON } from './econ-e3a-helpers.ts';

export { ECON };

/**
 * The Done-when places (tests/unit/econ-e6b-photo.test.ts pins them on the map): Tua Pek Kong Temple, 30 m from its
 * point: east of it on the open street it is in view; on the far side of the row north of it, a building is in the way.
 */
export const TPK = { id: 'tua-pek-kong', name: 'Tua Pek Kong Temple' };
export const VALID = { x: 533, z: 151 }, BEHIND = { x: 503, z: 181 };
/** The Chinese History Museum, in view from the riverside 30 m east of it (the last of the museums set). */
export const CHM = { id: 'chinese-history-museum', name: 'Chinese History Museum', at: { x: 503, z: 90 } };

/** A landmark's point on the map, as the game has it. */
export const landmarkAt = (page: Page, id: string): Promise<{ x: number; z: number; name: string }> => page.evaluate((id) => {
  const l = (window as any).__k3d.world.landmarks.landmarks.find((q: { id: string }) => q.id === id);
  return { x: l.x, z: l.z, name: l.name };
}, id);

/**
 * Stand the walker at (x, z) and look at (lx, lz) through their own eyes (first person, the yaw held), so the camera is
 * where the player stands (test set-up only).
 */
export async function aimFrom(page: Page, x: number, z: number, lx: number, lz: number): Promise<void> {
  await loadAt(page, x, z);
  await page.evaluate(([x, z, lx, lz]) => {
    const k = (window as any).__k3d;
    k.player.teleport(x, z);
    k.tpc.firstPerson = true;
    k.tpc.autoFollow = false;
    k.tpc.yaw = Math.atan2(-(lx - x), -(lz - z));
    k.tpc.pitch = 0;
    k.tpc.snap();
  }, [x, z, lx, lz]);
  await frames(page, 6);
}

/** A version 2 save from before E6b (no album) with some money; `album`, when given, is added. */
export const save2Walker = (money = 20, album?: object): string => JSON.stringify({
  v: 2, money, earned: money, spent: 0, ledger: { in: { delivery: money }, out: {} }, jobs: { delivery: 3 }, clean: { delivery: 3 }, rating: 4.5,
  owned: [{ id: 'hatch', kind: 'hatch', paint: START_PAINT, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: null }],
  using: 'hatch', hire: null, home: null, day: 0, photos: [], trials: {}, fines: [], outfit: {}, walker: null, ...(album ? { album } : {}),
});

export const money = (page: Page): Promise<number> => k3d(page, (k) => k.play.money);
export const album = (page: Page): Promise<{ shots: string[]; night: string[]; rain: string[]; sets: string[] }> => k3d(page, (k) => JSON.parse(JSON.stringify(k.play.book.album)));
