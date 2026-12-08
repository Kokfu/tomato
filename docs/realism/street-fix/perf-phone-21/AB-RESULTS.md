# Phone A/B: flag `cjfix` (off arm `cjfix=0`)

Build: C:/Users/kokfu/AppData/Local/Temp/claude/s/642311867502/scratchpad/dist-r3c
Arm start times (json when): on-1 2026-12-07T18:26:40.012Z, on-2 2026-12-07T19:03:42.403Z, off-1 2026-12-07T18:39:32.072Z, off-2 2026-12-07T18:51:41.078Z
Order run: on-1, off-1, off-2, on-2. Routes A, C, E, F, full resolution, Low preset.

## p95 ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 34.6 | 35.6 | 35.5 | 36.7 | 35.1 | 36.1 | -1.0 |
| C block loop | 33.2 | 33.1 | 32.8 | 33.4 | 33.2 | 33.1 | +0.1 |
| E central loop | 22.3 | 22.5 | 22.2 | 22.4 | 22.4 | 22.3 | +0.1 |
| F fast trunk | 20.9 | 20.8 | 20.9 | 20.8 | 20.9 | 20.9 | +0.0 |
| mean of routes | | | | | 27.9 | 28.1 | -0.2 |

## median ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 18.3 | 17.5 | 18.1 | 18.2 | 17.9 | 18.1 | -0.2 |
| C block loop | 17.0 | 17.1 | 17.0 | 17.0 | 17.1 | 17.0 | +0.1 |
| E central loop | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | +0.0 |
| F fast trunk | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | +0.0 |
| mean of routes | | | | | 17.1 | 17.2 | -0.1 |

## Max triangles (thousand), on / off

- A stationary: 454 / 455
- C block loop: 547 / 546
- E central loop: 602 / 598
- F fast trunk: 168 / 173
