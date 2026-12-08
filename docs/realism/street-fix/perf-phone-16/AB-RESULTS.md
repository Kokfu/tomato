# Phone A/B: flag `medians` (off arm `medians=0`)

Build: C:/Users/kokfu/AppData/Local/Temp/claude/s/642311867502/scratchpad/dist-r3
Arm start times (json when): on-1 2026-12-07T12:36:33.736Z, on-2 2026-12-07T13:15:14.014Z, off-1 2026-12-07T12:48:59.905Z, off-2 2026-12-07T13:01:51.151Z
Order run: on-1, off-1, off-2, on-2. Routes A, C, E, F, full resolution, Low preset.

## p95 ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 34.7 | 35.3 | 35.6 | 35.4 | 35.0 | 35.5 | -0.5 |
| C block loop | 33.2 | 33.4 | 33.4 | 33.2 | 33.3 | 33.3 | +0.0 |
| E central loop | 22.1 | 22.0 | 22.0 | 22.3 | 22.1 | 22.1 | -0.1 |
| F fast trunk | 21.0 | 20.8 | 20.6 | 20.6 | 20.9 | 20.6 | +0.3 |
| mean of routes | | | | | 27.8 | 27.9 | -0.1 |

## median ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 18.0 | 17.8 | 17.6 | 17.6 | 17.9 | 17.6 | +0.3 |
| C block loop | 16.8 | 17.0 | 16.9 | 16.9 | 16.9 | 16.9 | +0.0 |
| E central loop | 16.7 | 16.7 | 16.7 | 16.8 | 16.7 | 16.8 | -0.1 |
| F fast trunk | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | +0.0 |
| mean of routes | | | | | 17.1 | 17.0 | +0.1 |

## Max triangles (thousand), on / off

- A stationary: 449 / 450
- C block loop: 541 / 539
- E central loop: 593 / 589
- F fast trunk: 168 / 164
