# Phone A/B: flag `bwkerb` (off arm `bwkerb=0`)

Build: C:/Users/kokfu/AppData/Local/Temp/claude/s/642311867502/scratchpad/dist-r3b
Arm start times (json when): on-1 2026-12-07T13:28:38.841Z, on-2 2026-12-07T14:10:24.931Z, off-1 2026-12-07T13:41:51.737Z, off-2 2026-12-07T13:55:57.306Z
Order run: on-1, off-1, off-2, on-2. Routes A, C, E, F, full resolution, Low preset.

## p95 ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 35.9 | 35.6 | 35.2 | 34.9 | 35.8 | 35.0 | +0.7 |
| C block loop | 33.3 | 33.3 | 33.3 | 33.2 | 33.3 | 33.2 | +0.0 |
| E central loop | 22.1 | 28.5 | 22.1 | 27.7 | 25.3 | 24.9 | +0.4 |
| F fast trunk | 20.7 | 22.3 | 20.9 | 22.2 | 21.5 | 21.5 | -0.0 |
| mean of routes | | | | | 29.0 | 28.7 | +0.3 |

## median ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 18.0 | 17.4 | 17.7 | 17.8 | 17.7 | 17.8 | -0.1 |
| C block loop | 16.8 | 16.8 | 16.9 | 16.8 | 16.8 | 16.9 | -0.1 |
| E central loop | 16.7 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | -0.1 |
| F fast trunk | 16.7 | 16.8 | 16.7 | 16.8 | 16.8 | 16.8 | +0.0 |
| mean of routes | | | | | 17.0 | 17.0 | -0.0 |

## Max triangles (thousand), on / off

- A stationary: 454 / 450
- C block loop: 544 / 538
- E central loop: 598 / 594
- F fast trunk: 173 / 165
