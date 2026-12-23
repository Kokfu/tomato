# Phone A/B: flag `carfix` (off arm `carfix=0`), build sf4-cars (before the merge), 2026-12-13

**The run stopped in its fourth arm.** The session that ran it hit its usage limit; `on-2` finished routes A, C, E and F and
never recorded G and K (no JSON for that arm). The table below holds the three full arms. With the four finished routes of
`on-2` (from `on-2-res1-1.txt`: A 34.5, C 33.3, E 28.2, F 21.9 ms p95) the on arms average:

| p95 ms, on / off | A | C | E | F | G airport (one on arm) | K airport kerb (one on arm) |
|---|---|---|---|---|---|---|
| two arms each, except G and K | 35.7 / 35.1 (+0.6) | 33.4 / 33.4 (0.0) | 26.8 / 30.8 (-4.0) | 22.1 / 22.0 (0.0) | 22.9 / 22.9 (0.0) | 19.9 / 20.1 (-0.2) |

**No cost seen**, but G and K rest on a single on arm. The -4.0 on E is noise (that route spreads by several ms between
equal arms). A full run of G and K is owed.

## The three full arms

Build: D:/Projects/tomato-builds/sf4-cars
Arms in the order run: on-1 (ended 2026-12-12T23:50:21.916Z), off-1 (ended 2026-12-13T00:19:17.220Z), off-2 (ended 2026-12-13T00:54:39.152Z).
Page size (css) per arm: on-1 360 x 700, off-1 360 x 700, off-2 360 x 700. Preset low, pixel ratio 1.25.

## p95 ms

| Route | on-1 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|
| A stationary | 36.9 | 34.0 | 36.2 | 36.9 | 35.1 | +1.8 |
| C block loop | 33.5 | 33.3 | 33.5 | 33.5 | 33.4 | +0.1 |
| E central loop | 25.4 | 30.3 | 31.3 | 25.4 | 30.8 | -5.4 |
| F fast trunk | 22.2 | 22.1 | 21.9 | 22.2 | 22.0 | +0.2 |
| G airport | 22.9 | 22.9 | 22.8 | 22.9 | 22.9 | +0.0 |
| K Airport kerb standing | 19.9 | 20.0 | 20.2 | 19.9 | 20.1 | -0.2 |
| mean of routes |  |  |  | 26.8 | 27.4 | -0.6 |

## median ms

| Route | on-1 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|
| A stationary | 18.0 | 18.3 | 17.8 | 18.0 | 18.1 | -0.1 |
| C block loop | 17.0 | 17.0 | 17.1 | 17.0 | 17.1 | -0.1 |
| E central loop | 16.9 | 16.8 | 16.9 | 16.9 | 16.9 | +0.0 |
| F fast trunk | 16.9 | 16.8 | 16.8 | 16.9 | 16.8 | +0.1 |
| G airport | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | +0.0 |
| K Airport kerb standing | 16.6 | 16.5 | 16.5 | 16.6 | 16.5 | +0.1 |
| mean of routes |  |  |  | 17.0 | 17.0 | +0.0 |

## Max triangles (thousand) and mean draw calls, on / off

- A stationary: 459 / 461 thousand, 114 / 114 calls, frames over 50 ms 0.0 / 0.0
- C block loop: 550 / 549 thousand, 104 / 104 calls, frames over 50 ms 7.0 / 8.5
- E central loop: 606 / 605 thousand, 84 / 83 calls, frames over 50 ms 31.0 / 36.5
- F fast trunk: 161 / 167 thousand, 66 / 67 calls, frames over 50 ms 2.0 / 5.5
- G airport: 349 / 349 thousand, 64 / 64 calls, frames over 50 ms 28.0 / 28.0
- K Airport kerb standing: 124 / 119 thousand, 51 / 51 calls, frames over 50 ms 0.0 / 0.0
