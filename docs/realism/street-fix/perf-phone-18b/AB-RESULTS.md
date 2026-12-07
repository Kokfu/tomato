# Phone A/B: flag `kampung` (off arm `kampung=0`)

Build: C:/Users/kokfu/AppData/Local/Temp/claude/s/642311867502/scratchpad/dist-r3b
Arm start times (json when): on-1 2026-12-07T16:53:49.004Z, on-2 2026-12-07T17:05:15.275Z, off-1 2026-12-07T16:38:24.651Z, off-2 2026-12-07T17:17:53.567Z
Order run: off-1, on-1, on-2, off-2 (reversed; the tags keep their names). Routes A, C, E, F, full resolution, Low preset.

## p95 ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 36.0 | 35.4 | 35.2 | 35.5 | 35.7 | 35.4 | +0.4 |
| C block loop | 34.9 | 35.0 | 33.2 | 34.9 | 35.0 | 34.0 | +0.9 |
| E central loop | 26.4 | 28.5 | 22.2 | 25.9 | 27.4 | 24.0 | +3.4 |
| F fast trunk | 21.8 | 21.7 | 21.0 | 21.8 | 21.8 | 21.4 | +0.4 |
| mean of routes | | | | | 30.0 | 28.7 | +1.3 |

## median ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 17.0 | 17.0 | 17.7 | 17.1 | 17.0 | 17.4 | -0.4 |
| C block loop | 17.4 | 17.4 | 17.0 | 17.5 | 17.4 | 17.2 | +0.1 |
| E central loop | 16.8 | 16.7 | 16.8 | 16.7 | 16.8 | 16.8 | +0.0 |
| F fast trunk | 16.8 | 16.8 | 16.7 | 16.8 | 16.8 | 16.8 | +0.1 |
| mean of routes | | | | | 17.0 | 17.0 | -0.1 |

## Max triangles (thousand), on / off

- A stationary: 618 / 614
- C block loop: 697 / 701
- E central loop: 701 / 699
- F fast trunk: 232 / 225
