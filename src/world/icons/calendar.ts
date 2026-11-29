// The calendar of the Kuching icons (Q1, Q3): which festival outfit the Great Cat wears on a date, and when the
// Darul Hana musical fountain show runs (kept as data; the crocodiles' jets were dropped in round 3 as unconfirmed),
// the timed-event table and the smoke-haze season. Pure: no three.js, no DOM.
//
// The game has an hour of the day but no calendar. The date is today's date in Kuching (UTC+8), or `?date=YYYY-MM-DD`.
// An automated browser (`navigator.webdriver`) uses FIXED_DATE instead, like the frozen 09:40 of N1-M6, so that tests and
// screenshots do not change with the day they are taken. `?catOutfit=cny|raya|gawai|deepavali|christmas|none` forces an
// outfit whatever the date (for testing and comparison shots).
//
// Sources (reports/Kuching history and local icons.md; research_notes/.../public_art_and_icons.md and
// street_life_and_culture.md). Council staff have dressed the cat for every major festival for more than 20 years
// (The Star, 16 Dec 2025). VERIFIED: the kind of outfit per festival (red for CNY, green songket for Hari Raya 2026,
// Orang Ulu dress for Gawai 2025, Santa clothes for Christmas, a sari and lights for Deepavali: Borneo Post 9 Oct 2025,
// read with its photographs), the CNY 2026 dressing date (5 Feb 2026), the Raya 2026 report date (18 Mar 2026), the
// Deepavali 2025 dressing date (9 Oct 2025), the CNY costume going up right after Christmas 2024, and the show times
// (OSM node 6874457285 opening_hours). APPROXIMATE: every window's first and last day except those named, and the 2025
// and 2027 festival dates (public-holiday dates from memory, not from a cited source).
//
// Round 2 (reports/Kuching viral sights and river life.md): the Deepavali windows start 11 days ahead, as in 2025 (dressed
// 9 Oct for Deepavali on 20 Oct). Gawai 2026 runs to 21 Jun, past the city's Gawai Niti Daun parade on Sat 20 Jun 2026
// (DayakDaily): no source says the cat stays dressed that long, but Gawai is celebrated through June and the parade is the
// city's Gawai day, so the cat is not undressed the week before it (a choice, APPROXIMATE). Other years keep 15 Jun.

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
  ['deepavali', '2025-10-09', '2025-10-27'],
  ['christmas', '2025-12-01', '2025-12-31'],
  // 2026: dressed and lit for CNY on 5 Feb (CNY 17 Feb, Chap Goh Mei 3 Mar), green songket reported 18 Mar (Hari Raya
  // about 20 Mar), Gawai 1-2 Jun with the Niti Daun parade on 20 Jun, Deepavali about 8 Nov (not sourced)
  ['cny', '2026-02-05', '2026-03-03'],
  ['raya', '2026-03-18', '2026-04-19'],
  ['gawai', '2026-05-20', '2026-06-21'],
  ['deepavali', '2026-10-28', '2026-11-15'],
  ['christmas', '2026-12-01', '2026-12-31'],
  // 2027: CNY 6 Feb (Chap Goh Mei 20 Feb), Hari Raya about 10 Mar, Deepavali about 29 Oct
  ['cny', '2027-01-25', '2027-02-20'],
  ['raya', '2027-03-08', '2027-04-08'],
  ['gawai', '2027-05-20', '2027-06-15'],
  ['deepavali', '2027-10-18', '2027-11-05'],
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

// ---- Round 2, Q3: transboundary smoke haze ----------------------------------------------------------------------------
// In late August and September 2026 smoke haze postponed the state National Day event (22 Aug, API unhealthy statewide),
// pushed Malaysia Day (16 Sep) indoors and cut the Food Fair's worst night to 14,648 visitors (Borneo Post 29 Aug 2026,
// V; Malay Mail / The Vibes / Bernama, S). The game runs it every year from mid-August to the end of September
// (APPROXIMATE: haze comes in some years only, and its days vary). `?smokeHaze=1` / `?smokeHaze=0` force it on or off.
export const SMOKE_SEASON: readonly [string, string] = ['08-15', '09-30'];

/** Strength of the smoke haze (0 or 1) on a date, or as forced by `?smokeHaze=`. */
export function smokeFor(search: string, ymd: string): number {
  const q = new URLSearchParams(search).get('smokeHaze');
  if (q === '1' || q === 'on') return 1;
  if (q === '0' || q === 'off') return 0;
  const md = ymd.slice(5);
  return md >= SMOKE_SEASON[0] && md <= SMOKE_SEASON[1] ? 1 : 0;
}

// ---- Round 2, Q1: the timed-event table ---------------------------------------------------------------------------
// From the "Timed-event calendar the game can run" of reports/Kuching viral sights and river life.md (sources in
// research_notes/Kuching viral sights and river life/festivals_and_events.md). Data and lookup only: the procession,
// stall and fireworks visuals come later. Confidence as in the report: V = a cited page was read, S = a search summary,
// U = uncertain, I = the report's own inference. Dated events carry the years the notes give (mostly 2026; 2025 where
// that is the only confirmed edition); lunar-dated ones need a lunar lookup before they can run in other years.

/** When an event runs. Months 1..12, weekdays 0 = Sunday .. 6 = Saturday, days YYYY-MM-DD or MM-DD (`yearly`). */
export type EventWhen =
  | { kind: 'daily' }
  | { kind: 'weekdays'; days: number[] }
  | { kind: 'nthWeekday'; day: number; nth: number[] }
  | { kind: 'lastWeekday'; day: number; month: number }
  | { kind: 'firstWeekday'; day: number; month: number; years?: number[] }
  | { kind: 'dates'; ranges: [string, string][] }
  | { kind: 'yearly'; from: string; to: string }
  | { kind: 'none' };

export interface CityEvent {
  id: string;
  name: string;
  /** V / S / U / I, as in the report (comment per entry when it differs by part). */
  conf: 'V' | 'S' | 'U' | 'I';
  when: EventWhen;
  /** Solar hours [from, to); `to` beyond 24 runs into the next day (00:00-02:00 = 24-26). null = all day. */
  hours: [number, number] | null;
  /** OSM elements (`node/…`, `way/…`) or a description where none is mapped. */
  place: string[];
  /** Streets closed or taken over (names as reported). */
  closes: string[];
}

export const EVENTS: readonly CityEvent[] = [
  { id: 'sunset-cruise', name: 'Sunset river cruises (two boats leave 17:30)', conf: 'V', when: { kind: 'daily' }, hours: [17, 19], place: ['node/4227733033'], closes: [] },
  { id: 'night-cruise', name: 'Night river cruise', conf: 'S', when: { kind: 'weekdays', days: [5, 6, 0] }, hours: [19.5, 20.5], place: ['node/4227733033'], closes: [] }, // (also public holidays: not modelled)
  { id: 'car-free-morning', name: 'DBKU Car Free Morning', conf: 'V', when: { kind: 'nthWeekday', day: 0, nth: [1, 3] }, hours: [6, 9], place: ['Padang Merdeka', 'node/11977490854'], closes: ['Padang Merdeka loop', "Heroes' Monument", 'Pangkalan Sapi', 'Dataran Ibu Pertiwi'] },
  { id: 'king-tide', name: 'King tide over the lowest waterfront steps', conf: 'V', when: { kind: 'dates', ranges: [['2026-01-17', '2026-01-21']] }, hours: null, place: ['Kuching Waterfront steps'], closes: [] },
  { id: 'siang-ti-procession', name: 'Hiang Thian Siang Ti procession (lunar 12/4)', conf: 'V', when: { kind: 'dates', ranges: [['2026-01-22', '2026-01-22']] }, hours: [13, 18], place: ['way/1388134054'], closes: ['Jalan Carpenter'] },
  { id: 'red-lanterns', name: 'Red lanterns', conf: 'S', when: { kind: 'dates', ranges: [['2026-01-15', '2026-03-03']] }, hours: null, place: ['Jalan Carpenter', 'Jalan Main Bazaar'], closes: [] },
  { id: 'padungan-cny-festival', name: 'Padungan CNY Reunion Street Festival', conf: 'V', when: { kind: 'dates', ranges: [['2026-02-06', '2026-02-15']] }, hours: [17, 24], place: ['Jalan Padungan', 'AmBank car park (stage)'], closes: ['Jalan Padungan (one side, after 17:00)'] },
  { id: 'iftar-perdana', name: 'Iftar Perdana', conf: 'S', when: { kind: 'dates', ranges: [['2026-03-07', '2026-03-07']] }, hours: [18.5, 20.5], place: ['Kuching Waterfront'], closes: [] },
  { id: 'astana-open-house', name: 'Hari Raya open house at the Astana', conf: 'V', when: { kind: 'dates', ranges: [['2026-03-21', '2026-03-21']] }, hours: [9, 16], place: ['way/353344429'], closes: [] }, // (which Astana: U)
  { id: 'seng-ong-kong', name: 'Seng Ong Kong procession and fire dragon', conf: 'V', when: { kind: 'dates', ranges: [['2026-04-09', '2026-04-09']] }, hours: [15.5, 19.5], place: ['way/269780570', 'Wayang Street'], closes: ['Wayang Street'] },
  { id: 'music-festival', name: 'Kuching Music Festival', conf: 'S', when: { kind: 'dates', ranges: [['2026-05-16', '2026-05-17']] }, hours: [18, 23], place: ['Padang Merdeka'], closes: [] },
  { id: 'gawai-niti-daun', name: 'Gawai Niti Daun parade (evening prize stage)', conf: 'V', when: { kind: 'dates', ranges: [['2026-06-20', '2026-06-20']] }, hours: [14.75, 22], place: ['way/234240273', 'way/817868530'], closes: ['Tun Jugah to the Square Tower (1.2 km)'] },
  { id: 'food-fair', name: 'Kuching Festival Food Fair', conf: 'V', when: { kind: 'dates', ranges: [['2026-07-22', '2026-08-16']] }, hours: [17, 23], place: ['way/129257601', 'way/1299069288', 'way/129257603'], closes: [] },
  { id: 'food-fair-fireworks', name: 'Food Fair opening-night fireworks', conf: 'U', when: { kind: 'dates', ranges: [['2026-07-24', '2026-07-24']] }, hours: [20, 23], place: ['way/129257601'], closes: [] }, // (date "about 24 Jul"; hours not given)
  { id: 'national-flags', name: 'Sarawak flag and Jalur Gemilang dressing', conf: 'I', when: { kind: 'yearly', from: '07-22', to: '09-16' }, hours: null, place: ['City-wide'], closes: [] },
  { id: 'kuan-ti-kong', name: 'Kuan Ti Kong procession', conf: 'V', when: { kind: 'dates', ranges: [['2026-08-06', '2026-08-06']] }, hours: [13, 18], place: ['node/4332185093'], closes: ['Lorong Ang Cheng Ho 7C', 'Jalan Petanak', 'Padungan roundabout', 'Jalan Central', 'Wayang Street', 'Sarawak Plaza', 'Abell Road'] }, // (hours: "afternoon")
  { id: 'smoke-haze', name: 'Smoke haze (some years)', conf: 'V', when: { kind: 'yearly', from: SMOKE_SEASON[0], to: SMOKE_SEASON[1] }, hours: null, place: ['City-wide'], closes: [] }, // (V/S: see SMOKE_SEASON)
  { id: 'hungry-ghost-month', name: 'Hungry Ghost month', conf: 'S', when: { kind: 'dates', ranges: [['2026-08-13', '2026-09-11']] }, hours: null, place: ['Jalan Carpenter temple', 'Tua Pek Kong'], closes: [] },
  { id: 'qiang-gu', name: 'Hungry Ghost Qiang Gu offering-grab (lunar 7/15)', conf: 'S', when: { kind: 'dates', ranges: [['2026-08-27', '2026-08-27']] }, hours: [19, 23], place: ['Hiang Thian Siang Ti temple, Jalan Carpenter'], closes: [] },
  { id: 'malaysia-day-fireworks', name: 'Malaysia Day fireworks', conf: 'V', when: { kind: 'dates', ranges: [['2026-09-16', '2026-09-16']] }, hours: [20.5, 22], place: ['Kuching Waterfront'], closes: [] }, // (hours: "night")
  { id: 'mooncake-festival', name: 'Mooncake festival', conf: 'S', when: { kind: 'dates', ranges: [['2025-09-22', '2025-10-01']] }, hours: [18, 23], place: ['Jalan Carpenter', 'Ewe Hai Street'], closes: ['Jalan Carpenter', 'Ewe Hai Street'] },
  // The Cat Festival: the edition confirmed by news ran 26-28 Sep 2025 (DayakDaily); the earlier "2-4 Oct" listing is
  // unconfirmed and no 2026 edition is confirmed, so only 2025 is dated.
  { id: 'cat-festival', name: 'Kuching Cat Festival', conf: 'V', when: { kind: 'dates', ranges: [['2025-09-26', '2025-09-28']] }, hours: [10, 23], place: ['Kuching Waterfront by Darul Hana Bridge'], closes: [] }, // (hours: U)
  { id: 'cat-parade', name: 'Cat Parade', conf: 'V', when: { kind: 'dates', ranges: [['2025-09-27', '2025-09-27']] }, hours: [19.5, 22], place: ['Kuching Waterfront by Darul Hana Bridge'], closes: [] }, // (hours: "Saturday night")
  { id: 'kuching-marathon', name: 'Kuching Marathon closures', conf: 'S', when: { kind: 'lastWeekday', day: 0, month: 9 }, hours: [0.0167, 10], place: ['Route unknown'], closes: ['Route unknown'] },
  { id: 'what-about-kuching', name: 'What About Kuching arts festival', conf: 'S', when: { kind: 'dates', ranges: [['2026-10-01', '2026-10-31']] }, hours: [10, 22], place: ['Old-town venues'], closes: [] },
  { id: 'heritage-lights', name: 'Heritage Lights week', conf: 'V', when: { kind: 'dates', ranges: [['2025-10-05', '2025-10-08']] }, hours: [10, 22], place: ['Kuching Waterfront', 'way/1357531465', 'way/568501299'], closes: [] }, // (V for 2025 only)
  { id: 'regatta-tents', name: 'Regatta tents on Jalan Gambier', conf: 'V', when: { kind: 'dates', ranges: [['2026-10-13', '2026-11-04']] }, hours: null, place: ['Jalan Gambier'], closes: ['Jalan Gambier to Main Bazaar'] },
  { id: 'dragon-boat-regatta', name: 'Sarawak International Dragon Boat Regatta', conf: 'V', when: { kind: 'dates', ranges: [['2025-10-24', '2025-10-26'], ['2026-10-23', '2026-10-25']] }, hours: [8, 18], place: ['Kuching Waterfront'], closes: [] },
  { id: 'sarawak-regatta', name: 'Sarawak Regatta', conf: 'V', when: { kind: 'dates', ranges: [['2026-10-30', '2026-11-01']] }, hours: [8, 18], place: ['Kuching Waterfront'], closes: [] },
  { id: 'regatta-drum-night', name: 'Regatta drum night', conf: 'V', when: { kind: 'dates', ranges: [['2026-10-31', '2026-10-31']] }, hours: [18, 23], place: ['Kuching Waterfront'], closes: [] },
  { id: 'raja-sungai-final', name: 'Raja Sungai final (then the downpour)', conf: 'V', when: { kind: 'dates', ranges: [['2026-11-01', '2026-11-01']] }, hours: [15, 16.5], place: ['Kuching Waterfront'], closes: [] },
  { id: 'deepavali', name: 'Deepavali: the cat in a sari and lights, lamp-lighting', conf: 'S', when: { kind: 'dates', ranges: [['2026-11-08', '2026-11-08']] }, hours: [18, 23], place: ['node/4332185093'], closes: [] }, // (date unverified)
  { id: 'durian-season', name: 'Durian season (roadside trucks)', conf: 'S', when: { kind: 'yearly', from: '11-01', to: '12-31' }, hours: null, place: ['Roadside'], closes: [] },
  { id: 'christmas-parade', name: 'Kuching City Christmas Parade', conf: 'V', when: { kind: 'firstWeekday', day: 6, month: 12, years: [2025, 2026] }, hours: [18.75, 21.5], place: ['way/129257601'], closes: ['Jalan Padungan', 'Kuching Waterfront', 'Lebuh Temple', 'Lebuh Wayang', 'Jalan Tabuan', 'Jalan Ban Hock'] }, // (V for 2025; 5 Dec 2026 is I)
  { id: 'new-year-countdown', name: 'New Year countdown (fireworks at 00:00, rain)', conf: 'V', when: { kind: 'yearly', from: '12-31', to: '12-31' }, hours: [16, 26], place: ['Kuching Waterfront'], closes: ['Jalan Main Bazaar', 'Jalan Market', 'Lebuh Java', 'Jalan Gambier', 'Main Bazaar-Lebuh Temple', 'Darul Hana Bridge (from 20:00)'] }, // (roads close 16:00, show 20:00-02:00)
  { id: 'tua-pek-kong-procession', name: 'Tua Pek Kong grand procession (every three years, 2027?)', conf: 'U', when: { kind: 'none' }, hours: [9, 17], place: ['way/269781302'], closes: [] },
];

/** The previous calendar day. */
function dayBefore(ymd: string): string {
  const m = YMD.exec(ymd)!;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] - 1)).toISOString().slice(0, 10);
}

/** True when an event's date rule matches this day. */
export function eventOnDate(e: CityEvent, ymd: string): boolean {
  const m = YMD.exec(ymd);
  if (!m) return false;
  const year = +m[1], month = +m[2], day = +m[3], wd = weekday(ymd), md = ymd.slice(5);
  const w = e.when;
  switch (w.kind) {
    case 'daily': return true;
    case 'weekdays': return w.days.includes(wd);
    case 'nthWeekday': return wd === w.day && w.nth.includes(Math.ceil(day / 7));
    case 'lastWeekday': return month === w.month && wd === w.day && day + 7 > new Date(Date.UTC(year, month, 0)).getUTCDate();
    case 'firstWeekday': return month === w.month && wd === w.day && day <= 7 && (!w.years || w.years.includes(year));
    case 'dates': return w.ranges.some(([a, b]) => ymd >= a && ymd <= b);
    case 'yearly': return md >= w.from && md <= w.to;
    case 'none': return false;
  }
}

/** Events that run on a date at a solar hour (including one that began the evening before and runs past midnight). */
export function activeEvents(ymd: string, hour: number): CityEvent[] {
  const prev = dayBefore(ymd);
  return EVENTS.filter((e) => {
    if (!e.hours) return eventOnDate(e, ymd);
    const [a, b] = e.hours;
    return (eventOnDate(e, ymd) && hour >= a && hour < b) || (b > 24 && eventOnDate(e, prev) && hour + 24 >= a && hour + 24 < b);
  });
}

/** Every event dated on a day, whatever the hour. */
export function eventsOn(ymd: string): CityEvent[] {
  return EVENTS.filter((e) => eventOnDate(e, ymd));
}

let cached: { date: string; outfit: Outfit; day: number; smoke: number } | null = null;
/** The date, the cat's outfit, the weekday and the smoke haze of this page (read once). */
export function pageCalendar(): { date: string; outfit: Outfit; day: number; smoke: number } {
  if (cached) return cached;
  let search = '', automated = false;
  try {
    const g = globalThis as { location?: { search?: string }; navigator?: { webdriver?: boolean } };
    search = g.location?.search ?? '';
    automated = g.navigator?.webdriver === true;
  } catch { /* no location: tools */ }
  const date = gameDate(search, automated);
  cached = { date, outfit: outfitFor(search, date), day: weekday(date), smoke: smokeFor(search, date) };
  return cached;
}

/** The events running now on this page's date (debug hook and later event visuals). */
export function pageEvents(hour: number): CityEvent[] {
  return activeEvents(pageCalendar().date, hour);
}
