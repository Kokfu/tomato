# Phone A/B: flag `sarafix` (off arm `sarafix=0`), build sf4-sara, routes A, C, E, F, 2026-12-13

Build: D:/Projects/tomato-builds/sf4-sara
Arms in the order run: on-1 (ended 2026-12-12T22:38:03.719Z), off-1 (ended 2026-12-12T22:53:47.496Z), off-2 (ended 2026-12-12T23:08:51.634Z), on-2 (ended 2026-12-12T23:24:41.270Z).
Page size (css) per arm: on-1 360 x 700, on-2 360 x 700, off-1 360 x 700, off-2 360 x 700. Preset low, pixel ratio 1.25.

## p95 ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 35.9 | 35.6 | 34.7 | 35.9 | 35.8 | 35.3 | +0.5 |
| C block loop | 33.4 | 33.3 | 33.3 | 33.2 | 33.3 | 33.3 | +0.1 |
| E central loop | 24.9 | 23.9 | 22.6 | 22.8 | 24.4 | 22.7 | +1.7 |
| F fast trunk | 22.0 | 22.1 | 21.9 | 22.1 | 22.1 | 22.0 | +0.1 |
| mean of routes |  |  |  |  | 28.9 | 28.3 | +0.6 |

## median ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 17.9 | 17.9 | 18.0 | 18.2 | 17.9 | 18.1 | -0.2 |
| C block loop | 17.0 | 17.1 | 17.0 | 17.0 | 17.1 | 17.0 | +0.1 |
| E central loop | 16.8 | 16.9 | 16.8 | 16.9 | 16.9 | 16.9 | +0.0 |
| F fast trunk | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | +0.0 |
| mean of routes |  |  |  |  | 17.2 | 17.2 | -0.0 |

## Max triangles (thousand) and mean draw calls, on / off

- A stationary: 460 / 460 thousand, 114 / 114 calls, frames over 50 ms 2.0 / 1.0
- C block loop: 549 / 548 thousand, 103 / 103 calls, frames over 50 ms 10.0 / 8.0
- E central loop: 605 / 603 thousand, 84 / 83 calls, frames over 50 ms 22.0 / 16.5
- F fast trunk: 162 / 162 thousand, 67 / 66 calls, frames over 50 ms 6.5 / 4.0
