// E13 (PLAN_ECONOMY.md E13, IDEAS_ROUND2 idea 9): regulars. Pure (no three.js, no DOM), unit-tested under Node; every
// number is economy.json's `regulars`.
//
// After `regulars.deliveries` deliveries to the same mapped place (a food delivery's, a kapcai express run's or a cargo
// run's customer, or one of a courier round's drops: E6a's courier places), that place may offer a contract: one job at
// the start of each game day for `regulars.days` game days (E5b's game-day counter, `Save2.day`), each to be done before
// the next day starts. The job is a delivery to the place from one restaurant near it, fixed when the contract is offered
// (the same lunch run each day), at the normal delivery fare times `fareFactor`; when every day is done the place pays a
// `retainer`, once. A missed day ends the contract: nothing is charged, nothing more is paid. At most `maxOpen`
// contracts at once. The customers are invented; a place is named by its kind and street (docs/LIMITATIONS.md).
//
// A game day here: the contract offered on day d starts on day d + 1 (its first job appears when the next game day
// starts); the job of day k is done when its delivery is paid while `Save2.day` is still k. An offer not answered is
// withdrawn when the day after the one it was made on ends.
import { tuning } from './economy.ts';
import { FROM, fareFor, sen } from './missions.ts';
import type { JobKind, Offer } from './missions.ts';
import type { Site } from './sites.ts';
import { CARGO_GROUPS, GROUPS } from './sites.ts';

/** A contract running: its place, the run each day, and how far it has got. */
export interface Contract {
  id: number;
  /** The regular customer: where each day's job ends. */
  place: Site;
  /** Where each day's order is collected (a restaurant near the place, the same each day). */
  from: Site;
  /** Road metres from `from` to `place`, and the fare of each day's job (the normal fare x `fareFactor`), fixed when offered. */
  trip: number;
  fare: number;
  /** The first game day with a job; days done so far; the last game day whose job was done (`start - 1` before any). */
  start: number;
  done: number;
  last: number;
}

/** A contract a place has offered, waiting for a yes or a no; `day`: the game day it was offered on. */
export interface ContractOffer { place: Site; from: Site; trip: number; fare: number; day: number }

/** Save v2's `regulars`. */
export interface Regulars {
  /** Deliveries counted by place (`placeKey`) since its last contract offer. */
  counts: Record<string, number>;
  open: Contract[];
  offer: ContractOffer | null;
  /** The next contract id; contracts finished (all days done, retainer paid) and ended by a missed day, in all. */
  next: number;
  finished: number;
  missed: number;
}

export const emptyRegulars = (): Regulars => ({ counts: {}, open: [], offer: null, next: 1, finished: 0, missed: 0 });

/** The jobs whose customer is a place that may become a regular: the deliveries, not the passenger fares. */
export const COUNTED: readonly JobKind[] = ['delivery', 'express', 'cargo', 'courier'];

/** Deliveries counted for at most this many places (the oldest dropped first): the save stays small. */
const MAX_PLACES = 200;

/** A mapped place's key: its position in whole metres (one place, whichever job went there). */
export const placeKey = (s: { x: number; z: number }): string => `${Math.round(s.x)},${Math.round(s.z)}`;
const KEY = /^-?\d{1,6},-?\d{1,6}$/;

const samePlace = (a: { x: number; z: number }, b: { x: number; z: number }): boolean => placeKey(a) === placeKey(b);

/**
 * A delivery of kind `kind` was handed over at `place`. Counted (unless the job was a contract's own); true when the
 * place now offers a contract: its `deliveries`-th delivery, no offer already waiting, fewer than `maxOpen` contracts,
 * none of them with this place. (With the contracts full, the count stays, so the next delivery there offers again.)
 */
export function delivered(s: Regulars, place: { x: number; z: number }, kind: JobKind, contractJob = false): boolean {
  if (!COUNTED.includes(kind) || contractJob) return false;
  const key = placeKey(place), r = tuning('regulars');
  const n = (s.counts[key] ?? 0) + 1;
  delete s.counts[key];
  s.counts[key] = Math.min(n, 99);
  const keys = Object.keys(s.counts);
  for (let i = 0; i < keys.length - MAX_PLACES; i++) delete s.counts[keys[i]];
  return n >= r.deliveries && !s.offer && s.open.length < r.maxOpen && !s.open.some((c) => samePlace(c.place, place));
}

/** The fare of a contract's job: the normal delivery fare for `trip` road metres, times `fareFactor`. */
export const contractFare = (trip: number, taper = true): number => sen(fareFor('delivery', trip, taper) * tuning('regulars').fareFactor);

/**
 * The restaurant a contract's orders come from: a food place (a delivery's pick-up) `fromMinM`-`fromMaxM` from the
 * regular place in a straight line, reached by road (`tries` draws). Null when none can be found.
 */
export function pickSource(place: Site, sites: readonly Site[], road: (ax: number, az: number, bx: number, bz: number) => number | null, rand: () => number): { from: Site; trip: number } | null {
  const r = tuning('regulars');
  const near = sites.filter((s) => FROM.delivery.includes(s.group) && !samePlace(s, place)).filter((s) => { const d = Math.hypot(s.x - place.x, s.z - place.z); return d >= r.fromMinM && d <= r.fromMaxM; });
  for (let t = 0; t < r.tries && near.length; t++) {
    const from = near[Math.floor(rand() * near.length) % near.length];
    const trip = road(from.x, from.z, place.x, place.z);
    if (trip !== null && trip >= 150) return { from, trip };
  }
  return null;
}

/** A place offers a contract now (game day `day`). */
export function propose(s: Regulars, place: Site, from: Site, trip: number, day: number, taper = true): ContractOffer {
  s.offer = { place, from, trip, fare: contractFare(trip, taper), day };
  return s.offer;
}

/** Yes to the offer waiting: the contract starts the next game day. Null with no offer, or with the contracts full. */
export function acceptContract(s: Regulars, day: number): Contract | null {
  const o = s.offer;
  if (!o || s.open.length >= tuning('regulars').maxOpen) return null;
  s.offer = null;
  delete s.counts[placeKey(o.place)];
  const c: Contract = { id: s.next++, place: o.place, from: o.from, trip: o.trip, fare: o.fare, start: day + 1, done: 0, last: day };
  s.open.push(c);
  return c;
}

/** No to the offer waiting: the place starts counting again. */
export function declineContract(s: Regulars): boolean {
  if (!s.offer) return false;
  delete s.counts[placeKey(s.offer.place)];
  s.offer = null;
  return true;
}

/** Whether contract `c` has a job on game day `day` not yet done. */
export const due = (c: Contract, day: number): boolean => c.start <= day && c.last < day && c.done < tuning('regulars').days;

/** The contracts with a job today not yet done. */
export const dueToday = (s: Regulars, day: number): Contract[] => s.open.filter((c) => due(c, day));

/** What a game day starting did: contracts ended by a missed day, contracts with a job today, an offer withdrawn. */
export interface RegularsDay { missed: Contract[]; due: Contract[]; withdrawn: ContractOffer | null }

/**
 * Game day `day` has started (`Save2.day` already counts it). A contract whose job of yesterday (or any day before) was
 * not done ends: nothing is charged and nothing more is paid. An offer made the day before yesterday or earlier is
 * withdrawn (so one made late in a day can still be answered the next).
 */
export function newDay(s: Regulars, day: number): RegularsDay {
  const missed = s.open.filter((c) => c.start <= day - 1 && c.last < day - 1);
  s.open = s.open.filter((c) => !missed.includes(c));
  s.missed += missed.length;
  let withdrawn: ContractOffer | null = null;
  if (s.offer && s.offer.day < day - 1) { withdrawn = s.offer; delete s.counts[placeKey(s.offer.place)]; s.offer = null; }
  return { missed, due: dueToday(s, day), withdrawn };
}

/** Today's job of contract `c` as a delivery offer (`regular` is the contract's id). */
export function contractJob(c: Contract, id: number, approach: number): Offer {
  return { id, kind: 'delivery', from: c.from, to: c.place, approach, trip: c.trip, fare: c.fare, regular: c.id };
}

/**
 * A contract's job paid on game day `day`. Counts the day when it was due (once a day); with the last day, the
 * retainer, once, and the contract closes. Null when the contract has ended (a missed day) or the day was done already:
 * the delivery is paid as any other, no day counted.
 */
export function contractDone(s: Regulars, id: number, day: number): { contract: Contract; retainer: number; finished: boolean } | null {
  const c = s.open.find((q) => q.id === id);
  if (!c || !due(c, day)) return null;
  c.done++;
  c.last = day;
  const days = tuning('regulars').days;
  if (c.done < days) return { contract: c, retainer: 0, finished: false };
  s.open = s.open.filter((q) => q !== c);
  s.finished++;
  return { contract: c, retainer: tuning('regulars').retainer, finished: true };
}

// --- reading a save (nothing in it is trusted) ---

const SITE_GROUPS: readonly string[] = [...GROUPS, 'landmark', ...CARGO_GROUPS];
const fin = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const int = (v: unknown, lo: number, hi: number): number | null => (Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? (v as number) : null);

function readSite(raw: unknown): Site | null {
  const s = raw as Partial<Site> | null;
  if (!s || typeof s !== 'object' || typeof s.group !== 'string' || !SITE_GROUPS.includes(s.group)) return null;
  const x = fin(s.x, -1e5, 1e5), z = fin(s.z, -1e5, 1e5);
  if (x === null || z === null) return null;
  return { x, z, group: s.group as Site['group'], ...(typeof s.name === 'string' ? { name: s.name.slice(0, 120) } : {}), ...(typeof s.street === 'string' ? { street: s.street.slice(0, 120) } : {}) };
}

function readRun(raw: Record<string, unknown>): { place: Site; from: Site; trip: number; fare: number } | null {
  const place = readSite(raw.place), from = readSite(raw.from), trip = fin(raw.trip, 1, 1e5), fare = fin(raw.fare, 0, 1000);
  return place && from && trip !== null && fare !== null ? { place, from, trip, fare } : null;
}

/** Save v2's `regulars` read back: anything missing or out of range is dropped; a save from before E13 has none. */
export function readRegulars(raw: unknown, today = 1e7): Regulars {
  const s = emptyRegulars();
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  if (!r) return s;
  const counts = r.counts && typeof r.counts === 'object' && !Array.isArray(r.counts) ? (r.counts as Record<string, unknown>) : {};
  for (const [k, v] of Object.entries(counts).slice(-MAX_PLACES)) { const n = int(v, 1, 99); if (KEY.test(k) && n !== null) s.counts[k] = n; }
  const days = tuning('regulars').days, ids = new Set<number>();
  for (const item of Array.isArray(r.open) ? r.open.slice(0, tuning('regulars').maxOpen) : []) {
    const c = item && typeof item === 'object' ? (item as Record<string, unknown>) : null;
    const run = c && readRun(c), id = c && int(c.id, 1, 1e7), start = c && int(c.start, 1, 1e7), done = c && int(c.done, 0, days - 1), last = c && int(c.last, 0, 1e7);
    if (!run || id === null || start === null || done === null || last === null || ids.has(id) || last < start - 1 || start > today + 1 || last > today) continue;
    if (s.open.some((q) => samePlace(q.place, run.place))) continue;
    ids.add(id);
    s.open.push({ id, ...run, start, done, last });
  }
  const o = r.offer && typeof r.offer === 'object' ? (r.offer as Record<string, unknown>) : null;
  const orun = o && readRun(o), oday = o && int(o.day, 0, 1e7);
  if (orun && oday !== null && oday <= today) s.offer = { ...orun, day: oday };
  s.next = Math.max(int(r.next, 1, 1e7) ?? 1, ...[...ids].map((i) => i + 1));
  s.finished = int(r.finished, 0, 1e7) ?? 0;
  s.missed = int(r.missed, 0, 1e7) ?? 0;
  return s;
}
