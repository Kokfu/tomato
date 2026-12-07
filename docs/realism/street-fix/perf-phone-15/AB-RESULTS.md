# Phone A/B: flag `signs` (off arm `signs=0`)

Build: C:/Users/kokfu/AppData/Local/Temp/claude/s/642311867502/scratchpad/dist-r3
Arm start times (json when): on-1 2026-12-07T11:49:18.901Z, on-2 2026-12-07T12:22:03.338Z, off-1 2026-12-07T11:59:12.308Z, off-2 2026-12-07T12:09:54.004Z
Order run: on-1, off-1, off-2, on-2. Routes A, C, E, F, full resolution, Low preset.

## p95 ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 34.5 | 36.0 | 35.1 | 35.4 | 35.2 | 35.2 | +0.0 |
| C block loop | 33.4 | 33.4 | 33.6 | 33.4 | 33.4 | 33.5 | -0.1 |
| E central loop | 22.2 | 22.1 | 22.3 | 21.9 | 22.1 | 22.1 | +0.0 |
| F fast trunk | 21.0 | 20.9 | 21.0 | 20.6 | 20.9 | 20.8 | +0.1 |
| mean of routes | | | | | 27.9 | 27.9 | +0.0 |

## median ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 17.5 | 18.4 | 17.9 | 17.7 | 17.9 | 17.8 | +0.2 |
| C block loop | 16.9 | 16.8 | 16.8 | 16.8 | 16.9 | 16.8 | +0.1 |
| E central loop | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | +0.0 |
| F fast trunk | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | +0.0 |
| mean of routes | | | | | 17.1 | 17.0 | +0.1 |

## Max triangles (thousand), on / off

- A stationary: 451 / 449
- C block loop: 540 / 540
- E central loop: 592 / 594
- F fast trunk: 166 / 168
