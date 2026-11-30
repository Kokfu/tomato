// E1b (PLAN_ECONOMY.md), flag `hire`: the vehicles that stand parked by the rule are for hire. Taking one pays the
// unlock fee; while it is driven a meter runs at a price a minute (the taxi dearer), and it stops when the player gets
// out. The player's own vehicles (the hatchback that waits in Jalan China, and any other they own) cost nothing.
// Pure (no three.js, no DOM): the prices come from economy.json; Play.ts takes the money through the ledger.
// The meter takes its money in steps of 10 sen (the wallet is kept to 10 sen), so a minute at RM 0.30 is three steps.
import { tuning } from './economy.ts';
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';

/** Ringgit to take a vehicle of this kind on hire. */
export const unlockFee = (_kind: DriveKind): number => tuning('hire').unlock;

/** Ringgit a minute while a hired vehicle of this kind is driven. */
export const perMinute = (kind: DriveKind): number => (kind === 'taxi' ? tuning('hire').taxiPerMinute : tuning('hire').perMinute);

/** The meter's step: it takes its money 10 sen at a time. */
export const METER_STEP = 0.1; // (meterOwed divides by 10 to land on whole tenths exactly)

/** What the meter has run up after `minutes` at the wheel: the price a minute times the minutes, down to the last step. */
export function meterOwed(kind: DriveKind, minutes: number): number {
  if (!(minutes > 0)) return 0;
  // (a hair added so that 2 minutes at 0.30, which is 0.6 in decimal but 0.59999.. in binary, reads 0.60)
  return Math.floor((minutes * perMinute(kind)) / METER_STEP + 1e-6) / 10;
}

/** What the meter takes now, going from `before` to `after` minutes at the wheel (0 until a new step is reached). */
export function meterStep(kind: DriveKind, before: number, after: number): number {
  return Math.round((meterOwed(kind, after) - meterOwed(kind, Math.max(0, before))) * 10) / 10;
}

/** Can the wallet pay to take this vehicle on hire? */
export const canHire = (money: number, kind: DriveKind): boolean => money + 1e-9 >= unlockFee(kind);

const rm = (v: number) => `RM ${v.toFixed(2)}`;

/** The price as the take prompt shows it: "RM 2.00 + RM 0.30 a minute". */
export const hirePrice = (kind: DriveKind): string => `${rm(unlockFee(kind))} + ${rm(perMinute(kind))} a minute`;

/** The meter as the phone shows it: what it has run up, and for how long. */
export function meterView(kind: DriveKind, minutes: number): { owed: string; time: string; rate: string } {
  const whole = Math.floor(Math.max(0, minutes));
  return { owed: rm(meterOwed(kind, minutes)), time: whole < 1 ? 'under a minute' : `${whole} min`, rate: `${rm(perMinute(kind))} a minute` };
}

/**
 * Ringgit a real minute left to a player who drives on hire for a whole session of `sessionMinutes`: the gross rate
 * (tools/dev/earn-rate.ts) less the meter, which runs for all of it, and one unlock fee spread over the session.
 */
export function hiredRate(grossPerMinute: number, kind: DriveKind, sessionMinutes: number): number {
  return Math.round((grossPerMinute - perMinute(kind) - unlockFee(kind) / Math.max(1, sessionMinutes)) * 100) / 100;
}
