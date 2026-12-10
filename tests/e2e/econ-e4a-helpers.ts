// PLAN_ECONOMY.md E4a: helpers shared by the kapcai express specs (desktop and touch).
import type { Page } from '@playwright/test';
import { START_PAINT } from '../../src/vehicle/VehiclePhysics.ts';
import { k3d } from './econ-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { ECON, tenSen } from './econ-e3a-helpers.ts';

export { ECON, tenSen };

/** A version 2 save of a player with `jobs` deliveries done whose own vehicle, in use, is of `kind`. */
export const save2Rider = (kind: string, jobs: number, money = 20): string => JSON.stringify({
  v: 2, money, earned: money, spent: 0, ledger: { in: { delivery: money }, out: {} }, jobs: { delivery: jobs }, clean: { delivery: jobs }, rating: 4.5,
  owned: [{ id: kind, kind, paint: START_PAINT, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: null }],
  using: kind, hire: null, home: null, day: 0, photos: [], trials: {}, fines: [], outfit: {}, walker: null,
});

/**
 * A Padungan back-lane run: a restaurant near Jalan Padungan's east end to a customer by its west end. 525 m by the
 * kapcai's route through the alleys behind the shophouse rows, 628 m by the car's route (unit test econ-e4a-express).
 */
export const RUN = { from: [1249, 260], to: [898, 138] } as const;

/** The express fare for a trip (the taper above 5 km): the test's own copy of the rule. */
export function expressFare(trip: number): number {
  const km = trip / 1000, { fromKm, rate } = ECON.fares.taper, paid = km <= fromKm ? km : fromKm + (km - fromKm) * rate;
  return tenSen(ECON.fares.express.base + ECON.fares.express.perKm * paid);
}
export const expressPar = (trip: number) => ECON.tips.expressPar.seconds + trip / ECON.tips.expressPar.metresPerSecond;

/** At the wheel: stand the vehicle on the road by a point, facing along it (test set-up only). */
export async function rideTo(page: Page, x: number, z: number): Promise<void> {
  await k3d(page, (k) => k.play.load());
  const pose = await page.evaluate(([x, z]) => {
    const g = (window as any).__k3d.play.graph, s = g.snap(x, z, 80, undefined, (e: number) => g.typeOf(e) !== 'service')[0];
    const p = g.epts[s.edge];
    return [s.x, s.z, Math.atan2(p[p.length - 2] - p[0], p[p.length - 1] - p[1])] as [number, number, number];
  }, [x, z]);
  await carTo(page, ...pose);
}

/** Take the Padungan back-lane run as an offer of the phone would make it (the real places of jobs.json). Returns it. */
export function takeRun(page: Page): Promise<{ trip: number; fare: number; lanes: number }> {
  return page.evaluate(async ([from, to, base, perKm]) => {
    const k = (window as any).__k3d, play = k.play;
    await play.load();
    const g = play.graph, at = (p: readonly number[]) => play.sites.find((s: any) => s.x === p[0] && s.z === p[1]);
    const a = at(from), b = at(to);
    const stop = (e: number) => g.typeOf(e) !== 'service' && !(g.eflags[e] & 2);
    const r = g.route(a.x, a.z, b.x, b.z, { maxSnapStart: 250, maxSnap: 160, endEdge: stop, profile: 'kapcai' });
    let lanes = 0;
    for (let i = 0; i < r.segEdge.length; i++) if (r.segEdge[i] >= 0 && g.typeOf(r.segEdge[i]) === 'service') lanes += r.cum[i + 1] - r.cum[i];
    const fare = Math.round((base + (perKm * r.length) / 1000) * 10) / 10;
    const p = k.player.position;
    const offer = { id: 9001, kind: 'express', from: a, to: b, approach: Math.hypot(p.x - a.x, p.z - a.z), trip: r.length, lanes: Math.round(lanes), fare };
    play.accept(offer);
    return { trip: r.length, fare, lanes };
  }, [RUN.from, RUN.to, ECON.fares.express.base, ECON.fares.express.perKm] as const);
}

/** The GPS route of the job in hand, once it is planned: its points, its profile, and the alley and service metres on it. */
export async function jobRoute(page: Page, stage: 'pickup' | 'dropoff'): Promise<{ points: [number, number][]; profile: string | null; alleys: number; service: number; length: number }> {
  await page.waitForFunction((stage) => { const k = (window as any).__k3d, n = k.minimap.nav; return k.play.job?.stage === stage && n && n.target.id === 'job-goal' && n.mode === 'drive' && !!n.route && n.target.name.startsWith(stage === 'pickup' ? 'pick-up' : 'drop-off'); }, stage, { timeout: 20_000 }).catch(async (e) => {
    console.log('nav', JSON.stringify(await k3d(page, (k) => { const n = k.minimap.nav, j = k.play.job; return { stage: j?.stage, from: [j?.offer.from.x, j?.offer.from.z], to: [j?.offer.to.x, j?.offer.to.z], car: [k.driving.car.x, k.driving.car.z], active: k.driving.active, nav: n && { id: n.target.id, name: n.target.name, mode: n.mode, route: !!n.route, profile: n.profile, x: n.target.x, z: n.target.z } }; })));
    throw e;
  });
  return k3d(page, (k) => {
    const n = k.minimap.nav, r = n.route, g = k.play.graph, points: [number, number][] = [];
    let alleys = 0, service = 0;
    for (let i = 0; i < r.points.length; i += 2) points.push([r.points[i], r.points[i + 1]]);
    for (let i = 0; i < r.segEdge.length; i++) {
      const e = r.segEdge[i], l = r.cum[i + 1] - r.cum[i];
      if (e < 0) continue;
      if (g.eflags[e] & 16) alleys += l;
      if (g.typeOf(e) === 'service') service += l;
    }
    return { points, profile: n.profile ?? null, alleys, service, length: r.length };
  });
}
