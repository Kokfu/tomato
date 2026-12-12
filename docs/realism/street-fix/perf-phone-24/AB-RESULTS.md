# Phone A/B: flag `springfix` (off arm `springfix=0`), build sf4-spring, routes A, C, E, F, 2026-12-13 05:18 to 06:22

Build: D:/Projects/tomato-builds/sf4-spring
Arms in the order run: on-1 (ended 2026-12-12T21:35:02.371Z), off-1 (ended 2026-12-12T21:50:38.165Z), off-2 (ended 2026-12-12T22:07:07.073Z), on-2 (ended 2026-12-12T22:22:21.490Z).
Page size (css) per arm: on-1 360 x 700, on-2 360 x 700, off-1 360 x 700, off-2 360 x 700. Preset low, pixel ratio 1.25.

## p95 ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 35.8 | 35.4 | 35.8 | 35.0 | 35.6 | 35.4 | +0.2 |
| C block loop | 33.4 | 33.2 | 33.2 | 33.4 | 33.3 | 33.3 | +0.0 |
| E central loop | 23.1 | 22.9 | 23.6 | 24.7 | 23.0 | 24.1 | -1.1 |
| F fast trunk | 22.4 | 21.9 | 21.9 | 22.3 | 22.1 | 22.1 | +0.0 |
| mean of routes |  |  |  |  | 28.5 | 28.7 | -0.2 |

## median ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 17.9 | 17.9 | 17.5 | 18.0 | 17.9 | 17.8 | +0.1 |
| C block loop | 17.0 | 17.0 | 17.1 | 17.1 | 17.0 | 17.1 | -0.1 |
| E central loop | 16.9 | 16.9 | 16.8 | 16.8 | 16.9 | 16.8 | +0.1 |
| F fast trunk | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | +0.0 |
| mean of routes |  |  |  |  | 17.1 | 17.1 | +0.0 |

## Max triangles (thousand) and mean draw calls, on / off

- A stationary: 460 / 461 thousand, 114 / 115 calls, frames over 50 ms 0.0 / 0.0
- C block loop: 550 / 550 thousand, 103 / 103 calls, frames over 50 ms 10.0 / 6.5
- E central loop: 603 / 603 thousand, 84 / 83 calls, frames over 50 ms 14.5 / 25.5
- F fast trunk: 171 / 168 thousand, 68 / 67 calls, frames over 50 ms 4.5 / 4.0
