// R3 photo-match: real street photos (Mapillary, CC BY-SA 4.0) next to game renders taken from the same position
// and heading. Usage and licence notes: docs/realism/photo-match/README.md.
//   node tools/dev/photo-match.mts --street="Main Bazaar" [--street=...] | --bbox=south,west,north,east | --points=f.json
//        [--spacing=50] [--max=12] [--near=20] [--eye=2] [--pitch=<deg>] [--time=10] [--quality=high] [--run=<id>]
//        [--any-time] [--no-life-wait] [--url=http://...] [--dry-run]
// The token is MAPILLARY_TOKEN in .env.local (this checkout's or the main checkout's). --dry-run needs none: it renders
// camera positions along the street (or at the points) with an empty photo panel.
import { chromium } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer as netServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { worldToGeo } from '../../src/world/GeoProjection.ts';
import {
  compassToYaw, geoToWorld, horizontalFov, isDaylight, jpegSize, localHour, nearestOnLines, offAxis, parseToken, pitchFromRotation, selectPhotos,
  verticalFov,
  type Lines,
} from './photo-match-lib.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
process.chdir(ROOT);
const OUT = 'docs/realism/photo-match';
const CACHE = `${OUT}/_cache`; // gitignored: downloaded photos and bare game renders
const LICENCE = { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' };
const API = 'https://graph.mapillary.com/images';
const FIELDS = 'id,geometry,computed_geometry,compass_angle,computed_compass_angle,computed_rotation,captured_at,creator,camera_type,camera_parameters,is_pano,sequence,thumb_1024_url';

const argv = process.argv.slice(2);
const opts = (k: string) => argv.filter((a) => a.startsWith(`--${k}=`)).map((a) => a.slice(k.length + 3));
const opt = (k: string, d: string) => opts(k).at(-1) ?? d;
const num = (k: string, d: number) => { const v = Number(opt(k, String(d))); if (!Number.isFinite(v)) fail(`--${k} must be a number`); return v; };
const flag = (k: string) => argv.includes(`--${k}`);
function fail(msg: string): never { console.error(msg); process.exit(1); }

const KNOWN = ['street', 'bbox', 'points', 'spacing', 'max', 'near', 'eye', 'pitch', 'time', 'quality', 'run', 'url'];
const FLAGS = ['any-time', 'no-life-wait', 'dry-run'];
for (const a of argv) if (!(KNOWN.some((k) => a.startsWith(`--${k}=`)) || FLAGS.some((f) => a === `--${f}`))) fail(`Unknown argument ${a} (options take the form --name=value)`);

const streets = opts('street'), bboxArg = opt('bbox', ''), pointsArg = opt('points', '');
if ([streets.length > 0, !!bboxArg, !!pointsArg].filter(Boolean).length !== 1) fail('Give exactly one of --street="Name" (repeatable), --bbox=south,west,north,east or --points=file.json');
const spacing = num('spacing', 50), max = num('max', 12), near = num('near', 20), eye = num('eye', 2), pitchArg = opts('pitch').length ? num('pitch', 0) : null; // null: each photo's own tilt
const hour = num('time', 10), quality = opt('quality', 'high'), dryRun = flag('dry-run'), daylight = !flag('any-time');
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'run';
const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
const runId = slug(opt('run', `${stamp}-${streets[0] ?? (bboxArg ? 'bbox' : 'points')}`));

// ------------------------------------------------------------------ the project's own street data
/** Every polyline of the named road in public/data/kuching/chunks, world metres. */
function streetLines(name: string): { name: string; lines: Lines } {
  const data = 'public/data/kuching';
  const manifest = JSON.parse(readFileSync(`${data}/manifest.json`, 'utf8'));
  const found = new Map<string, Lines>();
  const want = name.trim().toLowerCase();
  for (const key of manifest.chunks as string[]) {
    const c = JSON.parse(readFileSync(`${data}/chunks/${key}.json`, 'utf8'));
    for (const r of c.roads) {
      const n: string | undefined = r.n === undefined ? undefined : c.names[r.n];
      if (!n || !n.toLowerCase().includes(want)) continue;
      const line = (r.p as number[]).map((v, i) => (i % 2 ? c.cz : c.cx) * manifest.chunkSize + v / manifest.quant);
      (found.get(n) ?? found.set(n, []).get(n)!).push(line);
    }
  }
  const exact = [...found.keys()].find((n) => n.toLowerCase() === want || n.toLowerCase() === `jalan ${want}`);
  if (exact) return { name: exact, lines: found.get(exact)! };
  if (found.size === 1) { const [n, lines] = [...found][0]; return { name: n, lines }; }
  if (!found.size) fail(`No road called "${name}" in ${data}.`);
  fail(`"${name}" matches several roads; give one of: ${[...found.keys()].sort().join(', ')}`);
}

// ------------------------------------------------------------------ Mapillary
function readToken(): string | null {
  if (process.env.MAPILLARY_TOKEN) return process.env.MAPILLARY_TOKEN.trim();
  const dirs = [ROOT];
  try { dirs.push(dirname(resolve(ROOT, execFileSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' }).trim()))); } catch { /* not a checkout */ }
  for (const d of dirs) {
    const f = join(d, '.env.local');
    if (!existsSync(f)) continue;
    const t = parseToken(readFileSync(f, 'utf8'));
    if (t) return t;
  }
  return null;
}
const TOKEN_HELP = `MAPILLARY_TOKEN is missing. To get a free client token:
  1. Sign in (or sign up) at https://www.mapillary.com/dashboard/developers
  2. "Register application" (any name; read access is enough), then copy its "Client Token" (starts with MLY|).
  3. Put this line in .env.local in the project folder (gitignored):
       MAPILLARY_TOKEN=MLY|...
Then run the same command again. (--dry-run renders the game side without a token.)`;

interface Photo {
  id: string; x: number; z: number; lat: number; lon: number; heading: number; capturedAt: number; computed: boolean;
  creator: string; pitch?: number | null; offAxis?: number; cameraType?: string; params?: number[]; sequence?: string; thumb?: string; street?: string; dist?: number; bearing?: number;
}
type Box = [number, number, number, number]; // west, south, east, north
let skippedPano = 0, skippedNoHeading = 0;

async function getJson(url: string, token: string): Promise<{ status: number; body: any }> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { Authorization: `OAuth ${token}` } });
    const body = await res.json().catch(() => null);
    if (res.ok || attempt >= 2 || (res.status !== 429 && res.status < 500)) return { status: res.status, body };
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
}

/** All images of a box; a box the server cannot answer in one go (2000 results, or "reduce the amount of data") is split. */
async function imagesIn(box: Box, token: string, seen: Map<string, any>, depth = 0): Promise<void> {
  const { status, body } = await getJson(`${API}?bbox=${box.map((v) => v.toFixed(6)).join(',')}&fields=${FIELDS}&limit=2000`, token);
  if (status === 401 || status === 403 || body?.error?.code === 190) fail(`Mapillary rejected the token (HTTP ${status}: ${body?.error?.message ?? 'no message'}).`);
  const full = status === 200 && body.data.length >= 2000;
  if ((full || status >= 500) && depth < 4) {
    const [w, s, e, n] = box, mx = (w + e) / 2, my = (s + n) / 2;
    for (const q of [[w, s, mx, my], [mx, s, e, my], [w, my, mx, n], [mx, my, e, n]] as Box[]) await imagesIn(q, token, seen, depth + 1);
    return;
  }
  if (status !== 200) fail(`Mapillary search failed (HTTP ${status}: ${body?.error?.message ?? 'no message'}).`);
  for (const d of body.data) seen.set(String(d.id), d);
}

function toPhoto(d: any): Photo | null {
  if (d.is_pano || d.camera_type === 'spherical' || d.camera_type === 'equirectangular') { skippedPano++; return null; }
  const geo = d.computed_geometry ?? d.geometry, heading = d.computed_compass_angle ?? d.compass_angle;
  if (!geo?.coordinates || !Number.isFinite(heading) || !/^\d+$/.test(String(d.id)) || !String(d.thumb_1024_url).startsWith('https://')) { skippedNoHeading++; return null; }
  const [lon, lat] = geo.coordinates, [x, z] = geoToWorld(lat, lon);
  return {
    id: String(d.id), x, z, lat, lon, heading: ((heading % 360) + 360) % 360,
    capturedAt: typeof d.captured_at === 'number' ? d.captured_at : Date.parse(d.captured_at),
    computed: !!(d.computed_geometry && d.computed_compass_angle !== undefined),
    creator: d.creator?.username ?? `user ${d.creator?.id ?? 'unknown'}`,
    pitch: pitchFromRotation(d.computed_rotation, heading),
    cameraType: d.camera_type, params: d.camera_parameters, sequence: d.sequence, thumb: d.thumb_1024_url,
  };
}

/** Search the tiles (about 220 m) of an area, keeping only those that `wanted` says are near something. */
async function search(area: Box, token: string, wanted: (x: number, z: number) => number): Promise<Photo[]> {
  const seen = new Map<string, any>(), step = 0.002;
  for (let w = area[0]; w < area[2]; w += step) for (let s = area[1]; s < area[3]; s += step) {
    const box: Box = [w, s, Math.min(area[2], w + step), Math.min(area[3], s + step)];
    const [cx, cz] = geoToWorld((box[1] + box[3]) / 2, (box[0] + box[2]) / 2);
    if (wanted(cx, cz) > 160 + near) continue;
    await imagesIn(box, token, seen);
  }
  return [...seen.values()].map(toPhoto).filter((p): p is Photo => !!p);
}

function boxAround(lines: Lines, margin: number): Box {
  const xs = lines.flatMap((l) => l.filter((_, i) => i % 2 === 0)), zs = lines.flatMap((l) => l.filter((_, i) => i % 2 === 1));
  const [n, w] = worldToGeo(Math.min(...xs) - margin, Math.min(...zs) - margin), [s, e] = worldToGeo(Math.max(...xs) + margin, Math.max(...zs) + margin);
  return [w, s, e, n];
}

/** --dry-run: camera positions along the street, looking along it. */
function synthetic(lines: Lines): Photo[] {
  const out: Photo[] = [];
  for (const p of lines) {
    let left = 0;
    for (let i = 2; i < p.length; i += 2) {
      const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], len = Math.hypot(dx, dz);
      for (let s = left; s < len; s += spacing) {
        const x = p[i - 2] + (dx * s) / len, z = p[i - 1] + (dz * s) / len, [lat, lon] = worldToGeo(x, z);
        out.push({ id: `dry${out.length}`, x, z, lat, lon, heading: (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360, capturedAt: Date.UTC(2026, 0, 1, 2), computed: false, creator: 'none' });
      }
      left = (((left - len) % spacing) + spacing) % spacing;
    }
  }
  return out;
}

// ------------------------------------------------------------------ choose the photos
const token = dryRun ? '' : readToken();
if (token === null) fail(TOKEN_HELP);
const chosen: Photo[] = [];
/** One photo per spacing step, away from the ones already chosen, listed west to east. */
const pick = (list: Photo[]) => { const got = selectPhotos(list, { spacing, max, daylight }, chosen).sort((a, b) => a.x - b.x); chosen.push(...got); return got; };

if (streets.length) {
  for (const wanted of streets) {
    const s = streetLines(wanted);
    const all = dryRun ? synthetic(s.lines) : await search(boxAround(s.lines, near), token, (x, z) => nearestOnLines(x, z, s.lines).d);
    const on = all.flatMap((p) => { const { d, bearing } = nearestOnLines(p.x, p.z, s.lines); return d <= near ? [{ ...p, street: s.name, dist: d, bearing, offAxis: offAxis(p.heading, bearing) }] : []; });
    console.log(`${s.name}: ${on.length} usable photos within ${near} m, ${on.filter((p) => isDaylight(p.capturedAt)).length} in daylight, ${pick(on).length} chosen`);
  }
} else if (bboxArg) {
  const [s, w, n, e] = bboxArg.split(',').map(Number);
  if (![s, w, n, e].every(Number.isFinite) || s >= n || w >= e) fail('--bbox=south,west,north,east');
  if (dryRun) fail('--dry-run works with --street or --points');
  const all = await search([w, s, e, n], token, () => 0);
  console.log(`bbox: ${all.length} usable photos, ${pick(all).length} chosen`);
} else {
  const points = JSON.parse(readFileSync(pointsArg, 'utf8')) as { lat: number; lon: number; name?: string; radius?: number; heading?: number }[];
  for (const [i, pt] of points.entries()) {
    const [x, z] = geoToWorld(pt.lat, pt.lon), radius = pt.radius ?? 30, label = pt.name ?? `point ${i + 1}`;
    if (dryRun) { chosen.push({ id: `dry${i}`, x, z, lat: pt.lat, lon: pt.lon, heading: pt.heading ?? 0, capturedAt: Date.UTC(2026, 0, 1, 2), computed: false, creator: 'none', street: label }); continue; }
    const [sLat, wLon] = worldToGeo(x - radius, z + radius), [nLat, eLon] = worldToGeo(x + radius, z - radius);
    let inRange = (await search([wLon, sLat, eLon, nLat], token, () => 0)).filter((p) => Math.hypot(p.x - x, p.z - z) <= radius);
    // a wanted heading keeps the photos looking within 45 degrees of it
    if (pt.heading !== undefined) inRange = inRange.filter((p) => Math.abs((((p.heading - pt.heading!) % 360) + 540) % 360 - 180) <= 45);
    const best = selectPhotos(inRange, { spacing: 0, max: inRange.length, daylight })[0];
    if (best) chosen.push({ ...best, street: label, dist: Math.hypot(best.x - x, best.z - z) }); else console.log(`${label}: no photo within ${radius} m`);
  }
}
if (skippedPano || skippedNoHeading) console.log(`skipped: ${skippedPano} panoramas, ${skippedNoHeading} without position or heading`);
if (!chosen.length) fail('No photos found.');

// ------------------------------------------------------------------ download, cameras
const runDir = `${OUT}/${runId}`, renderDir = `${CACHE}/render/${runId}`;
rmSync(`${runDir}/pairs`, { recursive: true, force: true });
rmSync(renderDir, { recursive: true, force: true });
for (const d of [`${runDir}/pairs`, renderDir, `${CACHE}/photos`]) mkdirSync(d, { recursive: true });

const items: any[] = [];
for (const [i, p] of chosen.entries()) {
  const name = `${String(i + 1).padStart(2, '0')}-${slug(p.street ?? 'photo')}-${p.id}`;
  let photoFile: string | null = null, aspect = 4 / 3, thumb: { width: number; height: number } | null = null;
  if (p.thumb) {
    photoFile = `${CACHE}/photos/${p.id}.jpg`;
    if (!existsSync(photoFile)) {
      const res = await fetch(p.thumb);
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (!res.ok || !jpegSize(bytes)) { console.log(`${p.id}: photo download failed (HTTP ${res.status}), skipped`); continue; }
      writeFileSync(photoFile, bytes);
    }
    thumb = jpegSize(readFileSync(photoFile));
    if (!thumb) { console.log(`${p.id}: cached photo is not a JPEG, skipped`); continue; }
    aspect = thumb.width / thumb.height;
  }
  const f = horizontalFov(p.cameraType, p.params, aspect), vfov = Math.max(20, Math.min(100, verticalFov(f.hfov, aspect)));
  const size = aspect >= 1 ? [960, Math.round(960 / aspect)] : [Math.round(960 * aspect), 960];
  const pitch = pitchArg ?? p.pitch ?? 0, pitchSource = pitchArg !== null ? 'option' : p.pitch == null ? 'level' : 'camera';
  items.push({
    index: i + 1, name, street: p.street ?? null,
    image: p.thumb ? {
      id: p.id, url: `https://www.mapillary.com/app/?pKey=${p.id}`, creator: p.creator, capturedAt: new Date(p.capturedAt).toISOString(),
      localHour: +localHour(p.capturedAt).toFixed(2), sequence: p.sequence ?? null, licence: LICENCE.name, width: thumb!.width, height: thumb!.height,
      cameraType: p.cameraType ?? null, cameraParameters: p.params ?? null,
    } : null,
    position: { lat: +p.lat.toFixed(7), lon: +p.lon.toFixed(7), heading: +p.heading.toFixed(2), computed: p.computed },
    camera: { x: +p.x.toFixed(2), z: +p.z.toFixed(2), eye, yaw: +compassToYaw(p.heading).toFixed(5), pitch: +((pitch * Math.PI) / 180).toFixed(5), pitchSource, hfov: +f.hfov.toFixed(2), vfov: +vfov.toFixed(2), fovSource: f.source, size },
    street_fit: p.bearing === undefined ? null : { distance: +p.dist!.toFixed(1), headingOffAxis: +p.offAxis!.toFixed(1) },
    files: { photo: photoFile, render: `${renderDir}/${name}.jpg`, pair: `${runDir}/pairs/${name}.jpg` },
  });
}
if (!items.length) fail('No photo could be downloaded.');

// ------------------------------------------------------------------ render with tools/dev/shots.ts
const views = items.map((it) => ({ name: it.name, cam: { ...it.camera, fov: it.camera.vfov }, size: it.camera.size, wait: 1500, clear: flag('no-life-wait') ? 0 : 6 }));
views.unshift({ ...views[0], name: '00-warmup' }); // the first view of a fresh page is not reliable (S3c, N3-M2)
const viewsFile = `${renderDir}/views.json`;
writeFileSync(viewsFile, JSON.stringify(views, null, 1));

const run = (args: string[]) => new Promise<void>((res, rej) => {
  const c = spawn(process.execPath, args, { stdio: 'inherit' }); // async: the vite server lives in this process
  c.on('error', rej);
  c.on('exit', (code) => (code === 0 ? res() : rej(new Error(`${args[0]} exited with ${code}`))));
});
let url = opt('url', ''), server: { close(): Promise<void> } | null = null;
if (!url) {
  const port = await new Promise<number>((res) => { const s = netServer().listen(0, '127.0.0.1', () => { const p = (s.address() as { port: number }).port; s.close(() => res(p)); }); });
  const { createServer } = await import('vite');
  process.env.PUBLIC_PORT = String(port); // the config points the reload socket at this port
  const vite = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, watch: null } });
  await vite.listen();
  server = vite;
  url = `http://127.0.0.1:${port}/`;
}
try {
  await run(['tools/dev/shots.ts', renderDir, `@${viewsFile}`, `--url=${url}`, '--jpeg', '--clean', `--quality=${quality}`, `--time=${hour}`, '--rain=0']);
} finally {
  await server?.close();
}

// ------------------------------------------------------------------ pairs, contact sheet, manifest
let commit = '';
try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* no git */ }
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const dataUrl = (f: string) => `data:image/jpeg;base64,${readFileSync(f).toString('base64')}`;
const browser = await chromium.launch({ channel: process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: 1284, height: 600 } });
const done: any[] = [];
for (const it of items) {
  if (!existsSync(it.files.render)) { console.log(`${it.name}: no render, pair skipped`); continue; }
  const [w, h] = it.camera.size, ph = Math.round((640 * h) / w);
  const img = (src: string) => `<img style="width:640px;height:${ph}px;object-fit:contain" src="${src}">`;
  const photo = it.image ? img(dataUrl(it.files.photo)) : `<div style="width:640px;height:${ph}px;display:flex;align-items:center;justify-content:center;color:#888">dry run: no photo</div>`;
  const who = it.image ? `Photo: Mapillary image ${it.image.id} by ${esc(it.image.creator)}, ${it.image.capturedAt.slice(0, 10)}, CC BY-SA 4.0 (resized)` : 'No photo';
  const c = it.camera;
  await page.setContent(`<body style="margin:0;background:#111;color:#eee;font:13px/1.45 sans-serif"><div id="pair" style="width:1284px">
    <div style="display:flex;gap:4px">${photo}${img(dataUrl(it.files.render))}</div>
    <div style="display:flex;gap:4px"><div style="width:640px;padding:3px 0 4px"><div style="padding:0 6px">${who}</div></div>
    <div style="width:640px;padding:3px 0 4px"><div style="padding:0 6px">Game ${esc(commit)} · ${esc(it.street ?? '')} · x ${c.x} z ${c.z} · heading ${it.position.heading.toFixed(0)}° · hfov ${c.hfov.toFixed(0)}° (${c.fovSource}) · pitch ${((c.pitch * 180) / Math.PI).toFixed(0)}° · © OpenStreetMap contributors, Overture Maps</div></div></div></div></body>`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await page.locator('#pair').screenshot({ path: it.files.pair, type: 'jpeg', quality: 82 });
  done.push(it);
}
await browser.close();
if (!done.length) fail('No pair was made.');
const sheet = `${runDir}/sheet.jpg`;
await run(['tools/dev/contact-sheet.ts', `${runDir}/pairs`, sheet, '--cell=800', '--cols=2', '--label-top']);
writeFileSync(`${runDir}/manifest.json`, JSON.stringify({
  run: runId, createdAt: new Date().toISOString(), gameCommit: commit, dryRun,
  options: { streets, bbox: bboxArg || null, points: pointsArg || null, spacing, max, near, eye, pitch: pitchArg, time: hour, quality, preferDaylight: daylight },
  photoLicence: { ...LICENCE, note: 'Photos from Mapillary (https://www.mapillary.com), each by the creator named; resized and set beside a game render.' },
  sheet, items: done,
}, null, 1) + '\n');
console.log(`${done.length} pairs -> ${runDir}\ncontact sheet ${sheet}`);
