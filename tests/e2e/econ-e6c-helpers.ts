// PLAN_ECONOMY.md E6c: helpers shared by the tour guide specs (desktop and touch).
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { k3d } from './econ-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { save2Rider } from './econ-e4a-helpers.ts';
import { ECON, tenSen } from './econ-e3a-helpers.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import type { Site } from '../../src/play/sites.ts';

export { ECON, tenSen };

const graph = new RouteGraph(JSON.parse(readFileSync('public/data/kuching/drive-graph.json', 'utf8')) as GraphFile);
/** A road point near (x, z), facing along its mapped edge: a pose to stand the car at. */
export function poseAt(x: number, z: number): [number, number, number] {
  const s = graph.snap(x, z, 60, undefined, (e) => isStoppingEdge(graph, e))[0];
  const a = graph.ea[s.edge], b = graph.eb[s.edge];
  return [s.x, s.z, Math.atan2(graph.nx[b] - graph.nx[a], graph.nz[b] - graph.nz[a])];
}
/** Jalan Main Bazaar on the Waterfront: hotels all round, the old town's landmarks within reach. */
export const WATERFRONT = poseAt(169, -112);

/** Landmarks a tour guide has photographed (E6b's album), for the unlock. */
export const PHOTOGRAPHED = ['square-tower', 'old-courthouse', 'plaza-merdeka', 'textile-museum', 'st-thomas', 'st-joseph'];

/**
 * A version 2 save of a player the tour guide is open to: `rides` taxi fares done (the unlock's passenger rides), clean,
 * a rating of `rating`, in their own `kind`, with `tourPhotos` landmarks in the photo hunt's album (E6b's part of the unlock).
 */
export function save2Tourist(rides = ECON.unlocks.tourRides, rating = ECON.unlocks.tourRating, kind = 'hatch'): string {
  const s = JSON.parse(save2Rider(kind, 0, 30));
  s.jobs = { taxi: rides }; s.clean = { taxi: rides }; s.rating = rating; s.ledger = { in: { taxi: 30 }, out: {} };
  s.album = { shots: PHOTOGRAPHED.slice(0, ECON.unlocks.tourPhotos), night: [], rain: [], sets: [] };
  return JSON.stringify(s);
}

/**
 * Keep every street closed to the moving traffic (E7's closures; parked vehicles stay). The tour specs stand the car at
 * each goal by teleport, and on Jalan Main Bazaar a vehicle already on its way often ran into it there (closing at about
 * 10 m/s, too close to brake): the bump toast replaced "Tourist aboard" and the tip lost its share (econ-e6c:37, flaky
 * on base). `?life=0` cannot do this: the economy waits for life. Again after a reload.
 */
export const noTraffic = (page: Page): Promise<void> => k3d(page, (k) => {
  const t = k.life.traffic;
  t.close('e6c-quiet', Array.from({ length: t.g.edgeCount }, (_, e) => e));
  if (t.vehicles.length) throw new Error(`${t.vehicles.length} vehicles left after closing every street`);
});

/** The offers on the Tours screen, as Play made them. */
export interface TourShown { id: number; kind: string; fare: number; trip: number; from: string; site: Site; stops: { name: string; x: number; z: number }[] }
export const toursShown = (page: Page): Promise<TourShown[]> => k3d(page, (k) => k.play.offersShown.map((o: any) => ({ id: o.id, kind: o.kind, fare: o.fare, trip: o.trip, from: o.from.group, site: o.from, stops: (o.stops ?? []).map((s: any) => ({ name: s.name, x: s.x, z: s.z })) })));

/** The most a tour pays before its tip (the test's own copy of the rule): its fare, every stop and the bonus. */
export const tourMost = (fare: number, stops: number) => tenSen(fare + stops * ECON.fares.tour.perStop + ECON.tour.allStops);

/**
 * On a tour's way to a stop: stand the car at the end of the GPS route (the tour stop) and hold it there until the stop
 * is made (`tour.stopSeconds` of play). Returns the stop's landmark.
 */
export async function makeStop(page: Page): Promise<string> {
  const at = await k3d(page, (k) => k.play.job.at);
  await page.waitForFunction(() => { const k = (window as any).__k3d, n = k.minimap.nav; return n && n.target.id === 'job-goal' && n.mode === 'drive' && !!n.route && n.target.name.startsWith('tour stop'); }, null, { timeout: 20_000 });
  const end = await k3d(page, (k) => { const r = k.minimap.nav.route.points, n = r.length; return [r[n - 2], r[n - 1], Math.atan2(r[n - 2] - r[n - 4], r[n - 1] - r[n - 3])] as [number, number, number]; });
  const name = await k3d(page, (k) => k.play.job.offer.stops[k.play.job.at].name as string);
  await carTo(page, ...end);
  await page.waitForFunction((at) => { const j = (window as any).__k3d.play.job; return !j || (j.at ?? 0) > at; }, at, { timeout: 30_000 });
  return name;
}
