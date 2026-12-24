// V8.1 driving benchmark: repeatable driving scenarios with per-frame attribution of where the time went.
// Serves a production build with `vite preview` (spawned here), drives the real car through the normal input path
// (tests/e2e/driving-helpers.ts driveRoute, real time) and records every frame.
//
// Usage: node tools/dev/drive-bench.ts [--dist=dist] [--port=4181] [--out=test-results/drive-bench.json]
//        [--scenarios=A,B,C,D,E,F,G,H,V]  (S3a: H, V stand at the mall tour cameras 16 and 15; S3b: S at Saradise, view 17; S3c: K at the airport kerb, view 19; R2: M in the densest canopy, view r2-d; phone speed: I on India Street, view 4, O on Jalan Tun Abang Haji Openg, view 12) [--quality=medium] [--runs=2]
// Scenarios: A stationary at Jalan China, B the 88 m Jalan China lane, C the block loop (Carpenter, Bishopgate,
// Main Bazaar), D the 2 km high-speed run on Jalan Tun Abang Haji Openg (crosses many chunk borders),
// E the central-city loop (Main Bazaar -> India Street south edge -> City Mosque -> Jalan Gambier -> Main Bazaar -> Padungan),
// F (P1) the fast drive: 1.9 km south on Jalan Tun Ahmad Zaidi Adruce at 80 km/h (the straight trunk road toward the airport).
// Every scenario runs `runs` times in the same page: run 1 is cold (fresh browser profile: empty HTTP cache, no
// compiled shaders, chunks never built), later runs are warm (HTTP cache and shader programs warm, chunk meshes
// rebuilt as they stream in again).
import { chromium } from '@playwright/test';
import type { Page } from '@playwright/test';
import { execSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { driveRoute, waysNamed, placeCar } from '../../tests/e2e/driving-helpers.ts';
import { chainOfWays, DATA } from '../../tests/e2e/helpers.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import { CHINA } from '../../src/v5/geo.ts';
import { geoToWorld } from '../../src/world/GeoProjection.ts';
import { pinDryDay } from './benchQuery.ts';
import { angleArg, browserChannel } from './browserChannel.ts';
import { START_PAINT } from '../../src/vehicle/VehiclePhysics.ts';

const opt = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIST = opt('dist', 'dist'), PORT = +opt('port', '4181'), OUT = opt('out', 'test-results/drive-bench.json');
/** --mobile: V8.5 phone emulation (390x844 CSS px, DPR 3, touch, mobile viewport); pair with --quality=low --cpu=4. Emulated, not a real phone. */
const MOBILE = process.argv.includes('--mobile');
/** S3a/S3b/S3c: standing scenes at tour cameras: x, z, yaw, pitch (tools/dev/city-tour.json views 16, 15, 17 and 19; I and O are views 4 and 12). */
const STAND_NAME: Record<string, string> = { H: 'The Spring west', V: 'Vivacity', S: 'Saradise', K: 'Airport kerb', M: 'Museum hill canopy', I: 'India Street', O: 'Trunk road Openg' };
const STAND: Record<string, [number, number, number, number]> = { H: [1343.1, 2470, -2.103, 0], V: [2600, 3398, -2.3, -0.12], S: [2003, 5940.5, 1.64, 0.02], K: [-440, 7858, -1.7, -0.17], M: [70.1, 1256.6, -0.391, 0.08], I: [-134.1, -110.1, -0.219, 0.05], O: [-321, 1290, 3.05, 0.05] };
const SCEN = opt('scenarios', MOBILE ? 'A,C,E' : 'A,B,C,D,E').split(','), QUALITY = opt('quality', 'medium'), RUNS = +opt('runs', '2');
/** --dev: run against the Vite dev server (as the e2e suite does) instead of a production build. */
const DEV = process.argv.includes('--dev');
/** --trace=file.json: record a Chrome trace (all processes, GPU included) of the first scenario of the first run. */
const TRACE = opt('trace', '');
/** --trace-light (P1): leave the JS sampling profiler and per-task timeline out of the trace (a phone trace of E is then ~10x smaller). */
const TRACE_LIGHT = process.argv.includes('--trace-light');
/** --cpu=4: CPU throttling through the DevTools protocol (low frame-rate runs). */
const CPU = +opt('cpu', '1');
/** --gps=fort-margherita: V8.4 builds only: keep a GPS (driving) route to this landmark active during every scenario. */
const GPS = opt('gps', '');
/**
 * --query=time=21&rain=on: N1-M6: address parameters for the page. Without `time=` / `rain=` the bench adds
 * `time=day` / `rain=off` itself: the game freezes a dry day only for `navigator.webdriver`, which the phone's Chrome
 * driven over --cdp is not, so there the day/night cycle used to run on (09:40 + 45 s per game hour) and route F, last
 * in the page, ran at dusk and night: p95 35-37 ms instead of 21 (docs/perf-phone/NIGHT-BENCH.md).
 */
const QUERY = pinDryDay(opt('query', ''));
/** --cdp=http://localhost:9222 (P0): drive an already-running Chrome over its DevTools socket (the real phone: `adb reverse
 *  tcp:<port> tcp:<port>` and `adb forward tcp:9222 localabstract:chrome_devtools_remote`) instead of launching Edge. The page
 *  opens in a new tab and is closed at the end; the phone's other tabs are not touched. Files are served `no-store`, so
 *  every run downloads them again (the phone's HTTP cache cannot be cleared for one origin); its shader cache stays warm. */
const CDP = opt('cdp', '');
/** --cdp-page (EP): use the page that is already open (an Android WebView opens no new tabs and refuses Playwright's download defaults) and leave it blank at the end. */
const CDP_PAGE = process.argv.includes('--cdp-page');
/** --res=0.5 (P0 GPU split): draw at this share of the normal render resolution on each axis (0.5 = a quarter of the pixels). */
const RES = +opt('res', '1');
/** --adb=<serial> (P0): record the phone's battery and CPU/GPU temperatures (°C) before and after every scenario. */
const ADB = opt('adb', '');
/** --cool=34 (P0, with --adb): before opening the page, wait (up to 15 min) until the battery is at or below this temperature. */
const COOL = +opt('cool', '0');
/** --cool-cpu=40 (with --cool): also wait until the big CPU cluster is at or below this temperature. */
const COOL_CPU = +opt('cool-cpu', '999');
/** --adapt (P3): leave adaptive quality on (`?adapt=1`); each frame records the pixel ratio and detail step, each
 *  scenario the controller's changes. Without it the bench switches adaptation off, as before. */
const ADAPT = process.argv.includes('--adapt');
/** --settle=60 (P3, with --adapt): before each scenario, wait (at most this many seconds) at its start until the
 *  controller has made no change for 15 s. */
const SETTLE = +opt('settle', '0');
/** --unlimited (boss): launch with vsync and the frame-rate limit off, as perf.ts does. Over Remote Desktop the browser's
 *  frames are capped near 32 ms whatever the GPU does, so frame times only measure the cap; uncapped they measure the
 *  work again (compare uncapped with uncapped only). */
const UNLIMITED = process.argv.includes('--unlimited');
/** --haul=lorry|hatch (EP), for scenario L: the player owns a lorry and a hatchback and drives this one across the centre
 *  with a job in hand and its GPS on. The lorry carries --pallets=6 of freight; the hatch a delivery over the same leg. */
const HAUL = opt('haul', 'lorry') as 'lorry' | 'hatch', PALLETS = +opt('pallets', '6');
/** --leg-m=700 (EP): scenario L drives this much of the leg (about a minute), so the load is still aboard at the end. */
const LEG_M = +opt('leg-m', '700');

/** --gpu (phone speed): time each frame's drawing including the graphics chip's part, which a display capped at 30 Hz cannot
 *  hide: with EXT_disjoint_timer_query_webgl2 the chip's own time ('timer'), without it the time from the first draw call
 *  until one pixel of the finished frame can be read back ('sync': script and chip together, each frame made to wait).
 *  Both change the frame, so compare such runs only with each other. */
const GPU = process.argv.includes('--gpu');

/** Memory (MB, PSS) of the game's app on the phone and of its page process, from `dumpsys meminfo` (reads only). */
function phoneMemory(): Record<string, number> | null {
  if (!ADB) return null;
  try {
    const out: Record<string, number> = {};
    for (const l of execSync(`adb -s ${ADB} shell ps -A -o PID,NAME`).toString().split(/\r?\n/)) {
      const m = /^\s*(\d+)\s+(org\.chromium\.webview_shell\S*|com\.google\.android\.webview:sandboxed\S*|com\.android\.webview:sandboxed\S*|com\.android\.chrome\S*)/.exec(l);
      if (!m) continue;
      const pss = /TOTAL PSS:\s*(\d+)/.exec(execSync(`adb -s ${ADB} shell dumpsys meminfo ${m[1]}`).toString());
      if (pss) { const key = m[2].includes('sandboxed') ? 'page' : 'app'; out[key] = Math.round((out[key] ?? 0) + +pss[1] / 1024); }
    }
    return out;
  } catch (e) { console.log('bench: no memory reading', String(e).slice(0, 200)); return null; }
}

/** Battery level and temperatures of the phone from `dumpsys` (no settings are read or changed). */
function thermal(): Record<string, number | string> | null {
  if (!ADB) return null;
  try {
    const bat = execSync(`adb -s ${ADB} shell dumpsys battery`).toString();
    const all = execSync(`adb -s ${ADB} shell dumpsys thermalservice`).toString(), th = all.split('Current temperatures from HAL')[1] ?? '';
    const out: Record<string, number | string> = { at: new Date().toISOString(), battery: +(/temperature: (\d+)/.exec(bat)?.[1] ?? NaN) / 10, level: +(/level: (\d+)/.exec(bat)?.[1] ?? NaN) };
    for (const m of th.split('Current cooling devices')[0].matchAll(/mValue=([\d.]+), mType=\d+, mName=(\w+)/g)) if (m[2] !== 'Battery') out[m[2]] = +m[1];
    const throttle = /Thermal Status: (\d+)/.exec(all);
    if (throttle) out.thermalStatus = +throttle[1];
    return out;
  } catch (e) { return { error: String(e).slice(0, 200) }; }
}
if (COOL && ADB) {
  for (let i = 0; i < 60; i++) {
    const t = thermal();
    if (!t || !(+t.battery > COOL || +t.cluster1 > COOL_CPU)) break;
    console.log(`bench: cooling down, battery ${t.battery} °C (want ≤ ${COOL}), cpu ${t.cluster1} °C (want ≤ ${COOL_CPU}), gpu ${t.gpu} °C`);
    await new Promise((r) => setTimeout(r, 15_000));
  }
}

const BLOCK_LOOP: [number, number][] = [
  [176, 34], [180.2, 36.4], [183, 37.4], [256, 54.8], [264, 56.7],
  [279.3, 7.7], [282.1, 0], [288.8, -17.8], [256, -41.5], [218.2, -68.7], [205.6, -49.9],
];
const BLOCK_LOOP_V7: [number, number][] = [
  ...([[60, 0], [30, 0], [-4.5, 0], [-3.5, 8], [-3, 14]] as [number, number][]).map(([s, o]) => CHINA.toWorld(s, o)),
  ...BLOCK_LOOP,
];
const LANE: [number, number][] = ([[70, 0], [40, 0], [8, 0]] as [number, number][]).map(([s, o]) => CHINA.toWorld(s, o));

function highSpeedRoute(): [number, number][] {
  const { pts } = chainOfWays(waysNamed('Jalan Tun Abang Haji Openg'), [-411, 2475]);
  let skip = 0, acc = 0;
  while (acc < 150) { acc += Math.hypot(pts[skip + 1][0] - pts[skip][0], pts[skip + 1][1] - pts[skip][1]); skip++; }
  return pts.slice(skip);
}

/**
 * N2-M0a Scenario E: central-city loop exercising ambient traffic, walkers and the heavy hero chunks:
 * Jalan Padungan (Cat Column) -> Jalan Main Bazaar -> India Street south edge (Khoo Hun Yeang, chunk -1_-1) ->
 * City Mosque (chunk -2_-1) -> Jalan Market / India Street west mouth & Waterfront (chunk -1_-1).
 */
/**
 * P1 Scenario F: the fast drive S2's airport trips will make, on the longest straight trunk road in today's map: Jalan
 * Tun Ahmad Zaidi Adruce, 1.95 km due south from Jalan Satok (-723, 610) to the map's south edge, at 80 km/h. It crosses
 * a chunk border about every 12 s, the rate a 60-80 km/h drive to the airport will stream chunks.
 */
function fastRoute(): [number, number][] {
  const { pts } = chainOfWays(waysNamed('Jalan Tun Ahmad Zaidi Adruce'), [-723, 610]);
  // stop 80 m short of the data edge (z 2560)
  return pts.filter((p) => p[1] < 2480);
}

/**
 * S2 Scenario G: the airport trip on the grown map. From the Waterfront (Jalan Main Bazaar west, E's second waypoint)
 * to the departure kerb of Kuching International Airport's terminal, routed on the drive graph (as the GPS would),
 * at road speeds: trunk 80, primary 60, secondary and tertiary 50, unclassified 40, residential 30, service 20 km/h.
 * About 10 km; it crosses the old map's south edge (z 2560) and streams the new chunks all the way.
 */
export const G_FROM: [number, number] = [165, -101];
/** The terminal's departure kerb: the middle of OSM way 232514898 "Departure Hall" (one-way, unclassified). */
export const G_TO: [number, number] = geoToWorld(1.4885, 110.3428) as [number, number];
const G_SPEED: Record<string, number> = { trunk: 22.2, motorway: 22.2, primary: 16.7, secondary: 13.9, tertiary: 13.9, unclassified: 11.1, residential: 8.3, service: 5.6 };
function airportRoute(): { pts: [number, number][]; speeds: number[] } {
  const g = new RouteGraph(JSON.parse(readFileSync(`${DATA}/drive-graph.json`, 'utf8')));
  // End on the Departure Hall viaduct itself (the Arrival Hall road runs alongside, below it).
  const dep = g.names.indexOf('Departure Hall');
  const r = g.route(G_FROM[0], G_FROM[1], G_TO[0], G_TO[1], { endEdge: (e) => (dep >= 0 ? g.ename[e] === dep : isStoppingEdge(g, e)) });
  if (!r) throw new Error('Scenario G: no route from the Waterfront to the airport');
  const pts: [number, number][] = [], speeds: number[] = [];
  // Skip the off-network connectors at both ends so every point lies on the road spine.
  for (let k = 1; k < r.points.length / 2 - 1; k++) {
    const p: [number, number] = [r.points[k * 2], r.points[k * 2 + 1]];
    if (pts.length && Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]) <= 0.5) continue;
    const e = r.segEdge[k - 1];
    pts.push(p); speeds.push(e >= 0 ? (G_SPEED[g.typeOf(e)] ?? 11.1) : 8.3);
  }
  return { pts, speeds };
}

/** EP Scenario L: a haul's drop-off leg, from the builders' merchant at (962, 188) west across the centre to the market at (-474, 159). */
const L_FROM: [number, number] = [962, 188], L_TO: [number, number] = [-474, 159];
function haulRoute(): [number, number][] {
  const g = new RouteGraph(JSON.parse(readFileSync(`${DATA}/drive-graph.json`, 'utf8')));
  const r = g.route(L_FROM[0], L_FROM[1], L_TO[0], L_TO[1], { endEdge: (e) => isStoppingEdge(g, e) });
  if (!r) throw new Error('Scenario L: no route for the haul');
  const out: [number, number][] = [];
  for (let k = 2; k < r.points.length - 2; k += 2) {
    const p: [number, number] = [r.points[k], r.points[k + 1]];
    if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > 0.5) out.push(p);
  }
  return out;
}

function centralCityRoute(): [number, number][] {
  const g = new RouteGraph(JSON.parse(readFileSync(`${DATA}/drive-graph.json`, 'utf8')));
  const wps: [number, number][] = [
    [1065, 248],   // Jalan Padungan (Cat Column)
    [415, 55],     // Jalan Main Bazaar east entry (westbound)
    [165, -101],   // Jalan Main Bazaar west
    [-175, -1],    // Jalan Khoo Hun Yeang (India Street south edge, chunk -1_-1)
    [-396, 43],    // City Mosque / Jalan Market (chunk -2_-1)
    [-225, -152],  // Jalan Market north / India Street west mouth & Waterfront (chunk -1_-1)
  ];
  const out: [number, number][] = [];
  for (let i = 1; i < wps.length; i++) {
    const r = g.route(wps[i - 1][0], wps[i - 1][1], wps[i][0], wps[i][1], { endEdge: (e) => isStoppingEdge(g, e) });
    if (!r) throw new Error(`Scenario E: could not route leg ${i - 1} -> ${i}`);
    // Skip the off-network end connectors (first and last point of r.points) so every point lies on the road spine.
    for (let k = i === 1 ? 2 : 4; k < r.points.length - 2; k += 2) {
      const p: [number, number] = [r.points[k], r.points[k + 1]];
      if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > 0.5) out.push(p);
    }
  }
  return out;
}

/** In-page instrumentation: wraps the per-frame systems and closes one record per game frame. */
function instrument(): void {
  const w = window as any, k = w.__k3d, W = k.world, ch = W.chunks;
  if (w.__prof) return;
  const P: any = (w.__prof = { acc: {} as Record<string, number>, gc: {} as Record<string, number>, frames: [] as any[], builds: [] as any[], loaf: [] as any[], on: false, last: 0 });
  // P0: garbage collection inside a timed call shows as the JS heap shrinking across it (MB freed, `gc` of the frame).
  // Precise with Edge's --enable-precise-memory-info (the emulated bench); coarse on the phone.
  const mem = (performance as any).memory;
  const wrap = (obj: any, name: string, label: string, onDone?: (ms: number, args: any[]) => void) => {
    const f = obj?.[name];
    if (typeof f !== 'function') { console.warn('bench: cannot wrap', label); return; }
    obj[name] = function (...a: any[]) {
      const t = performance.now(), h0 = mem ? mem.usedJSHeapSize : 0;
      try { return f.apply(this, a); } finally {
        const d = performance.now() - t;
        P.acc[label] = (P.acc[label] ?? 0) + d;
        if (mem) { const freed = h0 - mem.usedJSHeapSize; if (freed > 1e6) P.gc[label] = +((P.gc[label] ?? 0) + freed / 1e6).toFixed(1); }
        onDone?.(d, a);
      }
    };
  };
  // V8.3 camera quality, sampled on the frame just drawn: [cam y - car y, boom length, view yaw, view pitch,
  // inside a building / parked car (0/1), wall between car and camera (0/1), nearest wall within 0.4 m of the camera (m, 9 = none)].
  const cdir = new (k.camera.position.constructor)();
  const camSample = () => {
    const d = k.driving, car = d.car, cam = k.camera, C = W.collision;
    if (!d.active) return null;
    const p = cam.position;
    cam.getWorldDirection(cdir);
    const inside = C.insideBuilding(p.x, p.z, p.y, false) ? 1 : 0;
    const py = car.y + 1.0;
    const occl = C.rayWalls(car.x, py, car.z, p.x - car.x, p.y - py, p.z - car.z) < 0.97 ? 1 : 0;
    let near = 9;
    for (let a = 0; a < 8; a++) { const t = C.rayWalls(p.x, p.y, p.z, Math.cos(a * 0.785) * 0.4, 0, Math.sin(a * 0.785) * 0.4); if (t < 1) near = Math.min(near, t * 0.4); }
    return [+(p.y - car.y).toFixed(3), +Math.hypot(p.x - car.x, p.y - py, p.z - car.z).toFixed(3), +Math.atan2(cdir.x, cdir.z).toFixed(4), +Math.asin(cdir.y).toFixed(4), inside, occl, +near.toFixed(2)];
  };
  // Frame boundary: the game loop calls world.update first thing every frame.
  const upd = W.update;
  W.update = function (...a: any[]) {
    const now = performance.now();
    if (P.on && P.last) {
      const info = k.renderer.info, car = k.driving.car, mem = (performance as any).memory;
      P.frames.push({
        t: +(now).toFixed(1), dt: +(now - P.last).toFixed(2), sp: +Math.abs(car.vf).toFixed(1),
        calls: info.render.calls, tris: info.render.triangles, progs: info.programs?.length ?? 0,
        geo: info.memory.geometries, tex: info.memory.textures, heap: mem ? Math.round(mem.usedJSHeapSize / 1e5) / 10 : 0,
        built: ch.stats.built, disposed: ch.stats.disposed, fetched: ch.stats.fetched, chunks: ch.loadedCount, cam: camSample(),
        pr: +k.renderer.getPixelRatio().toFixed(4), step: k.adaptive?.detailStep ?? 0,
        ...Object.fromEntries(Object.entries(P.acc).map(([key, v]) => [key, +(v as number).toFixed(2)])),
        ...(Object.keys(P.gc).length ? { gc: P.gc } : {}),
        ...(P.ng?.length ? { ng: P.ng.splice(0).slice(0, 12) } : {}),
        ...(P.gl ? { gl: Object.fromEntries(Object.entries(P.gl).splice(0)) } : {}),
      });
      // Names of the shader programs compiled during this frame.
      const progs = info.programs ?? [];
      if (P.progN !== undefined && progs.length > P.progN) {
        const f = P.frames[P.frames.length - 1], fresh = progs.slice(P.progN);
        f.pn = fresh.map((p: any) => p.name || String(p.cacheKey).split(',').slice(0, 3).join('/').slice(0, 60)); f.at = [Math.round(car.x), Math.round(car.z)];
        // V8.6: which drawn objects use the new programs (material, object path), and the full program keys.
        const set = new Set(fresh), who: string[] = [];
        k.world.scene.traverse((o: any) => {
          if (!o.material) return;
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            if (!set.has(k.renderer.properties.get(m).currentProgram)) continue;
            const path: string[] = []; for (let a = o; a && path.length < 5; a = a.parent) path.push(a.name || a.type);
            if (who.length < 12) who.push(`${m.type}:${m.name || '-'} @ ${path.join('<')}`);
          }
        });
        f.who = [...new Set(who)]; f.keys = fresh.map((p: any) => String(p.cacheKey));
      }
      P.progN = progs.length;
      // P1: a slow frame shows in a --trace as a user-timing span named after its length (find it in the trace).
      if (now - P.last > 80) try { performance.measure(`k3d-slow-${Math.round(now - P.last)}`, { start: P.last, end: now }); } catch { /* old browser */ }
    }
    P.acc = {};
    P.gc = {};
    if (P.gl) for (const key of Object.keys(P.gl)) delete P.gl[key];
    P.last = now;
    const t = performance.now();
    try { return upd.apply(this, a); } finally { P.acc['world.update'] = performance.now() - t; }
  };
  // --who-render (V8.6): name the object drawn when a program is created, in any scene (Object3D.onAfterRender).
  // --gl-calls (P1): the WebGL calls that cost the GPU process work, counted per frame (`gl` on the frame record):
  // buffer and texture uploads (count, KB), deletions, mipmaps, shader compiles / links, sync program queries (count,
  // JS ms) and draw calls.
  if (w.__glCalls) {
    const gl = k.renderer.getContext(), G: Record<string, number> = (P.gl = {});
    const count = (name: string, kb?: (a: any[]) => number, timed = false) => {
      const f = gl[name];
      if (typeof f !== 'function') return;
      gl[name] = function (...a: any[]) {
        G[name] = (G[name] ?? 0) + 1;
        if (kb) G[`${name}KB`] = Math.round((G[`${name}KB`] ?? 0) + kb(a));
        if (!timed) return f.apply(gl, a);
        const t = performance.now();
        try { return f.apply(gl, a); } finally { G[`${name}Ms`] = +((G[`${name}Ms`] ?? 0) + performance.now() - t).toFixed(1); }
      };
    };
    const bytes = (x: any) => (x && typeof x === 'object' ? (x.byteLength ?? (x.width ? x.width * x.height * 4 : 0)) : typeof x === 'number' ? x : 0) / 1024;
    count('bufferData', (a) => bytes(a[1]));
    count('bufferSubData', (a) => bytes(a[2]));
    count('deleteBuffer');
    count('texImage2D', (a) => bytes(a[a.length - 1]));
    count('texSubImage2D', (a) => bytes(a[a.length - 1]));
    count('texStorage2D', (a) => (a[3] * a[4] * 4) / 1024);
    count('generateMipmap', undefined, true);
    count('deleteTexture');
    count('compileShader');
    count('linkProgram');
    count('getProgramParameter', undefined, true);
    count('getShaderParameter', undefined, true);
    count('getProgramInfoLog', undefined, true);
    count('drawElements');
    count('drawElementsInstanced');
    count('drawArrays');
  }
  // --who-geo (P1): every object whose geometry (or instance buffer) is drawn for the first time, per frame: what was
  // uploaded in that frame's render. Recorded as `ng` on the frame: [path, vertices, KB].
  if (w.__whoGeo) {
    let o3 = Object.getPrototypeOf(W.scene); while (o3 && !Object.prototype.hasOwnProperty.call(o3, 'onAfterRender')) o3 = Object.getPrototypeOf(o3);
    const seen = new WeakSet<object>();
    P.ng = [];
    o3.onAfterRender = function (_r: any, _s: any, _c: any, g: any) {
      const key = this.isInstancedMesh ? this.instanceMatrix : g;
      if (!key || seen.has(key)) return;
      seen.add(key);
      if (!P.on) return;
      let kb = 0;
      if (g && !seen.has(g)) seen.add(g);
      for (const a of Object.values(g?.attributes ?? {}) as any[]) kb += a.array?.byteLength ?? 0;
      if (g?.index) kb += g.index.array.byteLength;
      const path: string[] = []; for (let a: any = this; a && path.length < 4; a = a.parent) path.push(a.name || a.type);
      P.ng.push([path.join('<'), g?.attributes?.position?.count ?? 0, Math.round(kb / 1024)]);
    };
  }
  if (w.__whoRender) {
    let o3 = Object.getPrototypeOf(W.scene); while (o3 && !Object.prototype.hasOwnProperty.call(o3, 'onAfterRender')) o3 = Object.getPrototypeOf(o3);
    let n0 = k.renderer.info.programs.length;
    P.drawn = [];
    // Streamed landmark models: when each is prepared (sync part timed) and whether the program count rose then.
    const lmp = W.landmarkModels.prepare;
    if (lmp) W.landmarkModels.prepare = (o: any) => {
      const t = performance.now(), p0 = k.renderer.info.programs.length;
      const r = lmp(o);
      P.drawn.push(`${Math.round(t)} landmark-prepare ${o.name || o.children?.[0]?.name || '?'} sync ${(performance.now() - t).toFixed(1)} ms, programs ${p0} -> ${k.renderer.info.programs.length}`);
      return r;
    };
    o3.onAfterRender = function (_r: any, scene: any, _c: any, _g: any, m: any) {
      const n = k.renderer.info.programs.length;
      if (n <= n0) { n0 = n; return; }
      n0 = n;
      const path: string[] = []; for (let a: any = this; a && path.length < 6; a = a.parent) path.push(a.name || a.type);
      P.drawn.push(`${Math.round(performance.now())} programs=${n} ${m?.type}:${m?.name || '-'} map=${!!m?.map} side=${m?.side} @ ${path.join('<')} scene=${scene === W.scene ? 'world' : scene?.name || scene?.type}`);
    };
  }
  wrap(ch, 'update', 'chunks.update');
  wrap(ch, 'recomputeWanted', 'recompute');
  // Per-stage time of each build (V8.2): the delta of ChunkManager.buildProfile across the call.
  const stages = () => ({ ...ch.buildProfile });
  let bp0: Record<string, number> = stages();
  const delta = () => { const now = stages(), d: Record<string, number> = {}; for (const [key, v] of Object.entries(now)) { const x = (v as number) - (bp0[key] ?? 0); if (x > 0.05) d[key] = +x.toFixed(2); } bp0 = now; return d; };
  if (typeof ch.build === 'function' && !('jobLog' in ch)) wrap(ch, 'build', 'build', (ms, a) => { const prof = delta(); if (P.on) P.builds.push({ kind: 'build', key: a[0].key, detail: a[1], ms: +ms.toFixed(2), prof, t: performance.now() }); });
  if (!('jobLog' in ch)) wrap(ch, 'decorate', 'decor', (ms, a) => { const prof = delta(); if (P.on) P.builds.push({ kind: 'decor', key: a[0].key, ms: +ms.toFixed(2), prof, t: performance.now() }); });
  // V8.2 and later: builds run as jobs over several frames. 'build' = time in the job runner this frame; every finished
  // job is read from ChunkManager.jobLog (ms = the most of it done in one frame, totalMs = all its frames).
  if ('jobLog' in ch) { ch.jobLog = []; if (typeof ch.runJobs === 'function') wrap(ch, 'runJobs', 'build'); }
  wrap(ch, 'disposeMesh', 'dispose');
  wrap(ch, 'unload', 'unload');
  wrap(W.collision, 'addChunk', 'col.add');
  wrap(W.collision, 'removeChunk', 'col.remove');
  wrap(W.landmarkModels, 'update', 'lmModels');
  wrap(W.materials, 'update', 'mats');
  wrap(k.v5, 'update', 'v5.update');
  wrap(k.renderer, 'render', 'render');
  if (k.v5?.pipeline) wrap(k.v5.pipeline, 'render', 'pipeline');
  if (w.__gpuTime) {
    const gl = k.renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), pending: any[] = [];
    P.gpu = []; P.gpuBy = ext ? 'timer' : 'sync';
    const owner = k.v5?.pipeline ?? k.renderer, draw = owner.render;
    let busy = false;
    const px = new Uint8Array(4);
    if (!ext) owner.render = function (...a: any[]) {
      if (busy) return draw.apply(this, a);
      busy = true; const t = performance.now();
      try { return draw.apply(this, a); } finally {
        busy = false; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (P.on) P.gpu.push(performance.now() - t);
      }
    };
    else owner.render = function (...a: any[]) {
      if (busy || pending.length > 5) return draw.apply(this, a);
      const q = gl.createQuery(); busy = true; gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      try { return draw.apply(this, a); } finally {
        gl.endQuery(ext.TIME_ELAPSED_EXT); busy = false; pending.push(q);
        const bad = gl.getParameter(ext.GPU_DISJOINT_EXT);
        while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) { const p = pending.shift(); if (P.on && !bad) P.gpu.push(gl.getQueryParameter(p, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(p); }
      }
    };
  }
  wrap(k.driving, 'drive', 'physics');
  // --physics-detail (P0): split the physics call into the car's own update, its collision queries and the model sync.
  if (w.__physDetail) {
    const car = k.driving.car, env = car.env;
    wrap(car, 'update', 'phys.car');
    wrap(k.driving.model, 'sync', 'phys.model');
    if (env) { wrap(env, 'boxContact', 'phys.box'); wrap(env, 'ground', 'phys.ground'); wrap(env, 'road', 'phys.road'); }
  }
  wrap(k.driving.camera, 'update', 'camera');
  wrap(k.minimap, 'update', 'minimap');
  // P0: traffic and walkers, the play loop and the GPS were not timed before.
  if (k.life) wrap(k.life, 'update', 'life');
  if (k.play) wrap(k.play, 'update', 'play');
  if (k.gps) wrap(k.gps, 'update', 'gps');
  if (ch.onChunkData) wrap(ch, 'onChunkData', 'onChunkData');
  if (ch.onChunkRemoved) wrap(ch, 'onChunkRemoved', 'onChunkRemoved');
  const parse = JSON.parse;
  JSON.parse = function (...a: any[]) {
    const t = performance.now();
    try { return (parse as any).apply(JSON, a); } finally { P.acc['json.parse'] = (P.acc['json.parse'] ?? 0) + performance.now() - t; }
  } as any;
  try {
    new PerformanceObserver((list) => {
      if (!P.on) return;
      for (const e of list.getEntries() as any[]) {
        P.loaf.push({
          t: +e.startTime.toFixed(1), ms: +e.duration.toFixed(1), block: +(e.blockingDuration ?? 0).toFixed(1),
          render: e.renderStart ? +(e.startTime + e.duration - e.renderStart).toFixed(1) : 0,
          style: e.styleAndLayoutStart ? +(e.startTime + e.duration - e.styleAndLayoutStart).toFixed(1) : 0,
          scripts: (e.scripts ?? []).slice(0, 4).map((s: any) => ({ inv: s.invoker, type: s.invokerType, fn: s.sourceFunctionName, ms: +s.duration.toFixed(1), forced: +(s.forcedStyleAndLayoutDuration ?? 0).toFixed(1) })),
        });
      }
    }).observe({ type: 'long-animation-frame', buffered: false });
  } catch { /* LoAF unsupported */ }
}

const pct = (s: number[], p: number) => s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];

function summarise(frames: any[], builds: any[], loaf: any[]) {
  const dts = frames.map((f) => f.dt).sort((a, b) => a - b);
  const total = frames.reduce((s, f) => s + f.dt, 0);
  // P0: 'other' = the frame time no timed system accounts for: waiting for the GPU (WebGL calls queue up and block once
  // the GPU falls behind, usually inside the next render or at the frame swap), the browser's own work, garbage
  // collection outside the timed calls, and idle time up to the display's next refresh.
  const TOP = ['world.update', 'v5.update', 'life', 'play', 'gps', 'physics', 'camera', 'minimap'];
  for (const f of frames) f.other = +Math.max(0, f.dt - TOP.reduce((s, key) => s + (f[key] ?? 0), 0) - (f.pipeline ?? f.render ?? 0)).toFixed(2);
  const keys = ['world.update', 'chunks.update', 'build', 'decor', 'dispose', 'unload', 'recompute', 'col.add', 'col.remove', 'json.parse', 'onChunkData', 'onChunkRemoved', 'lmModels', 'v5.update', 'life', 'play', 'gps', 'physics', 'phys.car', 'phys.box', 'phys.ground', 'phys.road', 'phys.model', 'camera', 'minimap', 'render', 'pipeline', 'other'];
  const sum = (key: string, fr = frames) => fr.reduce((s, f) => s + (f[key] ?? 0), 0);
  const slow = frames.filter((f) => f.dt > 50);
  const attrib = (fr: any[]) => Object.fromEntries(keys.map((key) => [key, +sum(key, fr).toFixed(1)]).filter(([, v]) => (v as number) > 0.05));
  const b = builds.filter((x) => x.kind === 'build').map((x) => x.ms).sort((a, c) => a - c);
  const d = builds.filter((x) => x.kind === 'decor').map((x) => x.ms).sort((a, c) => a - c);
  const worst = [...frames].sort((a, c) => c.dt - a.dt).slice(0, 8).map((f) => {
    const parts = Object.fromEntries(keys.filter((key) => (f[key] ?? 0) > 1).map((key) => [key, f[key]]));
    const prev = frames[frames.indexOf(f) - 1];
    return { dt: f.dt, sp: f.sp, ...parts, ng: f.ng, prevNg: prev?.ng, gl: f.gl, prevGl: prev?.gl, gc: f.gc, pn: f.pn, newProgs: prev ? f.progs - prev.progs : 0, newGeo: prev ? f.geo - prev.geo : 0, newTex: prev ? f.tex - prev.tex : 0, builtΔ: prev ? f.built - prev.built : 0 };
  });
  // Camera: per-frame changes of height-above-car and boom length (jitter shows as sign reversals of the change),
  // angular acceleration of the view (rad/s^2), frames clipped / occluded / with a wall within 0.4 m.
  const cf = frames.filter((f) => f.cam);
  let hRev = 0, bRev = 0, maxBoomJump = 0, maxHJump = 0; const angAcc: number[] = [];
  for (let i = 2; i < cf.length; i++) {
    const a = cf[i - 2].cam, b = cf[i - 1].cam, c = cf[i].cam;
    const dh1 = b[0] - a[0], dh2 = c[0] - b[0], db1 = b[1] - a[1], db2 = c[1] - b[1];
    if (dh1 * dh2 < 0 && Math.abs(dh1) > 0.01 && Math.abs(dh2) > 0.01) hRev++;
    if (db1 * db2 < 0 && Math.abs(db1) > 0.03 && Math.abs(db2) > 0.03) bRev++;
    maxBoomJump = Math.max(maxBoomJump, Math.abs(db2)); maxHJump = Math.max(maxHJump, Math.abs(dh2));
    const w = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
    const t1 = cf[i - 1].dt / 1000, t2 = cf[i].dt / 1000;
    const wy = (w(c[2] - b[2]) / t2 - w(b[2] - a[2]) / t1) / ((t1 + t2) / 2), wp = ((c[3] - b[3]) / t2 - (b[3] - a[3]) / t1) / ((t1 + t2) / 2);
    angAcc.push(Math.hypot(wy, wp));
  }
  angAcc.sort((x, y) => x - y);
  const camera = cf.length < 3 ? null : {
    frames: cf.length, inside: cf.filter((f) => f.cam[4]).length, occluded: cf.filter((f) => f.cam[5]).length, wallWithin02: cf.filter((f) => f.cam[6] < 0.2).length, wallWithin04: cf.filter((f) => f.cam[6] < 0.4).length,
    heightReversals: hRev, boomReversals: bRev, maxBoomJump: +maxBoomJump.toFixed(2), maxHeightJump: +maxHJump.toFixed(3),
    angAccMedian: +pct(angAcc, 50).toFixed(2), angAccP95: +pct(angAcc, 95).toFixed(1), angAccP99: +pct(angAcc, 99).toFixed(1),
    boomMedian: +pct(cf.map((f) => f.cam[1]).sort((x, y) => x - y), 50).toFixed(2),
  };
  return {
    camera,
    frames: frames.length, seconds: +(total / 1000).toFixed(1), avgFps: +((frames.length / total) * 1000).toFixed(1),
    medianMs: +pct(dts, 50).toFixed(1), p95Ms: +pct(dts, 95).toFixed(1), p99Ms: +pct(dts, 99).toFixed(1), worstMs: +dts[dts.length - 1].toFixed(1),
    over50: dts.filter((x) => x > 50).length, over100: dts.filter((x) => x > 100).length, over200: dts.filter((x) => x > 200).length,
    chunkBuilds: b.length, buildMsMedian: b.length ? +pct(b, 50).toFixed(1) : 0, buildMsMax: b.length ? +b[b.length - 1].toFixed(1) : 0,
    decors: d.length, decorMsMax: d.length ? +d[d.length - 1].toFixed(1) : 0,
    stageMax: builds.reduce((m: Record<string, number>, x: any) => { for (const [key, v] of Object.entries(x.prof ?? {})) m[key] = Math.max(m[key] ?? 0, v as number); return m; }, {}),
    worstBuilds: [...builds].sort((a: any, c: any) => c.ms - a.ms).slice(0, 6).map((x: any) => ({ kind: x.kind, key: x.key, detail: x.detail, ms: x.ms, totalMs: x.totalMs, frames: x.frames, ...x.prof })),
    buildTotalMsMax: Math.max(0, ...builds.map((x: any) => x.totalMs ?? x.ms)),
    peakHeapMB: Math.max(...frames.map((f) => f.heap)), maxCalls: Math.max(...frames.map((f) => f.calls)), avgCalls: Math.round(sum('calls') / frames.length),
    maxTrisK: Math.round(Math.max(...frames.map((f) => f.tris)) / 1000), avgTrisK: Math.round(sum('tris') / frames.length / 1000), maxGeo: Math.max(...frames.map((f) => f.geo)), maxTex: Math.max(...frames.map((f) => f.tex)), programs: [frames[0]?.progs, frames[frames.length - 1]?.progs],
    msPerFrame: Object.fromEntries(Object.entries(attrib(frames)).map(([key, v]) => [key, +((v as number) / frames.length).toFixed(2)])),
    slowFrameAttribution: { n: slow.length, totalMs: +sum('dt', slow).toFixed(0), ...attrib(slow) },
    // P0: frames in which the heap shrank inside a timed call (a garbage collection ran there): how many, and the
    // largest, with the call it ran in and that call's time.
    gcFrames: frames.filter((f) => f.gc).length,
    gcWorst: frames.filter((f) => f.gc).sort((a, c) => c.dt - a.dt).slice(0, 6).map((f) => ({ dt: f.dt, freedMB: f.gc, ms: Object.fromEntries(Object.keys(f.gc).map((key) => [key, f[key]])) })),
    worst,
    compiles: frames.filter((f) => f.pn).map((f) => ({ dt: f.dt, t: Math.round(f.t), at: f.at, programs: f.pn.join(' | '), who: f.who, keys: f.keys })),
    loaf: loaf.sort((a, c) => c.ms - a.ms).slice(0, 6),
  };
}

async function run(page: Page, name: string, fn: () => Promise<any>) {
  await page.evaluate(() => { const P = (window as any).__prof, ch = (window as any).__k3d.world.chunks; P.frames = []; P.gpu = []; P.builds = []; P.loaf = []; P.last = 0; P.on = true; if (ch.jobLog) ch.jobLog = []; });
  const envNow = () => page.evaluate(() => { const w = (window as any).__k3d.world; return { hour: +(+w.hour).toFixed(2), rain: +(+(w.weather?.rain ?? 0)).toFixed(2), time: w.timeMode }; });
  const envStart = await envNow();
  const res = await fn();
  // The game's hour and rain at both ends of the run (a bench meant to be a dry day must read the same hour twice).
  const env = { start: envStart, end: await envNow() };
  const { frames, builds, loaf, gpu, by } = await page.evaluate(() => {
    const P = (window as any).__prof, ch = (window as any).__k3d.world.chunks;
    P.on = false;
    const jobs = (ch.jobLog ?? []).map((j: any) => ({ kind: j.kind, key: j.key, detail: j.detail, ms: +j.maxFrameMs.toFixed(2), totalMs: +j.ms.toFixed(2), frames: j.frames, prof: Object.fromEntries(Object.entries(j.prof).map(([k, v]) => [k, +(v as number).toFixed(2)])) }));
    return { frames: P.frames.slice(3), builds: ch.jobLog ? jobs : P.builds, loaf: P.loaf, gpu: (P.gpu ?? null) as number[] | null, by: P.gpuBy as string };
  });
  const g = GPU && gpu?.length ? [...gpu].sort((a, b) => a - b) : null;
  const gpuMs = g ? { by, n: g.length, median: +pct(g, 50).toFixed(2), mean: +(g.reduce((a, b) => a + b, 0) / g.length).toFixed(2), p95: +pct(g, 95).toFixed(2) } : undefined;
  const s = { ...summarise(frames, builds, loaf), gpuMs };
  const collision = res && typeof res === 'object' && 'reached' in res
    ? { reached: res.reached, distance: Math.round(res.distance), maxKmh: +res.maxKmh.toFixed(0), everInBuilding: res.everInBuilding, everInWater: res.everInWater, blocked: res.blocked, impacts: res.impacts, maxImpact: +res.maxImpact.toFixed(1), unbuiltFrames: res.unbuiltFrames, offRoadFrames: res.offRoadFrames, recoveries: res.recoveries, maxHeightError: +res.maxHeightError.toFixed(2) }
    : res;
  console.log(`\n=== ${name}\n${JSON.stringify({ ...s, worst: undefined, loaf: undefined, collision })}`);
  console.log('  env', JSON.stringify(env));
  for (const w of s.worst.slice(0, 5)) console.log('  worst', JSON.stringify(w));
  for (const b of s.worstBuilds) console.log('  build', JSON.stringify(b));
  for (const c of s.compiles) console.log('  compile', JSON.stringify({ ...c, keys: undefined }));
  return { name, ...s, collision, env, frameTimes: frames.map((f: any) => [Math.round(f.t), f.dt, f.sp, f.heap, +(f.physics ?? 0).toFixed(1), +(f.pipeline ?? f.render ?? 0).toFixed(1), +(f.other ?? 0).toFixed(1), f.built, f.disposed, f.geo, f.tex, +(f.build ?? 0).toFixed(1), f.pr, f.step]) };
}

async function toCar(page: Page) {
  await page.evaluate(() => { const k = (window as any).__k3d, c = k.driving.car; k.player.teleport(c.x - Math.cos(c.heading) * 1.9, c.z + Math.sin(c.heading) * 1.9); k.tpc.snap(); });
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyE');
  if (!(await page.evaluate(() => (window as any).__k3d.driving.active))) {
    await page.waitForTimeout(300);
    await page.keyboard.press('KeyE');
  }
  if (!(await page.evaluate(() => (window as any).__k3d.driving.active))) throw new Error('could not get in the car');
}
async function waitChunks(page: Page) {
  await page.waitForTimeout(100);
  await page.waitForFunction(() => { const k = (window as any).__k3d, p = k.player.position; return k.world.chunks.isReady(p.x, p.z) && k.world.chunks.progress() >= 0.999; }, null, { timeout: 120_000 });
}
async function leaveCar(page: Page) {
  await page.evaluate(() => { const k = (window as any).__k3d; if (k.driving.active) { k.driving.car.vf = k.driving.car.vl = 0; k.driving.exit(k.player, true); } });
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
};
let httpServer: Server | null = null;
let server: ReturnType<typeof spawn> | null = null;
if (DEV) {
  server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout?.resume();
  server.stderr?.resume();
  for (let i = 0; ; i++) {
    try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break; } catch { /* not yet */ }
    if (i > 240) throw new Error('dev server did not start');
    await new Promise((r) => setTimeout(r, 500));
  }
} else {
  const root = resolve(DIST);
  httpServer = createServer((req, res) => {
    let rel = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/+/, '') || 'index.html';
    if (rel.endsWith('/')) rel += 'index.html';
    const file = resolve(root, rel);
    if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream', 'Cache-Control': CDP ? 'no-store' : 'public, max-age=3600' });
    res.end(readFileSync(file));
  });
  await new Promise<void>((r, rej) => { httpServer!.once('error', rej); httpServer!.listen(PORT, () => r()); });
}
const results: any[] = [];
const browser = CDP ? await chromium.connectOverCDP(CDP, { noDefaults: CDP_PAGE }) : await chromium.launch({ channel: browserChannel(), args: [angleArg(), '--enable-gpu', '--ignore-gpu-blocklist', '--enable-precise-memory-info', ...(UNLIMITED ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] });
let benchPage: Page | null = null;
try {
  const ctx = CDP ? browser.contexts()[0] : await browser.newContext(MOBILE ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 } : { viewport: { width: 1920, height: 1080 } });
  const page = benchPage = CDP_PAGE ? ctx.pages()[0] : await ctx.newPage();
  if (!page) throw new Error('--cdp-page: no page is open');
  // (on the page, not the context: over --cdp the context is the phone's own browser with its other tabs)
  await page.addInitScript(([q, host]) => { if (location.host !== host) return; try { localStorage.setItem('k3d.quality', q); } catch { /* ignore */ } }, [QUALITY, `localhost:${PORT}`]);
  await page.addInitScript((host) => { if (location.host !== host) return; try { if (!localStorage.getItem('k3d.character')) localStorage.setItem('k3d.character', 'man'); } catch { /* ignore */ } }, `localhost:${PORT}`); // N1-M1: skip the first-launch character picker
  if (CPU > 1) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU }); }
  // R2: the game saves where the player stood. After a standing scenario far from the car, the next load of this origin
  // restored that spot, the car was never placed and the run timed out; every run starts without a saved game.
  await page.addInitScript((host) => { if (location.host !== host) return; try { for (const k of ['k3d.save', 'k3d.save2']) localStorage.removeItem(k); } catch { /* ignore */ } }, `localhost:${PORT}`);
  if (SCEN.includes('L')) {
    const save = JSON.stringify({ v: 2, money: 20, earned: 20, spent: 0, ledger: { in: { delivery: 20 }, out: {} }, jobs: { delivery: 6 }, clean: { delivery: 6 }, rating: 4.5, owned: ['lorry', 'hatch'].map((kind) => ({ id: kind, kind, paint: START_PAINT, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: null })), using: HAUL, hire: null, home: null, day: 0, photos: [], trials: {}, fines: [], outfit: {}, walker: null });
    await page.addInitScript(([s, host]) => { if (location.host === host) try { localStorage.setItem('k3d.save2', s); } catch { /* ignore */ } }, [save, `localhost:${PORT}`]);
  }
  page.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('bench')) console.log('[page]', m.text()); });
  const thermalAtStart = thermal();
  const tLoad = Date.now();
  const query = [QUERY, ADAPT ? 'adapt=1' : ''].filter(Boolean).join('&');
  await page.goto(`http://localhost:${PORT}/${query ? `?${query}` : ''}`);
  await page.waitForFunction(() => (window as any).__k3d?.ready, null, { timeout: CDP ? 300_000 : 120_000 });
  const loadMs = Date.now() - tLoad;
  const programsAtReady = await page.evaluate(() => (window as any).__k3d.renderer.info.programs.length);
  await page.evaluate(() => (document.getElementById('btn-start') as HTMLElement).click());
  if (!ADAPT) await page.evaluate(() => { const el = document.getElementById('opt-adaptive') as HTMLInputElement | null; if (el?.checked) { el.checked = false; el.dispatchEvent(new Event('change')); } });
  await page.waitForFunction(() => (window as any).__k3d.driving.placed, null, { timeout: CDP ? 180_000 : 60_000 });
  // P0 GPU split: every pixel ratio the game sets is scaled by RES (applyResolution runs on resize; the adaptive
  // resolution is off for the bench, so nothing else changes it).
  if (RES !== 1) await page.evaluate((f) => { const r = (window as any).__k3d.renderer, set = r.setPixelRatio.bind(r); r.setPixelRatio = (p: number) => set(p * f); window.dispatchEvent(new Event('resize')); }, RES);
  if (process.argv.includes('--gl-calls')) await page.evaluate(() => { (window as any).__glCalls = true; });
  if (process.argv.includes('--who-geo')) await page.evaluate(() => { (window as any).__whoGeo = true; });
  if (process.argv.includes('--who-render')) await page.evaluate(() => { (window as any).__whoRender = true; });
  if (process.argv.includes('--physics-detail')) await page.evaluate(() => { (window as any).__physDetail = true; });
  if (GPU) await page.evaluate(() => { (window as any).__gpuTime = true; });
  await page.evaluate(instrument);
  const start = await page.evaluate(() => { const c = (window as any).__k3d.driving.car; return { x: c.x, z: c.z, h: c.heading }; });
  const hs = SCEN.includes('D') ? highSpeedRoute() : [];
  const cc = SCEN.includes('E') ? centralCityRoute() : [];
  const fr = SCEN.includes('F') ? fastRoute() : [];
  const haul = SCEN.includes('L') ? haulRoute() : [];
  const ap = SCEN.includes('G') ? airportRoute() : { pts: [], speeds: [] };
  for (let runNo = 1; runNo <= RUNS; runNo++) {
    const tag = runNo === 1 ? 'cold' : `warm${runNo - 1}`;
    for (const sc of SCEN) {
      // Every scenario starts from a settled world at its starting place.
      await leaveCar(page);
      // S3a: H and V stand on foot at the tour cameras of The Spring's west face (view 16) and Vivacity (view 15) for 10 s.
      const stand = STAND[sc];
      if (stand) {
        await page.evaluate(([x, z, yaw, pitch]) => { const k = (window as any).__k3d; k.player.teleport(x, z); k.tpc.yaw = yaw; k.tpc.pitch = pitch; k.tpc.firstPerson = true; k.player.visual.root.visible = false; }, stand);
        await waitChunks(page);
        await page.waitForTimeout(1500);
        let settledS = 0;
        if (ADAPT && SETTLE) {
          const from = Date.now();
          let n = -1, since = Date.now();
          while (Date.now() - from < SETTLE * 1000 && Date.now() - since < 15_000) {
            const now = await page.evaluate(() => (window as any).__k3d.adaptive?.log.length ?? 0);
            if (now !== n) { n = now; since = Date.now(); }
            await page.waitForTimeout(1000);
          }
          settledS = Math.round((Date.now() - from) / 1000);
        }
        const thermalBefore = thermal();
        results.push(await run(page, `${sc} ${STAND_NAME[sc]} standing ${tag}`, async () => { await page.waitForTimeout(10_000); return { stationary: true }; }));
        const adapt = await page.evaluate(() => { const a = (window as any).__k3d.adaptive; return a ? { enabled: a.enabled, scale: a.scale, detail: a.detailStep, meanMs: +a.meanMs.toFixed(1), windows: a.windows, log: a.log.slice() } : null; });
        if (adapt) { results[results.length - 1].adapt = { settledS, ...adapt }; console.log('  adapt', JSON.stringify({ settledS, ...adapt })); }
        if (ADB) { results[results.length - 1].thermal = { before: thermalBefore, after: thermal() }; console.log('  thermal', JSON.stringify(results[results.length - 1].thermal)); }
        await page.evaluate(() => { const k = (window as any).__k3d; k.tpc.firstPerson = false; k.player.visual.root.visible = true; });
        continue;
      }
      if (sc === 'D' || sc === 'E' || sc === 'F' || sc === 'G' || sc === 'L') {
        const route = sc === 'D' ? hs : sc === 'E' ? cc : sc === 'F' ? fr : sc === 'L' ? haul : ap.pts;
        const h0 = Math.atan2(route[1][0] - route[0][0], route[1][1] - route[0][1]);
        await page.evaluate(([x, z]) => (window as any).__k3d.player.teleport(x, z), route[0]);
        await waitChunks(page);
        await placeCar(page, route[0][0], route[0][1], h0);
      } else {
        await page.evaluate(([x, z]) => (window as any).__k3d.player.teleport(x, z), [start.x - 3, start.z]);
        await waitChunks(page);
        await placeCar(page, start.x, start.z, start.h);
      }
      await toCar(page);
      const thermalBefore = thermal();
      if (GPS) {
        const ok = await page.evaluate(async (id) => {
          const k = (window as any).__k3d;
          if (!k.gps) return 'no GPS in this build';
          const nav = await k.minimap.routeTo(id, 'drive');
          return nav?.route ? 'ok' : `no route: ${nav?.reason}`;
        }, GPS);
        if (ok !== 'ok') console.log('bench: GPS', ok);
      }
      await page.waitForTimeout(1500);
      let settledS = 0;
      if (ADAPT && SETTLE) {
        const from = Date.now();
        let n = -1, since = Date.now();
        while (Date.now() - from < SETTLE * 1000 && Date.now() - since < 15_000) {
          const now = await page.evaluate(() => (window as any).__k3d.adaptive?.log.length ?? 0);
          if (now !== n) { n = now; since = Date.now(); }
          await page.waitForTimeout(1000);
        }
        settledS = Math.round((Date.now() - from) / 1000);
      }
      const tracing = TRACE && runNo === 1 && sc === SCEN[0];
      if (tracing) await browser.startTracing(page, { path: TRACE, categories: TRACE_LIGHT ? ['devtools.timeline', 'toplevel', 'v8', 'disabled-by-default-v8.gc', 'gpu', 'gpu.service', 'viz', 'blink.user_timing'] : ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'toplevel', 'v8', 'disabled-by-default-v8.gc', 'gpu', 'gpu.angle', 'disabled-by-default-gpu.angle', 'gpu.service', 'gpu.decoder', 'cc', 'viz', 'blink.user_timing', 'disabled-by-default-v8.cpu_profiler', 'disabled-by-default-devtools.timeline.frame', 'loading'] });
      if (sc === 'A') results.push(await run(page, `A stationary ${tag}`, async () => { await page.waitForTimeout(10_000); return { stationary: true }; }));
      if (sc === 'B') results.push(await run(page, `B Jalan China lane ${tag}`, () => driveRoute(page, LANE, { speed: 8, realTime: true, maxSeconds: 60 })));
      if (sc === 'C') results.push(await run(page, `C block loop ${tag}`, () => driveRoute(page, BLOCK_LOOP_V7, { speed: 9, realTime: true, maxSeconds: 200 })));
      if (sc === 'D') results.push(await run(page, `D high-speed 2 km ${tag}`, () => driveRoute(page, hs, { speed: 27, cornerSpeed: 9, realTime: true, maxSeconds: 300, tolerance: 8 })));
      if (sc === 'E') results.push(await run(page, `E central loop ${tag}`, () => driveRoute(page, cc, { speed: 15, cornerSpeed: 5.5, realTime: true, maxSeconds: 320, tolerance: 7 })));
      if (sc === 'F') results.push(await run(page, `F fast trunk ${tag}`, () => driveRoute(page, fr, { speed: 22.2, cornerSpeed: 12, realTime: true, maxSeconds: 200, tolerance: 8 })));
      if (sc === 'G') results.push(await run(page, `G airport ${tag}`, () => driveRoute(page, ap.pts, { speed: 22.2, speeds: ap.speeds, cornerSpeed: 7, realTime: true, maxSeconds: 1500, tolerance: 8 })));
      if (sc === 'L') {
        // The job is taken where the vehicle stands: collected at once, then its GPS leads along the leg.
        await page.evaluate(([from, to, freight, units]) => {
          const p = (window as any).__k3d.play, at = (q: any, group: string) => ({ x: q[0], z: q[1], group });
          p.accept({ id: 9100, kind: freight ? 'freight' : 'delivery', from: at(from, 'merchant'), to: at(to, 'market'), approach: 1, trip: 2000, fare: 40, ...(freight ? { units } : {}) });
        }, [haul[0], haul[haul.length - 1], HAUL === 'lorry', PALLETS] as [[number, number], [number, number], boolean, number]);
        await page.waitForFunction(() => { const k = (window as any).__k3d; return k.play.job?.stage === 'dropoff' && !!k.minimap.nav?.route; }, null, { timeout: 60_000 });
        const got = await page.evaluate(() => { const k = (window as any).__k3d; return { kind: k.driving.kind, load: k.driving.load }; });
        if (got.kind !== HAUL || got.load !== (HAUL === 'lorry' ? PALLETS : 0)) throw new Error(`Scenario L: ${JSON.stringify(got)}`);
        await page.waitForTimeout(1500);
        let m = 0;
        const part = haul.filter((p, j) => (m += j ? Math.hypot(p[0] - haul[j - 1][0], p[1] - haul[j - 1][1]) : 0) <= LEG_M);
        results.push(await run(page, `L ${HAUL} ${got.load} pallets ${tag}`, async () => {
          const r = await driveRoute(page, part, { speed: 12, cornerSpeed: 4, realTime: true, maxSeconds: 300, tolerance: 7 });
          console.log('  haul', JSON.stringify(await page.evaluate(() => { const k = (window as any).__k3d; return { kind: k.driving.kind, load: k.driving.load, stage: k.play.job?.stage ?? null, condition: k.play.job?.condition ?? null }; })), 'leg', Math.round(r.distance), 'm', r.seconds.toFixed(0), 's');
          return r;
        }));
      }
      if (tracing) await browser.stopTracing();
      const adapt = await page.evaluate(() => { const a = (window as any).__k3d.adaptive; return a ? { enabled: a.enabled, scale: a.scale, detail: a.detailStep, meanMs: +a.meanMs.toFixed(1), windows: a.windows, log: a.log.slice() } : null; });
      if (adapt) { results[results.length - 1].adapt = { settledS, ...adapt }; console.log('  adapt', JSON.stringify({ settledS, ...adapt })); }
      if (ADB) { results[results.length - 1].thermal = { before: thermalBefore, after: thermal() }; console.log('  thermal', JSON.stringify(results[results.length - 1].thermal)); }
      if (GPS) {
        const g = await page.evaluate(() => { const m = (window as any).__k3d.minimap; return m ? { routes: m.routeCount, lastRouteMs: m.lastRouteMs } : null; });
        if (g) results[results.length - 1].gps = g;
      }
    }
  }
  const meta: any = await page.evaluate(() => { const k = (window as any).__k3d; return { loadMs: 0, programsAtReady: 0, quality: k.world.chunks.quality.name, pixelRatio: k.renderer.getPixelRatio(), mode: k.v5?.mode, gl: (() => { const g = k.renderer.getContext(); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; })(), css: [innerWidth, innerHeight], dpr: devicePixelRatio, buffer: [k.renderer.getContext().drawingBufferWidth, k.renderer.getContext().drawingBufferHeight], ua: navigator.userAgent }; });
  meta.loadMs = loadMs; meta.programsAtReady = programsAtReady; meta.res = RES; meta.cdp = !!CDP; meta.thermalAtStart = thermalAtStart; meta.thermalAtEnd = thermal(); meta.memoryMB = phoneMemory();
  (meta as any).programKeys = await page.evaluate(() => (window as any).__k3d.renderer.info.programs.map((p: any) => String(p.cacheKey)));
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify({ meta, dist: DIST, when: new Date().toISOString(), results }, null, 1));
  if (process.argv.includes('--who-render')) for (const d of await page.evaluate(() => (window as any).__prof.drawn)) console.log('  drawn-new-program', d);
  console.log('\nmeta', JSON.stringify(meta), '\nwritten', OUT);
} catch (e) {
  console.error('bench failed:', e); // (the `finally` below ends with process.exit, which would swallow it)
  process.exitCode = 1;
} finally {
  // Over --cdp only the bench's own tab is closed; closing the connection leaves the phone's Chrome running.
  if (CDP_PAGE) await benchPage?.goto('about:blank').catch(() => { /* gone */ });
  else if (CDP) await benchPage?.close().catch(() => { /* gone */ });
  await browser.close();
  if (httpServer) await new Promise((r) => httpServer!.close(r));
  if (server) {
    if (process.platform === 'win32') {
      const pids = new Set(execSync('netstat -ano').toString().split(/\r?\n/).filter((l) => l.includes(`:${PORT} `) && l.includes('LISTEN')).map((l) => l.trim().split(/\s+/).pop()));
      for (const pid of [server.pid, ...pids]) try { execSync(`taskkill /pid ${pid} /T /F`, { stdio: 'ignore' }); } catch { /* gone */ }
    } else server.kill();
  }
  process.exit(process.exitCode ?? 0);
}
