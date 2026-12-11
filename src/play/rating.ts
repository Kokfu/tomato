// E3b (PLAN_ECONOMY.md E3, docs/economy/IDEAS_ROUND2.md idea 6): the passenger rating and how it shapes offers, skill
// levels per job kind and the streak. Pure (no three.js, no DOM), unit-tested under Node; every number is economy.json's
// `rating` and `skill`. The passengers and their stars are invented (docs/LIMITATIONS.md).
//
// - **The rating** (1-5 stars, 4.5 to start) moves after every passenger job (a taxi fare or an e-hail ride; a
//   delivery's customer does not ride, so it is not rated): a clean one (on time, no collision on the drop-off leg, no
//   harsh stop at the drop-off) raises it by `rating.clean`; otherwise each fault lowers it (`late`, `perCrash` for each
//   collision up to three, `harshStop`). A player crashing about once in five jobs stays where they are.
// - **What it changes**: below `shortOffersBelow` (4.0) only short offers come, from `lowNearMin`-`lowNearMax` metres
//   away (the requests nearer drivers passed on: short trips alone pay as well a minute as the average, so a low rating
//   costs its time on the unpaid approach), and a ride's surge is held to `lowSurgeCap`; from `nearFrom` (4.5) up the
//   pick-ups come nearer, to `nearAtMax` of each band's reach at 5 stars.
// - **Skill levels**: a level for every `jobsPerLevel` clean jobs (on time, no collision) of a kind, `perLevel` more pay
//   on that kind each, up to `maxLevel`. The level multiplies the fare, not the surge (the surge keeps its own cap).
// - **The streak**: after `streakJobs` clean jobs in a row, every further clean job's tip is `streakTip` higher; a late
//   job or a collision ends it.
import { tuning } from './economy.ts';
import { sen } from './missions.ts';
import type { JobKind, Offer } from './missions.ts';

/** Is a job of this kind rated by its passenger? Taxi fares and e-hail rides are; a delivery is not, nor (E4b) a load. */
// (E6a: nor a courier round: parcels, no passenger)
export const rated = (kind: JobKind): boolean => kind !== 'delivery' && kind !== 'cargo' && kind !== 'courier';

export interface JobResult {
  onTime: boolean;
  /** Collisions on the drop-off leg. */
  crashes: number;
  /** A harsh stop at the drop-off (`harshStop`). */
  harsh: boolean;
}

/** A job done on time, with no collision on the drop-off leg (what levels and the streak count). */
export const isClean = (onTime: boolean, crashes: number): boolean => onTime && !(crashes > 0);

/** How much a passenger job moves the rating: up for a clean one (no harsh stop either), down for each fault. */
export function ratingChange(r: JobResult): number {
  const t = tuning('rating');
  if (isClean(r.onTime, r.crashes) && !r.harsh) return t.clean;
  return -((r.onTime ? 0 : t.late) + Math.min(3, Math.max(0, Math.floor(r.crashes))) * t.perCrash + (r.harsh ? t.harshStop : 0));
}

/** The rating after a passenger job: held to `rating.min`..`max`, to a hundredth. */
export function nextRating(rating: number, r: JobResult): number {
  const { min, max, start } = tuning('rating');
  const now = Number.isFinite(rating) ? rating : start;
  return Math.round(Math.min(max, Math.max(min, now + ratingChange(r))) * 100) / 100;
}

/** "4.5": a rating as the phone shows it, rounded down to a tenth, so a 3.96 never reads as 4.0 while it gets short offers. */
export const starsText = (rating: number): string => (Math.floor(rating * 10 + 1e-6) / 10).toFixed(1);

/** Below `shortOffersBelow`: short offers only, and the surge held to `lowSurgeCap`. */
export const shortOnly = (rating: number): boolean => rating < tuning('rating').shortOffersBelow - 1e-9;

/** Below `shortOffersBelow`: how far off (metres, straight) the pick-up of a short offer is. */
export const lowNear = (): [number, number] => { const t = tuning('rating'); return [t.lowNearMin, t.lowNearMax]; };

/** The most a ride's surge may be at this rating. */
export const surgeCap = (rating: number): number => (shortOnly(rating) ? tuning('rating').lowSurgeCap : tuning('surge').max);

/** How far off the pick-ups of each band may be, as a share of the band's reach: 1 up to `nearFrom`, then less. */
export function nearFactor(rating: number): number {
  const { nearFrom, nearAtMax, max } = tuning('rating');
  if (!(rating > nearFrom)) return 1;
  return 1 - (1 - nearAtMax) * Math.min(1, (rating - nearFrom) / (max - nearFrom));
}

// ---- the harsh stop at the drop-off -----------------------------------------------------------------------------------

/** The player's vehicle at one moment: its speed (m/s, either direction) and where it is. */
export interface BrakeSample { v: number; x: number; z: number }

/**
 * Between two samples `dt` seconds apart, `toStop` metres from the drop-off: was it a harsh stop? Braking at
 * `harshBrake` m/s^2 or more from `harshFrom` m/s (36 km/h) or faster within `harshM` of the stop: slamming the brake on
 * from speed at the passenger's door. (A keyboard's brake is all or nothing, about 11 m/s^2, so the speed it starts from
 * is what tells an ordinary stop at the marker from a harsh one.) A jump further than the speed
 * explains (the vehicle placed somewhere, a reload) is not braking.
 */
export function harshBrake(prev: BrakeSample, now: BrakeSample, dt: number, toStop: number): boolean {
  const t = tuning('rating');
  if (!(dt > 0) || !(toStop <= t.harshM)) return false;
  const v0 = Math.abs(prev.v), v1 = Math.abs(now.v);
  if (Math.hypot(now.x - prev.x, now.z - prev.z) > Math.max(v0, v1) * dt + 5) return false;
  return v0 >= t.harshFrom && (v0 - v1) / dt >= t.harshBrake;
}

// ---- skill levels -----------------------------------------------------------------------------------------------------

/** The level of a kind after this many clean jobs of it. */
export function levelOf(clean: number): number {
  const { jobsPerLevel, maxLevel } = tuning('skill');
  return Math.max(0, Math.min(Math.floor(maxLevel), Math.floor((Number.isFinite(clean) ? clean : 0) / jobsPerLevel)));
}

/** The share of pay a level adds (0.08 at level 2). */
export const levelBonus = (level: number): number => Math.round(Math.max(0, level) * tuning('skill').perLevel * 1000) / 1000;

/** Clean jobs still needed for the next level (0 at the top). */
export function toNextLevel(clean: number): number {
  const { jobsPerLevel, maxLevel } = tuning('skill'), level = levelOf(clean);
  return level >= Math.floor(maxLevel) ? 0 : (level + 1) * jobsPerLevel - Math.floor(clean);
}

/** An offer at the player's level of its kind: the fare (a ride's with its surge in it) times 1 + the level's share. */
export function levelOffer(o: Offer, level: number): Offer {
  if (!(level > 0)) return o;
  o.level = level;
  o.fare = sen(o.fare * (1 + levelBonus(level)));
  return o;
}

/** "+8 %". */
export const bonusText = (share: number): string => `+${Math.round(share * 100)} %`;

// ---- the streak -------------------------------------------------------------------------------------------------------

/** The share a finished job's tip rises by: `streakTip` for a clean job after `streakJobs` clean ones in a row. */
export const streakBonus = (streak: number, clean: boolean): number => {
  const { streakJobs, streakTip } = tuning('skill');
  return clean && streak >= streakJobs ? streakTip : 0;
};

/** The streak after a job: one longer for a clean job, ended by a late one or a collision. */
export const nextStreak = (streak: number, clean: boolean): number => (clean ? Math.min(1e6, Math.max(0, Math.floor(streak)) + 1) : 0);
