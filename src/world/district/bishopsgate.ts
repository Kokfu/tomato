// Street fix, place 9: Jalan Bishopsgate, the narrow lane from Carpenter Street down to Main Bazaar.
// Pure data (no three.js): the mesh builder (BishopsgateMesh.ts), the cameras and the unit tests read it.
//
// WHAT IS REAL: the lane's centre line (OpenStreetMap way 124545029, unchanged). The rows are the hand-built ones of
// night 1 and are not touched.
// VERIFIED FORM (docs/research/street-photos/02-old-town-core.md section 4, oldtown-bishopsgate-02, Marufish, 2015,
// CC BY-SA 2.0): red lanterns hang over the lane, on lines from row to row all the way down it, with a cluster of
// larger ones on the first line at the Carpenter Street end; one line of small lamps crosses above them.
// APPROXIMATE: how many lines there are and where (the photograph is from 2015 and has no position), how many lanterns
// hang on each, their height.
import { streetFixEnabled } from './streetfix.ts';

/** The lane's centre line from the Carpenter Street end to Main Bazaar (world metres; OSM way 124545029). */
export const BG_LINE: readonly (readonly [number, number])[] = [[264.0, 56.7], [279.3, 7.7], [282.1, 0.0], [288.8, -17.8]];
export const BG_WAY = 124545029;
/** Stations (metres from the Carpenter Street end) of the lines of lanterns; the first carries the cluster of large ones. */
export const BG_STRINGS: readonly number[] = [9, 21, 33, 45, 57, 69];
/** Station of the line of small lamps. */
export const BG_LAMPS = 3;
/** Lanterns on one line, the height of the line's ends above the road, its sag, half its span. */
export const BG = { n: 5, h: 6.4, sag: 0.5, half: 4.3, big: 4 } as const;

let off: boolean | null = null;
/**
 * Part of the street fix. `?bgfix=0` is a diagnostic (not a flag): it leaves this place out and keeps the rest of the
 * street fix, for the before | after shots.
 */
export function bgEnabled(): boolean {
  if (off === null) off = /[?&]bgfix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !off;
}
/** Tests and tools: leave this place out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setBishopsgateOff(v: boolean | null): void { off = v; }

export const BG_LENGTH = BG_LINE.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - BG_LINE[i][0], p[1] - BG_LINE[i][1]), 0);
/** Point on the centre line at station s and the lane's direction there (unit vector, towards Main Bazaar). */
export function bgAt(s: number): { x: number; z: number; tx: number; tz: number } {
  let left = Math.max(0, Math.min(BG_LENGTH, s));
  for (let i = 1; i < BG_LINE.length; i++) {
    const a = BG_LINE[i - 1], b = BG_LINE[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= l || i === BG_LINE.length - 1) return { x: a[0] + ((b[0] - a[0]) * left) / l, z: a[1] + ((b[1] - a[1]) * left) / l, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l };
    left -= l;
  }
  return { x: BG_LINE[0][0], z: BG_LINE[0][1], tx: 0, tz: -1 };
}
/** The lines whose middle is in this chunk: [station, kind] with kind 0 lanterns, 1 the cluster of large ones too, 2 small lamps. */
export function bgStringsIn(data: { cx: number; cz: number }): [number, number][] {
  if (!bgEnabled()) return [];
  const all: [number, number][] = [[BG_LAMPS, 2], ...BG_STRINGS.map((s, i): [number, number] => [s, i === 0 ? 1 : 0])];
  return all.filter(([s]) => { const p = bgAt(s); return Math.floor(p.x / 256) === data.cx && Math.floor(p.z / 256) === data.cz; });
}
