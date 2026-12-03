// Street cars, step 5: asking a driver who has stopped (at a red light, in a queue, waiting to turn) to lend the player
// their car. Nothing violent and no wanted level: a friendly, fictional driver is asked, takes a small tip, hands over
// the keys and walks off. Pure (no three.js, no DOM): when a traffic vehicle may be asked, and what it becomes.
//
// Never a moving vehicle; never one that is edging past something (it is about to move); never one the player has just
// run into (that driver is busy hooting); never a taxi (its driver is on shift). The game checks once more at the moment
// E is pressed, and takes the vehicle out of the traffic in that same step, so it cannot drive off half-borrowed.
import { tuning } from './economy.ts';
import { KIND } from '../life/traffic.ts';
import type { Vehicle } from '../life/traffic.ts';
import { KIND_TO_DRIVE } from './parked.ts';
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';

/** Below this speed (m/s) a traffic vehicle counts as stopped. */
export const STOPPED = 0.15;

export type BorrowCheck = 'ok' | 'moving' | 'taxi' | 'bumped' | 'gone';

/** May the player ask this traffic vehicle's driver to lend it? 'ok', or why not. */
export function borrowable(v: Pick<Vehicle, 'kind' | 'v' | 'past' | 'ghost' | 'halt' | 'dead'>): BorrowCheck {
  if (v.dead) return 'gone';
  if (v.kind === KIND.taxi) return 'taxi';
  if (v.halt > 0) return 'bumped';
  if (!(v.v < STOPPED) || v.past > 0 || v.ghost > 0) return 'moving';
  return 'ok';
}

/** The drivable kind a traffic vehicle becomes. */
export const borrowedKind = (v: Pick<Vehicle, 'kind'>): DriveKind => KIND_TO_DRIVE[v.kind] ?? 'hatch';

/** Ringgit the driver is given (a tip, once: a borrowed vehicle runs no meter). */
export const borrowTip = (): number => tuning('vehicles').borrowTip;

/** Can the wallet pay the tip? */
export const canTip = (money: number): boolean => money + 1e-9 >= borrowTip();
