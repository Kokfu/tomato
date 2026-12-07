# Why the phone bench "got slower" after 2026-12-04: the clock ran on the phone

Session of 2026-12-05 (branch `claude/phone-regress-48fd67`, from `night/city-realism-2` @ `bd84342`). Phone: Huawei
STK-L22 (Mali-G51, Chrome 158) over adb, Low, 450×875 buffer. Builds of each commit in `C:/Kuching3D-night-builds/pr-<commit>`,
raw runs in `C:/Kuching3D-night-builds/pr-ab1..` (not committed).

## Short answer

Nothing in the game got slower. The street-fix run's phone numbers (`docs/realism/street-fix/PROGRESS.md`, A 35-37,
C 33, E 29-31, F 34-37 ms p95) were measured with **the day/night cycle running**, the 12-04 numbers with a **frozen dry
day**:

- The game freezes a dry 09:40 only when `navigator.webdriver` is true (`dayCycle.ts startModes`). The phone's Chrome,
  driven over `--cdp`, is not an automated browser, so without `?time=` / `?rain=` the clock runs: 09:40 at load,
  45 s per game hour by day, 20 s by night.
- `tools/dev/phone-ab.sh` (used for every 12-04 number) always adds `time=day&rain=off`. `tools/dev/phone-bench.sh`
  (used by the street-fix run) does not, and `drive-bench.ts` said the page "otherwise runs on a frozen dry day" —
  true for its own Edge, not for the phone.
- In one page A, C, E, F run in that order. A and C ran in the game's morning (unchanged), E ran into the evening
  (its last ~80 s: mean frame 16.8 → 20.8 ms), F ran at dusk and night (whole route ~21 ms mean, a quarter of frames at
  two vsyncs). Showers (random) were on too.

Also: the 12-04 "p95 27 / 23 / 22 / 21" are **with adaptive quality on**. With adaptation off (the street-fix run's
setting) 12-04 measured A 36.1 / C 33.0 / E 21.8 / F 20.7, so A and C over 33 ms with adaptation off is not new either.

## Evidence

### 1. Economy merges cost nothing (F, adaptation off, full res, day pinned, 2 balanced rounds; `pr-ab1`)

| build | p95 ms (runs) | mean ms |
|---|---|---|
| `0dc5832` (before E2a) | 20.8 (20.7 20.8) | 16.78 |
| `85894c1` (E2a, E2b, E3a, E3b merged) | 20.6 (20.6 20.7) | 16.81 |
| `85894c1` `?econ=0` | 20.9 (20.7 21.2) | 16.95 |

The street-fix run's own build (`dist-p5`, its flags off, no time pin) measured F 20.9 ms when F was the first route of
the page (the game's morning).

### 2. The slowdown follows the game clock (`85894c1`, A C E F in one page, adaptation off; `pr-ab3`)

p95 ms (mean frame ms of F in brackets); game hours from the new `env` record:

| run | A | C | E | F | E ran | F ran |
|---|---|---|---|---|---|---|
| clock running (`time=auto&rain=off`), 1 | 36.3 | 32.6 | 22.3 | **32.7** (18.28) | 12:03-18:28 | 18:39-23:43 |
| clock running, 2 | 36.0 | 33.3 | 22.4 | **36.3** (20.45) | 11:59-19:05 | 19:30-01:09 |
| dry day (fixed tool, no query) | 36.0 | 33.3 | 21.7 | 20.8 (16.78) | 09:40 | 09:40 |
| street-fix run 12-05, off arms (for reference) | 35.1-37.1 | 33.0-33.3 | 25.8-31.3 | 32.1-37.6 | | |

F's frames are uniformly slower over the whole route once the game is past ~18:40 (lights, night sky); E only in its
last minutes when it runs past 19:00. A and C run in the morning in both arms and do not change.

### 3. Current head after the fix (`bd84342`, A C E F, adaptation off, no time query; `pr-ab4`, one run each)

| build | A | C | E | F |
|---|---|---|---|---|
| `bd84342` street-fix flags off | 36.2 | 32.8 | 21.7 | 20.7 |
| `bd84342` as shipped | 35.2 | 33.3 | 21.9 | 20.8 |
| 12-04, phone-speed final (2 rounds) | 36.1 | 33.0 | 21.8 | 20.7 |

The drive bench now records each route's game hour and rain at its start and end (`env` in the output).

## Fix (tools only; the game is unchanged)

- `tools/dev/benchQuery.ts` `pinDryDay`: `drive-bench.ts` and `layer-probe.ts` add `time=day` / `rain=off` unless the
  query names `time=` / `rain=` (pass `time=auto` to bench the running clock on purpose).
- `tools/dev/shots.ts`: over `--cdp` (the phone) the clock is stopped at the dry day unless `--time` / `--rain` say
  otherwise, as it already was on the desktop.
- `drive-bench.ts`: every route logs `env {start, end}` (hour, rain, time mode).

## Night on the phone (for the budget)

Players do get the running clock, so night matters on its own. `bd84342`, `time=night&rain=off` (21:00), A and F,
2 runs each (order off, on, on, off; `pr-ab5`); p95 ms, mean ms in brackets, settled render scale:

| | A (Jalan China) | F (trunk road) |
|---|---|---|
| adaptation off | 35.0 / 34.6 (27.78) | 32.5 / 32.7 (18.2) |
| adaptation on (`--adapt --settle=60`) | **35.5 / 35.7** (20.0), 0.75 | 23.7 / 22.0 (17.2), 0.9 |
| day, adaptation on (12-04, for reference) | 27.4 (17.48), 0.8 | 20.7 (16.75), 1 |

At night the trunk road stays in budget with adaptation. The old town at night does not: A sits at the 0.75 floor and
still reads ~35.6 ms. That is the same finding as the night-3 merge (night Low old town over budget, left as the
owner's call); it is not new and is not changed here.

## Bench pitfalls seen in this session

- Something restarted the adb server mid-series (the `adb forward` / `adb reverse` were gone: the next run failed with
  ECONNREFUSED, the running one lost its page and its game tab kept running on the phone, heating it). Check
  `adb forward --list` before trusting a run; close stale `localhost:4196` tabs (`curl localhost:9222/json/close/<id>`).
- Once the phone went to its home screen mid-run (Chrome in the background: the route stalls). Check
  `dumpsys activity activities | grep mResumedActivity` before and after a run.
- Do not edit `tools/dev/drive-bench.ts` while a phone series runs: every run starts a new node from the file.
