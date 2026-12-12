# Phone A/B: flag `airportfix` (off arm `airportfix=0`)

Build: D:/Projects/tomato-builds/sf4-airport
Arms in the order run: on-1 (ended 2026-12-12T20:00:03.736Z), off-1 (ended 2026-12-12T20:25:13.704Z), off-2 (ended 2026-12-12T20:50:56.826Z), on-2 (ended 2026-12-12T21:17:23.135Z).
Page size (css) per arm: on-1 360 x 700, on-2 360 x 700, off-1 360 x 700, off-2 360 x 700. Preset low, pixel ratio 1.25.

## p95 ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 36.5 | 36.0 | 34.5 | 36.8 | 36.3 | 35.6 | +0.6 |
| C block loop | 32.8 | 33.2 | 33.1 | 33.4 | 33.0 | 33.3 | -0.3 |
| E central loop | 22.4 | 25.8 | 24.8 | 25.2 | 24.1 | 25.0 | -0.9 |
| F fast trunk | 20.9 | 22.9 | 22.0 | 22.0 | 21.9 | 22.0 | -0.1 |
| G airport | 21.6 | 22.9 | 22.8 | 22.7 | 22.3 | 22.8 | -0.5 |
| K Airport kerb standing | 20.1 | 19.8 | 20.2 | 20.2 | 20.0 | 20.2 | -0.2 |
| mean of routes |  |  |  |  | 26.2 | 26.5 | -0.2 |

## median ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 17.4 | 17.8 | 17.5 | 18.1 | 17.6 | 17.8 | -0.2 |
| C block loop | 17.0 | 17.2 | 17.0 | 17.0 | 17.1 | 17.0 | +0.1 |
| E central loop | 16.8 | 16.9 | 16.9 | 16.9 | 16.9 | 16.9 | -0.0 |
| F fast trunk | 16.7 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | -0.1 |
| G airport | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | +0.0 |
| K Airport kerb standing | 16.6 | 16.6 | 16.6 | 16.6 | 16.6 | 16.6 | +0.0 |
| mean of routes |  |  |  |  | 17.0 | 17.0 | -0.0 |

## Max triangles (thousand) and mean draw calls, on / off

- A stationary: 461 / 461 thousand, 114 / 114 calls, frames over 50 ms 1.0 / 0.5
- C block loop: 550 / 549 thousand, 103 / 103 calls, frames over 50 ms 7.5 / 9.0
- E central loop: 603 / 604 thousand, 84 / 84 calls, frames over 50 ms 22.0 / 27.0
- F fast trunk: 162 / 166 thousand, 68 / 66 calls, frames over 50 ms 2.5 / 3.5
- G airport: 349 / 347 thousand, 64 / 64 calls, frames over 50 ms 19.5 / 27.0
- K Airport kerb standing: 121 / 110 thousand, 51 / 51 calls, frames over 50 ms 0.0 / 0.0
