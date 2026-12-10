// PLAN_ECONOMY.md E0: helpers shared by the economy specs (desktop and touch).
import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { seedCharacter, start } from './helpers.ts';
import { placeCar } from './driving-helpers.ts';
import { CAR_START } from '../../src/vehicle/VehiclePhysics.ts';

export const k3d = <T>(page: Page, fn: (k: any) => T): Promise<T> => page.evaluate(`(${fn.toString()})(window.__k3d)`) as Promise<T>;

/** A version 1 save as night 2 writes it: a dented red taxi left where the first car waits. */
export const V1 = {
  v: 1, money: 12.4, earned: 42.2, delivery: 2, taxi: 3,
  vehicle: { kind: 'taxi', x: CAR_START.x, z: CAR_START.z, heading: CAR_START.heading, damage: 0.28, paint: 0xcc2222 },
};

/** Put saved values into the browser once, before the game first reads them (a later reload keeps what the game wrote). */
export async function openWith(page: Page, saved: Record<string, string>, url = './'): Promise<void> {
  await seedCharacter(page);
  await page.addInitScript((saved) => {
    if (sessionStorage.getItem('seeded')) return;
    for (const [key, value] of Object.entries(saved)) localStorage.setItem(key, value);
    sessionStorage.setItem('seeded', '1');
  }, saved);
  await page.goto(url);
}

export const stored = (page: Page, key: string): Promise<string | null> => page.evaluate((key) => localStorage.getItem(key), key);

/** Press Start and wait until the player's vehicle stands in the world with the traffic round it. */
export async function startAtCar(page: Page): Promise<void> {
  await start(page, { navigate: false });
  await page.waitForFunction(() => { const k = (window as any).__k3d; return k.driving.placed && k.life?.active; }, null, { timeout: 60_000 });
}

/** Stand the walker beside the player's own vehicle, clear of its body. */
export const standByCar = (page: Page) => page.evaluate(() => {
  const k = (window as any).__k3d, spot = k.driving.standSpot();
  if (!spot) return false;
  k.player.teleport(spot[0], spot[1]);
  k.tpc.snap();
  return true;
});

/** Stream the world round a place (the walker is stood there: test set-up only). */
export async function loadAt(page: Page, x: number, z: number): Promise<void> {
  await page.evaluate(([x, z]) => { const k = (window as any).__k3d; k.player.teleport(x, z); k.tpc.snap(); }, [x, z]);
  await page.waitForFunction(([x, z]) => { const k = (window as any).__k3d; return k.world.collision.isLoaded(x, z) && k.world.chunks.isReady(x, z); }, [x, z], { timeout: 60_000 });
}

/**
 * With an offer just taken at the wheel: stand the vehicle at the pick-up and then at the drop-off (the end of each
 * GPS route), until the fare is paid.
 */
export async function finishJob(page: Page): Promise<void> {
  for (const stage of ['pickup', 'dropoff'] as const) {
    await page.waitForFunction((stage) => { const k = (window as any).__k3d, n = k.minimap.nav; return k.play.job?.stage === stage && n && n.target.id === 'job-goal' && n.mode === 'drive' && !!n.route && n.target.name.startsWith(stage === 'pickup' ? 'pick-up' : 'drop-off'); }, stage, { timeout: 20_000 });
    const end = await k3d(page, (k) => { const r = k.minimap.nav.route.points, n = r.length; return [r[n - 2], r[n - 1], Math.atan2(r[n - 2] - r[n - 4], r[n - 1] - r[n - 3])] as [number, number, number]; });
    await loadAt(page, end[0], end[1]);
    await placeCar(page, ...end);
    await page.waitForFunction((stage) => { const j = (window as any).__k3d.play.job; return !j || j.stage !== stage; }, stage, { timeout: 15_000 });
  }
}

/** A line of the Wallet: the text of its three cells (category, this session, in all). */
export async function walletLine(page: Page, sel: string): Promise<string[]> {
  const row: Locator = page.locator(`#ph-wallet ${sel}`);
  await expect(row).toHaveCount(1);
  return row.locator('th,td').allTextContents();
}

export const rm = (v: number) => `RM ${v.toFixed(2)}`;

/** The HUD elements nothing new may overlap (the `overlaps()` check of m7-play-touch.spec.ts). */
export const HUD = ['location', 'wallet', 'minimap-wrap', 'topbar', 'minimap-ctl', 'nav-hint', 'speedo', 'gps-btn', 'steer-pad', 'btn-gas', 'btn-brake', 'btn-hb', 'btn-exit', 'btn-cam', 'btn-reset', 'btn-horn', 'joystick', 'btn-run', 'btn-jump', 'car-prompt', 'attribution', 'fuel-fill', 'workshop-open', 'dealer-open'];
export const overlaps = (page: Page) => page.evaluate((ids) => {
  const vw = innerWidth, vh = innerHeight, out: string[] = [];
  const els = ids.map((id) => {
    const el = document.getElementById(id);
    if (!el) return null;
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (r.width < 1 || r.height < 1 || s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return null;
    for (let p = el.parentElement; p; p = p.parentElement) if (getComputedStyle(p).display === 'none') return null;
    return { id, el, r };
  }).filter(Boolean) as { id: string; el: HTMLElement; r: DOMRect }[];
  for (const a of els) if (a.r.left < -0.5 || a.r.top < -0.5 || a.r.right > vw + 0.5 || a.r.bottom > vh + 0.5) out.push(`${a.id} off screen`);
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
    const a = els[i], b = els[j];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 1 && h > 1) out.push(`${a.id} x ${b.id} (${w.toFixed(0)}x${h.toFixed(0)})`);
  }
  return out;
}, HUD);

/**
 * The phone as it is now: inside the screen, nothing wider than it, its screen not needing to scroll (`all`), and every
 * listed button on top (nothing of the touch controls over it) and big enough for a finger.
 */
export async function fits(page: Page, ids: string[]): Promise<void> {
  const got = await page.evaluate((ids) => {
    const phone = document.getElementById('phone')!, body = phone.querySelector('.ph-body') as HTMLElement, r = phone.getBoundingClientRect();
    return {
      inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
      sideways: body.scrollWidth - body.clientWidth, down: body.scrollHeight - body.clientHeight,
      buttons: ids.map((id) => { const b = document.getElementById(id)!.getBoundingClientRect(); return [id, document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('button')?.id ?? '', Math.min(b.width, b.height) >= 38]; }),
    };
  }, ids);
  expect(got).toEqual({ inside: true, sideways: 0, down: 0, buttons: ids.map((id) => [id, id, true]) });
}
