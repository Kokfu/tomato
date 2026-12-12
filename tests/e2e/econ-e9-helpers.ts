// PLAN_ECONOMY.md E9: helpers of the tambang specs (desktop and touch). The water route is worked out here, in node, on
// the same shipped chunks the game loads (tools/generate-world/river-world.ts); the helmsman steers it in the page
// through the touch fields of Input, the path the keys and the touch pedals take, and checks every frame that the boat
// lies wholly on the water.
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { DATA } from './helpers.ts';
import { loadAt } from './econ-helpers.ts';
import { parseJetties, waterRoute } from '../../src/play/ferry.ts';
import type { Jetty } from '../../src/play/ferry.ts';
import { riverWorld } from '../../tools/generate-world/river-world.ts';
import type { RiverWorld } from '../../tools/generate-world/river-world.ts';

export const JETTIES: Jetty[] = parseJetties(JSON.parse(readFileSync('src/play/jetties.json', 'utf8')));
export const jetty = (name: string): Jetty => { const j = JETTIES.find((q) => q.name === name); if (!j) throw new Error(`no jetty ${name}`); return j; };

let river: RiverWorld | null = null;
/** The way over open water from one jetty's mooring to another's, every 3 m. */
export function routeBetween(from: Jetty, to: Jetty): [number, number][] {
  if (!river) {
    const xs = JETTIES.map((j) => j.dock[0]), zs = JETTIES.map((j) => j.dock[1]);
    river = riverWorld(Math.min(...xs) - 500, Math.min(...zs) - 500, Math.max(...xs) + 500, Math.max(...zs) + 500, DATA);
  }
  const r = river, route = waterRoute(from, to, (x, z) => r.open(x, z));
  if (!route) throw new Error(`no water route ${from.name} -> ${to.name}`);
  const pts: [number, number][] = [];
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
    for (let q = 1; q <= m; q++) pts.push([a[0] + ((b[0] - a[0]) * q) / m, a[1] + ((b[1] - a[1]) * q) / m]);
  }
  return pts;
}

/** Stand the walker at a jetty's boarding place, facing the moored tambang, with the area loaded. */
export async function atJetty(page: Page, j: Jetty): Promise<void> {
  await loadAt(page, j.stand[0], j.stand[2]);
  await page.evaluate((j) => {
    const k = (window as any).__k3d;
    k.player.teleport(j.stand[0], j.stand[2]);
    k.player.heading = Math.atan2(j.dock[0] - j.stand[0], j.dock[1] - j.stand[2]);
    k.tpc.yaw = k.player.heading - Math.PI;
    k.tpc.snap();
  }, j);
}

export interface SailResult { arrived: boolean; seconds: number; frames: number; aground: number; offWater: number; blocked: Record<string, number>; maxKmh: number }

/**
 * Steer the tambang at the helm along `pts` (touch fields of Input: the same path as the keys and the pedals), slowing
 * to come alongside the last point's jetty; resolves when `until` holds or the time runs out. Every frame: does the
 * hull lie afloat (BoatBody.canLie), is its centre on the water?
 */
export function sail(page: Page, pts: [number, number][], opts: { noRecover?: boolean; speedup?: number; maxSeconds?: number; until?: 'paid' | 'alongside' | 'reached'; dock?: [number, number] } = {}): Promise<SailResult> {
  return page.evaluate(({ pts, opts }) => new Promise<SailResult>((resolve) => {
    const k = (window as any).__k3d, f = k.play.ferry, b = f.boat, c = k.world.collision, inp = k.input;
    const speedup = opts.speedup ?? 3, until = opts.until ?? 'paid', paid0 = f.done.length;
    k.setStepsPerFrame(speedup); k.setSimulatedDt(1 / 60);
    const dock = opts.dock ?? pts[pts.length - 1];
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    // (from the route point nearest the boat; held against something for a second, it backs off for a second and a half)
    let i = 0, frames = 0, aground = 0, offWater = 0, maxKmh = 0, stuck = 0, backing = 0;
    for (let n = 1, bd = Infinity; n < pts.length; n++) { const d = Math.hypot(pts[n][0] - b.x, pts[n][1] - b.z); if (d < bd) { bd = d; i = n; } }
    const blocked: Record<string, number> = {};
    const max = ((opts.maxSeconds ?? 300) * 60) / speedup;
    const done = (arrived: boolean) => {
      inp.touchX = inp.touchY = 0;
      k.setStepsPerFrame(1);
      resolve({ arrived, seconds: (frames * speedup) / 60, frames, aground, offWater, blocked, maxKmh });
    };
    const tick = () => {
      frames++;
      if (!b.canLie(b.x, b.z, b.heading)) aground++;
      if (!c.inWater(b.x, b.z)) offWater++;
      if (b.blocked) blocked[b.blocked] = (blocked[b.blocked] ?? 0) + 1;
      maxKmh = Math.max(maxKmh, b.kmh);
      if (until === 'paid' ? f.done.length > paid0 : until === 'reached' ? Math.hypot(dock[0] - b.x, dock[1] - b.z) < 8 : !!f.alongside && Math.hypot(f.alongside.dock[0] - dock[0], f.alongside.dock[1] - dock[1]) < 1) return done(true);
      if (!f.active || frames > max) return done(false);
      while (i < pts.length - 1 && Math.hypot(pts[i][0] - b.x, pts[i][1] - b.z) < 7) i++;
      const left = Math.hypot(dock[0] - b.x, dock[1] - b.z);
      const err = wrap(Math.atan2(pts[i][0] - b.x, pts[i][1] - b.z) - b.heading);
      const want = left < 25 ? Math.max(0.6, left / 10) : Math.abs(err) > 0.8 ? 1.5 : 9;
      stuck = b.blocked && b.speed < 0.3 ? stuck + speedup : 0;
      if (stuck > 60 && !opts.noRecover) { backing = 90; stuck = 0; }
      if (backing > 0) { backing -= speedup; inp.touchX = err > 0 ? 1 : -1; inp.touchY = -1; }
      else {
        inp.touchX = Math.max(-1, Math.min(1, -err * 2.5));
        inp.touchY = b.vf < want ? 1 : b.vf > want + 0.5 ? -1 : 0;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), { pts, opts });
}
