# Phone speed: did the last two merges make the game slower on a phone?

Branch `claude/phone-speed`, cut from `night/city-realism-2` at `5a2a4eac`, 2026-12-25. Measured only; no game code changed.
Checked on a **VIRTUAL phone**. The real-phone run stays owed, and no number here may be set beside `docs/boss/baseline.md`.

## Answer

- **No slowdown that a player of this phone would see.** Late frames, draw calls, triangles and memory are level.
- **One graphics cost is real: `groundfix`** (new in `5a2a4eac`). At triple resolution it adds 0.7-1.1 ms to a frame of
  24-33 ms (2-4 %) at four of five places, in every round, and goes away with `?groundfix=0`. At the normal resolution, with a
  ninth of the pixels, it should be near 0.1 ms here (an estimate, not measured). A real phone's graphics chip is slower.
- **One script cost is real: people and traffic** (`5a2a4eac`), about 0.1 ms a frame, 0.2 driving down Jalan China.
  On the central loop, the one place this was tested, it goes away with `?people=0&busyroads=0&jobpeople=0`.
- `f8c4e68a` (parked cars, airport, game feel): no cost found against `685b08f7`, beyond 14,000 more triangles at the airport kerb.

## What was compared

| Label | Commit | What it adds | Build in `D:/Projects/tomato-builds/` |
|---|---|---|---|
| old | `685b08f7` | | `ep-tip` |
| mid | `f8c4e68a` | parked cars, airport, game feel | `phone-polish-before` |
| new | `5a2a4eac` | people, traffic, signs, ground | `speed-5a2a4eac` |

Each build's own stamp was read: right commit, clean tree. Device and limits as in `docs/economy/ep/NOTES.md`: MirrorPilot's
`127.0.0.1:6560`, 360x800, Low, dry day, a **30 Hz** display. One cold page per run, the order turned round every other round, the same
bench script for every build. Raw output: `D:/Projects/tomato-builds/bench-out/speed/` (`main`, `gpu`, `flags`, `ui`, `short`).

## Script side: three rounds at `RES=1`

Late frames (over 50 ms), **count per drive**, rounds 1 / 2 / 3. Counts, not "per 1,000 frames": every drive covers the same road and
streams the same chunks, but the time spent queueing in traffic differs, and waiting mostly adds frames that are not late.

| Drive | old | mid | new |
|---|---|---|---|
| B Jalan China lane | 21 / 17 / 34 | 24 / 29 / 25 | 21 / 31 / 30 |
| C block loop | 38 / 34 / 32 | 35 / 33 / 21 | 20 / 27 / 26 |
| E central loop | 223 / 226 / 228 | 218 / 211 / 200 | 222 / 253 / 236 |
| D Jalan Tun Abang Haji Openg, fast | 130 / 163 / 134 | 157 / 148 / 140 | 161 / 151 / 124 |

Standing for 10 s at A (Jalan China), India Street (I), Openg (O), the airport kerb (K) and Saradise (S): none late, except one
(mid) and two (old) at I in round 2.

**Central loop, tested further.** `new` was above `mid` in all three rounds there, so it was run again with one group of updates off
at a time, three rounds, `mid` included:

| | Late frames | Mean | `life`, ms a frame |
|---|---|---|---|
| mid | 237 / 233 / 247 | 239 | 0.45 |
| new | 229 / 211 / 227 | 222 | 0.58 |
| new, `people=0&busyroads=0&jobpeople=0` | 204 / 233 / 253 | 230 | 0.45 |
| new, `signs2=0` | 256 / 246 / 249 | 250 | 0.53 |
| new, `groundfix=0&aprons=0&railings=0` | 247 / 243 / 257 | 249 | 0.54 |

The gap did not come back; it turned round. Over all six rounds: mid 224, new 230, with single drives from 200 to 253. So there is no
slowdown to pin on a group, and three rounds of one build can lie 20-30 apart by chance alone.

Script time per frame, ms (mean of three rounds), and its part for traffic, walkers and job people (`life`):

| Place | whole: old, mid, new | `life`: old, mid, new |
|---|---|---|
| A | 7.88, 8.32, 8.12 | 0.40, 0.46, 0.55 |
| B | 9.75, 10.16, 10.06 | 0.36, 0.39, 0.60 |
| C | 8.92, 8.92, 8.88 | 0.41, 0.38, 0.47 |
| E | 7.56, 7.58, 7.70 | 0.39, 0.40, 0.49 |
| D | 6.66, 6.90, 6.47 | 0.37, 0.42, 0.40 |
| I | 4.68, 4.61, 4.66 | 0.23, 0.24, 0.35 |
| O | 4.68, 4.37, 4.53 | 0.31, 0.28, 0.39 |
| K | 4.04, 3.95, 4.04 | 0.39, 0.39, 0.40 |
| S | 4.50, 4.38, 4.51 | 0.28, 0.27, 0.35 |

`life` is the only part that moves clearly. In the whole frame it is lost in the spread between rounds (up to 0.8 ms).

Draw calls and triangles (thousands), average per frame, mean of three rounds:

| Place | calls: old, mid, new | triangles: old, mid, new |
|---|---|---|
| A | 112, 112, 112 | 462, 461, 461 |
| B | 105, 105, 105 | 448, 448, 448 |
| C | 107, 108, 108 | 388, 390, 391 |
| E | 78, 79, 79 | 182, 193, 192 |
| D | 62, 61, 62 | 129, 127, 127 |
| I | 44, 44, 44 | 67, 68, 71 |
| O | 63, 63, 63 | 136, 136, 138 |
| K | 41, 41, 41 | 100, 114, 112 |
| S | 65, 65, 65 | 214, 222, 222 |

Memory at the end of a run (PSS of the page's process, MB): old 366 / 344 / 457, mid 414 / 398 / 475, new 378 / 373 / 437. Round 3 is higher for
all: the browser had been restarted before it. The browser's own heap figure is rounded to coarse steps here and says nothing.
Textures and geometries: the same maximum in all three.

## Graphics side: four rounds at `RES=3`

Behind a 30 Hz cap a shading cost is invisible at `RES=1`, and this phone offers no graphics timer. `--gpu` therefore times each frame
from its first draw call until its picture can be read back (script and chip together), at nine times the pixels. Median, ms:

| Place | mid | new | new, `?groundfix=0` |
|---|---|---|---|
| A | 33.1 / 32.6 / 32.5 / 32.7 | 33.7 / 33.1 / 32.9 / 33.0 | 32.6 / 32.8 / 32.3 / 32.3 |
| I | 24.2 / 24.3 / 24.3 / 24.4 | 25.1 / 25.0 / 25.0 / 25.2 | 24.3 / 24.2 / 24.2 / 24.1 |
| O | 26.6 / 26.8 / 26.8 / 26.6 | 27.7 / 28.1 / 27.9 / 27.9 | 26.8 / 26.7 / 26.7 / 27.0 |
| K | 21.3 / 21.3 / 21.3 / 21.2 | 21.5 / 21.7 / 21.2 / 21.5 | 21.5 / 21.5 / 21.7 / 21.3 |
| S | 25.3 / 25.1 / 24.9 / 24.8 | 26.0 / 25.6 / 25.9 / 25.5 | 24.9 / 25.0 / 24.6 / 24.7 |

With `groundfix` off, `new` is level with `mid`: the other updates cost nothing visible on the graphics side. The airport kerb shows no
cost. `old` was not measured here. Making the game wait for each frame changes the frame, so compare these numbers only with each other.

## The new version by touch

Real touches through the phone's input, at 360x800 and at 360x495 (the browser's own short page, where Home used to be cut off):
every tap arrived and opened the right screen, no page errors. The Jobs highlight is dark on yellow, no Home label is cut or too
wide, Back and Close work and answer over at least 38 px.

## What this phone cannot show

- Small steps in frame time: at `RES=1` everything under 33 ms looks the same.
- What `groundfix` costs on a real phone's graphics chip. If a real phone feels slower, try `?groundfix=0` first.
- Heat, battery, sound, memory pressure. The host is shared with five other virtual phones.

**Side finding, not frame speed:** the fast drive on Openg took 151 / 169 / 165 s on old, 120 / 138 / 124 on mid and 221 / 186 / 185 on new. The
bench's driver waits behind traffic, and `busyroads` puts more of it by main roads: a likely reason, not tested. No collision on any drive.

## What went wrong on the way

- 02:22:05: this PC's network card reset itself (Windows event 10400). All six virtual phones dropped off and came back two minutes later. The
  third round's first run was lost and repeated in full.
- After that the game hung at "Loading 0%" twice, until the phone's WebView shell was restarted. Probably it held dead connections.

Left as found: home screen, 720x1280, no port links. The WebView shell runs behind it on a blank page, as before. What the game itself
stores for `localhost:4180` (a few settings, perhaps an autosave of the last run) stays in it.

## The tools

- `tools/dev/phone-speed.sh` (new): the same routes on several builds, the order turned round every other round. The bench lock is taken
  and released for each run; finished runs are skipped, so a stopped series can go on.
- `tools/dev/phone-ep.sh`: `run`, one cold page of one build; `RES`.
- `tools/dev/drive-bench.ts`: standing places **I** (India Street) and **O** (Openg), from the city tour's views 4 and 12; average
  triangles; the app's memory over `--adb`; `--gpu`.
- `tools/dev/phone-ui-check.ts`: taps Back too, and records the highlighted row's colours.

```
export SERIAL=127.0.0.1:6560 APP=org.chromium.webview_shell SIZE=720x1890 B=D:/Projects/tomato-builds
bash tools/dev/phone-speed.sh <out>/main 1 3 A,B,C,E,D,I,O,K,S old=$B/ep-tip mid=$B/phone-polish-before new=$B/speed-5a2a4eac
RES=3 OPTS=--gpu bash tools/dev/phone-speed.sh <out>/gpu 1 4 A,I,O,K,S mid=$B/phone-polish-before new=$B/speed-5a2a4eac "nogf=$B/speed-5a2a4eac?groundfix=0"
TIP=$B/speed-5a2a4eac bash tools/dev/phone-ep.sh <out> ui
```
