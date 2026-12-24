# Phone speed: did the last two merges make the game slower on a phone?

Branch `claude/phone-speed`, cut from `night/city-realism-2` at `5a2a4eac`, 2026-12-25. Measured only; no game code changed.

**Status: script side answered on a VIRTUAL phone (two full rounds). Graphics side and the touch check are NOT done:** the phone
went offline during round 3 (02:22). The real-phone run stays owed. No number here may be set beside `docs/boss/baseline.md`.

## What was compared

| Label | Commit | What it adds | Build in `D:/Projects/tomato-builds/` |
|---|---|---|---|
| old | `685b08f7` | | `ep-tip` |
| mid | `f8c4e68a` | parked cars, airport, game feel | `phone-polish-before` |
| new | `5a2a4eac` | people, traffic, signs, ground | `speed-5a2a4eac` |

Each build's own stamp was read: right commit, clean tree. Device and limits as in `docs/economy/ep/NOTES.md`: MirrorPilot's
`127.0.0.1:6560`, 360x800, Low, `RES=1`, dry day, a **30 Hz** display. One cold page per run, rounds in the order old mid new /
new mid old. Raw output: `D:/Projects/tomato-builds/bench-out/speed/main/`.

## Answer so far: no slowdown found

Late frames (over 50 ms), **count per drive**, round 1 / round 2. Counts, not "per 1,000 frames": every drive covers the same
road and streams the same chunks, but the time spent queueing in traffic differs, and waiting adds frames that are never late.

| Drive | old | mid | new |
|---|---|---|---|
| B Jalan China lane | 21 / 17 | 24 / 29 | 21 / 31 |
| C block loop | 38 / 34 | 35 / 33 | 20 / 27 |
| E central loop | 223 / 226 | 218 / 211 | 222 / 253 |
| D Jalan Tun Abang Haji Openg, fast | 130 / 163 | 157 / 148 | 161 / 151 |

Standing at A, India Street (I), Openg (O), the airport kerb (K) and Saradise (S): 0 late frames in 10 s, except one
(mid, I) and two (old, I) in round 2.

Script time per frame, ms, round 1 / round 2, and the part of it spent on traffic, walkers and job people (`life`, mean):

| Place | old | mid | new | `life`: old, mid, new |
|---|---|---|---|---|
| A | 7.96 / 8.15 | 8.33 / 8.27 | 8.09 / 8.24 | 0.43, 0.47, 0.54 |
| B | 9.49 / 9.59 | 9.91 / 10.15 | 9.69 / 10.50 | 0.34, 0.39, 0.63 |
| C | 9.05 / 8.96 | 9.06 / 8.94 | 8.82 / 8.96 | 0.39, 0.38, 0.46 |
| E | 7.46 / 7.66 | 7.51 / 7.56 | 7.79 / 7.66 | 0.39, 0.40, 0.47 |
| D | 6.70 / 6.73 | 7.09 / 6.73 | 6.39 / 6.46 | 0.38, 0.42, 0.40 |
| I | 4.60 / 4.69 | 4.67 / 4.60 | 4.62 / 4.65 | 0.23, 0.24, 0.38 |
| O | 4.80 / 4.63 | 4.50 / 4.34 | 4.63 / 4.47 | 0.34, 0.29, 0.40 |
| K | 4.09 / 4.18 | 3.86 / 3.95 | 4.05 / 4.13 | 0.39, 0.39, 0.41 |
| S | 4.63 / 4.58 | 4.24 / 4.35 | 4.44 / 4.59 | 0.29, 0.26, 0.37 |

- At E, K and S `new` is about 0.2 ms a frame above `mid` in both rounds, but no higher than `old` at K and S. Elsewhere the
  rounds overlap or `new` is lower. Two rounds cannot settle differences this small.
- `life` rose by about 0.1 ms a frame at most places (0.24 at B, none on D). It is the one small cost that fits the people and
  traffic work, and it is lost in the whole frame's own spread. Not tested with the flags, since nothing was slower.

Draw calls and triangles (thousands), average per frame, mean of two rounds:

| Place | calls: old, mid, new | triangles: old, mid, new |
|---|---|---|
| A | 112, 113, 112 | 462, 462, 461 |
| B | 106, 105, 105 | 449, 448, 449 |
| C | 107, 108, 108 | 387, 391, 391 |
| E | 78, 79, 80 | 177, 190, 196 |
| D | 62, 62, 61 | 127, 128, 126 |
| I | 44, 44, 44 | 68, 68, 70 |
| O | 63, 63, 63 | 136, 136, 138 |
| K | 41, 41, 41 | 100, 114, 112 |
| S | 66, 65, 65 | 215, 222, 222 |

Memory at the end of a run (PSS of the page's process, MB): old 366 / 344, mid 414 / 398, new 378 / 373. The browser's own heap
figure is rounded to coarse steps here and says nothing. Textures and geometries: the same maximum in all three.

**Side finding, not frame speed:** the fast drive on Openg took 151 / 169 s on old, 120 / 138 on mid and 221 / 186 on new. The bench's
driver waits behind traffic, and `?busyroads` puts more of it by main roads. That is a likely reason, not a tested one. No
collision on any drive. It also makes D's per-frame averages on `new` look better than they are.

## Not answered

- **Graphics cost, `groundfix` above all.** Behind a 30 Hz cap a shading cost is invisible at `RES=1`. This phone offers no
  graphics timer either. A way round it was built and tried on `new` only: `--gpu` times each frame until its picture can be
  read back. It does follow the pixels (standing at O: 18.3, 21.4, 28.2 ms at `RES` 1, 2, 3), so `RES=3` should show a shading
  cost. The comparison itself has not run.
- **The touch check** of the Jobs highlight, home labels and back/close buttons on `new`. The bench printed no page errors in any
  finished run.
- **Round 3.** It broke off in its first run (old), at the airport kerb. That run is not used.

## Why it stopped

At 02:22:05 this PC's network card reset itself (Windows event 10400, NDIS). All six virtual phones went offline together and nothing
listened on their ports afterwards. The run's display size (720x1890) could not be put back on the phone at that moment.

## To finish (about 1 h 45 min; finished runs are skipped)

```
export SERIAL=127.0.0.1:6560 APP=org.chromium.webview_shell SIZE=720x1890 B=D:/Projects/tomato-builds
bash tools/dev/phone-speed.sh $B/bench-out/speed/main 1 3 A,B,C,E,D,I,O,K,S old=$B/ep-tip mid=$B/phone-polish-before new=$B/speed-5a2a4eac
RES=3 OPTS=--gpu bash tools/dev/phone-speed.sh $B/bench-out/speed/gpu 1 4 A,I,O,K,S mid=$B/phone-polish-before new=$B/speed-5a2a4eac "nogf=$B/speed-5a2a4eac?groundfix=0"
TIP=$B/speed-5a2a4eac bash tools/dev/phone-ep.sh $B/bench-out/speed ui
```

## The tools

- `tools/dev/phone-speed.sh` (new): the same routes on several builds, the order turned round every other round. The bench lock is
  taken and released for each run.
- `tools/dev/phone-ep.sh`: `run`, one cold page of one build; `RES`.
- `tools/dev/drive-bench.ts`: standing places **I** (India Street) and **O** (Openg), from the city tour's views 4 and 12; average
  triangles; the app's memory over `--adb`; `--gpu`.
