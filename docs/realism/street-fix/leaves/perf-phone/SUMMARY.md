# Leaf cards phone A/B (Low preset, full res, time=day&rain=off)

Cells: median / p95 ms (>50 ms count). Order run: on-1, off-1, off-2, on-2.

| Route | on-1 | off-1 | off-2 | on-2 |
|---|---|---|---|---|
| A | 17.9 / 37.1 (2) | 17.5 / 35.0 (0) | 17.3 / 36.8 (4) | 17.9 / 34.6 (0) |
| C | 16.8 / 33.5 (10) | 16.8 / 33.0 (8) | 16.8 / 32.6 (7) | 17.0 / 33.4 (8) |
| E | 16.8 / 22.2 (15) | 16.8 / 22.9 (16) | 16.7 / 22.2 (21) | 16.8 / 31.1 (28) |
| F | 16.7 / 21.2 (3) | 16.8 / 21.2 (2) | 16.7 / 21.2 (4) | 16.8 / 21.6 (3) |

Mean p95, on vs off:

| Route | on mean | off mean | on - off |
|---|---|---|---|
| A | 35.85 | 35.90 | -0.05 |
| C | 33.45 | 32.80 | +0.65 |
| E | 26.65 | 22.55 | +4.10 (outlier on-2 31.1; on-1 22.2 equals off) |
| F | 21.40 | 21.20 | +0.20 |

Thermal: thermalStatus 0 throughout, GPU 37-65 C, no throttling. No errors or retries.
Reading: no measurable cost on A, C, F (within drift). E differs only through one on-2 spike (p95 31.1 with a normal median); the other on arm matched off, so it looks like noise, not a cards cost. Medians identical.

## Route E recheck (final build)

dist-final, SCEN=E, RES=1, COOL=36, order on-1, off-1, off-2, on-2. Cells: median / p95 ms (>50 ms count).

| on-1 | off-1 | off-2 | on-2 |
|---|---|---|---|
| 16.8 / 24.5 (36) | 16.7 / 21.7 (14) | 16.7 / 21.4 (16) | 16.8 / 22.4 (18) |

On mean p95 23.45, off mean 21.55, on - off = +1.9 ms. thermalStatus 0, no errors or retries.
Reading: a small p95 gap of about 1-2 ms on E, driven mostly by on-1 (24.5, with 36 slow frames); on-2 is only 0.9 ms above the off arms. Medians identical. Possible small cost on E, near the noise of this route.
