# Phone A/B: flag `airportfix` (off arm `airportfix=0`)

Build: sf4-airport (commit 271a183d)
Order run: on-1, off-1, off-2, on-2. Routes A, C, E, F, G (long drive to the airport), K (standing at the airport kerb), full resolution, Low preset.
Arms (start, page css size): on-1 2026-12-12T19:39:57Z [360,700]; off-1 2026-12-12T20:00:06Z [360,700]; off-2 2026-12-12T20:25:16Z [360,700]; on-2 2026-12-12T20:51:00Z [360,700] (run ended 2026-12-12T21:17:23Z)

## p95 ms

| Route | on-1 | off-1 | off-2 | on-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 36.5 | 34.5 | 36.8 | 36 | 36.3 | 35.6 | +0.6 |
| C block loop | 32.8 | 33.1 | 33.4 | 33.2 | 33.0 | 33.3 | -0.3 |
| E central loop | 22.4 | 24.8 | 25.2 | 25.8 | 24.1 | 25.0 | -0.9 |
| F fast trunk | 20.9 | 22 | 22 | 22.9 | 21.9 | 22.0 | -0.1 |
| G airport drive | 21.6 | 22.8 | 22.7 | 22.9 | 22.3 | 22.8 | -0.5 |
| K airport kerb standing | 20.1 | 20.2 | 20.2 | 19.8 | 20.0 | 20.2 | -0.2 |
| mean of routes | | | | | 26.2 | 26.5 | -0.2 |

## median ms

| Route | on-1 | off-1 | off-2 | on-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 17.4 | 17.5 | 18.1 | 17.8 | 17.6 | 17.8 | -0.2 |
| C block loop | 17 | 17 | 17 | 17.2 | 17.1 | 17.0 | +0.1 |
| E central loop | 16.8 | 16.9 | 16.9 | 16.9 | 16.9 | 16.9 | -0.0 |
| F fast trunk | 16.7 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | -0.1 |
| G airport drive | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | +0.0 |
| K airport kerb standing | 16.6 | 16.6 | 16.6 | 16.6 | 16.6 | 16.6 | +0.0 |
| mean of routes | | | | | 17.0 | 17.0 | -0.0 |

## frames over 50 ms

| Route | on-1 | off-1 | off-2 | on-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 1 | 1 | 0 | 1 | 1.0 | 0.5 | +0.5 |
| C block loop | 8 | 9 | 9 | 7 | 7.5 | 9.0 | -1.5 |
| E central loop | 21 | 30 | 24 | 23 | 22.0 | 27.0 | -5.0 |
| F fast trunk | 2 | 3 | 4 | 3 | 2.5 | 3.5 | -1.0 |
| G airport drive | 16 | 22 | 32 | 23 | 19.5 | 27.0 | -7.5 |
| K airport kerb standing | 0 | 0 | 0 | 0 | 0.0 | 0.0 | +0.0 |
| mean of routes | | | | | 8.8 | 11.2 | -2.4 |

## most triangles (thousand)

| Route | on-1 | off-1 | off-2 | on-2 | on mean | off mean | on - off |
|---|---|---|---|---|---|---|---|
| A stationary | 462 | 461 | 460 | 459 | 461 | 461 | +0 |
| C block loop | 549 | 549 | 548 | 550 | 550 | 549 | +1 |
| E central loop | 603 | 603 | 605 | 602 | 603 | 604 | -2 |
| F fast trunk | 163 | 162 | 170 | 160 | 162 | 166 | -5 |
| G airport drive | 349 | 345 | 349 | 349 | 349 | 347 | +2 |
| K airport kerb standing | 120 | 109 | 111 | 121 | 121 | 110 | +11 |
| mean of routes | | | | | 374 | 373 | +1 |
