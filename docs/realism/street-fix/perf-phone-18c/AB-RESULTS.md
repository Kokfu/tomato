# Phone A/B: flag `kampung` (off arm `kampung=0`)

Build: dist-r3c (src identical to 6e861268)
Order run: on-1, off-1, off-2, on-2, on-3, off-3. Routes A, C, E, F, full resolution, Low preset.
Arms (start, page css size): on-1 2026-12-08T06:30:21.931Z [360, 700]; off-1 2026-12-08T06:39:53.161Z [360, 700]; off-2 2026-12-08T06:50:53.770Z [360, 700]; on-2 2026-12-08T07:03:07.879Z [360, 700]; on-3 2026-12-08T07:16:13.663Z [360, 700]; off-3 2026-12-08T07:30:13.740Z [360, 700]

## p95 ms

| Route | on-1 | off-1 | off-2 | on-2 | on-3 | off-3 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|---|---|
| A stationary | 36.7 | 35.6 | 35.8 | 35.2 | 36.3 | 35.3 | 36.1 | 35.6 | +0.5 |
| C block loop | 33.3 | 33.1 | 33.1 | 33 | 33.3 | 33.3 | 33.2 | 33.2 | +0.0 |
| E central loop | 22.5 | 22.5 | 22.5 | 22.1 | 22.3 | 22.6 | 22.3 | 22.5 | -0.2 |
| F fast trunk | 20.8 | 21 | 20.8 | 20.9 | 20.9 | 20.7 | 20.9 | 20.8 | +0.0 |
| mean of routes | | | | | | | 28.1 | 28.0 | +0.1 |

## median ms

| Route | on-1 | off-1 | off-2 | on-2 | on-3 | off-3 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|---|---|
| A stationary | 18 | 17.8 | 18 | 18 | 17.5 | 17.8 | 17.8 | 17.9 | -0.0 |
| C block loop | 17 | 17 | 17 | 16.9 | 16.9 | 17.1 | 16.9 | 17.0 | -0.1 |
| E central loop | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | +0.0 |
| F fast trunk | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | 16.7 | +0.0 |
| mean of routes | | | | | | | 17.1 | 17.1 | -0.0 |

## frames over 50 ms

| Route | on-1 | off-1 | off-2 | on-2 | on-3 | off-3 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|---|---|
| A stationary | 0 | 0 | 1 | 0 | 0 | 0 | 0.0 | 0.3 | -0.3 |
| C block loop | 7 | 6 | 9 | 10 | 11 | 5 | 9.3 | 6.7 | +2.7 |
| E central loop | 13 | 20 | 19 | 13 | 15 | 11 | 13.7 | 16.7 | -3.0 |
| F fast trunk | 2 | 1 | 0 | 2 | 0 | 0 | 1.3 | 0.3 | +1.0 |
| mean of routes | | | | | | | 6.1 | 6.0 | +0.1 |

## Route E: draw calls max / triangles max (thousand) / render ms per frame

- on-1: 153 / 600 / 6.19
- off-1: 153 / 598 / 6.21
- off-2: 154 / 597 / 6.28
- on-2: 153 / 596 / 6.07
- on-3: 154 / 598 / 6.23
- off-3: 153 / 597 / 6.19
