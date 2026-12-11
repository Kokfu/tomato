// PLAN_ECONOMY.md E12a: helpers shared by the city's calendar specs (desktop and touch).
import type { Page } from '@playwright/test';
import { ECON, save2Rider, tenSen } from './econ-e4a-helpers.ts';

export { ECON, save2Rider, tenSen };
export const EVENTS = ECON.events;
/** A Food Fair day (22 Jul-16 Aug 2026), New Year's Eve (the countdown's closures from 16:00). */
export const FAIR_DAY = '2026-07-30', COUNTDOWN = '2026-12-31';
/** On Jalan Padungan by the Community Hall of the MBKS grounds, where Food Fair jobs start (events.ts). */
export const FAIR = { x: 2078, z: 692 };

/** The delivery fare for a trip (the taper above 5 km): the test's own copy of the rule. */
export function deliveryFare(trip: number): number {
  const km = trip / 1000, { fromKm, rate } = ECON.fares.taper, paid = km <= fromKm ? km : fromKm + (km - fromKm) * rate, c = ECON.fares.delivery;
  return tenSen(c.base + c.perKm * paid);
}

/** Set the game hour and have the calendar read at once (the desk reads it once a second). */
export const atHour = (page: Page, hour: number) => page.evaluate((hour) => { const k = (window as any).__k3d; k.setTime(hour); k.play.eventsDesk?.refresh(); }, hour);

/** The offers of a kind as plain data. */
export const offersOf = (page: Page, kind: string) => page.evaluate(async (kind) => {
  const p = (window as any).__k3d.play, list = await p.offers(kind);
  return list.map((o: any) => ({ id: o.id, kind: o.kind, trip: o.trip, fare: o.fare, level: o.level ?? 0, event: o.event ?? null, surge: o.surge ?? 1, why: o.surgeWhy ?? [], from: { x: o.from.x, z: o.from.z, name: o.from.name ?? '', group: o.from.group }, to: { x: o.to.x, z: o.to.z, group: o.to.group } }));
}, kind) as Promise<{ id: number; kind: string; trip: number; fare: number; level: number; event: string | null; surge: number; why: string[]; from: { x: number; z: number; name: string; group: string }; to: { x: number; z: number; group: string } }[]>;

/**
 * Watch the traffic every frame from now on (window.__e12): vehicles on the closed edges, the frames watched and the
 * most vehicles at once.
 */
export const watchClosed = (page: Page, edges: number[]) => page.evaluate((edges) => {
  const set = new Set(edges), w = { frames: 0, bad: [] as string[], vehicles: 0 };
  (window as any).__e12 = w;
  const tick = () => {
    const t = (window as any).__k3d.life?.traffic;
    if (t) {
      w.frames++;
      for (const v of t.vehicles) if (set.has(v.cur.e) && w.bad.length < 20) w.bad.push(`${v.id} on edge ${v.cur.e}`);
      w.vehicles = Math.max(w.vehicles, t.vehicles.length);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, edges);
export const watched = (page: Page) => page.evaluate(() => (window as any).__e12 as { frames: number; bad: string[]; vehicles: number });

/** The Jobs screen's rows on the phone (ids), and those squeezed below their content (E6a's finding). */
export const jobRows = (page: Page) => page.locator('#phone .ph-body > .ph-row').evaluateAll((rs) => rs.map((r) => r.id));
export const squeezed = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#phone .ph-body > .ph-row')].filter((r) => r.scrollHeight > r.clientHeight + 1).map((r) => r.id));
