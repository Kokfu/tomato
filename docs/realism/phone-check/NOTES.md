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

**Inference, not tested (not supported by the later run below):** the likelier part of `e36dbbb` is the sky-coloured haze (`atmosphere.ts` `SKY_FOG`), which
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

## Haze fix `47ae188`, route A only (2026-12-02)

**Result: FAIL, the fix does not recover the time** (+44 % against `55f8e57`). Stopped after route A as planned: C, E,
F and museum hill were not run on `47ae188`.

`47ae188` = `6852418` + `cdcccec` (heritage corner roofs, +78 triangles) + the cheaper haze. Same setup and gates as
above, 2 alternating rounds, production build `pc-fix`. Every run has data, thermal status 0, no late compile.
PC mean CPU 20 % (max 45 %); another project's test processes were still present.

| Variant | p95 runs | p95 mean | change | median frame |
|---|---|---|---|---|
| `55f8e57` | 39.5 / 39.0 | 39.3 | | 29.2 / 29.4 |
| `47ae188` | 59.2 / 54.1 | 56.7 | **+44 %** | 35.1 / 36.0 |
| `47ae188` `farwin=0` | 59.4 / 59.2 | 59.3 | +51 % | 35.4 / 35.7 |
| `47ae188` `skyhaze=all` | 55.1 / 53.9 | 54.5 | +39 % | 35.2 / 35.4 |

The three `47ae188` variants do not differ beyond run-to-run spread (p95 flips between about 54 and 59), and match
`6852418` earlier (54.2). So neither the far-tower windows nor the per-vertex sky colour is what costs the time on A.

**Likely cause, from reading the shader, not tested:** `e36dbbb` also changed `fog_fragment`. Before it, the colour
that is tone mapped and sRGB encoded there came from the uniform `fogColor`; since it, from the varying `vFogSky`. So
`toneMapping()` and `linearToOutputTexel()` now run on a value that differs per pixel, in every fogged material. With a
uniform input the Mali compiler can plausibly do that once per draw; with a varying it cannot. This also replaces the
suspicion above (the per-vertex haze colour), which this run does not support. `skyhaze=off` was not run and would not
test it, since the varying stays. A test: do the tone mapping and encoding of the haze colour in the vertex shader (or
mix with the uniform where the haze is thin) and run A again.

File: `bench-fix-a.json`.

## Haze fix 2 `f27cff8`, route A only (2026-12-02)

**Result: FAIL, +26 % against `55f8e57`** (better than `47ae188`'s +44 %, still over +15 %). C, E, F and museum hill
were not run on `f27cff8`. One extra round shows that with `?skyhaze=off` A is at the baseline.

`f27cff8` = `47ae188` + haze colour tone mapped and encoded per vertex. Production build `pc-fix2`, same setup and
gates. Every run has data, thermal status 0, no late compile, no frame over 100 ms. PC mean CPU 20 % (max 39 %).

| Variant | round 1 | round 2 | rounds 1-2 mean | change | extra round 3 | median frame |
|---|---|---|---|---|---|---|
| `55f8e57` | 38.8 | 39.5 | 39.2 | | 39.6 | 29.7 / 29.2 / 29.3 |
| `f27cff8` | 48.4 | 50.1 | 49.3 | **+26 %** | 48.0 (+21 %) | 32.6 / 32.4 / 32.1 |
| `f27cff8` `skyhaze=off` | | | | | **39.6 (+0 %, one run)** | 29.7 |

- The per-pixel tone mapping was a large part of the cost: p95 56.7 -> 49.3 and median frame about 35.5 -> 32.4 ms
  (compared across the two sessions of the same night).
- What is left is haze-related: `skyhaze=off` brings p95 and median frame back to the baseline.
- **Inference, not tested:** `skyhaze=off` makes `kFogSky` return the uniform horizon colour at once, so the compiler
  can probably drop both the sky-colour maths and, the input now being uniform, the per-vertex tone mapping. The run
  does not separate those two. `fog_vertex` calls `kFogOutput` for every vertex, near ones too, and the Mali compiler
  may evaluate both sides of the `kFogNear ? ... : kFogSky(...)` choice, in which case the near skip saves nothing.
  Worth trying: a real `if` that gives near vertices a uniform-only path for both, or less work per vertex.

File: `bench-fix2-a.json`.

## Haze fix 3 `0e807e6`: routes A, C, E, F and museum hill (2026-12-02)

**Result: PASS.** All five are within +15 % of `55f8e57`, and no late shader compile is over 50 ms.

`0e807e6` = `f27cff8` + no tone mapping per vertex either (pre-mapped sky parts are blended); only `atmosphere.ts` and
its unit test changed. Production build `pc-fix3`, same setup and gates as above. Route A first (2 alternating rounds),
then 3 alternating pairs of C, E, F and of museum hill, baseline first. Every run has data, thermal status 0.
PC **not idle**: mean CPU 35 % over the session (max 100 %); per run, C/E/F 27 / 31 %, 38 / 47 %, 25 / 41 %
(base / fix, pairs 1-3).

### p95 frame time, ms

| Scenario | `55f8e57` runs | `0e807e6` runs | base -> fix | change | limit +15 % |
|---|---|---|---|---|---|
| A stationary, old town (mean of 2) | 39.5 / 39.6 | 43.9 / 42.2 | 39.6 -> 43.1 | **+8.8 %** | pass |
| C old-town block loop (median of 3) | 37.2 / 37.2 / 37.0 | 38.6 / 38.3 / 38.3 | 37.2 -> 38.3 | **+3.0 %** | pass |
| E central loop (median of 3) | 31.5 / 31.2 / 31.0 | 33.3 / 31.8 / 32.1 | 31.2 -> 32.1 | **+2.9 %** | pass |
| F fast trunk road (median of 3) | 29.5 / 29.5 / 29.3 | 32.7 / 30.3 / 29.6 | 29.5 -> 30.3 | **+2.7 %** | pass |
| M museum hill (median of 3) | 28.3 / 28.1 / 29.2 | 28.1 / 29.4 / 28.3 | 28.3 -> 28.3 | **+0.0 %** | pass |

Median frame (ms, runs): A 29.4/29.5 -> 30.3/30.4; C 25.7/25.5/25.5 -> 27.0/26.9/26.8;
E 19.0/18.9/18.8 -> 20.4/19.5/19.6; F 18.5/18.4/18.4 -> 20.5/18.8/18.8; M 17.7/17.8/17.7 -> 18.7/19.0/18.9.

### Stalls

| | A | C | E | F | M |
|---|---|---|---|---|---|
| Slowest late compile, base / fix (ms) | none / none | 28.4 / 43.2 | 48.7 / 49.1 | none / none | none / none |
| Frames > 100 ms, base / fix | 0 / 0 | 2 / 3 | 0 / 2 | 0 / 0 | 0 / 0 |
| Frames > 200 ms, base / fix | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |

- A passes with less room than the routes (+8.8 %, 2 runs each); its p95 is above P3's 33 ms line in the baseline too, as
  is C's.
- Fix run 1 of E and F is slower than its other two runs (F 32.7 against 30.3 / 29.6); not explained. The medians of
  three are used.
- Not run on `0e807e6`: `skyhaze=off` / `all` (only planned if A failed). Frame times only; the look of the haze was
  not checked.

Files: `bench-fix3-a.json`, `bench-fix3-routes.json`, `bench-fix3-museum.json`.
