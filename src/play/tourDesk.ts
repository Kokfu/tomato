// E6c (PLAN_ECONOMY.md E6), flag `tour`: the tour guide as the phone shows it. The rules are tour.ts's; jobs, routes
// and money are Play's. This is what the Jobs app's Tours row and screen say, the unlock, and the toasts at the stops.
// Pure (no three.js, no DOM), so the unit tests run it under Node.
import { tuning } from './economy.ts';
import { formatRM } from './missions.ts';
import type { Job, JobKind } from './missions.ts';
import { allStopsBonus, nextStop, stopPay } from './tour.ts';

/** What the phone's Tours screen and the Jobs row show. */
export interface TourView {
  /** The Jobs app's row: "Three landmarks and back · any car" / the lock. */
  line: string;
  /** Why tours cannot be taken now ('' when they can). */
  block: string;
  /** How a tour works and pays. */
  rule: string;
}

/** The passenger kinds whose jobs count as rides towards the tour guide's unlock (section 3: "after 10 rides"). */
export const RIDE_JOBS: readonly JobKind[] = ['taxi', 'ride', 'airport', 'sentral', 'tour'];
export const ridesDone = (jobs: Partial<Record<JobKind, number>>): number => RIDE_JOBS.reduce((s, k) => s + (jobs[k] ?? 0), 0);

/**
 * The unlock (section 3: "4.5 stars after 10 rides, and 5 landmarks photographed"): `tourRides` passenger jobs done
 * and, while the rating is on, a rating of `tourRating` or more; while the photo hunt (E6b, flag `photo`) is on,
 * `tourPhotos` landmarks photographed (the album's shots; `photos` null: not counted). '' when open, else what is still
 * needed.
 */
export function tourLock(rides: number, rating: number | null, photos: number | null = null): string {
  const u = tuning('unlocks'), need: string[] = [];
  if (rides < u.tourRides) need.push(`${u.tourRides} passenger rides (${rides} so far)`);
  if (rating !== null && rating < u.tourRating) need.push(`a rating of ${u.tourRating.toFixed(1)} ★ (${rating.toFixed(1)} now)`);
  // (integration of E6b and E6c: section 3's "and 5 landmarks photographed")
  if (photos !== null && photos < u.tourPhotos) need.push(`${u.tourPhotos} landmarks photographed (${photos} so far)`);
  return need.length ? `Tours open after ${need.join(' and ')}.` : '';
}

export function tourView(rides: number, rating: number | null, inCar: boolean, onKapcai: boolean, photos: number | null = null): TourView {
  const lock = tourLock(rides, rating, photos), t = tuning('tour');
  const block = lock || (inCar ? '' : onKapcai ? 'A tourist and their camera bag need a car: a kapcai has no room.' : 'Tourists ride in a car: get into one first (your own, one on hire or one borrowed).');
  return {
    line: lock ? `Locked · ${lock.replace(/^Tours open after /, 'after ').replace(/\.$/, '')}` : block ? 'Three landmarks and back · needs a car' : 'Three landmarks and back · any car',
    block,
    rule: `A tourist at a hotel near you: three of the town's landmarks, and back to the hotel. At each, stop where the GPS ends, in view of it, and stand still ${t.stopSeconds} s while they take photographs. ${formatRM(stopPay())} a stop, ${formatRM(allStopsBonus())} more for all three, and a tip for a smooth ride on time. A stop can be skipped from the job card: it pays nothing.`,
  };
}

/** The job card's and HUD's line for a tour on its way: "Stop 2 of 3: in view of Square Tower". */
export function tourStep(job: Job): string {
  const s = nextStop(job), n = job.offer.stops?.length ?? 0;
  return s ? `Stop ${(job.at ?? 0) + 1} of ${n}: stop in view of` : 'Take the tourist back to';
}

/** The toast when a stop is made, or skipped. */
export function stopToast(job: Job, made: boolean, name: string): string {
  const n = job.offer.stops?.length ?? 0, next = nextStop(job);
  const then = next ? `Next: ${next.name}.` : 'Now back to the hotel.';
  return made
    ? `Photographs taken at ${name} (${job.seen ?? 0} of ${n} stops): ${formatRM(stopPay())}. ${then}`
    : `Skipped ${name}: no pay for that stop, and no bonus for all ${n}. ${then}`;
}
