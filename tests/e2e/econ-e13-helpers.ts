// PLAN_ECONOMY.md E13: helpers shared by the regulars specs (desktop and touch).
import { save2Rider } from './econ-e4a-helpers.ts';
import { ECON } from './econ-e3a-helpers.ts';

export { ECON };

/** A contract as the save holds it: an office near the old town, its orders from a restaurant 1.2 km away (RM 7.20). */
export const CONTRACT = {
  id: 1, place: { x: 300, z: -150, group: 'office' }, from: { x: 700, z: -150, group: 'food' }, trip: 1200, fare: 7.2,
};

/**
 * Game day 1 in the player's own hatchback, with a contract agreed on day 0 whose day-1 order is done (`today: 'due'`:
 * not yet done today), and optionally a second place's offer waiting.
 */
export function save2Regular(o: { today?: 'done' | 'due'; offer?: boolean } = {}): string {
  const save = JSON.parse(save2Rider('hatch', 20, 30));
  const done = o.today === 'due' ? 0 : 1;
  save.day = 1;
  save.regulars = {
    counts: {}, next: 2, finished: 0, missed: 0,
    open: [{ ...CONTRACT, start: 1, done, last: done ? 1 : 0 }],
    offer: o.offer ? { place: { x: -200, z: 250, group: 'school' }, from: { x: 100, z: 250, group: 'food' }, trip: 900, fare: 6.1, day: 1 } : null,
  };
  return JSON.stringify(save);
}
