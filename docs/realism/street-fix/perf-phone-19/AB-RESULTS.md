# Phone A/B: flag `crfix` (off arm `crfix=0`)

Build: C:/Users/kokfu/AppData/Local/Temp/claude/s/642311867502/scratchpad/dist-cr2
Arm start times (json when): on-1 2026-12-07T15:24:17.447Z, on-2 2026-12-07T16:10:56.948Z, off-1 2026-12-07T15:39:48.748Z, off-2 2026-12-07T15:54:57.102Z
Order run: on-1, off-1, off-2, on-2. Routes A, C, E, F, full resolution, Low preset.

## p95 ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 36.3 | 35.6 | 34.2 | 36.7 | 36.0 | 35.5 | +0.5 |
| C block loop | 33.2 | 33.3 | 33.1 | 33.2 | 33.2 | 33.2 | +0.1 |
| E central loop | 29.7 | 22.2 | 29.3 | 25.2 | 25.9 | 27.2 | -1.3 |
| F fast trunk | 21.9 | 21.8 | 22.1 | 22.2 | 21.9 | 22.1 | -0.3 |
| mean of routes | | | | | 29.2 | 29.5 | -0.2 |

## median ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 17.7 | 17.7 | 18.0 | 17.6 | 17.7 | 17.8 | -0.1 |
| C block loop | 16.9 | 16.8 | 16.8 | 16.9 | 16.9 | 16.9 | +0.0 |
| E central loop | 16.8 | 16.7 | 16.8 | 16.8 | 16.8 | 16.8 | -0.1 |
| F fast trunk | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | +0.0 |
| mean of routes | | | | | 17.0 | 17.1 | -0.0 |

## Max triangles (thousand), on / off

- A stationary: 454 / 453
- C block loop: 545 / 544
- E central loop: 597 / 596
- F fast trunk: 174 / 162
