// R3 photo-match: the pure parts (camera conversion, field of view, photo selection). Unit-tested in
// tests/unit/photo-match.test.ts; the tool itself is photo-match.mts.
import { geoToWorld } from '../../src/world/GeoProjection.ts';

export { geoToWorld };

const DEG = Math.PI / 180;
/** Horizontal field of view assumed when a photo carries no usable camera parameters, degrees. */
export const DEFAULT_HFOV = 70;
/** Kuching local time (UTC+8, no daylight saving). */
export const LOCAL_UTC_OFFSET_H = 8;

/**
 * Compass angle (degrees clockwise from north) -> yaw of the game's inspection camera (FlyMode / ThirdPersonCamera),
 * which looks along (-sin yaw, -cos yaw) on the ground plane with +X east and -Z north: yaw 0 looks NORTH, positive
 * yaw turns toward the west. (The character's `heading` is a different convention: 0 looks south.)
 */
export function compassToYaw(compassDeg: number): number {
  const y = -(((compassDeg % 360) + 360) % 360) * DEG;
  return y <= -Math.PI ? y + 2 * Math.PI : y;
}

/** The inverse of compassToYaw, degrees in [0, 360). */
export function yawToCompass(yaw: number): number {
  return (((-yaw / DEG) % 360) + 360) % 360;
}

/**
 * Horizontal field of view of an image from Mapillary's camera model (OpenSfM): `parameters[0]` is the focal length in
 * units of the longer image side. `aspect` = width / height. Distortion (k1, k2) is ignored.
 */
export function horizontalFov(cameraType: string | undefined, parameters: number[] | undefined, aspect: number, fallback = DEFAULT_HFOV): { hfov: number; source: 'camera' | 'default' } {
  const focal = parameters?.[0];
  if (focal && focal > 0 && aspect > 0) {
    const half = Math.min(1, aspect) / 2; // half the width, in units of the longer side
    const hfov = (cameraType === 'fisheye' ? 2 * (half / focal) : 2 * Math.atan(half / focal)) / DEG;
    // (a portrait image is naturally narrow: judge the field of view of the longer side)
    const long = aspect >= 1 ? hfov : verticalFov(hfov, aspect);
    if (long >= 30 && long <= 130) return { hfov, source: 'camera' };
  }
  const f = aspect >= 1 ? fallback : (2 * Math.atan(Math.tan((fallback * DEG) / 2) * aspect)) / DEG; // the default is for the longer side
  return { hfov: f, source: 'default' };
}

/** Horizontal -> vertical field of view (three.js cameras take the vertical one), degrees. */
export function verticalFov(hfovDeg: number, aspect: number): number {
  return (2 * Math.atan(Math.tan((hfovDeg * DEG) / 2) / aspect)) / DEG;
}

export function localHour(ms: number): number {
  return (((ms / 3_600_000 + LOCAL_UTC_OFFSET_H) % 24) + 24) % 24;
}

/** Full daylight in Kuching all year: the sun rises about 06:30 and sets about 18:40. */
export function isDaylight(ms: number): boolean {
  const h = localHour(ms);
  return h >= 7 && h < 18.25;
}

/** World polylines: flat [x0, z0, x1, z1, ...] arrays in metres. */
export type Lines = number[][];

/** Distance from (x, z) to the nearest segment, and that segment's compass bearing (one of its two directions). */
export function nearestOnLines(x: number, z: number, lines: Lines): { d: number; bearing: number } {
  let best = { d: Infinity, bearing: 0 };
  for (const p of lines) for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2], az = p[i - 1], dx = p[i] - ax, dz = p[i + 1] - az, l2 = dx * dx + dz * dz;
    if (!l2) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best.d) best = { d, bearing: ((Math.atan2(dx, -dz) / DEG) + 360) % 360 };
  }
  return best;
}

/** Angle between a heading and a street's axis (either direction), degrees in [0, 90]. */
export function offAxis(heading: number, bearing: number): number {
  const a = (((heading - bearing) % 180) + 180) % 180;
  return Math.min(a, 180 - a);
}

export interface Candidate {
  x: number;
  z: number;
  capturedAt: number;
  /** Position and heading are Mapillary's corrected ("computed") ones, not the raw GPS and compass. */
  computed: boolean;
}

export interface SelectOptions {
  spacing: number;
  max: number;
  daylight?: boolean;
}

/** Best first: daylight, then corrected geometry, then the most recent. */
export function rankPhotos<T extends Candidate>(list: T[], daylight = true): T[] {
  const day = (c: T) => (daylight && isDaylight(c.capturedAt) ? 1 : 0);
  return [...list].sort((a, b) => day(b) - day(a) || Number(b.computed) - Number(a.computed) || b.capturedAt - a.capturedAt);
}

/**
 * One photo per spacing step: take the best-ranked photos that keep `spacing` metres from every photo already taken
 * (which also thins each capture sequence), then, if more than `max` remain, spread them out (farthest point first).
 * `taken` holds positions already used (an earlier street of the same run).
 */
export function selectPhotos<T extends Candidate>(list: T[], o: SelectOptions, taken: { x: number; z: number }[] = []): T[] {
  const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  const kept: T[] = [];
  for (const c of rankPhotos(list, o.daylight ?? true)) {
    if (kept.every((k) => gap(k, c) >= o.spacing) && taken.every((k) => gap(k, c) >= o.spacing)) kept.push(c);
  }
  if (kept.length <= o.max) return kept;
  const out = [kept.shift()!];
  while (out.length < o.max) {
    let bi = 0, bd = -1;
    kept.forEach((c, i) => { const d = Math.min(...out.map((q) => gap(q, c))); if (d > bd) { bd = d; bi = i; } });
    out.push(kept.splice(bi, 1)[0]);
  }
  return out;
}

/** Width and height of a JPEG (from its start-of-frame marker), or null if the bytes are not a JPEG. */
export function jpegSize(b: Uint8Array): { width: number; height: number } | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { i += 2; continue; }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8] };
    i += 2 + ((b[i + 2] << 8) | b[i + 3]);
  }
  return null;
}
