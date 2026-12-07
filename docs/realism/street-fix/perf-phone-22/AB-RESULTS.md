# Phone A/B: flag `elfix` (off arm `elfix=0`)

Build: C:/Users/kokfu/AppData/Local/Temp/claude/s/642311867502/scratchpad/dist-r3c
Arm start times (json when): on-1 2026-12-07T19:16:58.411Z, on-2 2026-12-07T19:52:33.843Z, off-1 2026-12-07T19:29:14.868Z, off-2 2026-12-07T19:41:28.961Z
Order run: on-1, off-1, off-2, on-2. Routes A, C, E, F, full resolution, Low preset.

## p95 ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 35.9 | 34.5 | 36.0 | 36.0 | 35.2 | 36.0 | -0.8 |
| C block loop | 33.3 | 33.0 | 33.4 | 33.2 | 33.1 | 33.3 | -0.1 |
| E central loop | 22.2 | 22.5 | 22.3 | 22.4 | 22.4 | 22.4 | +0.0 |
| F fast trunk | 21.0 | 21.0 | 20.9 | 20.9 | 21.0 | 20.9 | +0.1 |
| mean of routes | | | | | 27.9 | 28.1 | -0.2 |

## median ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 17.9 | 18.2 | 17.6 | 18.0 | 18.0 | 17.8 | +0.2 |
| C block loop | 17.1 | 16.9 | 16.9 | 17.0 | 17.0 | 16.9 | +0.1 |
| E central loop | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | +0.0 |
| F fast trunk | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | +0.0 |
| mean of routes | | | | | 17.1 | 17.1 | +0.1 |

## Max triangles (thousand), on / off

- A stationary: 454 / 456
- C block loop: 544 / 546
- E central loop: 597 / 601
- F fast trunk: 174 / 162
