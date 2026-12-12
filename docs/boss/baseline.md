# Boss baseline (lane 1a), 2026-12-12

Build: `d8436b16` (`night/city-realism-2` before the lanes plan; `99dcdec3` differs only in `CLAUDE.md` and
`docs/BUILD_BOX_PLAN.md`), built with `npx vite build --outDir D:/Projects/tomato-builds/baseline --emptyOutDir`.

Host: boss, NVIDIA GeForce GTX 1650 (driver 32.0.15.9636), Windows 10 1809, Node 24.24.0, **Chrome** (boss has no
Edge: `K3D_CHANNEL=chrome`, `tools/dev/browserChannel.ts`). Bench lock held for every run; nothing else on the GPU
(the restart at about 01:10 voided an earlier attempt; these runs started after it).

## Read this first: Remote Desktop caps the frame rate

Boss was in an active **RDP session** (`query session`: `rdp-tcp#0 Active`, console disconnected; desktop 1024x768 at
60 Hz). There, Chrome delivers a frame about every **31.6 ms** whatever the GPU does: in every scenario the median is
31.4-31.7 ms and p95 32.1-32.2 ms, while the render takes 2-4 ms of CPU and the rest of each frame is waiting.

- **Frame times measured under RDP show only the cap.** A change has to cost about 28 ms before p95 moves.
  Do not use p95/median from this file to judge a change.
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

## Desktop: `tools/dev/drive-bench.ts`, medium quality, 1920x1080, scenarios A-E, `--runs=2` (cold + warm1), two invocations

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
