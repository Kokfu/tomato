// E0 (PLAN_ECONOMY.md): saved progress, version 2, under its own key. The version 1 key (save.ts) is read once, to
// migrate it, and never written from here, so an older build or `?econ=0` can never overwrite this progress, and this
// progress can never break them. With `?econ=0` the game holds the same state in memory and stores it as version 1.
// Pure apart from the storage it is handed. Nothing in a stored value is trusted: unknown fields are dropped and every
// number has a range. Fields that later milestones fill (home, photos, trials, fines, outfit) are kept here so that
// they need no further version.
import { START_PAINT } from '../vehicle/VehiclePhysics.ts';
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';
import { tuning } from './economy.ts';
import { emptyLedger, parseLedger, recordIncome, recordSpending } from './ledger.ts';
import type { Ledger } from './ledger.ts';
import { loadSave, SAVE_VERSION } from './save.ts';
import type { SavedVehicle, SaveState, Store } from './save.ts';

export const SAVE2_KEY = 'k3d.save2';

// (E11a: 'airport', appended to the record: a save from before it reads 0 airport jobs; E11b: 'sentral' likewise; E14:
// 'freight')
export const JOB_NAMES = ['delivery', 'taxi', 'ride', 'express', 'cargo', 'airport', 'sentral', 'courier', 'tour', 'ferry', 'freight'] as const;
export type JobName = (typeof JOB_NAMES)[number];

export interface Pose { x: number; z: number; heading: number }
export interface VehicleState { kind: DriveKind; paint: number; damage: number; /** 0..1 of a tank. */ fuel: number }
/** A vehicle of the player's own. `at` null: at home (until there is a home, where the first car waits in Jalan China). */
export interface Owned extends VehicleState {
  id: string; upgrades: { engine: number; brakes: number; tyres: number }; at: Pose | null;
  /** E8b: rented out (rental.ts) since this game day; absent while the player has it. A rented vehicle is not in the world. */
  rented?: number;
}
/** A vehicle in use that is not the player's own (hired; until E1, simply taken), with the hire's minutes so far. */
export interface Hire extends VehicleState {
  at: Pose; minutes: number;
  /** Street cars: lent by a friendly driver (a tip once, no meter). Absent on an ordinary hire. */
  borrowed?: true;
}
/** Where the player stood on foot. */
export interface Walker { x: number; y: number; z: number; heading: number }
/**
 * E5b: the home (home.ts). `site`: its place in services.json (a block of flats: a room; terrace houses: a house);
 * (x, y, z, heading): where the player stood at its door when it was taken (the game starts there after a reload);
 * `paidTo`: rent paid up to and including this game day (an owned house: the day it was bought); `parking`: its places
 * for the player's own vehicles (one for a room, two for a house), found when it was taken.
 */
export interface Home {
  site: number; x: number; y: number; z: number; heading: number;
  tier: 'room' | 'house'; owned: boolean; paidTo: number; parking: Pose[];
}
/** E8a: a summons (fines.ts): its kind, the fine when issued (before any doubling), the game day it was issued, and the street. */
export interface Fine { kind: 'redLight' | 'oneWay'; amount: number; day: number; street: string }

import { readJournal, journal, type Journal } from './adventure.ts';
import { whichCat } from './whichCat.ts';
import { readPassport, type Passport } from './passport.ts';
import { readEncounters, type Encounters } from './encounters.ts';
import { readDaily, type DailyBook } from './daily.ts';

import { readJob, type Job } from './missions.ts';
import { emptyAlbum, readAlbum, type Album } from './photo.ts';
// (E7: time trial records)
import { readCourses, type CourseBook } from './trials.ts';
import { emptyRegulars, readRegulars, type Regulars } from './regulars.ts';

export interface Save2 {
  activeJob: Job | null;
  daily: DailyBook;
  encounters: Encounters;
  passport: Passport;
  adventure: Journal;
  v: 2;
  /** Ringgit in the wallet, and everything ever earned and spent. */
  money: number;
  earned: number;
  spent: number;
  ledger: Ledger;
  jobs: Record<JobName, number>;
  rating: number;
  /** E3b: clean jobs by kind (on time, no collision on the drop-off leg): the skill levels (rating.ts `levelOf`). */
  clean: Record<JobName, number>;
  /** E3b: clean jobs in a row (rating.ts `nextStreak`). */
  streak: number;
  owned: Owned[];
  /** The id of the owned vehicle in use; null while the one in use is not the player's own (`hire`). */
  using: string | null;
  hire: Hire | null;
  home: Home | null;
  /** E5b: game days of rent paid on time, in all (the terrace house's gate: three game weeks). */
  rentOnTime: number;
  /** Game days played (E5b: midnights passed in play, and nights slept through). */
  day: number;
  photos: string[];
  /**
   * E6b: the photo hunt's album (photo.ts): landmarks photographed, those shot at night and in the rain, and the sets
   * paid. Not `photos`, which Gameplay-04's light studies and studio prints already fill with their own keys. A save from
   * before E6b has none: it reads as an empty album.
   */
  album: Album;
  /** Best time of each time trial course, seconds. */
  trials: Record<string, number>;
  fines: Fine[];
  /** Clothes colours (sRGB hex) by part. */
  outfit: Record<string, number>;
  walker: Walker | null;
  /** E7: each time trial course's best time, medal paid, runs and the best run's ghost (trials.ts). A save from before E7 has none. */
  courses: Record<string, CourseBook>;
  /** E13: regulars: deliveries counted by place, the contracts running and the one offered (regulars.ts). A save from before E13 has none. */
  regulars: Regulars;
}

const noUpgrades = () => ({ engine: 0, brakes: 0, tyres: 0 });
const noJobs = () => Object.fromEntries(JOB_NAMES.map((n) => [n, 0])) as Record<JobName, number>;

/** A new player: no money, and the hatchback that waits in Jalan China is theirs. */
export function freshSave2(): Save2 {
  return {
    activeJob: null, adventure: journal(whichCat),
    passport: readPassport(),
    encounters: readEncounters(),
    daily: {},
    v: 2, money: 0, earned: 0, spent: 0, ledger: emptyLedger(), jobs: noJobs(), rating: tuning('rating').start, clean: noJobs(), streak: 0,
    owned: [{ id: 'hatch', kind: 'hatch', paint: START_PAINT, damage: 0, fuel: 1, upgrades: noUpgrades(), at: null }], using: 'hatch', hire: null,
    home: null, rentOnTime: 0, day: 0, photos: [], album: emptyAlbum(), trials: {}, fines: [], outfit: {}, walker: null,
    courses: {}, regulars: emptyRegulars(),
  };
}

/**
 * Version 1 carried over: the money, the total earned and the two job counts, and its vehicle as one of the player's own,
 * where it was left (the hatchback, or, as a gift, whatever kind had been taken), with its paint and damage and a full
 * tank. In version 1 only repairs cost money, but it kept no record of them: what is missing from the total earned goes
 * into the ledger as spent "before the Wallet".
 */
export function migrateV1(old: SaveState): Save2 {
  const s = freshSave2();
  s.money = old.money;
  s.earned = old.earned;
  s.spent = Math.max(0, Math.round((old.earned - old.money) * 10) / 10);
  recordIncome(s.ledger, 'earlier', s.earned);
  recordSpending(s.ledger, 'earlier', s.spent);
  s.jobs.delivery = old.delivery;
  s.jobs.taxi = old.taxi;
  // (E3b: jobs done before clean jobs were counted count as clean, as in `parseSave2`)
  s.clean.delivery = old.delivery;
  s.clean.taxi = old.taxi;
  const v = old.vehicle;
  if (v) {
    s.owned = [{ id: v.kind, kind: v.kind, paint: v.paint, damage: v.damage, fuel: 1, upgrades: noUpgrades(), at: { x: v.x, z: v.z, heading: v.heading } }];
    s.using = v.kind;
  }
  return s;
}

/** The vehicle the player has: the hire in progress, or the owned vehicle in use. `at` null: at its starting place. */
export function currentVehicle(s: Save2): (VehicleState & { at: Pose | null }) | null {
  return s.hire ?? s.owned.find((o) => o.id === s.using) ?? null;
}

/**
 * The player's vehicle as it is now: the owned one with this id, or (null) one that is not the player's own. E2a: `fuel`,
 * when given, is its tank now; without it an owned vehicle keeps its saved tank and a hire the one it had (else full).
 */
export function setCurrentVehicle(s: Save2, ownedId: string | null, v: SavedVehicle & { fuel?: number }): void {
  const at = { x: v.x, z: v.z, heading: v.heading };
  const own = ownedId === null ? undefined : s.owned.find((o) => o.id === ownedId);
  const fuel = typeof v.fuel === 'number' && Number.isFinite(v.fuel) ? Math.min(1, Math.max(0, v.fuel)) : undefined;
  if (own) {
    Object.assign(own, { kind: v.kind, paint: v.paint, damage: v.damage, at });
    if (fuel !== undefined) own.fuel = fuel;
    s.using = own.id;
    s.hire = null;
    return;
  }
  const same = s.hire?.kind === v.kind && s.hire.paint === v.paint ? s.hire : null;
  s.using = null;
  s.hire = { kind: v.kind, paint: v.paint, damage: v.damage, fuel: fuel ?? same?.fuel ?? 1, minutes: same?.minutes ?? 0, at };
  if (same?.borrowed) s.hire.borrowed = true;
}

/** The same progress as version 1 stores it (`?econ=0`): money, earned, the two job counts and the vehicle. */
export function toV1(s: Save2): SaveState {
  const v = currentVehicle(s);
  return {
    v: SAVE_VERSION, money: s.money, earned: s.earned, delivery: s.jobs.delivery, taxi: s.jobs.taxi,
    vehicle: v?.at ? { kind: v.kind, x: v.at.x, z: v.at.z, heading: v.at.heading, damage: v.damage, paint: v.paint } : null,
  };
}

// ---- reading a stored value -----------------------------------------------------------------------------------------

type Raw = Record<string, unknown>;
const KINDS: readonly string[] = ['hatch', 'kapcai', 'taxi', 'pickup', 'saloon', 'suv', 'lorry'];
const ID = /^[a-z0-9][a-z0-9_:-]{0,39}$/i;
const obj = (v: unknown): Raw | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : null);
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const num = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const whole = (v: unknown, hi: number): number => Math.floor(num(v, 0, hi) ?? 0);
const ringgit = (v: unknown): number | null => { const n = num(v, 0, 1e9); return n === null ? null : Math.round(n * 10) / 10; };

function pose(v: unknown): Pose | null {
  const o = obj(v);
  if (!o) return null;
  const x = num(o.x, -1e5, 1e5), z = num(o.z, -1e5, 1e5), heading = num(o.heading, -1e3, 1e3);
  return x === null || z === null || heading === null ? null : { x, z, heading };
}

function vehicle(o: Raw): VehicleState | null {
  const paint = num(o.paint, 0, 0xffffff), damage = num(o.damage, 0, 1);
  if (paint === null || damage === null || typeof o.kind !== 'string' || !KINDS.includes(o.kind)) return null;
  return { kind: o.kind as DriveKind, paint: Math.round(paint), damage, fuel: num(o.fuel, 0, 1) ?? 1 };
}

function owned(v: unknown): Owned[] {
  const out: Owned[] = [];
  for (const item of list(v, 32)) {
    const o = obj(item), base = o && vehicle(o);
    if (!o || !base || typeof o.id !== 'string' || !ID.test(o.id) || out.some((q) => q.id === o.id)) continue;
    // (a vehicle whose place cannot be read is at home)
    const u = obj(o.upgrades) ?? {};
    const own: Owned = { ...base, id: o.id, upgrades: { engine: whole(u.engine, 3), brakes: whole(u.brakes, 3), tyres: whole(u.tyres, 3) }, at: pose(o.at) };
    // (E8b: rented out since a game day; anything else reads as not rented)
    if (typeof o.rented === 'number' && Number.isInteger(o.rented) && o.rented >= 0 && o.rented <= 1e7) own.rented = o.rented;
    out.push(own);
  }
  return out;
}

function hire(v: unknown): Hire | null {
  const o = obj(v), base = o && vehicle(o), at = o && pose(o.at);
  if (!o || !base || !at) return null;
  const h: Hire = { ...base, at, minutes: num(o.minutes, 0, 1e7) ?? 0 };
  if (o.borrowed === true) h.borrowed = true;
  return h;
}

function walker(v: unknown): Walker | null {
  const p = pose(v), y = num(obj(v)?.y, -100, 1000);
  return p && y !== null ? { x: p.x, y, z: p.z, heading: p.heading } : null;
}

/**
 * E5b: the home. A value from before E5b (no build wrote one: the field was reserved, without `site`, door or parking)
 * reads as no home yet, as does any damaged one. At most the tier's number of parking places are kept.
 */
export function readHome(v: unknown): Home | null {
  const o = obj(v);
  if (!o) return null;
  const site = num(o.site, 0, 1e6), door = pose(o), y = num(o.y, -100, 1000);
  if (site === null || !Number.isInteger(site) || !door || y === null || (o.tier !== 'room' && o.tier !== 'house')) return null;
  const parking = list(o.parking, 8).map(pose).filter((p): p is Pose => !!p).slice(0, o.tier === 'room' ? tuning('home').roomParking : tuning('home').houseParking);
  if (!parking.length) return null;
  // (only a house can be owned)
  return { site, x: door.x, y, z: door.z, heading: door.heading, tier: o.tier, owned: o.tier === 'house' && o.owned === true, paidTo: whole(o.paidTo, 1e7), parking };
}

function numbers(v: unknown, hi: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, x] of Object.entries(obj(v) ?? {}).slice(0, 64)) { const n = num(x, 0, hi); if (ID.test(key) && n !== null) out[key] = n; }
  return out;
}

/** A stored version 2 value read back, or null when it is absent, damaged (no usable money) or of another version. */
export function parseSave2(text: string | null | undefined): Save2 | null {
  if (!text) return null;
  let value: unknown;
  try { value = JSON.parse(text); } catch { return null; }
  const r = obj(value);
  if (!r || r.v !== 2) return null;
  const money = ringgit(r.money), earned = ringgit(r.earned), spent = ringgit(r.spent);
  if (money === null || earned === null || spent === null) return null;
  const mine = owned(r.owned), hired = hire(r.hire), counts = obj(r.jobs) ?? {};
  // (with neither a readable hire nor a readable owned vehicle in use, the player is at the wheel of their first own one,
  // never of a vehicle of nobody's: E1b would otherwise put that first one back beside a second, unowned copy)
  const using = hired ? null : typeof r.using === 'string' && mine.some((o) => o.id === r.using) ? r.using : mine[0]?.id ?? null;
  const { min, max, start } = tuning('rating');
  const jobs = Object.fromEntries(JOB_NAMES.map((n) => [n, whole(counts[n], 1e7)])) as Record<JobName, number>;
  // E3b: clean jobs by kind, never more than the jobs done. A save from before E3b has none: its jobs were not
  // measured, and count as clean (a regular keeps the level their work earned).
  const cleanRaw = obj(r.clean);
  const clean = Object.fromEntries(JOB_NAMES.map((n) => [n, cleanRaw ? Math.min(jobs[n], whole(cleanRaw[n], 1e7)) : jobs[n]])) as Record<JobName, number>;
  const fines: Fine[] = [];
  for (const item of list(r.fines, 100)) {
    const o = obj(item), amount = o && ringgit(o.amount);
    if (o && amount != null && (o.kind === 'redLight' || o.kind === 'oneWay')) fines.push({ kind: o.kind, amount, day: whole(o.day, 1e7), street: typeof o.street === 'string' ? o.street.slice(0, 60) : '' });
  }
  // (E5b: rent is never paid beyond today)
  const day = whole(r.day, 1e7), house = readHome(r.home);
  if (house) house.paidTo = Math.min(house.paidTo, day);
  // (E8b: the vehicle in use is never rented out, and none was rented out after today)
  for (const o of mine) {
    if (o.rented === undefined) continue;
    if (o.id === using) delete o.rented;
    else o.rented = Math.min(o.rented, day);
  }
  return {
    activeJob: readJob(r.activeJob), adventure: readJournal(whichCat, r.adventure),
    passport: readPassport(r.passport),
    encounters: readEncounters(r.encounters),
    daily: readDaily(r.daily),
    v: 2, money, earned, spent, ledger: parseLedger(r.ledger),
    jobs, rating: num(r.rating, min, max) ?? start, clean, streak: whole(r.streak, 1e6),
    owned: mine, using, hire: hired, home: house, rentOnTime: whole(r.rentOnTime, 1e7), day,
    photos: [...new Set(list(r.photos, 500).filter((p): p is string => typeof p === 'string' && ID.test(p)))],
    album: readAlbum(r.album),
    trials: numbers(r.trials, 1e5), fines, outfit: numbers(r.outfit, 0xffffff), walker: walker(r.walker),
    courses: readCourses(r.courses), regulars: readRegulars(r.regulars, day),
  };
}

function storage(): Store | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

/**
 * The progress to play from. A stored version 2 value if there is one (a damaged one gives a fresh start, as in version
 * 1); otherwise the version 1 progress, migrated (`migrated`: store it now); otherwise a fresh start. Never throws.
 */
export function loadProgress(store: Store | null = storage()): { save: Save2; migrated: boolean } {
  try {
    const text = store?.getItem(SAVE2_KEY);
    if (text != null) return { save: parseSave2(text) ?? freshSave2(), migrated: false };
  } catch { return { save: freshSave2(), migrated: false }; }
  const old = loadSave(store);
  return old ? { save: migrateV1(old), migrated: true } : { save: freshSave2(), migrated: false };
}

/** Write the progress. False when it could not be stored (the game carries on without saving). Never throws. */
export function writeSave2(state: Save2, store: Store | null = storage()): boolean {
  try {
    if (!store) return false;
    store.setItem(SAVE2_KEY, JSON.stringify(state));
    return true;
  } catch { return false; }
}
