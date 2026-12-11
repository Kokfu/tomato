// PLAN_ECONOMY.md E6a: helpers shared by the courier round specs (desktop and touch).
import type { Page } from '@playwright/test';
import { k3d } from './econ-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { ECON, tenSen } from './econ-e3a-helpers.ts';

export { ECON, tenSen };

/** Courier, parcel and express-delivery companies of Kuching and Malaysia: none may appear on the phone or in a toast. */
export const COMPANIES = /pos\s?laju|pos malaysia|j\s?&\s?t\b|gdex|gd express|\bdhl\b|fedex|ninja\s?van|city-?link|skynet|lalamove|shopee|\babx\b|nationwide express|aramex|best express|flash express|janio|grab\s?express|kangaroo|airpak|line clear|easyparcel/i;

/** A round's fare: RM a drop + RM a km of its planned road (the long-trip taper above 5 km): the test's own copy. */
export function roundFare(drops: number, trip: number): number {
  const c = ECON.fares.courier, km = trip / 1000, { fromKm, rate } = ECON.fares.taper, paid = km <= fromKm ? km : fromKm + (km - fromKm) * rate;
  return tenSen(c.perDrop * drops + c.perKm * paid);
}
/** What the k-th parcel handed over pays: equal shares, the last the rest. */
export function dropPayOf(fare: number, n: number, k: number): number {
  const share = tenSen(fare / n);
  return k < n - 1 ? share : tenSen(fare - share * (n - 1));
}
/** The most a round's bonus pays. */
export const bonusOf = (fare: number) => tenSen(fare * ECON.fares.courier.roundBonus);

/** The courier rounds on the phone, as Play made them. */
export interface Round { id: number; n: number; fare: number; trip: number; from: string; drops: { x: number; z: number; group: string }[] }
export const rounds = (page: Page): Promise<Round[]> => k3d(page, (k) => k.play.offersShown.map((o: any) => ({ id: o.id, n: o.drops?.length ?? 0, fare: o.fare, trip: o.trip, from: o.from.group, drops: (o.drops ?? []).map((d: any) => ({ x: d.x, z: d.z, group: d.group })) })));

/** The round in hand: its stage, the drops made, the one the GPS leads to. */
export const inHand = (page: Page): Promise<{ stage: string; done: boolean[]; next: number } | null> => k3d(page, (k) => { const j = k.play.job; return j ? { stage: j.stage, done: [...(j.done ?? [])], next: j.next } : null; });

/**
 * At the wheel on a round's drop-off leg: wait for the GPS route to the drop it leads to, stand the vehicle at the
 * route's end, and wait for that parcel to be handed over. Returns the drop's index.
 */
export async function toNextDrop(page: Page): Promise<number> {
  await page.waitForFunction(() => {
    const k = (window as any).__k3d, j = k.play.job, n = k.minimap.nav;
    if (!j || j.stage !== 'dropoff' || !n || n.target.id !== 'job-goal' || !n.route || n.mode !== 'drive') return false;
    const d = j.offer.drops[j.next];
    return n.target.x === d.x && n.target.z === d.z && n.target.name.startsWith('drop-off');
  }, null, { timeout: 20_000 });
  const [i, made] = await k3d(page, (k) => [k.play.job.next, k.play.job.done.filter(Boolean).length] as [number, number]);
  const end = await k3d(page, (k) => { const r = k.minimap.nav.route.points, n = r.length; return [r[n - 2], r[n - 1], Math.atan2(r[n - 2] - r[n - 4], r[n - 1] - r[n - 3])] as [number, number, number]; });
  await carTo(page, ...end);
  await page.waitForFunction((made) => { const j = (window as any).__k3d.play.job; return !j || j.done.filter(Boolean).length > made; }, made, { timeout: 15_000 });
  return i;
}
