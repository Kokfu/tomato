# Boss baseline (lane 1a), 2026-12-12

Build: `d8436b16` (`night/city-realism-2` before the lanes plan; `99dcdec3` differs only in `CLAUDE.md` and
`docs/BUILD_BOX_PLAN.md`), built with `npx vite build --outDir D:/Projects/tomato-builds/baseline --emptyOutDir`.

Host: boss, NVIDIA GeForce GTX 1650 (driver 32.0.15.9636), Windows 10 1809, Node 24.24.0, **Chrome** (boss has no
Edge: `K3D_CHANNEL=chrome`, `tools/dev/browserChannel.ts`). Bench lock held for every run; nothing else on the GPU
(the restart at about 01:10 voided an earlier attempt; these runs started after it).

## Desktop baseline (use this): on the console, 2026-12-12 evening

Session on the console (`query session`: `>console user 2 Active`), no Remote Desktop. Windows reports **no monitor**
(no monitor device or modes; display 1024x768, Windows' fallback): the monitor is off, unplugged or not passing its
details. Frames are held by vsync at about **17.8 ms median, 18.1 ms p95** (about 56 Hz) in every scenario.

- **p95 at 18.1 ms is the vsync cap**, not GPU cost: the render takes 2-4 ms of CPU. A change shows in p95 only once a
  frame's work passes about 17 ms. Compare a candidate with this build in alternating pairs on: frames over 50 ms and
  worst frame (hitches), render ms/frame, draw calls, triangles, heap.
- **Exploratory, uncapped** (`--unlimited`, one run, A and E cold): A median 2.0 / p95 21.2 ms; E median 2.1 / p95 3.7 /
  worst 68.3 ms. A's p95 looks like start-up, so treat uncapped numbers as indicative only; use them only uncapped vs
  uncapped.
- Run 1 cold had hitches (C 155 ms, D 539 ms with 9 frames over 50, E 362 ms with 9) that run 2 did not repeat (worst
  under 25 ms everywhere): first-run file and shader caches. Judge hitches over at least two invocations.

Command: `K3D_CHANNEL=chrome node tools/dev/drive-bench.ts --dist=D:/Projects/tomato-builds/baseline --port=4180`
(medium quality, 1920x1080, A-E, cold + warm). Raw: `D:/Projects/tomato-builds/bench-out/console-{1,2}.{txt,json}`.

| Scenario | median ms (1 / 2) | p95 ms (1 / 2) | worst ms (1 / 2) | >50 ms (1 / 2) | render ms/frame (1 / 2) | avg draw calls | max tris (k) | peak heap MB (1 / 2) |
|---|---|---|---|---|---|---|---|---|
| A stationary, cold | 17.8 / 17.1 | 18.1 / 18.1 | 18.3 / 24.6 | 0 / 0 | 2.42 / 2.64 | 263 | 1149-1153 | 121 / 206 |
| B Jalan China lane, cold | 17.8 / 17.2 | 18.1 / 18.1 | 21.9 / 20.4 | 0 / 0 | 2.39 / 2.65 | 264 | 1313-1337 | 129 / 127 |
| C block loop, cold | 17.9 / 17.6 | 18.1 / 18.1 | 155.4 / 20.7 | 1 / 0 | 2.81 / 2.82 | 272 | 1359-1361 | 144 / 144 |
| D high-speed 2 km, cold | 17.8 / 17.6 | 18.1 / 18.1 | 539.1 / 20.9 | 9 / 0 | 1.96 / 2.11 | 193-202 | 921-1004 | 178 / 181 |
| E central loop, cold | 17.9 / 17.7 | 18.1 / 18.1 | 362.2 / 22.4 | 9 / 0 | 2.34 / 2.78 | 233 | 1154-1160 | 175 / 162 |
| A stationary, warm | 17.9 / 17.7 | 18.1 / 18.1 | 38.7 / 18.5 | 0 / 0 | 2.94 / 3.53 | 368-371 | 1356-1367 | 163 / 163 |
| B Jalan China lane, warm | 17.9 / 17.9 | 18.1 / 18.1 | 18.7 / 21.1 | 0 / 0 | 2.82 / 4.34 | 364-365 | 1431-1440 | 117 / 139 |
| C block loop, warm | 17.8 / 17.7 | 18.1 / 18.1 | 177.7 / 24.4 | 4 / 0 | 2.98 / 3.32 | 300-301 | 1466-1469 | 138 / 153 |
| D high-speed 2 km, warm | 17.5 / 17.6 | 18.1 / 18.1 | 31.0 / 23.4 | 0 / 0 | 1.99 / 2.17 | 186-195 | 922-925 | 170 / 133 |
| E central loop, warm | 17.6 / 17.5 | 18.1 / 18.1 | 30.8 / 19.4 | 0 / 0 | 2.58 / 2.66 | 236-237 | 1146-1153 | 175 / 176 |

Render ms/frame varies up to about 1.5 ms between invocations (B warm 2.82 / 4.34): treat smaller differences as noise.

### Desktop at the phone run's settings (console, 2026-12-12 about 20:50-21:06)

Low quality, scenarios A, C, E, one cold page per invocation (`--runs=1`), full render resolution (`--res=1`), adaptation
off, day pinned: the phone table's settings, at 1920x1080. Two invocations; `query session` showed `>console ... Active`
before and after. Command: `K3D_CHANNEL=chrome node tools/dev/drive-bench.ts --dist=D:/Projects/tomato-builds/baseline
--port=4180 --quality=low --scenarios=A,C,E --runs=1 --res=1`. Raw: `D:/Projects/tomato-builds/bench-out/console-low-{1,2}.*`.

| Scenario | median ms (1 / 2) | p95 ms (1 / 2) | worst ms (1 / 2) | >50 ms | render ms/frame (1 / 2) | avg draw calls | max tris (k) | peak heap MB (1 / 2) |
|---|---|---|---|---|---|---|---|---|
| A stationary, cold | 17.3 / 17.1 | 18.0 / 18.0 | 22.1 / 23.5 | 0 / 0 | 1.71 / 1.75 | 160 | 594 | 201 / 198 |
| C block loop, cold | 17.2 / 17.4 | 18.1 / 18.1 | 21.0 / 21.0 | 0 / 0 | 1.60 / 1.60 | 148 | 670-672 | 146 / 147 |
| E central loop, cold | 17.3 / 17.4 | 18.0 / 18.1 | 27.4 / 30.6 | 0 / 0 | 1.43 / 1.36 | 132-133 | 688-690 | 155 / 159 |

Vsync-held as at Medium. Low draws about 40 % fewer calls and half the triangles of Medium; no hitch over 31 ms in
either invocation. The two invocations agree within 0.1 ms render and 3 ms worst: a candidate needs more than that.

## History: the earlier runs over Remote Desktop (superseded by the console baseline above)

Boss was in an active **RDP session** (`query session`: `rdp-tcp#0 Active`, console disconnected; desktop 1024x768 at
60 Hz). There, Chrome delivers a frame about every **31.6 ms** whatever the GPU does: in every scenario the median is
31.4-31.7 ms and p95 32.1-32.2 ms, while the render takes 2-4 ms of CPU and the rest of each frame is waiting.

- **Frame times measured under RDP show only the cap.** A change has to cost about 28 ms before p95 moves.
  Do not use p95/median from these Remote Desktop runs to judge a change.
- **What is still valid under RDP:** render ms per frame (CPU side), draw calls, triangles, heap, chunk builds,
  and frames over 50 ms (a hitch longer than the cap still shows).
- `--unlimited` (new in `drive-bench.ts`: vsync and frame-rate limit off) does not fix it: scenario A cold gave median
  1.7 ms, p95 24.3 ms: frames are submitted without being presented, so the times mean little.
- **Owner's call (needed for a real desktop baseline):** run the benches with boss's session on the console, not over
  RDP: disconnect the RDP client, or switch the session to the console (`tscon <id> /dest:console` as administrator,
  which ends the RDP connection), then run lane 1a's bench again. Until then, compare candidates with this build on the
  same host in the same state (alternating pairs), and only on the valid columns.
- **Re-check at about 16:30, after the owner reported boss on its own screen:** `query session` showed the session
  (ID 2) *Disconnected*, not on the console (console row: no user), display still 1024x768. A probe (A, cold) gave the same
  cap: median 31.8, p95 32.2 ms. The full re-run was not made. For a valid run, `query session` must show the user's
  session on the `console` row with state Active (run `D:\DevTools\to-console.cmd` as administrator from inside the
  Remote Desktop session, before disconnecting).

### Desktop over Remote Desktop (superseded): `tools/dev/drive-bench.ts`, medium quality, 1920x1080, scenarios A-E, `--runs=2` (cold + warm1), two invocations

Command (from the lane worktree): `K3D_CHANNEL=chrome node tools/dev/drive-bench.ts --dist=D:/Projects/tomato-builds/baseline --port=4180`.
Raw logs: `D:/Projects/tomato-builds/bench-out/desktop-{1,2}.{txt,json}` (outside the repo).

| Scenario | median ms (1 / 2) | p95 ms (1 / 2) | worst ms (1 / 2) | >50 ms | render ms/frame (1 / 2) | avg draw calls | max tris (k) | peak heap MB (1 / 2) |
|---|---|---|---|---|---|---|---|---|
| A stationary, cold | 31.6 / 31.4 | 32.2 / 32.2 | 32.4 / 32.4 | 0 / 0 | 2.63 / 2.82 | 263 | 1150 | 121 / 213 |
| B Jalan China lane, cold | 31.7 / 31.5 | 32.1 / 32.2 | 33.8 / 32.3 | 0 / 0 | 2.58 / 2.72 | 264 | 1330 | 127 / 131 |
| C block loop, cold | 31.7 / 31.5 | 32.2 / 32.2 | 32.5 / 33.3 | 0 / 0 | 2.50 / 2.70 | 272 | 1370 | 142 / 143 |
| D high-speed 2 km, cold | 31.5 / 31.6 | 32.2 / 32.2 | 33.7 / 33.4 | 0 / 0 | 2.19 / 2.16 | 201-204 | 923-965 | 170 / 167 |
| E central loop, cold | 31.5 / 31.6 | 32.1 / 32.1 | 35.1 / 48.2 | 0 / 0 | 2.66 / 2.46 | 233-238 | 1152 | 152 / 159 |
| A stationary, warm | 31.6 / 31.6 | 32.1 / 32.2 | 32.4 / 32.5 | 0 / 0 | 3.78 / 3.45 | 369-372 | 1364 | 157 / 157 |
| B Jalan China lane, warm | 31.5 / 31.6 | 32.2 / 32.2 | 32.5 / 32.3 | 0 / 0 | 3.81 / 3.44 | 364-365 | 1438-1444 | 114 / 114 |
| C block loop, warm | 31.6 / 31.6 | 32.2 / 32.1 | 32.5 / 32.4 | 0 / 0 | 3.21 / 2.99 | 299-301 | 1458-1464 | 140 / 144 |
| D high-speed 2 km, warm | 31.6 / 31.6 | 32.1 / 32.1 | 34.2 / 32.4 | 0 / 0 | 2.21 / 2.17 | 192-201 | 920 | 143 / 169 |
| E central loop, warm | 31.6 / 31.5 | 32.1 / 32.2 | 34.9 / 33.3 | 0 / 0 | 2.74 / 2.52 | 233 | 1153-1156 | 174 / 161 |

No frame over 50 ms in either invocation. Render ms/frame varies about 0.1-0.35 ms between the two invocations: treat
smaller differences as noise.

## Baseline against `claude/boss-e8`, three alternating pairs, 2026-12-22 to 23 (desktop, Remote Desktop)

Baseline = the `d8436b16` build above. Candidate = `claude/boss-e8` at `ac04bf22` (local `night/city-realism-2`
`a05e1bb1` with E8a, E8b, E9 and E10, plus the fines fix). It does **not** hold `fix/map-fidelity-night-20261216`, which
was not on origin.

Host: boss, GTX 1650 (driver 32.0.16.1088), **Windows 11 Pro**, **Edge** 159, Node 24.24.0, session on Remote Desktop
(`rdp-tcp#0 Active`), bench lock held. Over Remote Desktop, Direct3D gave the browser "Microsoft Basic Render Driver"
(no GPU), so these runs use **Vulkan** (`K3D_ANGLE=vulkan`); all six report the GTX 1650. **Compare only within this
table**: the system, driver, browser and graphics backend all differ from the 12 December tables.

Command, per build: `K3D_ANGLE=vulkan node tools/dev/drive-bench.ts --dist=D:/Projects/tomato-builds/<build> --port=4180
--scenarios=A,B,E --runs=2`. Raw: `D:/Projects/tomato-builds/bench-out/boss-e8/{1,2,3}-{baseline,boss-e8}.{txt,json}`.

Mean of the three runs, baseline -> boss-e8. "Own work" is a frame's time minus `other` (the timed game systems and the
render call, CPU side), taken from the raw per-frame rows.

| Scenario | own work ms/frame | own work p99 ms | render ms/frame | play ms/frame | avg draw calls | max tris (k) | peak heap MB |
|---|---|---|---|---|---|---|---|
| A stationary, cold | 3.17 -> 3.64 | 4.5 -> 5.2 | 2.49 -> 2.89 | 0.083 -> 0.113 | 263 -> 265 | 1152 -> 1164 | 212 -> 210 |
| B Jalan China lane, cold | 3.35 -> 3.91 | 5.8 -> 6.3 | 2.57 -> 3.01 | 0.043 -> 0.070 | 263 -> 264 | 1329 -> 1347 | 128 -> 132 |
| E central loop, cold | 3.20 -> 3.33 | 5.7 -> 5.8 | 2.52 -> 2.59 | 0.033 -> 0.057 | 239 -> 235 | 1158 -> 1165 | 166 -> 156 |
| A stationary, warm | 4.43 -> 3.67 | 6.0 -> 5.4 | 3.80 -> 3.10 | 0.033 -> 0.043 | 371 -> 372 | 1366 -> 1371 | 156 -> 156 |
| B Jalan China lane, warm | 3.92 -> 3.88 | 5.5 -> 5.6 | 3.17 -> 3.16 | 0.023 -> 0.040 | 364 -> 365 | 1427 -> 1437 | 134 -> 137 |
| E central loop, warm | 3.51 -> 3.07 | 6.1 -> 5.3 | 2.78 -> 2.42 | 0.033 -> 0.047 | 237 -> 239 | 1160 -> 1167 | 163 -> 167 |

- **No clear cost found on the CPU side.** Cold is 0.1-0.6 ms dearer and warm 0.0-0.8 ms cheaper. One build differs from
  itself by as much (A warm baseline render 3.22 / 3.15 / 5.02; B cold boss-e8 2.81 / 2.62 / 3.61), and pair 3 alone
  makes most of the cold rise.
- **The play loop costs about 0.01-0.03 ms a frame more**, in every scenario: small, but the same direction each time.
- Frames whose own work passed 16 ms: 0-2 a run, except one baseline run with 5 (E warm). Neither build is worse.
- **Frame times and frames over 50 ms cannot be judged here.** The median is Remote Desktop's cap (28-33 ms). On top,
  long frames of up to 98 ms came and went by run in both builds: more than 5 % of the frames in 14 of 18 baseline runs
  and 13 of 18 boss-e8 runs. In those frames the game's own work averages 3-6 ms; the rest is `other`, which these runs
  cannot split into display and GPU waiting. In B cold they came in all three boss-e8 runs against one of three for the
  baseline (a second had 3 %); in the warm runs, less often in boss-e8.
- **So a GPU cost would not show**, beyond draw calls and triangles (within 2 %). That, and p95, need a run with boss's
  session on the console.
- **Phone run owed:** `adb devices` listed no phone (last checked 2026-12-23).

## Phone: `tools/dev/phone-bench.sh`, one run, 2026-12-12 afternoon

Device: HUAWEI Y9 Prime 2019 (`K7ENW19708002130`), Mali-G51 (ANGLE, OpenGL ES 3.2), Chrome over `--cdp`, USB on a rear
port of boss. adb: `D:\DevTools\platform-tools\adb.exe` (37.0.3; the only adb on boss). Low quality, full render
resolution (`RES=1`), pixel ratio 1.25 (buffer 450x875 for 360x700 CSS px), adaptation off, day pinned, cold page per
run, cooling gate battery <= 32 °C / CPU <= 42 °C. The phone's display does not depend on boss's Remote Desktop, so
these frame times are valid.

Command: `RES=1 bash tools/dev/phone-bench.sh D:/Projects/tomato-builds/baseline <out> 1 K7ENW19708002130 4180`
(with `PATH="/d/DevTools/platform-tools:$PATH"`). Raw: `D:/Projects/tomato-builds/bench-out/phone/`.

| Scenario | median ms | p95 ms | p99 ms | worst ms | >50 ms | >100 ms | battery °C before |
|---|---|---|---|---|---|---|---|
| A stationary, cold | 30.3 | 35.2 | 47.0 | 59.3 | 1 | 0 | 31 |
| C block loop, cold | 18.5 | 34.3 | 38.5 | 98.9 | 7 | 0 | 32 |
| E central loop, cold (re-run alone) | 16.8 | 22.3 | 32.9 | 81.6 | 19 | 0 | 33 |

Load to ready: 7.4 s (first page), 7.8 s (the E re-run); 68 programs at ready.

- **E was run twice.** In the first page E's bench tab stopped drawing for about 21 minutes (one frame of 1,264,612 ms)
  until it was brought to the front over CDP (`/json/activate/<id>`); that E is discarded. The phone's Chrome had other
  tabs open, and the bench's tab does not always come to the front by itself: for later phone runs, activate the
  bench's tab as soon as it appears in `http://localhost:9222/json/list`, or close the phone's other tabs first.
- One run per scenario: the spread between phone runs in older notes is 1-2 ms p95, so treat differences of that size
  as noise. Older phone tables measured adaptation on or `--res` other than 1, or A on a warm page: compare with these
  rows only under the same settings.
