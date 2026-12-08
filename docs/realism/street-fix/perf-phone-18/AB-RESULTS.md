# Phone A/B: flag `kampung` (off arm `kampung=0`)

Build: C:/Users/kokfu/AppData/Local/Temp/claude/s/642311867502/scratchpad/dist-r3b
Arm start times (json when): on-1 2026-12-07T14:24:45.807Z, on-2 2026-12-07T15:08:38.079Z, off-1 2026-12-07T14:39:08.121Z, off-2 2026-12-07T14:54:25.300Z
Order run: on-1, off-1, off-2, on-2. Routes A, C, E, F, full resolution, Low preset.

## p95 ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 36.5 | 36.1 | 34.8 | 34.4 | 36.3 | 34.6 | +1.7 |
| C block loop | 33.0 | 33.3 | 33.3 | 33.2 | 33.1 | 33.2 | -0.1 |
| E central loop | 25.2 | 29.0 | 24.7 | 25.2 | 27.1 | 24.9 | +2.2 |
| F fast trunk | 22.1 | 22.1 | 22.1 | 22.0 | 22.1 | 22.1 | +0.1 |
| mean of routes | | | | | 29.7 | 28.7 | +0.9 |

## median ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 17.9 | 17.6 | 18.0 | 17.8 | 17.8 | 17.9 | -0.1 |
| C block loop | 16.8 | 16.8 | 16.8 | 16.9 | 16.8 | 16.9 | -0.1 |
| E central loop | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | +0.0 |
| F fast trunk | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | +0.0 |
| mean of routes | | | | | 17.0 | 17.1 | -0.1 |

## Max triangles (thousand), on / off

- A stationary: 453 / 454
- C block loop: 544 / 543
- E central loop: 596 / 596
- F fast trunk: 160 / 170
