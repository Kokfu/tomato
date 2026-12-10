// E6b (PLAN_ECONOMY.md): the photo hunt. The phone's camera frames one of the game's public landmarks; a shot from close
// enough, with the landmark roughly in frame and not hidden behind a building, collects it: paid once, with a bonus for
// each set completed. Pure (no three.js, no DOM): shared by the game (photoDesk.ts), the earn-rate tool and the tests.
//
// The photo check, `inView(target, eye, dir, ray?)`, is meant to be reused (E6c's tour stops, the later pre-wedding shoot):
// - `target`: a `PhotoTarget` (`photoTargets` makes them from the world's landmarks; any { x, z, y, r, near, far } will do);
// - `eye`: where the camera is (world metres); `dir`: where it looks (any length; only its bearing on the ground counts);
// - `ray`: the line-of-sight test, CollisionWorld.sightLine's signature `(ox, oy, oz, dx, dy, dz) => t` (1: clear). Left
//   out, the check is distance and framing only (cheap: the viewfinder's hint four times a second). Rays are cast only
//   when it is given, and only once distance and framing pass: on the shutter press, never per frame.
import { tuning } from './economy.ts';
import { isPublicLandmark } from './sites.ts';

/** A landmark as the camera sees it. `y`: the height (world metres) the camera aims at; `r`: its half-size on the ground. */
export interface PhotoTarget {
  id: string; name: string; x: number; z: number; y: number;
  /** Half its size on the ground (m): a hit on anything within this of (x, z) is the landmark itself. */
  r: number;
  /** The distance band (m, on the ground) a shot counts from. */
  near: number; far: number;
}
export interface Vec3 { x: number; y: number; z: number }
/** The line-of-sight test: the smallest t in (0, 1] at which origin + t * delta meets a building, 1 when clear. */
export type SightRay = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) => number;
export type Why = 'ok' | 'far' | 'near' | 'frame' | 'blocked';
export interface ViewCheck {
  ok: boolean; why: Why;
  /** Ground distance from the eye to the landmark's point (m). */
  dist: number;
  /** Bearing off the frame's centre (degrees, 0..180), and how far off it may be at this distance. */
  off: number; allowed: number;
}

/**
 * Sizes of the public landmarks (half-size on the ground r, height h, farthest shot far, nearest near; metres). Read from
 * the map and the hero-place models, rounded; a landmark that is not listed takes its kind's size (`BY_KIND`). The far
 * limits let the classic shots count: Fort Margherita, the Astana and the DUN from the Waterfront across the river.
 */
const SIZE: Readonly<Record<string, readonly [r: number, h: number, far: number, near?: number]>> = {
  'waterfront': [80, 3, 250, 0],
  'darul-hana': [80, 20, 500],
  'dun': [60, 30, 600],
  'fort-margherita': [25, 12, 450],
  'astana': [30, 10, 500],
  'tua-pek-kong': [12, 8, 200],
  'borneo-cultures-museum': [50, 25, 350],
  'jalan-padungan': [60, 8, 220, 0],
  'sarawak-museum': [25, 12, 250],
  'square-tower': [8, 12, 250],
  'old-courthouse': [30, 12, 250],
  'kuching-mosque': [30, 25, 350],
  'floating-mosque': [20, 15, 350],
  'cat-statue': [5, 4, 80],
  'chinese-history-museum': [12, 8, 200],
  'textile-museum': [15, 12, 200],
  'st-thomas': [25, 12, 250],
  'st-joseph': [30, 14, 250],
  'satok-bridge': [60, 15, 400],
  'hiang-thian-siang-ti-temple': [16, 7, 150],
};
const BY_KIND: Readonly<Record<string, readonly [r: number, h: number, far: number, near?: number]>> = {
  street: [30, 6, 160, 0], park: [60, 2, 250, 0], bridge: [60, 12, 450], civic: [40, 20, 450], worship: [15, 10, 200], museum: [25, 12, 220], landmark: [15, 10, 200],
};

/**
 * The photo hunt's targets: the world's public landmarks (`isPublicLandmark`, the ones a job may name), each with its size
 * and distance band. `ground(x, z)` is the terrain's height there (the camera aims at half the landmark's height above it).
 */
export function photoTargets(landmarks: readonly { id: string; kind: string; name: string; x: number; z: number }[], ground: (x: number, z: number) => number = () => 0): PhotoTarget[] {
  const nearM = tuning('photo').nearM;
  return landmarks.filter(isPublicLandmark).map((l) => {
    const [r, h, far, near = nearM] = SIZE[l.id] ?? BY_KIND[l.kind] ?? BY_KIND.landmark;
    return { id: l.id, name: l.name, x: l.x, z: l.z, y: ground(l.x, l.z) + h / 2, r, near, far };
  });
}

const DEG = 180 / Math.PI;

/**
 * The photo check. Passes when the landmark is within its distance band, roughly in frame (its centre within
 * `frameDeg` of the frame's centre, plus the angle its own size takes up at this distance) and, when `ray` is given, in
 * line of sight: one of three rays from the eye (to the landmark's centre and to either side of it, at the height the
 * camera aims at) reaches the landmark before any building. A ray that meets something within `r` of the landmark's
 * point has met the landmark itself (its walls, or what stands on its site).
 */
export function inView(t: PhotoTarget, eye: Vec3, dir: Vec3, ray?: SightRay, frameDeg: number = tuning('photo').frameDeg): ViewCheck {
  const vx = t.x - eye.x, vz = t.z - eye.z, dist = Math.hypot(vx, vz);
  const len = Math.hypot(dir.x, dir.z);
  // (the eye on the landmark's point, or looking straight up or down: inside a park or on a street, any bearing frames it)
  const off = dist < 1e-6 || len < 1e-6 ? 0 : Math.acos(Math.max(-1, Math.min(1, (vx * dir.x + vz * dir.z) / (dist * len)))) * DEG;
  const allowed = frameDeg + Math.atan2(t.r, Math.max(dist, 1e-6)) * DEG;
  const out = (why: Why): ViewCheck => ({ ok: why === 'ok', why, dist, off, allowed });
  if (dist > t.far) return out('far');
  if (dist < t.near) return out('near');
  if (off > allowed) return out('frame');
  if (!ray) return out('ok');
  // the centre, then half its size to the left and the right of it, across the line of sight
  const sx = dist > 1e-6 ? -vz / dist : 1, sz = dist > 1e-6 ? vx / dist : 0, side = t.r * 0.5;
  for (const k of [0, -1, 1]) {
    const px = t.x + sx * side * k, pz = t.z + sz * side * k;
    const dx = px - eye.x, dy = t.y - eye.y, dz = pz - eye.z;
    const hit = ray(eye.x, eye.y, eye.z, dx, dy, dz);
    if (hit >= 1 || Math.hypot(eye.x + dx * hit - t.x, eye.z + dz * hit - t.z) <= t.r + 2) return out('ok');
  }
  return out('blocked');
}

/** In frame but out of its band: too near, or too far by at most half its farthest shot again (farther off, it is not mentioned). */
const outOfBand = (t: PhotoTarget, c: ViewCheck) => (c.why === 'near' || (c.why === 'far' && c.dist <= t.far * 1.5)) && c.off <= c.allowed;

/** What a press of the shutter found: the landmark it collects (null: none), and the best reason when none counts. */
export interface Shot { target: PhotoTarget | null; check: ViewCheck | null; near: { target: PhotoTarget; check: ViewCheck } | null }

/**
 * The shutter. Candidates are the targets in frame and in their distance band, nearest the frame's centre first; the
 * first in line of sight that is not yet in `have` is the subject, else the first in line of sight (it pays nothing).
 * At most `maxRays` candidates are tested for line of sight. With none, `near` says why: the in-frame candidate that was
 * blocked, else the nearest in frame that was too near or too far (within 1.5 times its farthest shot).
 */
export function shoot(targets: readonly PhotoTarget[], eye: Vec3, dir: Vec3, ray: SightRay, have: readonly string[] = [], maxRays = 3): Shot {
  const framed: { target: PhotoTarget; check: ViewCheck }[] = [];
  let miss: { target: PhotoTarget; check: ViewCheck } | null = null;
  for (const target of targets) {
    const check = inView(target, eye, dir);
    if (check.ok) framed.push({ target, check });
    else if (outOfBand(target, check) && (!miss || check.dist < miss.check.dist)) miss = { target, check };
  }
  framed.sort((a, b) => a.check.off - b.check.off);
  let seen: { target: PhotoTarget; check: ViewCheck } | null = null, blocked: { target: PhotoTarget; check: ViewCheck } | null = null;
  for (const f of framed.slice(0, maxRays)) {
    const check = inView(f.target, eye, dir, ray);
    if (!check.ok) { blocked ??= { target: f.target, check }; continue; }
    if (!have.includes(f.target.id)) return { target: f.target, check, near: null };
    seen ??= { target: f.target, check };
  }
  if (seen) return { target: seen.target, check: seen.check, near: null };
  return { target: null, check: null, near: blocked ?? miss };
}

/** The hint the viewfinder shows (distance and framing only, no ray): the subject nearest the centre, else the nearest framed one out of its band. */
export function framing(targets: readonly PhotoTarget[], eye: Vec3, dir: Vec3): { target: PhotoTarget; check: ViewCheck } | null {
  let best: { target: PhotoTarget; check: ViewCheck } | null = null, miss: { target: PhotoTarget; check: ViewCheck } | null = null;
  for (const target of targets) {
    const check = inView(target, eye, dir);
    if (check.ok) { if (!best || check.off < best.check.off) best = { target, check }; }
    else if (outOfBand(target, check) && (!miss || check.dist < miss.check.dist)) miss = { target, check };
  }
  return best ?? miss;
}

// ---- the album: what has been photographed, and the sets ------------------------------------------------------------

/**
 * E6b's save field (save v2 `album`). `shots`: the landmarks photographed (each paid once); `night` and `rain`: those
 * photographed at night and in the rain (for those sets: a landmark already in `shots` can still be shot again at night);
 * `sets`: the sets whose bonus has been paid (kept, so a set that later gains a landmark never pays twice).
 */
export interface Album { shots: string[]; night: string[]; rain: string[]; sets: string[] }
export const emptyAlbum = (): Album => ({ shots: [], night: [], rain: [], sets: [] });

const ID = /^[a-z0-9][a-z0-9_:-]{0,39}$/i;
const ids = (v: unknown, max: number): string[] => (Array.isArray(v) ? [...new Set(v.slice(0, max).filter((x): x is string => typeof x === 'string' && ID.test(x)))] : []);

/** A stored album read back. Absent (a save from before E6b) or damaged: an empty album. Unknown fields are dropped. */
export function readAlbum(v: unknown): Album {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  return { shots: ids(o.shots, 200), night: ids(o.night, 200), rain: ids(o.rain, 200), sets: ids(o.sets, 32) };
}

/** The sets: a list of landmarks to have photographed, or a number of landmarks photographed at night or in the rain. */
export interface PhotoSet { id: string; title: string; ids?: readonly string[]; of?: 'night' | 'rain' }
export const PHOTO_SETS: readonly PhotoSet[] = [
  { id: 'oldtown', title: 'The old town', ids: ['waterfront', 'square-tower', 'old-courthouse', 'main-bazaar', 'carpenter-street', 'india-street', 'jalan-gambier', 'textile-museum'] },
  { id: 'worship', title: 'Places of worship', ids: ['tua-pek-kong', 'hiang-thian-siang-ti-temple', 'kuching-mosque', 'floating-mosque', 'st-thomas', 'st-joseph'] },
  { id: 'river', title: 'Across the river', ids: ['fort-margherita', 'astana', 'dun', 'darul-hana', 'orchid-garden'] },
  { id: 'museums', title: 'The museums', ids: ['borneo-cultures-museum', 'sarawak-museum', 'chinese-history-museum', 'textile-museum'] },
  { id: 'night', title: 'Kuching by night', of: 'night' },
  { id: 'rain', title: 'In the rain', of: 'rain' },
];

/** A set as the phone shows it: how many it needs, how many are in, its bonus, and whether that was paid. */
export interface SetView { id: string; title: string; have: number; need: number; bonus: number; paid: boolean }

/** The sets against an album. `known`: the landmark ids the world has (a listed landmark the map lacks is left out). */
export function setViews(album: Album, known: readonly string[]): SetView[] {
  const p = tuning('photo');
  return PHOTO_SETS.map((s) => {
    if (s.of) {
      const need = s.of === 'night' ? p.nightShots : p.rainShots;
      return { id: s.id, title: s.title, have: Math.min(need, album[s.of].length), need, bonus: p.smallSetBonus, paid: album.sets.includes(s.id) };
    }
    const members = s.ids!.filter((id) => known.includes(id));
    return { id: s.id, title: s.title, have: members.filter((id) => album.shots.includes(id)).length, need: members.length, bonus: p.setBonus, paid: album.sets.includes(s.id) };
  }).filter((s) => s.need > 0);
}

/** When it is: night (from `nightFrom` to `nightTo`, wrapping past midnight) and rain (at `rainFrom` or more). */
export function conditions(hour: number, rain: number): { night: boolean; rain: boolean } {
  const p = tuning('photo');
  return { night: p.nightFrom > p.nightTo ? hour >= p.nightFrom || hour < p.nightTo : hour >= p.nightFrom && hour < p.nightTo, rain: rain >= p.rainFrom };
}

export interface Collected { id: string; first: boolean; night: boolean; rain: boolean; paid: number; sets: SetView[]; bonus: number }

/**
 * A landmark in the shot, entered in the album (changed in place). Pays `photo.landmark` the first time it is
 * photographed and nothing after; a first shot of it at night or in the rain counts toward those sets; each set it
 * completes pays its bonus once.
 */
export function collect(album: Album, id: string, when: { night: boolean; rain: boolean }, known: readonly string[]): Collected {
  const p = tuning('photo');
  const first = !album.shots.includes(id);
  if (first) album.shots.push(id);
  const night = when.night && !album.night.includes(id), rain = when.rain && !album.rain.includes(id);
  if (night) album.night.push(id);
  if (rain) album.rain.push(id);
  const done = setViews(album, known).filter((s) => !s.paid && s.have >= s.need);
  for (const s of done) album.sets.push(s.id);
  const bonus = done.reduce((sum, s) => sum + s.bonus, 0);
  return { id, first, night, rain, paid: (first ? p.landmark : 0) + bonus, sets: done, bonus };
}
