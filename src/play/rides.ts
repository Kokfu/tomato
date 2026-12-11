// E3a (PLAN_ECONOMY.md): e-hail rides and their surge. Pure (no three.js, no DOM), unit-tested under Node.
//
// A ride is a third job kind (`ride`, missions.ts): any car the player has (owned, on hire or borrowed; not a kapcai,
// not on foot) takes ride requests on the phone. The fare is economy.json's `fares.ride` (with the long-trip taper of
// every kind, missions.ts `fareFor`), times a surge fixed when the offer is made:
// - rain, by its strength (`surge.rain` at full rain, nothing below `rainFrom`);
// - the hour: night (`nightFrom` to `nightTo`, past midnight) or the morning and evening rush;
// - a pick-up within `nearM` of a mapped hotel (jobs.json `stay`) or shopping mall (services.json `mall`);
// multiplied together and held to 1..`surge.max`. A short ride (`shortKm` of road or less) in the rain is held to
// `rainShortCap` (owner, 2026-11-29: x1.4, under the plan's 1.5x rule). The customers and the surge are invented.
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';
import { SECONDS_PER_HOUR, wrapHour } from '../world/dayCycle.ts';
import { tuning } from './economy.ts';
import { fareFor, sen } from './missions.ts';
import type { Offer } from './missions.ts';

/** The vehicles a ride can be driven in: every car (the kapcai has no room for a passenger and their bags). */
export const RIDE_KINDS: readonly DriveKind[] = ['hatch', 'saloon', 'suv', 'pickup', 'taxi'];
export const canCarry = (kind: DriveKind, driving: boolean): boolean => driving && RIDE_KINDS.includes(kind);

/** Why a fare is surged, in the order the offer names them. */
export type SurgeWhy = 'rain' | 'night' | 'rush' | 'hotel' | 'mall' | 'closing' | 'event';
export const SURGE_WHYS: readonly SurgeWhy[] = ['rain', 'night', 'rush', 'hotel', 'mall', 'closing', 'event'];
export const SURGE_WORD: Record<SurgeWhy, string> = { rain: 'rain', night: 'night', rush: 'rush hour', hotel: 'near a hotel', mall: 'near a mall', closing: 'mall closing', event: 'city event' };

export interface Surge {
  /** The multiplier, 1 to `surge.max`, in steps of `surge.step`. */
  factor: number;
  why: SurgeWhy[];
  /** Held down: by `surge.max`, or by the short-ride rain cap. */
  capped: boolean;
}

export interface SurgeAt {
  /** Rain falling, 0..1 (`world.weather.rain`). */
  rain: number;
  /** Game hour, 0..24. */
  hour: number;
  /** Road metres of the trip. */
  trip: number;
  /** A hotel or a mall near the pick-up (`nearPlace`). */
  near?: 'hotel' | 'mall' | null;
  /** E3b: the most the player's rating allows (rating.ts `surgeCap`; default `surge.max`). */
  cap?: number;
  /**
   * E3c: a request from a mall at closing time (hotspots.ts): `hotspots.closing` in place of the near-a-mall factor
   * (the closing is the mall's draw), inside the same caps.
   */
  closing?: boolean;
  /** E12a: the ride is to or from a running city event's place (events.ts): `events.factor` more, inside the same caps. */
  event?: boolean;
}

/** Is the hour inside [from, to)? A window whose end is before its start runs past midnight. */
export function inHours(hour: number, from: number, to: number): boolean {
  const h = wrapHour(hour);
  return from <= to ? h >= from && h < to : h >= from || h < to;
}

/** The rain's own factor: 1 below `rainFrom`, rising with the rain's strength to `surge.rain` at full rain. */
export function rainFactor(rain: number): number {
  const s = tuning('surge'), r = Math.min(1, Math.max(0, Number.isFinite(rain) ? rain : 0));
  return r < s.rainFrom ? 1 : 1 + (s.rain - 1) * r;
}

export const isNight = (hour: number): boolean => { const s = tuning('surge'); return inHours(hour, s.nightFrom, s.nightTo); };
export const isRush = (hour: number): boolean => {
  const s = tuning('surge');
  return inHours(hour, s.morningRushFrom, s.morningRushTo) || inHours(hour, s.eveningRushFrom, s.eveningRushTo);
};

/** The surge of a ride offered now. */
export function surgeFor(at: SurgeAt): Surge {
  const s = tuning('surge'), why: SurgeWhy[] = [];
  let f = 1;
  const rain = rainFactor(at.rain);
  if (rain > 1) { f *= rain; why.push('rain'); }
  if (isNight(at.hour)) { f *= s.night; why.push('night'); }
  else if (isRush(at.hour)) { f *= s.rush; why.push('rush'); }
  if (at.closing) { f *= tuning('hotspots').closing; why.push('closing'); }
  else if (at.near) { f *= s.nearHotelsAndMalls; why.push(at.near); }
  if (at.event) { f *= tuning('events').factor; why.push('event'); }
  let cap = Math.max(1, Math.min(s.max, at.cap ?? s.max));
  if (rain > 1 && Math.max(0, at.trip) <= s.shortKm * 1000) cap = Math.min(cap, s.rainShortCap);
  const capped = f > cap + 1e-9;
  // (a tiny nudge so that 1.15 / 0.05 rounds to 23, not 22.999...)
  const stepped = Math.round(Math.min(f, cap) / s.step + 1e-9) * s.step;
  return { factor: Math.round(Math.min(cap, Math.max(1, stepped)) * 100) / 100, why, capped };
}

/** "x1.6", "x1.15", "x2.0". */
export function surgeLabel(factor: number): string {
  const tenths = Math.abs(factor * 10 - Math.round(factor * 10)) < 1e-6;
  return `x${factor.toFixed(tenths ? 1 : 2)}`;
}

/** "x1.6 · rain, night" (nothing when there is no surge). */
export function surgeText(factor: number, why: readonly SurgeWhy[]): string {
  if (!(factor > 1)) return '';
  return `${surgeLabel(factor)}${why.length ? ` · ${why.map((w) => SURGE_WORD[w]).join(', ')}` : ''}`;
}

/**
 * A hotel or a mall within `surge.nearM` of a pick-up (a mall wins when both are near: it is the bigger draw). Lists
 * of a few hundred places at most, searched only when offers are made.
 */
export function nearPlace(x: number, z: number, hotels: readonly { x: number; z: number }[], malls: readonly { x: number; z: number }[]): 'hotel' | 'mall' | null {
  const r = tuning('surge').nearM, r2 = r * r;
  const near = (list: readonly { x: number; z: number }[]) => list.some((p) => (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) <= r2);
  return near(malls) ? 'mall' : near(hotels) ? 'hotel' : null;
}

/** A ride's fare: the ride's fare for the trip (tapered above 5 km) times the surge, to ten sen. */
export const rideFare = (trip: number, surge: number): number => sen(fareFor('ride', trip) * surge);

/**
 * Fix the surge of a ride offer now (rain and hour of the moment, the places near its pick-up), and its fare. E3b:
 * `cap`, the most the player's rating allows. E3c: `closing`, a mall's request at closing time (`SurgeAt.closing`).
 * E12a: `event`, a ride to or from a running city event's place (`SurgeAt.event`).
 */
export function surgeOffer(o: Offer, now: { rain: number; hour: number }, hotels: readonly { x: number; z: number }[], malls: readonly { x: number; z: number }[], cap?: number, closing = false, event = false): Offer {
  const s = surgeFor({ rain: now.rain, hour: now.hour, trip: o.trip, near: closing ? null : nearPlace(o.from.x, o.from.z, hotels, malls), cap, closing, event });
  o.surge = s.factor;
  o.surgeWhy = s.why;
  o.fare = rideFare(o.trip, s.factor);
  return o;
}

/**
 * The surge a ride of this trip can expect over a game day, weighted by real time (a daytime game hour lasts longer
 * than a night one), with rain for `rainShare` of play at `rainStrength`. The defaults are the weather of
 * dayCycle.ts's `Showers`: dry spells of 5-11 min and showers of 1.5-3 min (22 % of play) at 60-100 % strength.
 * For the simulated player (tools/dev/earn-rate.ts), never for a real offer. E3b: `cap`, the rating's (rating.ts `surgeCap`).
 */
export function expectedSurge(trip: number, near: 'hotel' | 'mall' | null, rainShare = 2.25 / 10.25, rainStrength = 0.8, cap?: number): number {
  let sum = 0, weight = 0;
  for (let q = 0; q < 96; q++) {
    const hour = (q + 0.5) / 4, w = hour >= 6 && hour < 19 ? SECONDS_PER_HOUR.day : SECONDS_PER_HOUR.night;
    const dry = surgeFor({ rain: 0, hour, trip, near, cap }).factor, wet = surgeFor({ rain: rainStrength, hour, trip, near, cap }).factor;
    sum += w * ((1 - rainShare) * dry + rainShare * wet);
    weight += w;
  }
  return sum / weight;
}
