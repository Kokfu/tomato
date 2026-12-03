// "Flag this spot": the record of one flagged place and the texts made from a list of them (chat text, self-contained
// HTML, the README of a batch sent to the project). Pure: no DOM and no three.js, so the node tests and the dev server
// (tools/dev/flags-server.ts) use it too. "Spot flags" are unrelated to the feature flags of src/flags.ts.
import { worldDirToBearing, worldToGeo } from '../world/GeoProjection.ts';
import type { SavedView } from '../player/FlyMode.ts';

export const CATEGORIES = [
  ['building', 'Building'],
  ['road', 'Road'],
  ['nature', 'Tree & ground'],
  ['landmark', 'Landmark'],
  ['other', 'Other'],
] as const;
export type Category = (typeof CATEGORIES)[number][0];
export const categoryLabel = (c: string): string => CATEGORIES.find(([id]) => id === c)?.[1] ?? 'Other';

export type FlagMode = 'walk' | 'drive' | 'fly';

export interface SpotFlag {
  id: string;
  note: string;
  category: Category;
  /** The exact camera: position, yaw, pitch, vertical FOV (and the rendering mode). */
  view: SavedView;
  /** Reopens the app at that camera (the fly panel's "Copy link"). */
  link: string;
  lat: number; lon: number;
  /** Compass heading of the view, degrees from north, clockwise. */
  heading: number;
  /** Solar hour of the day (0..24) and rain amount (0..1) at the capture. */
  hour: number;
  rain: number;
  quality: string;
  /** What the player was doing. */
  mode: FlagMode;
  /** ISO date and time of the capture. */
  date: string;
  /** JPEG data URL, about 480 px wide. */
  thumb: string;
  /** ISO time it was sent to the project, if it was. */
  sentAt?: string;
}

const round = (v: number, d: number) => +v.toFixed(d);

/** Compass heading (0 = north, 90 = east) of a camera that looks along (-sin yaw, -cos yaw). */
export function headingOfYaw(yaw: number): number {
  return round(worldDirToBearing(-Math.sin(yaw), -Math.cos(yaw)), 1) % 360;
}

/** The OP-mode view of any camera without roll: position, unit view direction, vertical FOV. */
export function viewFromCamera(
  pos: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, fov: number, ground: number, mode?: string,
): SavedView {
  const [lat, lon] = worldToGeo(pos.x, pos.z);
  const yaw = Math.atan2(-dir.x, -dir.z), pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
  return {
    name: '', x: round(pos.x, 3), y: round(pos.y, 3), z: round(pos.z, 3), lat: round(lat, 7), lon: round(lon, 7),
    yaw: round(yaw, 5), pitch: round(pitch, 5), fov: round(fov, 2), above: round(pos.y - ground, 2), mode,
  };
}

export interface FlagInput {
  view: SavedView; link: string; hour: number; rain: number; quality: string; mode: FlagMode; thumb: string;
  note?: string; category?: Category; now?: Date; rand?: number;
}

export function buildFlag(i: FlagInput): SpotFlag {
  const now = i.now ?? new Date();
  const rand = Math.floor((i.rand ?? Math.random()) * 36 ** 4).toString(36).padStart(4, '0');
  return {
    id: `${now.getTime().toString(36)}-${rand}`,
    note: cleanNote(i.note ?? ''),
    category: i.category ?? 'building',
    view: i.view,
    link: i.link,
    lat: i.view.lat, lon: i.view.lon,
    heading: headingOfYaw(i.view.yaw),
    hour: round(i.hour, 3),
    rain: round(i.rain, 2),
    quality: i.quality,
    mode: i.mode,
    date: now.toISOString(),
    thumb: i.thumb,
  };
}

export const NOTE_MAX = 500;
/** One line, trimmed, of bounded length. */
export const cleanNote = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);

/** Oldest first: the order of the numbers. */
export const byDate = (list: readonly SpotFlag[]): SpotFlag[] => [...list].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
export const num = (i: number): string => String(i + 1).padStart(2, '0');

export function hourText(h: number): string {
  const m = Math.round(h * 60) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
export const rainText = (r: number): string => (r > 0.005 ? `rain ${Math.round(r * 100)}%` : 'dry');
const pad = (n: number) => String(n).padStart(2, '0');
/** Local date and time, "2026-12-04 15:30". */
export function dateText(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const positionText = (f: SpotFlag): string =>
  `${f.lat.toFixed(6)}, ${f.lon.toFixed(6)} · heading ${Math.round(f.heading) % 360}° · ${(f.view.above ?? 0).toFixed(1)} m above ground · FOV ${Math.round(f.view.fov)}°`;
export const conditionsText = (f: SpotFlag): string =>
  `${dateText(f.date)} · ${f.mode} · game time ${hourText(f.hour)} · ${rainText(f.rain)} · ${f.quality} quality`;

/** Keep a note from being read as Markdown structure or HTML. */
const md = (s: string) => s.replace(/[\\`*_[\]<>#|]/g, (c) => `\\${c}`);

/** Markdown for pasting into a chat: notes, coordinates and view links (no pictures). */
export function markdownList(flags: readonly SpotFlag[]): string {
  const rows = byDate(flags).map((f, i) =>
    `${i + 1}. **${categoryLabel(f.category)}** · ${f.note ? md(f.note) : '(no note)'}\n   - ${positionText(f)}\n   - ${conditionsText(f)}\n   - View: <${f.link}>`);
  return `Kuching 3D: ${flags.length} flagged spot${flags.length === 1 ? '' : 's'}\n\n${rows.join('\n')}\n`;
}

/** README.md of a sent batch; flag i has the picture `NN.jpg` beside it. */
export function batchReadme(flags: readonly SpotFlag[], batch: string): string {
  const sections = byDate(flags).map((f, i) =>
    `## ${num(i)} · ${categoryLabel(f.category)}\n\n${f.note ? md(f.note) : '(no note)'}\n\n- Position: ${positionText(f)}\n- Captured: ${conditionsText(f)}\n- View: <${f.link}>\n\n![flag ${num(i)}](${num(i)}.jpg)\n`);
  return `# Spot flags ${batch}\n\n${flags.length} flagged spot${flags.length === 1 ? '' : 's'}. Data: \`flags.json\`; photo-match input: \`points.json\`. How to use a batch: [../README.md](../README.md).\n\n${sections.join('\n')}`;
}

/** Where on the ground a flag is looking, for finding a street photo: the camera when it is low, else the ground hit. */
export function lookPoint(f: SpotFlag): { lat: number; lon: number } {
  const above = f.view.above ?? 0, down = -f.view.pitch;
  if (above <= 8 || down <= 0.02) return { lat: f.lat, lon: f.lon };
  const dist = Math.min(300, above / Math.tan(down));
  const rad = (f.heading * Math.PI) / 180, M = 111_320;
  return {
    lat: round(f.lat + (Math.cos(rad) * dist) / M, 7),
    lon: round(f.lon + (Math.sin(rad) * dist) / (M * Math.cos((f.lat * Math.PI) / 180)), 7),
  };
}

/** `--points=` input of tools/dev/photo-match.mts. */
export function photoMatchPoints(flags: readonly SpotFlag[]): { name: string; lat: number; lon: number; heading: number; radius: number }[] {
  return byDate(flags).map((f, i) => ({ name: `${num(i)}-${f.category}`, ...lookPoint(f), heading: Math.round(f.heading) % 360, radius: 40 }));
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const safeImage = (s: string) => (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]*$/.test(s) ? s : '');
const safeLink = (s: string) => (/^https?:\/\//i.test(s) ? s : '');

/** One self-contained page: pictures embedded, and the full data in a JSON block for a later tool or session. */
export function htmlReport(flags: readonly SpotFlag[], made: string): string {
  const list = byDate(flags);
  const items = list.map((f, i) => `<section><h2>${num(i)} · ${esc(categoryLabel(f.category))}</h2>
<p class="note">${esc(f.note || '(no note)')}</p>
<img src="${safeImage(f.thumb)}" alt="flag ${num(i)}">
<p>${esc(positionText(f))}<br>${esc(conditionsText(f))}<br><a href="${esc(safeLink(f.link))}">Open this view</a></p></section>`).join('\n');
  const data = JSON.stringify({ flags: list }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kuching 3D spot flags</title>
<style>body{font:14px/1.5 system-ui,sans-serif;margin:0 auto;padding:16px;max-width:560px;background:#fff;color:#111}img{width:100%;height:auto;border-radius:8px}section{border-top:1px solid #ccc;padding-top:8px}.note{font-weight:600}</style>
</head><body>
<h1>Kuching 3D: ${list.length} flagged spot${list.length === 1 ? '' : 's'}</h1>
<p>Made ${esc(dateText(made))}.</p>
${items}
<script type="application/json" id="spot-flags">${data}</script>
</body></html>
`;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

/** Whether `f` (from storage or from a request) is a complete record. */
export function isSpotFlag(f: unknown): f is SpotFlag {
  const q = f as SpotFlag;
  return !!q && typeof q === 'object' && isStr(q.id, 64) && isStr(q.note, NOTE_MAX) && CATEGORIES.some(([c]) => c === q.category)
    && !!q.view && [q.view.x, q.view.y, q.view.z, q.view.yaw, q.view.pitch, q.view.fov, q.lat, q.lon, q.heading, q.hour, q.rain].every(isNum)
    && isStr(q.link, 2000) && isStr(q.quality, 16) && (q.mode === 'walk' || q.mode === 'drive' || q.mode === 'fly')
    && isStr(q.date, 40) && isStr(q.thumb, 1_000_000);
}
