# Realism line on the real phone (2026-12-01)

**Result: FAIL.** p95 frame time on routes A, C, E and F is 19-37 % over the baseline (limit +15 %). Museum hill is
+14.2 % (just inside). No shader compile stall over 200 ms (worst 198.1 ms, so barely). One extra run points at the
R1 fix round `e36dbbb` as the cause.

## Setup

- Phone: Huawei STK-L22 (Mali-G51), Chrome, Low preset, 450x875 buffer, cold page per run, USB, charging.
- Baseline `55f8e57`, after `6852418` (heights + canopy + far-wall haze fix). Production builds
  `C:/Kuching3D-night-builds/pc-base`, `pc-after` (`pc-r2` = `5f36d6b`).
- `tools/dev/phone-bench.sh` and `drive-bench.ts` from `6852418` for every build,
  `QUERY=time=day&rain=off&adapt=0`, `RES=1`; battery gate 34 C and CPU gate 46 C (museum hill: battery 36 C, as in
  R2). Alternating pairs, baseline first. Thermal status 0 before and after all 34 scenario runs; every result file
  has data.
- PC: **not idle.** Another project's tests ran on it for the whole route series. Mean CPU per run: routes pair 1
  70 % / 50 % (base / after), pair 2 48 % / 41 %, pair 3 29 % / 20 %; museum and cause check 14-28 %. The gap was
  the same in the quiet runs, so PC load does not explain it.

## Routes (3 pairs), p95 ms

| Scenario | baseline runs | after runs | median base -> after | change | limit |
|---|---|---|---|---|---|
| A stationary, old town | 40.7 / 39.6 / 39.1 | 51.6 / 58.7 / 54.2 | 39.6 -> 54.2 | **+36.9 %** | fail |
| C old-town block loop | 37.5 / 38.0 / 36.9 | 49.6 / 50.7 / 51.9 | 37.5 -> 50.7 | **+35.2 %** | fail |
| E central loop | 31.3 / 31.4 / 31.6 | 41.4 / 37.5 / 37.1 | 31.4 -> 37.5 | **+19.4 %** | fail |
| F fast trunk road | 29.2 / 29.9 / 31.5 | 40.3 / 35.3 / 38.3 | 29.9 -> 38.3 | **+28.1 %** | fail |

Median frame (ms, three runs): A 29.2/29.5/29.6 -> 35.6/35.4/35.9; C 25.5/25.7/25.6 -> 31.9/32.3/31.9;
E 19.0/19.1/19.3 -> 27.8/24.8/25.0; F 18.4/18.5/20.2 -> 27.3/23.7/26.7.

Draw calls and triangles are about the same (A: 114 calls both, 423 k -> 430 k), and JS render time moves by under
1 ms, while the rest of the frame grows by about 7 ms on A. That is the pattern of a GPU (per-pixel) cost.

## Museum hill, densest canopy (3 pairs)

R2's method: standing scenario `M` of `drive-bench.ts` (tour view R2-d), 10 s.

| Build | p95 runs | p95 median | median frame | triangles | calls |
|---|---|---|---|---|---|
| `55f8e57` | 28.2 / 28.5 / 27.9 | 28.2 | 17.8 | 67 k | 74 |
| `6852418` | 32.2 / 33.1 / 32.1 | **32.2 (+14.2 %)** | 22.1 (+24 %) | 131 k | 75 |

No frame over 100 ms in either build. R2 measured -0.4 % here for canopy without the fix round (27.9 -> 27.8).

## Stalls

| | A | C | E | F |
|---|---|---|---|---|
| Slowest late compile, base / after (ms) | none / none | 33.2 / 43.1 | 38.2 / **198.1** | none / none |
| Frames > 100 ms, base / after (3 runs) | 1 / 0 | 1 / 3 | 1 / 5 | 0 / 0 |
| Frames > 200 ms, base / after | 0 / 0 | 0 / 0 | 0 / 1 | 0 / 0 |

E, after, run 1: the Carpenter Street arch plaque program took 198.1 ms (26-38 ms in every other run, both builds),
straight after a 203.5 ms frame that compiled nothing. Seen once in three runs.

## Cause check: the same A against `5f36d6b` (before the fix round, 2 pairs)

| Build | p95 runs | p95 mean | median frame |
|---|---|---|---|
| `5f36d6b` (heights + canopy, no fix) | 41.4 / 39.0 | 40.2 | 29.2 / 29.3 |
| `6852418` | 58.6 / 54.5 | 56.6 (**+40.7 %**) | 34.8 / 34.9 |

`5f36d6b` matches the baseline's A earlier the same evening (39.6), so heights and canopy cost little on A, and the
slowdown arrives between `5f36d6b` and `6852418`. The only game-code change there is `e36dbbb` (R3 adds a tool).
It was measured only on the emulated phone.

**Inference, not tested:** the likelier part of `e36dbbb` is the sky-coloured haze (`atmosphere.ts` `SKY_FOG`), which
runs in every fogged material's fragment shader; the far-tower windows (`Materials.ts` `wallsPlain`) touch only far
walls. Only A was run against `5f36d6b`; C, E, F and M were not.

## Odd

The absolute A and C figures are far above R2's of the same day on the same phone (A about 28 ms, C 28 ms, against
about 40 and 37.5 here for builds without the fix), while E, F and museum hill agree within 3 ms. Not explained.
The comparisons above are all between runs of this session. P3's 33 ms line is not met on A or C even by the baseline
in these runs.

## Files

`bench-routes.json`, `bench-museum-hill.json`, `bench-a-vs-5f36d6b.json` (compact, from
`tools/dev/r2-bench-summary.mts`; `base` is the first build of each pair, so `5f36d6b` in the last file).
