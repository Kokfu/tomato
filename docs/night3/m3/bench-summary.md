
Day (frozen 09:40, dry), A = night 2 (n2-m3-final), B = N3-M3, 3 alternating pairs
| Scenario | A p95 runs | B p95 runs | median A / B | delta | >200 ms A / B |
|---|---|---|---|---|---|
| A stationary cold | 44.3, 44.7, 33.9 | 33.6, 52.3, 31.7 | 44.3 / 33.6 | -24.2 % | 0 / 1 |
| C block loop cold | 73.6, 40.6, 28.1 | 19.8, 30.8, 43.2 | 40.6 / 30.8 | -24.1 % | 12 / 6 |
| E central loop cold | 31.5, 30.1, 17.7 | 17.9, 31.6, 30.5 | 30.1 / 30.5 | 1.3 % | 6 / 10 |

Night 21:00 in rain, A = night 2, B = N3-M3, 2 pairs (B of pair 1 had the Low-mask framebuffer bug, since fixed)
| Scenario | A p95 runs | B p95 runs | median A / B | delta | >200 ms A / B |
|---|---|---|---|---|---|
| A stationary cold | 18.1, 31.8 | 17.6, 19.7 | 25.0 / 18.6 | -25.3 % | 0 / 0 |
| C block loop cold | 17.7, 53.4 | 36.1, 17.8 | 35.5 / 27.0 | -24.2 % | 4 / 3 |
| E central loop cold | 17.8, 47.6 | 34, 17.9 | 32.7 / 25.9 | -20.6 % | 20 / 0 |

Night 21:00 in rain, the same N3-M3 build, A = ?nightlight=0, B = on, 3 alternating pairs
| Scenario | A p95 runs | B p95 runs | median A / B | delta | >200 ms A / B |
|---|---|---|---|---|---|
| A stationary cold | 18.9, 19.3, 18.2 | 17.6, 37.4, 17.7 | 18.9 / 17.7 | -6.3 % | 0 / 0 |
| C block loop cold | 18.4, 21.6, 18.1 | 17.8, 43.4, 18.7 | 18.4 / 18.7 | 1.6 % | 3 / 3 |
| E central loop cold | 18.4, 17.8, 17.9 | 18.1, 35, 17.8 | 17.9 / 18.1 | 1.1 % | 5 / 5 |
