// The calendar of the Kuching icons (Q1, Q3): which festival outfit the Great Cat wears on a date, and when the
// Darul Hana musical fountain show runs (the bronze crocodiles spout water during it). Pure: no three.js, no DOM.
//
// The game has an hour of the day but no calendar. The date is today's date in Kuching (UTC+8), or `?date=YYYY-MM-DD`.
// An automated browser (`navigator.webdriver`) uses FIXED_DATE instead, like the frozen 09:40 of N1-M6, so that tests and
// screenshots do not change with the day they are taken. `?catOutfit=cny|raya|gawai|deepavali|christmas|none` forces an
// outfit whatever the date (for testing and comparison shots).
//
// Sources (reports/Kuching history and local icons.md; research_notes/.../public_art_and_icons.md and
// street_life_and_culture.md). Council staff have dressed the cat for every major festival for more than 20 years
// (The Star, 16 Dec 2025). VERIFIED: the kind of outfit per festival (red for CNY, green songket for Hari Raya 2026,
// Orang Ulu dress for Gawai 2025, Santa clothes for Christmas, lights for Deepavali), the CNY 2026 dressing date
// (5 Feb 2026), the Raya 2026 report date (18 Mar 2026), the CNY costume going up right after Christmas 2024, and the
// show times (OSM node 6874457285 opening_hours). APPROXIMATE: every window's first and last day except those named,
// and the 2025 and 2027 festival dates (public-holiday dates from memory, not from a cited source).

export type Outfit = 'none' | 'cny' | 'raya' | 'gawai' | 'deepavali' | 'christmas';
export const OUTFITS: readonly Outfit[] = ['none', 'cny', 'raya', 'gawai', 'deepavali', 'christmas'];

/** The date an automated browser uses (no festival; a Saturday, so the show runs three times). */
export const FIXED_DATE = '2026-11-28';

/** [outfit, first day, last day] (inclusive, YYYY-MM-DD) for the years with known festival dates. */
export const OUTFIT_WINDOWS: readonly [Outfit, string, string][] = [
  // 2025: CNY 29 Jan (costume up right after Christmas 2024, Malay Mail 29 Dec 2024), Raya 31 Mar, Gawai 1 Jun
  // (Orang Ulu dress, DayakDaily May 2025), Deepavali 20 Oct
  ['cny', '2024-12-27', '2025-02-12'],
  ['raya', '2025-03-27', '2025-04-30'],
  ['gawai', '2025-05-20', '2025-06-15'],
  ['deepavali', '2025-10-13', '2025-10-27'],
  ['christmas', '2025-12-01', '2025-12-31'],
  // 2026: dressed and lit for CNY on 5 Feb (CNY 17 Feb, Chap Goh Mei 3 Mar), green songket reported 18 Mar (Hari Raya
  // about 20 Mar), Gawai 1-2 Jun, Deepavali about 8 Nov (not sourced)
  ['cny', '2026-02-05', '2026-03-03'],
  ['raya', '2026-03-18', '2026-04-19'],
  ['gawai', '2026-05-20', '2026-06-15'],
  ['deepavali', '2026-11-01', '2026-11-15'],
  ['christmas', '2026-12-01', '2026-12-31'],
  // 2027: CNY 6 Feb (Chap Goh Mei 20 Feb), Hari Raya about 10 Mar, Deepavali about 29 Oct
  ['cny', '2027-01-25', '2027-02-20'],
  ['raya', '2027-03-08', '2027-04-08'],
  ['gawai', '2027-05-20', '2027-06-15'],
  ['deepavali', '2027-10-22', '2027-11-05'],
  ['christmas', '2027-12-01', '2027-12-31'],
];

/** Fixed-date festivals for years outside the table: Gawai (1-2 June) and Christmas. */
const YEARLY: readonly [Outfit, string, string][] = [['gawai', '05-20', '06-15'], ['christmas', '12-01', '12-31']];

const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date written YYYY-MM-DD. */
export function validDate(s: string): boolean {
  const m = YMD.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** Today in Kuching (UTC+8) as YYYY-MM-DD. */
export function kuchingToday(nowMs = Date.now()): string {
  return new Date(nowMs + 8 * 3600e3).toISOString().slice(0, 10);
}

/** The game's date: `?date=` if valid, else FIXED_DATE in an automated browser, else today in Kuching. */
export function gameDate(search: string, automated: boolean, nowMs = Date.now()): string {
  const q = new URLSearchParams(search).get('date');
  if (q && validDate(q)) return q;
  return automated ? FIXED_DATE : kuchingToday(nowMs);
}

/** 0 = Sunday .. 6 = Saturday. */
export function weekday(ymd: string): number {
  const m = YMD.exec(ymd)!;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay();
}

/** The outfit the Great Cat wears on a date. */
export function outfitOn(ymd: string): Outfit {
  for (const [o, a, b] of OUTFIT_WINDOWS) if (ymd >= a && ymd <= b) return o;
  const year = ymd.slice(0, 4);
  if (OUTFIT_WINDOWS.some(([, a]) => a.startsWith(year))) return 'none';
  const md = ymd.slice(5);
  for (const [o, a, b] of YEARLY) if (md >= a && md <= b) return o;
  return 'none';
}

/** `?catOutfit=` if it names an outfit, else the outfit of the date. */
export function outfitFor(search: string, ymd: string): Outfit {
  const q = new URLSearchParams(search).get('catOutfit') as Outfit | null;
  return q && OUTFITS.includes(q) ? q : outfitOn(ymd);
}

/**
 * Start hours of the Darul Hana Water and Lightshow (OSM node 6874457285, opening_hours
 * "Su-Th 20:30-20:45,21:30-21:45; Fr-Sa 20:30-20:45,21:30-21:45,22:30-22:45"). Each show runs a quarter of an hour.
 */
export function showStarts(day: number): number[] {
  return day === 5 || day === 6 ? [20.5, 21.5, 22.5] : [20.5, 21.5];
}
export const SHOW_HOURS = 0.25;

/** True while a fountain show runs at this solar hour on this weekday. */
export function showOn(hour: number, day: number): boolean {
  return showStarts(day).some((s) => hour >= s && hour < s + SHOW_HOURS);
}

let cached: { date: string; outfit: Outfit; day: number } | null = null;
/** The date, the cat's outfit and the weekday of this page (read once). */
export function pageCalendar(): { date: string; outfit: Outfit; day: number } {
  if (cached) return cached;
  let search = '', automated = false;
  try {
    const g = globalThis as { location?: { search?: string }; navigator?: { webdriver?: boolean } };
    search = g.location?.search ?? '';
    automated = g.navigator?.webdriver === true;
  } catch { /* no location: tools */ }
  const date = gameDate(search, automated);
  cached = { date, outfit: outfitFor(search, date), day: weekday(date) };
  return cached;
}
