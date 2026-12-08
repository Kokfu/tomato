# Phone A/B: flag `pbfix` (off arm `pbfix=0`)

Build: C:/Users/kokfu/AppData/Local/Temp/claude/s/642311867502/scratchpad/dist-r3c
Arm start times (json when): on-1 2026-12-07T17:30:39.726Z, on-2 2026-12-07T18:13:25.650Z, off-1 2026-12-07T17:46:04.805Z, off-2 2026-12-07T17:59:17.709Z
Order run: on-1, off-1, off-2, on-2. Orientation: on-1, off-1, off-2 landscape (css 780 x 280), on-2 portrait (360 x 700), so the on-2 arm draws less; compare on-1 with the off arms (PROGRESS.md "Phone, 2026-12-08"). Routes A, C, E, F, full resolution, Low preset.

## p95 ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 35.9 | 35.6 | 35.3 | 36.0 | 35.8 | 35.6 | +0.1 |
| C block loop | 34.7 | 33.1 | 34.9 | 34.8 | 33.9 | 34.8 | -0.9 |
| E central loop | 27.8 | 22.2 | 27.6 | 26.9 | 25.0 | 27.2 | -2.2 |
| F fast trunk | 21.7 | 20.9 | 21.7 | 21.7 | 21.3 | 21.7 | -0.4 |
| mean of routes | | | | | 29.0 | 29.9 | -0.9 |

## median ms

| Route | on-1 | on-2 | off-1 | off-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 17.2 | 18.0 | 17.1 | 17.0 | 17.6 | 17.1 | +0.6 |
| C block loop | 17.6 | 17.1 | 17.5 | 17.4 | 17.4 | 17.4 | -0.1 |
| E central loop | 16.7 | 16.8 | 16.7 | 16.7 | 16.8 | 16.7 | +0.1 |
| F fast trunk | 16.8 | 16.7 | 16.8 | 16.8 | 16.8 | 16.8 | -0.1 |
| mean of routes | | | | | 17.1 | 17.0 | +0.1 |

## Max triangles (thousand), on / off

- A stationary: 622 / 617
- C block loop: 706 / 697
- E central loop: 708 / 700
- F fast trunk: 230 / 229
