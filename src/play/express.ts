// E4a (PLAN_ECONOMY.md): the kapcai express. Short, hot food runs inside the old town, ridden on a kapcai, priced by
// the kapcai's own route (src/ui/Router.ts profile 'kapcai': the back lanes and service roads a car's route avoids).
// Pure (no three.js, no DOM): the districts, the offers and who may take them, unit-tested under Node.
//
// Every express offer is a pair of old-town places whose kapcai route uses at least `express.laneM` metres of service
// road or alley and is no longer than the car's route between them; the fare and the par count that kapcai route.
// Only a kapcai takes an express job and only a kapcai finishes it (both stops need one), so a car never earns it.
import { fareFor, ROAD_STRETCH } from './missions.ts';
import type { Offer } from './missions.ts';
import { tuning } from './economy.ts';
import type { Site } from './sites.ts';

/**
 * The old town of the express, as world rectangles [minX, minZ, maxX, maxZ] (metres, +x east, +z south), drawn round
 * the mapped streets of each district with their back lanes.
 */
export const OLD_TOWN: readonly { name: string; box: readonly [number, number, number, number] }[] = [
  { name: 'Jalan Gambier', box: [-230, -265, 115, -130] },
  { name: "India Street's edges", box: [-420, -200, 60, 90] },
  { name: 'Main Bazaar', box: [60, -175, 450, 70] },
  { name: 'Carpenter Street', box: [40, -60, 280, 120] },
  { name: 'Jalan China', box: [130, -90, 250, 50] },
  { name: 'Padungan', box: [880, 20, 1450, 420] },
];

/** Is a point inside one of the old town's districts? */
export function inOldTown(p: { x: number; z: number }): boolean {
  return OLD_TOWN.some(({ box: [a, b, c, d] }) => p.x >= a && p.x <= c && p.z >= b && p.z <= d);
}

/** The district a point is in (the first that holds it), for the phone's note; '' outside them. */
export function districtOf(p: { x: number; z: number }): string {
  return OLD_TOWN.find(({ box: [a, b, c, d] }) => p.x >= a && p.x <= c && p.z >= b && p.z <= d)?.name ?? '';
}

/** Food places to collect from and customers to deliver to: the old-town places of a delivery's groups. */
const FROM = ['food'], TO = ['stay', 'office', 'school', 'care', 'shop'];

/** Straight-line bands of the three express offers: how far the pick-up is, and how long the run. Short and hot. */
export const EXPRESS_BANDS: readonly { near: [number, number]; trip: [number, number] }[] = [
  { near: [0, 400], trip: [150, 450] },
  { near: [100, 700], trip: [400, 800] },
  { near: [200, 1000], trip: [700, 1300] },
];

/** A kapcai route between two points: its length, and how much of it is on service roads and alleys (metres). */
export interface LaneRoute { length: number; lanes: number }

export interface ExpressOptions {
  /** The kapcai route between two points, or null when none. */
  kapcai: (ax: number, az: number, bx: number, bz: number) => LaneRoute | null;
  /** The car route's length between two points, or null when none. */
  car: (ax: number, az: number, bx: number, bz: number) => number | null;
  rand: () => number;
  nextId?: number;
  /** E3a's long-trip taper (default on). */
  taper?: boolean;
}

/**
 * Is a kapcai route worth an express run? It uses at least `express.laneM` metres of service road or alley, and it is
 * no longer than the car's route (`carLength`; null: no car route at all, which the kapcai's lanes beat).
 */
export function isBackLaneRun(k: LaneRoute, carLength: number | null): boolean {
  return k.lanes >= tuning('express').laneM && (carLength === null || k.length <= carLength + 1e-6);
}

/** The par of an express run (seconds): `tips.expressPar`, 15 s + 1 s per 9 m of the kapcai route. */
export function expressPar(tripMetres: number): number {
  const { seconds, metresPerSecond } = tuning('tips').expressPar;
  return seconds + Math.max(0, tripMetres) / metresPerSecond;
}

/**
 * Up to three express offers from where the player is: old-town food places to old-town customers, each a back-lane
 * run (`isBackLaneRun`). Route searches only here (a phone action): up to `express.tries` pairs an offer, each a kapcai
 * and a car route, then the approach.
 */
export function makeExpressOffers(sites: readonly Site[], x: number, z: number, o: ExpressOptions): Offer[] {
  const town = sites.filter(inOldTown);
  const from = town.filter((s) => FROM.includes(s.group)), to = town.filter((s) => TO.includes(s.group));
  const out: Offer[] = [], used = new Set<Site>();
  let id = o.nextId ?? 1;
  const pick = <T>(list: T[]): T | null => (list.length ? list[Math.floor(o.rand() * list.length) % list.length] : null);
  for (const band of EXPRESS_BANDS) {
    const starts = from.filter((s) => { const d = Math.hypot(s.x - x, s.z - z); return d >= band.near[0] && d <= band.near[1] && !used.has(s); });
    for (let t = 0; t < tuning('express').tries; t++) {
      const a = pick(starts);
      if (!a) break;
      const b = pick(to.filter((s) => { const d = Math.hypot(s.x - a.x, s.z - a.z); return s !== a && d >= band.trip[0] && d <= band.trip[1] && !used.has(s); }));
      if (!b) continue;
      const k = o.kapcai(a.x, a.z, b.x, b.z);
      if (!k || k.length < 80 || k.length > band.trip[1] * ROAD_STRETCH || !isBackLaneRun(k, o.car(a.x, a.z, b.x, b.z))) continue;
      const approach = o.kapcai(x, z, a.x, a.z);
      if (!approach || approach.length > band.near[1] * 3 + 400) continue;
      used.add(a); used.add(b);
      out.push({ id: id++, kind: 'express', from: a, to: b, approach: approach.length, trip: k.length, lanes: Math.round(k.lanes), fare: fareFor('express', k.length, o.taper ?? true) });
      break;
    }
  }
  return out;
}

/**
 * Why express runs cannot be taken now ('' when they can): the unlock (`unlocks.expressJobs` jobs done; a kapcai,
 * hired, owned or borrowed) and, at the wheel of a kapcai, being in the old town.
 */
export function expressBlock(jobsDone: number, onKapcai: boolean): string {
  const need = tuning('unlocks').expressJobs;
  if (jobsDone < need) return `Opens after ${need} jobs done: ${need - jobsDone} to go.`;
  if (!onKapcai) return 'Express runs are ridden on a kapcai: hire one (walk up to a parked kapcai) or ride your own.';
  return '';
}
